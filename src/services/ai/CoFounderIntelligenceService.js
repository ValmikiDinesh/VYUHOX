/**
 * CoFounderIntelligenceService.js
 * 
 * Auto-Training & Self-Upgrading Elite Human Co-Founder Brain & Autonomous Playbook Strategist
 * 
 * Capabilities:
 * 1. ensureBusinessDossier: Auto-trains a Living Business Dossier with PhD / top-MNC executive rigor
 *    and evaluates tailored autonomous revenue playbooks for the client's business.
 * 2. upgradeBusinessKnowledge: Asynchronously extracts and compounds new founder facts, strategic decisions,
 *    and open priorities into permanent memory.
 * 3. buildCoFounderContextPrompt: Compiles the Living Dossier + Memory + Playbooks + Live Telemetry into
 *    a dense, bounded prompt for Sanjaya turns.
 */

import { BusinessBrain } from '../../models/BusinessBrain.js';
import { Workspace } from '../../models/Workspace.js';
import { Wallet } from '../../models/Wallet.js';
import { UniversalBusinessContext } from './UniversalBusinessContext.js';
import { LlmGatewayService } from './LlmGatewayService.js';
import { CurrencyExchangeService } from '../billing/CurrencyExchangeService.js';

export class CoFounderIntelligenceService {
  /**
   * 6 Core Autonomous Revenue Playbook Archetypes + Bridge
   */
  static CORE_PLAYBOOK_ARCHETYPES = [
    {
      playbookKey: 'speed_to_lead_60s',
      title: 'Speed-to-Lead Under 60 Seconds',
      defaultChannel: 'PHONE',
      defaultTrigger: 'Inbound lead form or ad submission',
    },
    {
      playbookKey: 'missed_call_textback',
      title: 'Instant Missed-Call TextBack',
      defaultChannel: 'SMS',
      defaultTrigger: 'Unanswered inbound telephone call',
    },
    {
      playbookKey: 'estimate_quote_followup',
      title: 'Automated Estimate & Proposal Follow-Up',
      defaultChannel: 'WHATSAPP',
      defaultTrigger: 'Quote generated or proposal delivered without deposit',
    },
    {
      playbookKey: 'customer_reengagement_30_60_90',
      title: '30-60-90 Day Dormant Client Reactivation',
      defaultChannel: 'EMAIL',
      defaultTrigger: 'Lapsed customer with zero transaction in 60+ days',
    },
    {
      playbookKey: 'review_automation_seo',
      title: 'Post-Delivery 5-Star Review & SEO Booster',
      defaultChannel: 'SMS',
      defaultTrigger: 'Service marked completed or order fulfilled',
    },
    {
      playbookKey: 'inbound_voice_receptionist',
      title: 'Maya 24/7 Inbound Voice Qualification & Booking',
      defaultChannel: 'PHONE',
      defaultTrigger: 'Any incoming customer call',
    },
    {
      playbookKey: 'quotes_payment_links',
      title: 'Instant Quotes & One-Click Payment Links Bridge',
      defaultChannel: 'WHATSAPP',
      defaultTrigger: 'Buyer expresses pricing interest or verbal agreement',
    },
  ];

