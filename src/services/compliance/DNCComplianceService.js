import { DncRecord } from '../../models/DncRecord.js';
import { Lead } from '../../models/Lead.js';
import { ConsentLedger } from '../../models/ConsentLedger.js';
import { escapeRegExp } from '../../middleware/security.js';

class DNCComplianceService {
  /**
   * Helper to normalize telephone strings for collision matching
   * Strips all non-digit characters except leading plus
   */
  normalizePhone(phone) {
    if (!phone) return '';
    const digits = phone.replace(/[^\d+]/g, '');
    // Standardize US 10-digit to +1 format if missing
    if (digits.length === 10 && !digits.startsWith('+')) {
      return `+1${digits}`;
    }
    return digits;
  }

  /**
   * Check if a contact (phone or email) is on the Universal DNC blacklist
   * Execution time < 5ms for outbound call / SMS pre-flight gates
   */
  async isBlacklisted({ workspaceId, phone, email }) {
    const cleanPhone = this.normalizePhone(phone);
    const cleanEmail = email ? email.toLowerCase().trim() : '';

    if (!cleanPhone && !cleanEmail) {
      return { blacklisted: false };
    }

    const query = {
      workspaceId,
      active: true,
      $or: [],
    };

    if (cleanPhone) {
      query.$or.push({ phone: cleanPhone });
      // Also match non-normalized or trailing 10 digits
      const last10 = cleanPhone.slice(-10);
      if (last10.length === 10) {
        query.$or.push({ phone: { $regex: `${last10}$` } });
      }
    }

    if (cleanEmail) {
      query.$or.push({ email: cleanEmail });
    }

    if (query.$or.length === 0) {
      return { blacklisted: false };
    }

    const match = await DncRecord.findOne(query).lean();

    if (match) {
      return {
        blacklisted: true,
        reason: match.reason || 'Contact is on the Universal Do-Not-Call (DNC) Registry',
        matchedRecord: match,
        blockedChannel: match.channel,
      };
    }

    return { blacklisted: false };
  }

