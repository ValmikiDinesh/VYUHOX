/**
 * src/cron/playbookSchedulerCron.js
 * 
 * WP-07: Autonomous Revenue Playbook Background Scheduler
 * Runs lightweight idempotent sweeps for:
 * - Day 2/5/10 quote follow-ups with active payment links
 * - 30/60/90 day dormant customer re-engagements
 * 
 * Cleanly disabled in NODE_ENV === 'test'.
 */

import { Workspace } from '../models/Workspace.js';
import { AutonomousPlaybookEngine } from '../services/playbooks/AutonomousPlaybookEngine.js';

let intervalHandle = null;
let initialTimeoutHandle = null;

export function initPlaybookSchedulerCron() {
  if (process.env.NODE_ENV === 'test') {
    return;
  }
  stopPlaybookSchedulerCron();

  // Run initial sweep after 30 seconds, then every 5 minutes
  initialTimeoutHandle = setTimeout(async () => {
    await runPlaybookSweeps();
  }, 30000);
  if (typeof initialTimeoutHandle.unref === 'function') initialTimeoutHandle.unref();

  intervalHandle = setInterval(async () => {
    await runPlaybookSweeps();
  }, 5 * 60 * 1000);
  if (typeof intervalHandle.unref === 'function') intervalHandle.unref();

  console.log('[CRON] Autonomous Revenue Playbook Scheduler initialized (5m interval).');
}

export async function runPlaybookSweeps() {
  try {
    const workspaces = await Workspace.find({}).select('_id').lean();
    for (const ws of workspaces) {
      try {
        await Promise.all([
          AutonomousPlaybookEngine.processDueQuoteFollowUps(ws._id),
          AutonomousPlaybookEngine.processCustomerReEngagement(ws._id),
        ]);
      } catch (wsErr) {
        // Individual workspace failure must not block the loop
      }
    }
  } catch (err) {
    console.error('[CRON] Playbook sweep tick error:', err.message);
  }
}

export function stopPlaybookSchedulerCron() {
  if (initialTimeoutHandle) {
    clearTimeout(initialTimeoutHandle);
    initialTimeoutHandle = null;
  }
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

export default {
  initPlaybookSchedulerCron,
  runPlaybookSweeps,
  stopPlaybookSchedulerCron,
};