  /**
   * Ensures the Living Business Dossier & Recommended Playbooks are trained.
   * Auto-trains on first interaction or when forceRefresh is requested.
   */
  static async ensureBusinessDossier(workspaceId, { forceRefresh = false } = {}) {
    if (!workspaceId) return null;

    let brain = await BusinessBrain.findOne({ workspaceId });

    if (!forceRefresh && brain?.cofounderDossier?.trainedAt && brain.recommendedPlaybooks?.length > 0) {
      return {
        cofounderDossier: brain.cofounderDossier,
        recommendedPlaybooks: brain.recommendedPlaybooks,
        version: brain.cofounderDossier.version || 1,
      };
    }

    // Load full business intelligence
    const intel = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
    const wsName = intel.businessName || brain?.businessName || 'Our Enterprise';
    const category = intel.category || intel.industry || 'Commercial Enterprise';
    const description = intel.whatTheySell || intel.valueProp || `${wsName} offers commercial solutions.`;
    const servicesList = (intel.services || []).slice(0, 10).join(', ') || 'Custom offerings';
    const targetAudienceText = Array.isArray(intel.targetPersonas) && intel.targetPersonas.length > 0
      ? intel.targetPersonas.join(', ')
      : 'Commercial clients';
    const valuePropText = intel.valueProp || 'High-ROI delivery';

    const trainingPrompt = `You are an elite Management Consultant and Chief Strategy Officer with PhD-level business school rigor and top-MNC Fortune 500 operating experience.
Analyze this enterprise:
- Business Name: ${wsName}
- Industry & Category: ${category}
- Business Model Description: ${description}
- Core Products / Services: ${servicesList}
- Target ICP: ${targetAudienceText}
- Primary Value Proposition: ${valuePropText}

TASK 1: Build the "Living Business Dossier" with deep analytical precision.
TASK 2: Evaluate the 7 Autonomous Revenue Playbooks specifically for ${wsName} and rank them by projected conversion lift (HIGH, MEDIUM, LOW).

Output STRICTLY valid JSON with this exact schema:
{
  "cofounderDossier": {
    "businessModel": "Concise 1-2 sentence breakdown of revenue generation mechanism",
    "valueProposition": "Crisp statement of why clients buy from them instead of alternatives",
    "idealCustomerPsychology": "Core pain point, urgent trigger, and emotional driver of their best buyers",
    "unitEconomicsAssumptions": "Estimated transaction value, estimated gross margin profile, and customer lifetime value dynamics",
    "seasonalAndMarketDynamics": "Key market conditions, timing considerations, or seasonality factors",
    "competitiveMoat": "Primary unfair advantage, execution speed, proprietary expertise, or network effect",
    "topGrowthLevers": ["Growth Lever 1", "Growth Lever 2", "Growth Lever 3"],
    "funnelBottlenecks": ["Bottleneck 1", "Bottleneck 2"],
    "roadmap30_60_90": {
      "d30": "Immediate 30-day focus: pipeline activation and fast revenue capture",
      "d60": "60-day focus: automated scaling and conversion rate optimization",
      "d90": "90-day focus: market expansion and compounding retention"
    }
  },
  "recommendedPlaybooks": [
    {
      "playbookKey": "speed_to_lead_60s | missed_call_textback | estimate_quote_followup | customer_reengagement_30_60_90 | review_automation_seo | inbound_voice_receptionist | quotes_payment_links",
      "title": "Playbook Title",
      "priority": "HIGH | MEDIUM | LOW",
      "whyItFitsThisBusiness": "Exact rationale why this playbook drives outsized revenue for this specific business",
      "primaryChannel": "PHONE | SMS | WHATSAPP | EMAIL | OMNICHANNEL",
      "triggerSummary": "When this autonomous sequence fires",
      "enabled": false
    }
  ]
}`;

    try {
      const llmResult = await LlmGatewayService.execute({
        workspaceId,
        module: 'onboardingStrategy',
        tier: 'deep',
        prompt: trainingPrompt,
        systemInstruction: 'You are an elite AI Co-Founder and Corporate Strategist. Output strictly valid JSON.',
        jsonResponse: true,
        temperature: 0.2,
        timeoutMs: 35000,
      });

      const parsed = llmResult?.parsedJson;
      if (parsed && parsed.cofounderDossier) {
        const nextVersion = (brain?.cofounderDossier?.version || 0) + 1;
        const dossierPayload = {
          ...parsed.cofounderDossier,
          trainedAt: new Date(),
          version: nextVersion,
        };

        const playbooksPayload = Array.isArray(parsed.recommendedPlaybooks) && parsed.recommendedPlaybooks.length > 0
          ? parsed.recommendedPlaybooks
          : this.getDefaultPlaybookRecommendations(wsName, category);

        if (!brain) {
          brain = new BusinessBrain({
            workspaceId,
            businessName: wsName,
            cofounderDossier: dossierPayload,
            recommendedPlaybooks: playbooksPayload,
            cofounderMemory: {
              founderStyle: 'analytical',
              preferredLanguageStyle: 'ENGLISH',
              learnedBusinessFacts: [`Operating as ${category}`, `Core focus: ${dossierPayload.valueProposition || wsName}`],
              openPriorities: dossierPayload.topGrowthLevers || [],
              conversationCount: 1,
              lastUpgradedAt: new Date(),
            },
          });
        } else {
          brain.cofounderDossier = dossierPayload;
          brain.recommendedPlaybooks = playbooksPayload;
          if (!brain.cofounderMemory) {
            brain.cofounderMemory = {
              founderStyle: 'analytical',
              preferredLanguageStyle: 'ENGLISH',
              learnedBusinessFacts: [`Operating as ${category}`],
              openPriorities: dossierPayload.topGrowthLevers || [],
              conversationCount: 1,
              lastUpgradedAt: new Date(),
            };
          }
        }

        brain.markModified('cofounderDossier');
        brain.markModified('recommendedPlaybooks');
        brain.markModified('cofounderMemory');
        await brain.save();

        return {
          cofounderDossier: brain.cofounderDossier,
          recommendedPlaybooks: brain.recommendedPlaybooks,
          version: nextVersion,
        };
      }
    } catch (llmErr) {
      console.warn('[CoFounderIntelligenceService] LLM Dossier Training note:', llmErr.message);
    }

    // Deterministic synthesized fallback if LLM is disabled or unavailable
    return this.applyDeterministicDossierFallback(brain, workspaceId, wsName, category, description);
  }

