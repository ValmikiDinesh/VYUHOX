/**
 * src/services/governance/AutonomyGovernanceService.js
 * 
 * VYUHOX 5-Level Autonomy Governance & Financial Circuit Breaker Service
 * Enforces Master Handover Section 5 Autonomy Levels, Spend Caps, and Emergency Kill Switch:
 * 
 * Level 1: Observe & Advise (Strict read-only; no drafts, no spend, no mutations)
 * Level 2: Recommend & Stage (Default; internal draft artifacts allowed; paid actions require 1-click owner authorization)
 * Level 3: Bounded Autonomy (Auto-executes within single-action & daily spend caps)
 * Level 4: High Autonomy (Broad autonomous execution across agents within spend boundaries)
 * Level 5: Fully Autonomous within Boundaries (Never unlimited; spend caps strictly enforced)
 * 
 * Emergency Stop / Kill Switch: Instantly halts all mutating agent tools and blocks action authorization.
 */

import mongoose from 'mongoose';
import { Workspace } from '../../models/Workspace.js';
import { Wallet } from '../../models/Wallet.js';
import { User } from '../../models/User.js';
import { WalletLedger } from '../../models/WalletLedger.js';
import { AgentActivityLog } from '../../models/AgentActivityLog.js';
import { AuditLog } from '../../models/AuditLog.js';

export const AUTONOMY_LEVELS = {
  1: {
    level: 1,
    name: 'Observe & Advise',
    description: 'All AI agents operate strictly in read-only mode. Advise, analyze, and report only. No mutations or spend.',
    isMutatingAllowed: false,
    autoExecutePaid: false,
  },
  2: {
    level: 2,
    name: 'Recommend & Stage',
    description: 'Default setting. Agents create draft artifacts (content, copy, plans). Paid actions are staged for 1-click authorization.',
    isMutatingAllowed: true,
    autoExecutePaid: false,
  },
  3: {
    level: 3,
    name: 'Bounded Autonomy',
    description: 'Agents execute standard routines and staged drafts within conservative spend boundaries.',
    isMutatingAllowed: true,
    autoExecutePaid: true,
  },
  4: {
    level: 4,
    name: 'High Autonomy',
    description: 'Agents execute multi-channel campaigns, lead qualification, and outreach within spend caps.',
    isMutatingAllowed: true,
    autoExecutePaid: true,
  },
  5: {
    level: 5,
    name: 'Fully Autonomous within Boundaries',
    description: 'Complete multi-agent execution velocity. Single-action and daily spend caps remain strictly enforced.',
    isMutatingAllowed: true,
    autoExecutePaid: true,
  },
};

// Purely read-only advisory and reporting intents that are ALWAYS permitted
export const READ_ONLY_INTENTS = new Set([
  'STRATEGIC_ADVISORY_AND_COMPARISON',
  'CRM_ADS_TRACKING_AND_DEAL_COACHING',
  'PLATFORM_ONBOARDING_GUIDE',
  'EXPLAIN_PLATFORM_OR_ONBOARDING',
  'CHECK_STATS',
  'CEO_BRIEFING',
  'NAVIGATE_TAB',
  'GENERAL_ADVICE',
  'GOVERNANCE_CONTROL',
]);

// Database-mutating and paid action intents subject to governance limits
export const MUTATING_INTENTS = new Set([
  'CREATE_SOCIAL_POST',
  'CREATE_AD_CAMPAIGN',
  'AUDIT_AND_QUALIFY_LEADS',
  'DRAFT_LEAD_OUTREACH',
  'PREPARE_VOICE_SCRIPT',
  'EXECUTE_GROWTH_PLAN',
  'COMPLETE_ONBOARDING',
  'LEAD_DISCOVERY',
  'VOICE_CALL',
  'LAUNCH_VOICE_CALLS',
  'SEND_MESSAGES',
  'SWITCH_MODE',
  'TOPUP_WALLET',
]);

