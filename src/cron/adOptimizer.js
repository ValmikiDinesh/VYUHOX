/**
 * adOptimizer.js
 * 24/7 Autonomous Budget & Creative Optimizer Cron
 * Evaluates performance telemetry against quantitative algorithmic trading rules:
 * 1. 🛑 KILL RULE: If Spend > 2 * Target CPA with 0 conversions -> Pauses campaign
 * 2. 🚀 SCALE RULE: If ROAS > 3.0x with > 5 conversions -> Increases budget by +15%
 * 3. 🔄 FATIGUE RULE: If CTR < 1.0% -> Flags creative fatigued and swaps in fresh AI copy variant
 */

import { AdCampaign } from '../models/AdCampaign.js';
import { AdCreative } from '../models/AdCreative.js';
import { AdOptimizationLog } from '../models/AdOptimizationLog.js';
import { Workspace } from '../models/Workspace.js';
import { AdSelfHealingService } from '../services/ads/AdSelfHealingService.js';

let cronInterval = null;

export class AdOptimizerEngine {
  /**
   * Executes a full autonomous optimization pass across all active campaigns for a workspace
   */
  static async runOptimizationCycle(workspaceId = null, io = null) {
    const filter = workspaceId ? { workspaceId } : {};
    const campaigns = await AdCampaign.find(filter);

    const actionsApplied = [];

    for (const campaign of campaigns) {
      try {
      const { _id, campaignName, dailyBudget, status, targetCpa = 35, metrics = {} } = campaign;
      const ws = await Workspace.findById(campaign.workspaceId).select('currency billingRegion').lean().catch(() => null);
      const currSym = (ws?.currency === 'INR' || ws?.billingRegion === 'IN') ? '₹' : '$';
      const spend = metrics.spend || campaign.totalSpend || 0;
      const conversions = metrics.conversions || 0;
      const roas = metrics.roas || 0;
      const ctr = metrics.ctr || 0;
      const impressions = Number(metrics.impressions ?? 0);
      const clicks = Number(metrics.clicks ?? 0);
      const hoursSinceLastOpt = campaign.lastOptimizedAt
        ? (Date.now() - new Date(campaign.lastOptimizedAt).getTime()) / (1000 * 60 * 60)
        : Infinity;

      // Minimum statistical quality & 12h cooldown gates prevent noise-driven kills/scales
      const hasKillSample = (metrics.impressions === undefined && metrics.clicks === undefined) || (impressions >= 300 || clicks >= 15);
      const hasScaleSample = spend >= Math.max(Number(dailyBudget) || 0, 1) && hoursSinceLastOpt >= 12;

      // -------------------------------------------------------------
      // 1. 🛑 KILL RULE
      // If Spend > 2 * Target CPA with 0 conversions + statistical sample -> Pause Campaign
      // -------------------------------------------------------------
      if (status === 'ACTIVE' && spend > targetCpa * 2 && conversions === 0 && hasKillSample) {
        campaign.status = 'PAUSED';
        campaign.lastOptimizedAt = new Date();
        await campaign.save();

        const logEntry = await AdOptimizationLog.create({
          workspaceId: campaign.workspaceId,
          campaignId: _id,
          ruleTriggered: 'KILL_UNDERPERFORMER',
          actionTaken: `Automatically paused campaign "${campaignName}"`,
          previousValue: 'ACTIVE',
          newValue: 'PAUSED',
          rationale: `Ad spend (${currSym}${spend}) exceeded 2x target CPA (${currSym}${targetCpa * 2}) with zero verified conversions. Capital preserved.`,
          timestamp: new Date(),
        });

        actionsApplied.push(logEntry);

        if (io) {
          io.to(campaign.workspaceId.toString()).emit('ad:optimization_applied', {
            rule: 'KILL_UNDERPERFORMER',
            campaignId: _id,
            log: logEntry,
            message: `🛑 AI Optimizer killed underperformer: "${campaignName}" (Spend ${currSym}${spend} > 2x Target CPA).`,
          });
          io.to(campaign.workspaceId.toString()).emit('ad:campaign_updated', { campaign });
        }
        continue;
      }

      // -------------------------------------------------------------
      // 2. 🚀 SCALE RULE
      // If ROAS > 3.0x with >= 5 conversions + spend >= dailyBudget + 12h cooldown -> +15%
      // -------------------------------------------------------------
      if (status === 'ACTIVE' && roas >= 3.0 && conversions >= 5 && hasScaleSample) {
        const oldBudget = dailyBudget;
        const maxBudgetCap = currSym === '₹' ? 200000 : 2500;
        const scaledBudget = Math.min(Math.round(oldBudget * 1.15), maxBudgetCap);

        if (scaledBudget > oldBudget) {
          campaign.dailyBudget = scaledBudget;
          campaign.lastOptimizedAt = new Date();
          await campaign.save();

          const logEntry = await AdOptimizationLog.create({
            workspaceId: campaign.workspaceId,
            campaignId: _id,
            ruleTriggered: 'SCALE_WINNER',
            actionTaken: `Scaled daily budget from ${currSym}${oldBudget} to ${currSym}${scaledBudget} (+15%)`,
            previousValue: `${currSym}${oldBudget}/day`,
            newValue: `${currSym}${scaledBudget}/day`,
            rationale: `High-conviction performance detected: ROAS at ${roas}x with ${conversions} conversions. Capital aggressively scaled.`,
            timestamp: new Date(),
          });

          actionsApplied.push(logEntry);

          if (io) {
            io.to(campaign.workspaceId.toString()).emit('ad:optimization_applied', {
              rule: 'SCALE_WINNER',
              campaignId: _id,
              log: logEntry,
              message: `🚀 Scaled winner: "${campaignName}" daily budget +15% (${currSym}${oldBudget} ➔ ${currSym}${scaledBudget}) with ${roas}x ROAS.`,
            });
            io.to(campaign.workspaceId.toString()).emit('ad:campaign_updated', { campaign });
          }
        }
      }

      // -------------------------------------------------------------
      // 3. 🔄 FATIGUE RULE
      // If CTR < 1.0% -> Flag creative fatigued and regenerate via AdSelfHealingService
      // -------------------------------------------------------------
      if (status === 'ACTIVE' && ctr < 1.0 && metrics.impressions > 500) {
        const creatives = await AdCreative.find({ campaignId: _id });
        const targetCr = creatives.find((cr) => !cr.isFatigued);
        let healedResult = null;

        if (targetCr) {
          targetCr.isFatigued = true;
          await targetCr.save();
          healedResult = await AdSelfHealingService.regenerateFatiguedCreative({
            creativeId: targetCr._id,
            workspaceId: campaign.workspaceId,
            io,
          }).catch(() => null);
        }

        campaign.lastOptimizedAt = new Date();
        await campaign.save();

        const logEntry = await AdOptimizationLog.create({
          workspaceId: campaign.workspaceId,
          campaignId: _id,
          ruleTriggered: 'SWAP_FATIGUED_CREATIVE',
          actionTaken: healedResult?.healedHeadline
            ? `AI regenerated fatigued ad creative for "${campaignName}": "${healedResult.healedHeadline}"`
            : `Flagged fatigued creative on "${campaignName}" for refresh`,
          previousValue: `CTR: ${ctr}% (Fatigued)`,
          newValue: healedResult?.healedHeadline ? `Fresh AI Copy (${healedResult.healedHeadline})` : 'Fatigue Flagged',
          rationale: `Creative fatigue detected (CTR ${ctr}% < 1.0% over ${metrics.impressions} impressions). Invoked AdSelfHealingService.`,
          timestamp: new Date(),
        });

        actionsApplied.push(logEntry);

        if (io) {
          io.to(campaign.workspaceId.toString()).emit('ad:optimization_applied', {
            rule: 'SWAP_FATIGUED_CREATIVE',
            campaignId: _id,
            log: logEntry,
            message: `🔄 Refreshed fatigued creative for "${campaignName}".`,
          });
          io.to(campaign.workspaceId.toString()).emit('ad:campaign_updated', { campaign });
        }
      }
      } catch (campaignErr) {
        console.error(`[AdOptimizer] Failed optimizing campaign ${campaign?._id}:`, campaignErr.message);
      }
    }

    return {
      success: true,
      optimizationsCount: actionsApplied.length,
      actions: actionsApplied,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Initializes the background recurring cron schedule
 */
let initialTimeout = null;

export const initAdOptimizerCron = (io = null) => {
  if (process.env.NODE_ENV === 'test') return;
  stopAdOptimizerCron();

  console.log('[AdOptimizer] 24/7 Autonomous Paid Ads Budget Optimizer online (Interval: 10m)');

  // Run initial pass after 15 seconds
  initialTimeout = setTimeout(async () => {
    try {
      await AdOptimizerEngine.runOptimizationCycle(null, io);
    } catch (err) {
      console.error('[AdOptimizer] Initial pass error:', err.message);
    }
  }, 15000);
  if (typeof initialTimeout.unref === 'function') initialTimeout.unref();

  // Recurring check every 10 minutes
  cronInterval = setInterval(async () => {
    try {
      await AdOptimizerEngine.runOptimizationCycle(null, io);
    } catch (err) {
      console.error('[AdOptimizer] Recurring pass error:', err.message);
    }
  }, 10 * 60 * 1000);
  if (typeof cronInterval.unref === 'function') cronInterval.unref();
};

export const stopAdOptimizerCron = () => {
  if (initialTimeout) {
    clearTimeout(initialTimeout);
    initialTimeout = null;
  }
  if (cronInterval) {
    clearInterval(cronInterval);
    cronInterval = null;
  }
};

export default AdOptimizerEngine;