  /**
   * Deterministic fallback ensuring the Living Business Dossier is ALWAYS populated.
   */
  static async applyDeterministicDossierFallback(existingBrain, workspaceId, wsName, category, description) {
    const nextVersion = (existingBrain?.cofounderDossier?.version || 0) + 1;
    const dossierPayload = {
      businessModel: `${wsName} operates as a high-intent ${category} provider converting commercial inquiries into delivered solutions.`,
      valueProposition: `Bespoke, reliable, and high-velocity execution tailored specifically for clients in ${category}.`,
      idealCustomerPsychology: `Value-driven buyers requiring guaranteed turnaround, clear communication, and zero fulfillment friction.`,
      unitEconomicsAssumptions: `Direct commercial margin structure with high compounding lifetime customer value upon initial fulfillment.`,
      seasonalAndMarketDynamics: `Continuous market demand with surges driven by quarterly purchasing cycles and urgent direct outreach.`,
      competitiveMoat: `Sub-second responsiveness, autonomous pipeline follow-up, and end-to-end operational visibility.`,
      topGrowthLevers: [
        'Sub-60-second speed-to-lead response on inbound prospects',
        'Direct automated WhatsApp and SMS follow-ups on open quotes',
        'Targeted local and category-specific outbound acquisition',
      ],
      funnelBottlenecks: [
        'Manual lag in responding to new inquiries',
        'Dormant customer follow-up consistency',
      ],
      roadmap30_60_90: {
        d30: 'Activate instant speed-to-lead and WhatsApp quote follow-ups to plug leaky funnel.',
        d60: 'Deploy autonomous Maya voice outreach to qualify and book high-intent opportunities.',
        d90: 'Automate 5-star review collection and re-engagement to drive organic referral compounding.',
      },
      trainedAt: new Date(),
      version: nextVersion,
    };

    const playbooksPayload = this.getDefaultPlaybookRecommendations(wsName, category);

    let brain = existingBrain;
    if (!brain) {
      brain = new BusinessBrain({
        workspaceId,
        businessName: wsName,
        cofounderDossier: dossierPayload,
        recommendedPlaybooks: playbooksPayload,
        cofounderMemory: {
          founderStyle: 'analytical',
          preferredLanguageStyle: 'ENGLISH',
          learnedBusinessFacts: [`Operating as ${category}`],
          openPriorities: dossierPayload.topGrowthLevers,
          conversationCount: 1,
          lastUpgradedAt: new Date(),
        },
      });
    } else {
      brain.cofounderDossier = dossierPayload;
      brain.recommendedPlaybooks = playbooksPayload;
      if (!brain.cofounderMemory) {
        brain.cofounderMemory = {
          founderStyle: 'analytical',
          preferredLanguageStyle: 'ENGLISH',
          learnedBusinessFacts: [`Operating as ${category}`],
          openPriorities: dossierPayload.topGrowthLevers,
          conversationCount: 1,
          lastUpgradedAt: new Date(),
        };
      }
    }

    brain.markModified('cofounderDossier');
    brain.markModified('recommendedPlaybooks');
    brain.markModified('cofounderMemory');
    await brain.save();

    return {
      cofounderDossier: brain.cofounderDossier,
      recommendedPlaybooks: brain.recommendedPlaybooks,
      version: nextVersion,
    };
  }