export class AutonomyGovernanceService {
  /**
   * Calculates total DEBIT spend for the workspace since midnight today (UTC/local)
   */
  static async getTodaySpendUSD(workspaceId) {
    if (!workspaceId) return 0;
    const wsObjectId = typeof workspaceId === 'string' ? new mongoose.Types.ObjectId(workspaceId) : workspaceId;

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    try {
      const result = await WalletLedger.aggregate([
        {
          $match: {
            workspaceId: wsObjectId,
            type: 'DEBIT',
            createdAt: { $gte: startOfDay },
          },
        },
        {
          $group: {
            _id: null,
            totalSpend: { $sum: '$amountUSD' },
          },
        },
      ]);

      return Number((result[0]?.totalSpend || 0).toFixed(2));
    } catch (err) {
      console.warn('[AutonomyGovernanceService] Error calculating today spend:', err.message);
      return 0;
    }
  }

  /**
   * Evaluates whether an action is permitted based on Emergency Stop, Autonomy Level, and Spend Caps
   */
  static async evaluateExecutionPermission({ workspace, intent, estimatedCostUSD = 0 }) {
    if (!workspace) {
      return {
        allowed: false,
        reason: 'WORKSPACE_REQUIRED',
        speechResponse: 'Commander, a valid workspace is required to evaluate execution governance.',
      };
    }

    const autonomyLevel = workspace.autonomyLevel || 2;
    const emergencyStop = Boolean(workspace.governance?.emergencyStop);
    const maxSingleActionUSD = Number(workspace.governance?.maxSingleActionUSD ?? 25);
    const maxDailySpendUSD = Number(workspace.governance?.maxDailySpendUSD ?? 100);

    // 1. Read-only advisory and reporting queries are ALWAYS permitted
    if (READ_ONLY_INTENTS.has(intent)) {
      return {
        allowed: true,
        reason: 'READ_ONLY_PERMITTED',
        autonomyLevel,
        emergencyStop,
      };
    }

    // 2. Emergency Kill Switch Active -> Halt ALL mutating actions
    if (emergencyStop) {
      return {
        allowed: false,
        reason: 'EMERGENCY_STOP_ACTIVE',
        speechResponse: 'Commander, the Emergency Stop Kill Switch is currently ACTIVE for this workspace. All autonomous agent execution and database mutations are frozen to protect your account. Issue "Resume all AI agents" or click below to resume operations.',
        recommendedActions: [
          { label: '▶️ Resume All AI Agents', command: 'Resume all AI agents' },
          { label: '🔍 Audit Account Blind Spots', command: 'Track my ads and CRM and tell me what we are missing' },
          { label: '📊 Check Revenue & Stats', command: 'Show my revenue and pipeline stats' },
        ],
      };
    }

    // 3. Autonomy Level 1: Observe & Advise -> Strict read-only mode
    if (autonomyLevel === 1) {
      return {
        allowed: false,
        reason: 'AUTONOMY_LEVEL_1_RESTRICTION',
        speechResponse: 'Commander, your workspace is currently set to Autonomy Level 1 (Observe & Advise). Under Level 1, all AI agents operate in read-only observation mode and cannot write drafts or execute mutations in your database. Upgrade to Level 2 (Recommend & Stage) to allow staging drafts and actions.',
        recommendedActions: [
          { label: '⚡ Upgrade to Level 2 (Recommend & Stage)', command: 'Set autonomy level to 2' },
          { label: '💡 Outbound vs Paid Ads', command: 'Give me suggestion which is best scrape leads or paid ads' },
          { label: '📋 Platform Architecture Guide', command: 'Explain how VYUHOX works and who the 6 agents are' },
        ],
      };
    }

    // 4. Financial Spending Cap Enforcement (Applies to all paid actions across Levels 2 through 5)
    if (estimatedCostUSD > 0) {
      // Check single-action cap
      if (estimatedCostUSD > maxSingleActionUSD) {
        return {
          allowed: false,
          reason: 'EXCEEDS_SINGLE_ACTION_LIMIT',
          speechResponse: `Commander, this directive requires $${estimatedCostUSD.toFixed(2)} USD, which exceeds your single-action spending cap of $${maxSingleActionUSD.toFixed(2)} USD. Direct execution is held under Marcus CFO governance. Please adjust your single-action limit or approve via authorization card.`,
          recommendedActions: [
            { label: '⚙️ Raise Single-Action Cap', command: `Set single action spend cap to ${Math.ceil(estimatedCostUSD * 1.5)}` },
            { label: '📊 Audit Account Telemetry', command: 'Track my ads and CRM and tell me what we are missing' },
          ],
        };
      }

      // Check daily cumulative spend cap
      const todaySpendUSD = await this.getTodaySpendUSD(workspace._id);
      if ((todaySpendUSD + estimatedCostUSD) > maxDailySpendUSD) {
        return {
          allowed: false,
          reason: 'EXCEEDS_DAILY_SPEND_LIMIT',
          speechResponse: `Commander, your workspace has spent $${todaySpendUSD.toFixed(2)} USD today. Adding $${estimatedCostUSD.toFixed(2)} USD would exceed your daily spending cap of $${maxDailySpendUSD.toFixed(2)} USD. Execution is held to protect your budget.`,
          recommendedActions: [
            { label: '⚙️ Increase Daily Spend Cap', command: `Set daily spend cap to ${Math.ceil((todaySpendUSD + estimatedCostUSD) * 1.3)}` },
            { label: '💰 Check Wallet & Ledger', command: 'Show my revenue and pipeline stats' },
          ],
        };
      }
    }

    // Permitted under governance
    return {
      allowed: true,
      autonomyLevel,
      emergencyStop,
      maxSingleActionUSD,
      maxDailySpendUSD,
    };
  }