  /**
   * Register an Opt-Out / DNC entry
   * Triggered when an inbound message contains STOP, Unsubscribe, etc., or added manually.
   */
  async registerOptOut({ workspaceId, phone, email, reason = 'Inbound STOP reply keyword', channel = 'SMS', leadId, leadName = '', io }) {
    const cleanPhone = this.normalizePhone(phone);
    const cleanEmail = email ? email.toLowerCase().trim() : '';

    if (!cleanPhone && !cleanEmail) {
      throw new Error('Phone number or email is required to register DNC opt-out');
    }

    let type = 'PHONE';
    if (cleanPhone && cleanEmail) type = 'BOTH';
    else if (cleanEmail) type = 'EMAIL';

    // 1. Create or reactivate DNC Record
    const record = await DncRecord.findOneAndUpdate(
      {
        workspaceId,
        $or: [
          ...(cleanPhone ? [{ phone: cleanPhone }] : []),
          ...(cleanEmail ? [{ email: cleanEmail }] : []),
        ],
      },
      {
        $set: {
          type,
          phone: cleanPhone,
          email: cleanEmail,
          reason,
          channel,
          leadId: leadId || undefined,
          leadName,
          active: true,
          updatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    // 2. Mark lead stage as Lost / Unsubscribed in CRM and record DPDP consent revocation
    const consentUpdate = {
      stage: 'Lost',
      dnc: true,
      optedOut: true,
      dncStatus: 'BLACKLISTED',
      'consent.optedOutAt': new Date(),
      'consent.optOutChannel': channel,
      $set: { notes: `[DNC COMPLIANCE] Opted out via ${channel}: "${reason}"` },
    };

    if (leadId) {
      await Lead.findByIdAndUpdate(leadId, consentUpdate);
    } else {
      // Look up lead by phone or email
      await Lead.updateMany(
        {
          workspaceId,
          $or: [
            ...(cleanPhone ? [{ phone: cleanPhone }] : []),
            ...(cleanEmail ? [{ email: cleanEmail }] : []),
          ],
        },
        consentUpdate
      );
    }

    // 3. Emit real-time compliance event via Socket.IO
    if (io) {
      io.to(workspaceId.toString()).emit('compliance:dnc_added', {
        record,
        contact: cleanPhone || cleanEmail,
        reason,
        channel,
      });
    }

    return {
      success: true,
      message: `Universal DNC opt-out registered for ${cleanPhone || cleanEmail}`,
      record,
    };
  }

  /**
   * Get paginated DNC Blacklist for workspace
   */
  async getDncList({ workspaceId, search = '', page = 1, limit = 50 }) {
    const query = { workspaceId, active: true };

    if (search) {
      const safeSearch = escapeRegExp(search);
      query.$or = [
        { phone: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
        { leadName: { $regex: safeSearch, $options: 'i' } },
        { reason: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [total, records] = await Promise.all([
      DncRecord.countDocuments(query),
      DncRecord.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    ]);

    return {
      success: true,
      total,
      page: Number(page),
      limit: Number(limit),
      records,
    };
  }

  /**
   * Remove or unblock a contact from the DNC list
   */
  async removeDncEntry(dncId, io, workspaceId = null) {
    const query = workspaceId ? { _id: dncId, workspaceId } : { _id: dncId };
    const record = await DncRecord.findOneAndDelete(query);
    if (record && io) {
      io.to(record.workspaceId.toString()).emit('compliance:dnc_removed', { dncId });
    }
    return { success: true, message: 'Contact successfully unblocked from DNC' };
  }

  /**
   * Batch scrub an array of prospective leads
   * Takes [{ phone, email, ... }] and filters out blacklisted leads, returning safe leads & dropped count
   */
  async scrubBatch({ workspaceId, contacts = [] }) {
    const activeDnc = await DncRecord.find({ workspaceId, active: true }).lean();
    const dncPhones = new Set();
    const dncEmails = new Set();

    activeDnc.forEach((r) => {
      if (r.phone) dncPhones.add(this.normalizePhone(r.phone));
      if (r.email) dncEmails.add(r.email.toLowerCase().trim());
    });

    const safeContacts = [];
    const scrubbedContacts = [];

    contacts.forEach((c) => {
      const normPhone = this.normalizePhone(c.phone);
      const normEmail = (c.email || '').toLowerCase().trim();

      const isBlocked = (normPhone && dncPhones.has(normPhone)) || (normEmail && dncEmails.has(normEmail));

      if (isBlocked) {
        scrubbedContacts.push({
          ...c,
          scrubReason: 'Matches active Universal DNC blacklist entry',
        });
      } else {
        safeContacts.push(c);
      }
    });

    return {
      success: true,
      totalSubmitted: contacts.length,
      safeCount: safeContacts.length,
      scrubbedCount: scrubbedContacts.length,
      safeContacts,
      scrubbedContacts,
    };
  }

  /**
   * Sensitive Recipient Guard:
   * Blocks outreach to minors (<18), medical/PHI patients, or explicitly protected regulatory holds.
   */
  static checkSensitiveRecipient(lead) {
    if (!lead) return { blocked: false };

    const tags = Array.isArray(lead.tags) ? lead.tags.map((t) => String(t).toUpperCase()) : [];
    const badges = Array.isArray(lead.dataQualityBadges) ? lead.dataQualityBadges.map((b) => String(b).toUpperCase()) : [];
    const combinedFlags = new Set([...tags, ...badges]);

    const age = Number(lead.age ?? lead.metadata?.age);
    const isUnderAge = !Number.isNaN(age) && age > 0 && age < 18;
    const isMinorFlag = Boolean(lead.isMinor || lead.metadata?.isMinor);
    const sensitiveText = `${lead.title || ''} ${lead.notes || ''} ${lead.company || ''}`;

    if (
      isUnderAge ||
      isMinorFlag ||
      combinedFlags.has('MINOR') ||
      combinedFlags.has('CHILD') ||
      combinedFlags.has('UNDER_18') ||
      /\b(?:minor|juvenile|under[\s-]?18|school[\s-]?child)\b/i.test(sensitiveText)
    ) {
      return {
        blocked: true,
        code: 'SENSITIVE_RECIPIENT_BLOCKED',
        category: 'MINOR',
        reason: 'Recipient identified as minor / under-18 under DPDP Act 2023 child protection guard.',
      };
    }

    if (
      Boolean(lead.isSensitiveRecipient || lead.metadata?.isSensitiveRecipient) ||
      combinedFlags.has('SENSITIVE_RECIPIENT') ||
      combinedFlags.has('MEDICAL_SENSITIVE') ||
      combinedFlags.has('HEALTHCARE_PATIENT') ||
      combinedFlags.has('PROTECTED') ||
      combinedFlags.has('REGULATORY_HOLD')
    ) {
      return {
        blocked: true,
        code: 'SENSITIVE_RECIPIENT_BLOCKED',
        category: 'PROTECTED_SENSITIVE',
        reason: 'Recipient flagged as sensitive/protected category (medical/PHI or regulatory hold).',
      };
    }

    return { blocked: false };
  }

  /**
   * India DPDP Act 2023 + TRAI DLT Consent Provenance Validator
   * Separates MARKETING (explicit opt-in required) from UTILITY / TRANSACTIONAL (quotes, invoices, confirmations)
   */
  static validateConsent({ lead, category = 'UTILITY' }) {
    if (!lead) return { allowed: true, reason: 'NO_LEAD_RECORD' };
    const cat = (category || 'UTILITY').toUpperCase();

    const sensitiveCheck = DNCComplianceService.checkSensitiveRecipient(lead);
    if (sensitiveCheck.blocked) {
      return {
        allowed: false,
        code: sensitiveCheck.code,
        reason: sensitiveCheck.code,
        details: sensitiveCheck.reason,
      };
    }

    // Opted-out / DNC leads are permanently barred from marketing & outbound
    if (lead.dnc || lead.optedOut || lead.dncStatus === 'BLACKLISTED' || lead.dncStatus === 'DNC_BLOCKED') {
      return {
        allowed: false,
        code: 'LEAD_OPTED_OUT_OR_DNC',
        reason: 'LEAD_OPTED_OUT_OR_DNC',
        details: 'Contact has exercised opt-out right under DPDP Act 2023 / TRAI DLT.',
      };
    }

    if (cat === 'MARKETING') {
      const hasMarketingConsent = Boolean(lead.consent?.marketingOptIn);
      if (!hasMarketingConsent) {
        return {
          allowed: false,
          code: 'NO_MARKETING_CONSENT',
          reason: 'NO_MARKETING_CONSENT',
          details: 'DPDP 2023 & TRAI DLT require explicit prior consent for promotional marketing messages.',
        };
      }
      return { allowed: true, category: 'MARKETING', provenance: lead.consent?.marketingSource || 'DIRECT_OPT_IN' };
    }

    if (cat === 'UTILITY' || cat === 'AUTHENTICATION' || cat === 'TRANSACTIONAL') {
      const utilityAllowed = lead.consent?.utilityOptIn !== false;
      return {
        allowed: utilityAllowed,
        code: utilityAllowed ? 'TRANSACTIONAL_UTILITY_PERMITTED' : 'UTILITY_EXPLICITLY_REVOKED',
        category: cat,
        reason: utilityAllowed ? 'TRANSACTIONAL_UTILITY_PERMITTED' : 'UTILITY_EXPLICITLY_REVOKED',
      };
    }

    return { allowed: true, category: cat };
  }

  validateConsent(params) {
    return DNCComplianceService.validateConsent(params);
  }

  /**
   * Append immutable consent / suppression event into ConsentLedger and sync Lead.consent
   */
  async recordConsentEvent({
    workspaceId,
    leadId = null,
    contactPhone = '',
    contactEmail = '',
    channel = 'ALL',
    category = 'MARKETING',
    status = 'GRANTED',
    source = 'API',
    evidence = {},
    recordedBy = 'SYSTEM',
  }) {
    if (!workspaceId) throw new Error('workspaceId is required for ConsentLedger');

    const normPhone = this.normalizePhone(contactPhone);
    const normEmail = (contactEmail || '').toLowerCase().trim();

    const entry = await ConsentLedger.create({
      workspaceId,
      leadId: leadId || null,
      contactPhone: normPhone,
      contactEmail: normEmail,
      channel,
      category,
      status,
      source,
      evidence,
      recordedBy,
      recordedAt: new Date(),
    });

    if (leadId) {
      const update = {};
      if (category === 'MARKETING') {
        if (status === 'GRANTED') {
          update['consent.marketingOptIn'] = true;
          update['consent.marketingOptInAt'] = new Date();
          update['consent.marketingSource'] = source;
          if (evidence?.dltTemplateId) update['consent.dltTemplateId'] = evidence.dltTemplateId;
          update.optedOut = false;
        } else if (status === 'REVOKED') {
          update['consent.marketingOptIn'] = false;
          update['consent.optedOutAt'] = new Date();
          update['consent.optOutChannel'] = channel;
          update.optedOut = true;
        }
      } else if (category === 'OPT_OUT' && status === 'REVOKED') {
        update['consent.marketingOptIn'] = false;
        update['consent.utilityOptIn'] = false;
        update['consent.optedOutAt'] = new Date();
        update['consent.optOutChannel'] = channel;
        update.optedOut = true;
        update.dncStatus = 'DNC_BLOCKED';
      }
      if (Object.keys(update).length > 0) {
        await Lead.updateOne({ _id: leadId, workspaceId }, { $set: update }).catch(() => {});
      }
    }

    if (status === 'REVOKED' && category === 'OPT_OUT' && (normPhone || normEmail)) {
      await this.registerOptOut({
        workspaceId,
        phone: normPhone,
        email: normEmail,
        reason: evidence?.note || 'Consent revoked via DPDP provenance ledger',
        channel: ['SMS', 'WHATSAPP', 'EMAIL', 'VOICE'].includes(channel) ? channel : 'MANUAL',
        leadId,
      }).catch(() => {});
    }

    return entry;
  }

  /**
   * Combined outbound compliance gate (Sensitive Recipient + DNC + DPDP Consent Category)
   * Records immutable ConsentLedger entry whenever blocked.
   */
  async evaluateOutboundCompliance({ workspaceId, lead, channel = 'WHATSAPP', category = 'UTILITY' }) {
    if (!lead) return { allowed: true, reason: 'NO_LEAD_RECORD' };

    const consentRes = DNCComplianceService.validateConsent({ lead, category });
    if (!consentRes.allowed) {
      await ConsentLedger.create({
        workspaceId,
        leadId: lead._id || null,
        contactPhone: this.normalizePhone(lead.phone),
        contactEmail: (lead.email || '').toLowerCase().trim(),
        channel,
        category: consentRes.code === 'SENSITIVE_RECIPIENT_BLOCKED' ? 'SENSITIVE_BLOCK' : (category === 'MARKETING' ? 'MARKETING' : 'OPT_OUT'),
        status: 'BLOCKED',
        source: consentRes.code === 'SENSITIVE_RECIPIENT_BLOCKED' ? 'SENSITIVE_GUARD' : (consentRes.code === 'NO_MARKETING_CONSENT' ? 'MARKETING_GATE' : 'DNC_SCRUB'),
        evidence: { note: consentRes.details || consentRes.reason },
        recordedBy: 'COMPLIANCE_GATE',
      }).catch(() => {});
      return consentRes;
    }

    const dncCheck = await this.isBlacklisted({
      workspaceId,
      phone: lead.phone,
      email: lead.email,
    });
    if (dncCheck.blacklisted) {
      await ConsentLedger.create({
        workspaceId,
        leadId: lead._id || null,
        contactPhone: this.normalizePhone(lead.phone),
        contactEmail: (lead.email || '').toLowerCase().trim(),
        channel,
        category: 'OPT_OUT',
        status: 'BLOCKED',
        source: 'DNC_SCRUB',
        evidence: { note: dncCheck.reason || 'Universal DNC Match' },
        recordedBy: 'COMPLIANCE_GATE',
      }).catch(() => {});
      return {
        allowed: false,
        code: 'BLOCKED_DNC',
        reason: 'BLOCKED_DNC',
        details: dncCheck.reason,
      };
    }

    return { allowed: true, reason: consentRes.reason, provenance: consentRes.provenance || null };
  }
}

export const dncComplianceService = new DNCComplianceService();
export { DNCComplianceService };