  /**
   * Default high-ROI playbooks tailored to business
   */
  static getDefaultPlaybookRecommendations(wsName, category) {
    return [
      {
        playbookKey: 'speed_to_lead_60s',
        title: 'Speed-to-Lead Under 60 Seconds',
        priority: 'HIGH',
        whyItFitsThisBusiness: `Prospects in ${category} convert 7x higher when contacted within 60 seconds of initial intent.`,
        primaryChannel: 'PHONE',
        triggerSummary: 'Immediate dispatch on new inbound lead submission',
        enabled: true,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'estimate_quote_followup',
        title: 'Automated Quote & Proposal Follow-Up',
        priority: 'HIGH',
        whyItFitsThisBusiness: `Prevents pipeline stall by nudging decision makers via WhatsApp within 24 hours of receiving an estimate.`,
        primaryChannel: 'WHATSAPP',
        triggerSummary: 'Fires 4h, 24h, and 72h after quote delivery if unpaid',
        enabled: true,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'missed_call_textback',
        title: 'Instant Missed-Call TextBack',
        priority: 'HIGH',
        whyItFitsThisBusiness: `Immediately recovers lost calls by sending an interactive SMS/WhatsApp greeting with booking options.`,
        primaryChannel: 'SMS',
        triggerSummary: 'Fires instantly upon unanswered incoming phone call',
        enabled: true,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'review_automation_seo',
        title: 'Post-Delivery 5-Star Review Collector & Local SEO',
        priority: 'MEDIUM',
        whyItFitsThisBusiness: `Builds organic inbound moats by requesting verified customer reviews right after successful delivery.`,
        primaryChannel: 'SMS',
        triggerSummary: 'Fires 2 hours after service or product completion',
        enabled: false,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'customer_reengagement_30_60_90',
        title: '30-60-90 Day Dormant Reactivation',
        priority: 'MEDIUM',
        whyItFitsThisBusiness: `Re-engages past buyers of ${wsName} with personalized check-ins and seasonal special offers.`,
        primaryChannel: 'EMAIL',
        triggerSummary: 'Fires on clients with zero transaction in 45+ days',
        enabled: false,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'inbound_voice_receptionist',
        title: 'Maya 24/7 AI Receptionist & Qualification',
        priority: 'HIGH',
        whyItFitsThisBusiness: `Ensures ${wsName} never misses after-hours commercial inquiries or emergency client requests.`,
        primaryChannel: 'PHONE',
        triggerSummary: 'Answers every incoming telephony call',
        enabled: true,
        recommendedAt: new Date(),
      },
      {
        playbookKey: 'quotes_payment_links',
        title: 'Instant Quotes & One-Click Payment Links',
        priority: 'HIGH',
        whyItFitsThisBusiness: `Reduces checkout friction by generating instant Stripe/Razorpay links during live WhatsApp/SMS discussions.`,
        primaryChannel: 'WHATSAPP',
        triggerSummary: 'Dispatched when buyer asks for pricing or confirms order',
        enabled: true,
        recommendedAt: new Date(),
      },
    ];
  }