  /**
   * Updates workspace autonomy and financial governance settings, logging to AuditLog and AgentActivityLog
   */
  static async updateGovernanceSettings({
    workspaceId,
    userId,
    autonomyLevel,
    emergencyStop,
    maxSingleActionUSD,
    maxDailySpendUSD,
  }) {
    if (!workspaceId) throw new Error('workspaceId is required');

    const ws = await Workspace.findById(workspaceId);
    if (!ws) throw new Error('Workspace not found');

    if (!ws.governance) {
      ws.governance = {
        emergencyStop: false,
        maxSingleActionUSD: 25,
        maxDailySpendUSD: 100,
      };
    }

    const previousLevel = ws.autonomyLevel || 2;
    const previousEmergencyStop = Boolean(ws.governance.emergencyStop);

    if (autonomyLevel !== undefined) {
      const lvl = parseInt(autonomyLevel, 10);
      if (lvl >= 1 && lvl <= 5) {
        ws.autonomyLevel = lvl;
      }
    }

    if (emergencyStop !== undefined) {
      ws.governance.emergencyStop = Boolean(emergencyStop);
    }

    if (maxSingleActionUSD !== undefined) {
      const singleCap = parseFloat(maxSingleActionUSD);
      if (!isNaN(singleCap) && singleCap >= 0) {
        ws.governance.maxSingleActionUSD = singleCap;
      }
    }

    if (maxDailySpendUSD !== undefined) {
      const dailyCap = parseFloat(maxDailySpendUSD);
      if (!isNaN(dailyCap) && dailyCap >= 0) {
        ws.governance.maxDailySpendUSD = dailyCap;
      }
    }

    ws.governance.updatedBy = userId || null;
    ws.governance.updatedAt = new Date();
    ws.markModified('governance');
    await ws.save();

    // Log to AuditLog for security and compliance
    const isKillSwitchToggled = emergencyStop !== undefined && Boolean(emergencyStop) !== previousEmergencyStop;
    try {
      let adminEmail = 'founder@vyuhox.com';
      let adminName = 'Workspace Owner';
      if (userId) {
        const u = await User.findById(userId).lean().catch(() => null);
        if (u) {
          adminEmail = u.email;
          adminName = u.name;
        }
      }

      await AuditLog.create({
        adminId: userId || null,
        adminEmail,
        adminName,
        actionType: isKillSwitchToggled ? 'CIRCUIT_BREAKER_TRIGGERED' : 'GOVERNANCE_UPDATED',
        targetWorkspaceId: ws._id,
        targetWorkspaceName: ws.name,
        details: isKillSwitchToggled
          ? `Emergency Kill Switch set to ${ws.governance.emergencyStop ? 'ACTIVE' : 'DEACTIVATED'} for ${ws.name}`
          : `Autonomy adjusted from Level ${previousLevel} to Level ${ws.autonomyLevel}. Caps: $${ws.governance.maxSingleActionUSD}/action, $${ws.governance.maxDailySpendUSD}/day.`,
        metadata: {
          autonomyLevel: ws.autonomyLevel,
          emergencyStop: ws.governance.emergencyStop,
          maxSingleActionUSD: ws.governance.maxSingleActionUSD,
          maxDailySpendUSD: ws.governance.maxDailySpendUSD,
        },
      });
    } catch (auditErr) {
      console.warn('[AutonomyGovernanceService] AuditLog Warning:', auditErr.message);
    }

    // Log to AgentActivityLog under CFO (Marcus Vance) oversight
    try {
      await AgentActivityLog.create({
        workspaceId: ws._id,
        agentRole: 'CFO',
        actionTitle: ws.governance.emergencyStop ? '🛑 Emergency Stop Engaged' : `Autonomy Governance Level ${ws.autonomyLevel} Active`,
        description: ws.governance.emergencyStop
          ? 'Emergency Stop engaged by founder. All autonomous agent execution frozen.'
          : `Marcus CFO calibrated unit governance to Level ${ws.autonomyLevel} (${AUTONOMY_LEVELS[ws.autonomyLevel]?.name}). Single cap: $${ws.governance.maxSingleActionUSD}, Daily cap: $${ws.governance.maxDailySpendUSD}.`,
        category: 'FINANCE',
        status: 'COMPLETED',
        metadata: {
          autonomyLevel: ws.autonomyLevel,
          emergencyStop: ws.governance.emergencyStop,
          maxSingleActionUSD: ws.governance.maxSingleActionUSD,
          maxDailySpendUSD: ws.governance.maxDailySpendUSD,
        },
      });
    } catch (actErr) {
      console.warn('[AutonomyGovernanceService] AgentActivityLog Warning:', actErr.message);
    }

    const todaySpendUSD = await this.getTodaySpendUSD(ws._id);

    return {
      autonomyLevel: ws.autonomyLevel,
      levelInfo: AUTONOMY_LEVELS[ws.autonomyLevel] || AUTONOMY_LEVELS[2],
      emergencyStop: ws.governance.emergencyStop,
      maxSingleActionUSD: ws.governance.maxSingleActionUSD,
      maxDailySpendUSD: ws.governance.maxDailySpendUSD,
      todaySpendUSD,
      updatedAt: ws.governance.updatedAt,
    };
  }

  /**
   * Retrieves complete governance overview for a workspace
   */
  static async getWorkspaceGovernance(workspaceId) {
    if (!workspaceId) return null;
    const ws = await Workspace.findById(workspaceId).lean();
    if (!ws) return null;

    const [todaySpendUSD, wallet] = await Promise.all([
      this.getTodaySpendUSD(ws._id),
      Wallet.findOne({ workspaceId: ws._id }).select('balanceUSD').lean(),
    ]);
    const autonomyLevel = ws.autonomyLevel || 2;
    const walletBalanceUSD = Number(wallet?.balanceUSD ?? 0);

    return {
      autonomyLevel,
      levelInfo: AUTONOMY_LEVELS[autonomyLevel] || AUTONOMY_LEVELS[2],
      emergencyStop: Boolean(ws.governance?.emergencyStop),
      maxSingleActionUSD: Number(ws.governance?.maxSingleActionUSD ?? 25),
      maxDailySpendUSD: Number(ws.governance?.maxDailySpendUSD ?? 100),
      todaySpendUSD,
      walletBalanceUSD,
      currency: ws.currency || (ws.billingRegion === 'IN' ? 'INR' : 'USD'),
      billingRegion: ws.billingRegion || (ws.currency === 'INR' ? 'IN' : 'GLOBAL'),
      updatedAt: ws.governance?.updatedAt || ws.updatedAt,
    };
  }
}

export default AutonomyGovernanceService;