  /**
   * Asynchronously extracts new founder decisions, business facts, and priorities.
   * Runs fire-and-forget without blocking user response latency.
   */
  static async upgradeBusinessKnowledge(workspaceId, { userMessage, assistantReply, workspaceSnapshot } = {}) {
    if (!workspaceId || !userMessage) return;

    // Filter out very short or trivial chatter
    const cleanUser = String(userMessage).trim();
    if (cleanUser.length < 15 || /^(?:hi|hey|hello|ok|thanks|thank you|yes|no|cool|bye)\b/i.test(cleanUser)) {
      return;
    }

    try {
      const brain = await BusinessBrain.findOne({ workspaceId });
      if (!brain) return;

      const extractionPrompt = `Analyze this live dialogue turn between a Founder and their AI Co-Founder:
FOUNDER: "${cleanUser}"
CO-FOUNDER REPLY: "${String(assistantReply || '').slice(0, 400)}"

Did the founder reveal any NEW business facts, preferences, strategic decisions, or open priorities?
Output STRICTLY valid JSON:
{
  "newStrategicDecisions": [
    { "decision": "Exact decision made", "rationale": "Reason expressed" }
  ],
  "newFacts": ["Concise newly learned factual statement about the business, product, pricing, or target client"],
  "newPriorities": ["Top business goal or priority explicitly stated"]
}
If no new facts or decisions are revealed (e.g. routine question or casual query), return empty arrays.`;

      const llmResult = await LlmGatewayService.execute({
        workspaceId,
        module: 'sanjaya',
        tier: 'fast',
        prompt: extractionPrompt,
        systemInstruction: 'Extract genuine business facts and decisions accurately. Output strictly valid JSON.',
        jsonResponse: true,
        temperature: 0.1,
        timeoutMs: 12000,
      });

      const parsed = llmResult?.parsedJson;
      if (parsed) {
        if (!brain.cofounderMemory) {
          brain.cofounderMemory = {
            founderStyle: 'analytical',
            preferredLanguageStyle: 'ENGLISH',
            strategicDecisions: [],
            learnedBusinessFacts: [],
            openPriorities: [],
            conversationCount: 0,
            lastUpgradedAt: new Date(),
          };
        }

        let updated = false;

        // Merge new decisions
        if (Array.isArray(parsed.newStrategicDecisions) && parsed.newStrategicDecisions.length > 0) {
          for (const d of parsed.newStrategicDecisions) {
            if (d && d.decision && !brain.cofounderMemory.strategicDecisions.some(existing => existing.decision === d.decision)) {
              brain.cofounderMemory.strategicDecisions.push({
                decision: d.decision,
                rationale: d.rationale || '',
                recordedAt: new Date(),
              });
              updated = true;
            }
          }
        }

        // Merge new facts
        if (Array.isArray(parsed.newFacts) && parsed.newFacts.length > 0) {
          const wsDoc = workspaceSnapshot || await Workspace.findById(workspaceId).select('currency billingRegion').lean().catch(() => null);
          const isIndia = wsDoc?.currency === 'INR' || wsDoc?.billingRegion === 'IN' || wsDoc?.region === 'IN';
          const fxRate = isIndia ? (wsDoc?.exchangeRate || await CurrencyExchangeService.getUsdToInrRate().catch(() => 83.5)) : 1;
          for (const f of parsed.newFacts) {
            let cleanF = String(f).trim();
            // Never store dynamic telemetry like wallet balance as static memory fact
            if (/wallet balance/i.test(cleanF)) continue;
            if (isIndia) {
              cleanF = cleanF.replace(/\$([0-9,.]+)\s*(?:USD)?/gi, (match, num) => {
                const val = parseFloat(num.replace(/,/g, ''));
                const inr = Math.round(val * fxRate).toLocaleString('en-IN');
                return `₹${inr} INR`;
              }).replace(/\bUSD\b/gi, 'INR');
            }
            if (cleanF && !brain.cofounderMemory.learnedBusinessFacts.includes(cleanF)) {
              brain.cofounderMemory.learnedBusinessFacts.push(cleanF);
              updated = true;
            }
          }
        }

        // Merge new priorities
        if (Array.isArray(parsed.newPriorities) && parsed.newPriorities.length > 0) {
          for (const p of parsed.newPriorities) {
            const cleanP = String(p).trim();
            if (cleanP && !brain.cofounderMemory.openPriorities.includes(cleanP)) {
              brain.cofounderMemory.openPriorities.push(cleanP);
              updated = true;
            }
          }
        }

        brain.cofounderMemory.conversationCount = (brain.cofounderMemory.conversationCount || 0) + 1;
        brain.cofounderMemory.lastUpgradedAt = new Date();
        brain.markModified('cofounderMemory');
        await brain.save();
      }
    } catch (err) {
      // Non-blocking background error
      console.warn('[CoFounderIntelligenceService] Background memory upgrade note:', err.message);
    }
  }

  /**
   * Compiles the Living Business Dossier + Self-Upgrading Memory + Recommended Playbooks + Telemetry
   * into a bounded, dense context block for Sanjaya LLM prompts.
   */
  static async buildCoFounderContextPrompt(workspaceId, { skipBlockingTrain = false } = {}) {
    if (!workspaceId) return '';

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain?.cofounderDossier?.trainedAt && !skipBlockingTrain) {
      try {
        await this.ensureBusinessDossier(workspaceId);
        brain = await BusinessBrain.findOne({ workspaceId });
      } catch (e) {}
    } else if (!brain?.cofounderDossier?.trainedAt && skipBlockingTrain) {
      this.ensureBusinessDossier(workspaceId).catch(() => {});
    }

    const intel = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
    const [workspaceDoc, walletDoc] = await Promise.all([
      Workspace.findById(workspaceId).lean().catch(() => null),
      Wallet.findOne({ workspaceId }).lean().catch(() => null),
    ]);

    const wsName = intel.businessName || workspaceDoc?.name || 'Our Enterprise';
    const category = intel.category || workspaceDoc?.businessCategory || workspaceDoc?.industry || 'Commercial Enterprise';
    const dossier = brain?.cofounderDossier || {};
    const memory = brain?.cofounderMemory || {};
    const playbooks = Array.isArray(brain?.recommendedPlaybooks) ? brain.recommendedPlaybooks : [];

    const leadsCount = intel.telemetry?.totalLeads ?? 0;
    const verifiedCount = (intel.telemetry?.recentLeads || []).length;
    const unreadCount = intel.telemetry?.activeConversationsCount ?? 0;
    const activeAds = intel.telemetry?.activeCampaignAngles?.length ?? 0;

    const isIndia = intel.billingRegion === 'IN' || intel.currency === 'INR' ||
      workspaceDoc?.billingRegion === 'IN' || workspaceDoc?.currency === 'INR' || workspaceDoc?.region === 'IN';
    const fxRate = workspaceDoc?.exchangeRate || 85;
    const balanceUSD = walletDoc ? (walletDoc.balanceUSD || 0) : 0;
    const balanceINR = Math.round(balanceUSD * fxRate);
    const growthWalletText = isIndia
      ? `₹${balanceINR.toLocaleString('en-IN')} INR`
      : `$${balanceUSD.toFixed(2)} USD`;

    const currencyLawHeader = isIndia
      ? `=== STRICT WORKSPACE CURRENCY LAW ===
REGION: INDIA (IN)
NATIVE CURRENCY: INR (₹) ONLY via Razorpay
MANDATORY DIRECTIVE: All prices, budgets, wallet figures, ROI calculations, commercial offers, and financial proposals must be strictly quoted in Indian Rupees (₹/INR). NEVER quote or mention foreign denominations ($/USD) to this business.`
      : `=== STRICT WORKSPACE CURRENCY LAW ===
REGION: GLOBAL
NATIVE CURRENCY: USD ($) ONLY via Stripe
MANDATORY DIRECTIVE: All prices, budgets, wallet figures, ROI calculations, commercial offers, and financial proposals must be strictly quoted in US Dollars ($/USD). NEVER quote or mention Indian Rupees (₹/INR) to this business.`;

    const playbookSummary = playbooks
      .slice(0, 4)
      .map(p => `• [${p.priority}] ${p.title} (${p.primaryChannel}): ${p.whyItFitsThisBusiness}`)
      .join('\n');

    const levers = (dossier.topGrowthLevers || []).slice(0, 3).join(', ');
    const bottlenecks = (dossier.funnelBottlenecks || []).slice(0, 2).join(', ');

    const rawFacts = memory.learnedBusinessFacts || [];
    const sanitizedFacts = rawFacts
      .filter((f) => !/wallet balance/i.test(f)) // wallet balance is dynamic live telemetry, never stale memory fact
      .map((f) => {
        if (isIndia) {
          return f.replace(/\$([0-9,.]+)\s*(?:USD)?/gi, (match, num) => {
            const val = parseFloat(num.replace(/,/g, ''));
            const inr = Math.round(val * fxRate).toLocaleString('en-IN');
            return `₹${inr} INR`;
          }).replace(/\bUSD\b/gi, 'INR');
        }
        return f;
      });
    const facts = sanitizedFacts.slice(-3).join('; ');

    const bvp = brain?.brandVoiceAndProof;
    let bvpBlock = '';
    if (bvp && (bvp.toneStyle || bvp.bannedWords?.length || bvp.proofPoints?.length)) {
      const banned = (bvp.bannedWords || []).slice(0, 5).join(', ');
      const proof = (bvp.proofPoints || []).slice(0, 2).map((p) => `${p.title}: ${p.metricOrOutcome}`).join('; ');
      bvpBlock = `\nBRAND VOICE & PROOF RULES:
- Tone Style: ${bvp.toneStyle || 'Concise executive'}
${banned ? `- Banned Words: ${banned}` : ''}
${proof ? `- Verified Proof: ${proof}` : ''}`;
    }

    const contextBlock = `${currencyLawHeader}

ENTERPRISE LIVING BUSINESS DOSSIER & CO-FOUNDER MEMORY:
- Company: ${wsName} | Industry: ${category}
- Value Proposition: ${dossier.valueProposition || 'High-velocity bespoke commercial solutions'}
- Business Model & Unit Economics: ${dossier.businessModel || 'Direct sales'} | ${dossier.unitEconomicsAssumptions || 'High margin'}
- Ideal Customer Psychology: ${dossier.idealCustomerPsychology || 'High intent, needs fast execution'}
- Top Growth Levers: ${levers || 'Speed-to-lead, automated quote follow-ups'}
- Funnel Bottlenecks: ${bottlenecks || 'Manual outbound lag'}
${facts ? `- Learned Business Facts: ${facts}` : ''}
${bvpBlock}

RECOMMENDED AUTONOMOUS REVENUE PLAYBOOKS:
${playbookSummary || '• [HIGH] Speed-to-Lead Under 60s (PHONE): Instant contact on new inquiries\n• [HIGH] Automated Quote Follow-Up (WHATSAPP): Nudges open proposals'}

LIVE DATABASE TELEMETRY & WALLET:
- Total Leads in CRM: ${leadsCount} (${verifiedCount} verified)
- Growth Wallet: ${growthWalletText}
- Active Paid Campaigns: ${activeAds} | Unread Inbox Conversations: ${unreadCount}`;

    // Ensure strict bound to preserve LLM prompt budget
    return contextBlock.length > 2500 ? contextBlock.slice(0, 2450) + '\n[...Context Bounded...]' : contextBlock;
  }
}

export default CoFounderIntelligenceService;
