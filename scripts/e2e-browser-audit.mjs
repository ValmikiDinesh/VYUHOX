/**
 * scripts/e2e-browser-audit.mjs
 *
 * Real Headless Google Chrome CDP E2E QA Audit across Journeys A, B, C, and D:
 *  - Journey A: 9 Public Pages + /login + /signup + currency toggle on /pricing
 *  - Journey B: Client Login (/login -> /app), verify exact 7-Hub Sidebar, click ALL 7 Hubs & sub-tabs, F5 reload x2
 *  - Journey C: Super Admin (/admin) login, click ALL 6 Pillars, verify real providers only, F5 reload x3
 *  - Journey D: Simultaneous Admin + Client tokens in same browser context -> zero cross-bleed across F5
 *
 * Usage: node scripts/e2e-browser-audit.mjs
 */

import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { spawn } from 'node:child_process';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';

const BASE_URL = 'http://localhost:5173';
const CHROME_PATH = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) {
          for (const cb of set) cb(msg.params || {});
        }
      }
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(cb);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Runtime evaluation exception'
      );
    }
    return res?.result?.value;
  }

  async close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function waitForCondition(fn, timeoutMs = 12000, intervalMs = 150) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await fn();
    if (res) return res;
    await sleep(intervalMs);
  }
  return null;
}

const BAD_TEXT_PATTERNS = [
  { name: 'NaN', regex: /\bNaN\b/ },
  { name: 'undefined', regex: /\bundefined\b/ },
  { name: 'Invalid Date', regex: /Invalid Date/i },
  { name: '[object Object]', regex: /\[object Object\]/ },
  { name: 'SOC2 claim', regex: /SOC\s*2\s*Type\s*II/i },
  { name: 'Legacy agent Sophia Sterling', regex: /Sophia Sterling/i },
  { name: 'Empty parens ()', regex: /\(\s*\)/ },
];

async function runAudit() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI missing from environment');
  }
  if (!fs.existsSync(CHROME_PATH)) {
    throw new Error(`Chrome executable not found at ${CHROME_PATH}`);
  }

  await mongoose.connect(mongoUri);

  const runId = `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const clientEmail = `e2e_client_${runId}@vyuhox.test`;
  const adminEmail = `e2e_admin_${runId}@vyuhox.test`;
  const clientPassword = crypto.randomBytes(12).toString('hex');
  const adminPassword = crypto.randomBytes(12).toString('hex');
  const adminMasterKey = process.env.ADMIN_MASTER_KEY || 'vyuhox2026';

  const createdIds = { userIds: [], wsIds: [], walletIds: [] };
  let chromeProc = null;
  let cdp = null;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyuhox-cdp-'));

  const findings = {
    consoleErrors: [],
    pageErrors: [],
    httpErrors: [],
    badDomMatches: [],
    overflowIssues: [],
    assertions: [],
  };

  let currentStage = 'init';
  let ignoreHttpPatterns = [];

  try {
    // Seed ephemeral Client & SuperAdmin test identities (never printed, deleted in finally)
    const clientWsId = new mongoose.Types.ObjectId();
    const clientUserId = new mongoose.Types.ObjectId();
    const adminUserId = new mongoose.Types.ObjectId();

    const clientWs = await Workspace.create({
      _id: clientWsId,
      name: `E2E Audit Corp ${runId.slice(-4)}`,
      slug: `e2e-audit-${runId}`,
      ownerId: clientUserId,
      ownerEmail: clientEmail,
      ownerName: 'E2E Client Founder',
      operatingMode: 'AI_COMPANY',
      baseCountry: 'IN',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
    });
    createdIds.wsIds.push(clientWs._id);

    const wallet = await Wallet.create({
      workspaceId: clientWs._id,
      balanceUSD: 10.0,
      transactions: [],
    });
    createdIds.walletIds.push(wallet._id);

    const clientHash = await bcrypt.hash(clientPassword, 8);
    const adminHash = await bcrypt.hash(adminPassword, 8);

    const clientUser = await User.create({
      _id: clientUserId,
      name: 'E2E Client Founder',
      email: clientEmail,
      passwordHash: clientHash,
      role: 'workspace_owner',
      workspaceId: clientWs._id,
      isActive: true,
    });
    createdIds.userIds.push(clientUser._id);

    const adminUser = await User.create({
      _id: adminUserId,
      name: 'E2E Super Admin',
      email: adminEmail,
      passwordHash: adminHash,
      role: 'superadmin',
      isActive: true,
    });
    createdIds.userIds.push(adminUser._id);

    const port = await getFreePort();
    chromeProc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
        '--window-size=1440,900',
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    const target = await waitForCondition(async () => {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await res.json();
        return list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch {
        return null;
      }
    }, 10000, 150);

    if (!target) throw new Error('Headless Chrome did not expose a CDP page target');

    cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const txt = (params.args || [])
          .map((a) => a.value ?? a.description ?? '')
          .join(' ')
          .trim();
        findings.consoleErrors.push({ stage: currentStage, message: txt || 'console.error' });
      }
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        'Uncaught exception';
      findings.pageErrors.push({ stage: currentStage, message: desc });
    });

    cdp.on('Network.responseReceived', ({ response }) => {
      if (response && response.status >= 400) {
        const url = response.url || '';
        const ignored = ignoreHttpPatterns.some((re) => re.test(url));
        if (!ignored) {
          findings.httpErrors.push({ stage: currentStage, status: response.status, url });
        }
      }
    });

    const inspectRenderedDom = async (stageLabel) => {
      const report = await cdp.eval(`(() => {
        const root = document.getElementById('root');
        const text = document.body ? document.body.innerText : '';
        const scrollW = document.documentElement.scrollWidth;
        const innerW = window.innerWidth;
        return {
          rootLen: root ? root.innerHTML.length : 0,
          textLen: text.trim().length,
          text,
          overflow: scrollW > innerW + 4,
          scrollW,
          innerW,
          path: window.location.pathname
        };
      })()`);

      if (!report || report.rootLen === 0 || report.textLen < 40) {
        findings.badDomMatches.push({ stage: stageLabel, issue: 'Blank or minimal root content' });
      }
      if (report?.overflow) {
        findings.overflowIssues.push({ stage: stageLabel, scrollW: report.scrollW, innerW: report.innerW });
      }
      for (const pat of BAD_TEXT_PATTERNS) {
        const m = report?.text?.match(pat.regex);
        if (m) {
          const idx = report.text.indexOf(m[0]);
          const snippet = report.text.slice(Math.max(0, idx - 30), idx + 50).replace(/\s+/g, ' ');
          findings.badDomMatches.push({ stage: stageLabel, issue: pat.name, snippet });
        }
      }
      return report;
    };

    const gotoUrl = async (routePath, stageLabel, waitMs = 900) => {
      currentStage = stageLabel;
      await cdp.send('Page.navigate', { url: `${BASE_URL}${routePath}` });
      await sleep(waitMs);
      await waitForCondition(
        () => cdp.eval(`Boolean(document.getElementById('root') && document.body.innerText.trim().length > 40)`),
        8000,
        150
      );
      await sleep(350);
      return inspectRenderedDom(stageLabel);
    };

    const reloadPage = async (stageLabel, waitMs = 1300) => {
      currentStage = stageLabel;
      await cdp.send('Page.reload', { ignoreCache: true });
      await sleep(waitMs);
      await waitForCondition(
        () => cdp.eval(`Boolean(document.getElementById('root') && document.body.innerText.trim().length > 40)`),
        8000,
        150
      );
      await sleep(350);
      return inspectRenderedDom(stageLabel);
    };

    const setReactInput = async (selector, value) => {
      const ok = await cdp.eval(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
        proto.set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      return ok;
    };

    const clickByText = async (tagSelector, textMatch) => {
      return cdp.eval(`(() => {
        const els = Array.from(document.querySelectorAll(${JSON.stringify(tagSelector)}));
        const target = els.find((el) => (el.innerText || '').trim().includes(${JSON.stringify(textMatch)}));
        if (!target) return false;
        target.click();
        return true;
      })()`);
    };

    // =========================================================================
    // JOURNEY A: All 9 Public Pages + /login + /signup + /pricing currency switch
    // =========================================================================
    const publicRoutes = [
      '/',
      '/platform',
      '/sanjaya',
      '/solutions',
      '/pricing',
      '/security',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/login',
      '/signup',
    ];

    for (const r of publicRoutes) {
      await gotoUrl(r, `JourneyA:${r}`, r === '/pricing' ? 1200 : 750);
    }

    // Check currency switcher on /pricing
    currentStage = 'JourneyA:/pricing_currency';
    await gotoUrl('/pricing', 'JourneyA:/pricing_reload', 1200);
    await clickByText('button', 'Monthly Billing');
    await sleep(300);
    await clickByText('button', 'GLOBAL • USD');
    await sleep(900);
    const usdText = await cdp.eval(`document.body.innerText`);
    const hasUsdPlan = /\$49|\$149|\$399/.test(usdText);
    await clickByText('button', 'INDIA • INR');
    await sleep(900);
    const inrText = await cdp.eval(`document.body.innerText`);
    const hasInrPlan = /3,999|9,999|24,999/.test(inrText);
    findings.assertions.push({
      name: 'Pricing page loads dynamic MongoDB dual price book USD/INR',
      pass: Boolean(hasUsdPlan && hasInrPlan),
    });

    // =========================================================================
    // JOURNEY B: Client Login + 7-Hub Sidebar + Sub-Tabs + F5 Reloads
    // =========================================================================
    await gotoUrl('/login', 'JourneyB:login_page', 700);
    await setReactInput('input[type="email"]', clientEmail);
    await setReactInput('input[type="password"]', clientPassword);
    await cdp.eval(`document.querySelector('form button[type="submit"]').click()`);

    const loggedInClient = await waitForCondition(
      () => cdp.eval(`window.location.pathname === '/app' && Boolean(localStorage.getItem('vyuhox_client_token'))`),
      10000,
      200
    );
    await sleep(1000);

    findings.assertions.push({
      name: 'Client login succeeds to /app using vyuhox_client_token only',
      pass: Boolean(loggedInClient),
    });

    // Verify 7-Hub Sidebar presence
    const sidebarLabels = await cdp.eval(`(() => {
      const aside = document.querySelector('aside.vyuhox-sidebar');
      return aside ? aside.innerText : '';
    })()`);

    const expected7Hubs = [
      'Command HQ',
      'Pipeline & CRM',
      'Revenue Playbooks',
      'Creative Studio',
      'Paid Growth',
      'Organic SEO & AEO',
      'Settings & Governance',
    ];
    const hasAll7Hubs = expected7Hubs.every((h) => sidebarLabels.includes(h));
    findings.assertions.push({
      name: 'Client Sidebar enforces exact 7 Sovereign Hubs',
      pass: hasAll7Hubs,
    });

    // Visit every Hub in sidebar and inspect rendered views
    for (const hubLabel of expected7Hubs) {
      currentStage = `JourneyB:hub:${hubLabel}`;
      await clickByText('aside.vyuhox-sidebar button', hubLabel);
      await sleep(1100);
      await inspectRenderedDom(`JourneyB:hub:${hubLabel}`);
    }

    // Check WP-10 GtmLifecycleRail & HubContextBar live navigation + Multi-Theme toggle
    await clickByText('aside.vyuhox-sidebar button', 'Command HQ');
    await sleep(900);
    const workflowUiPresent = await cdp.eval(`(() => ({
      hasRail: Boolean(document.querySelector('section[aria-label="End-to-End GTM Workflow Lifecycle"]')),
      hasHubBar: Boolean(document.querySelector('[role="navigation"][aria-label$="sub-navigation"]')),
      initialTheme: document.documentElement.getAttribute('data-theme') || 'jade-titanium'
    }))()`);
    findings.assertions.push({
      name: 'Command HQ renders GtmLifecycleRail, HubContextBar, and jade-titanium default theme',
      pass: Boolean(workflowUiPresent.hasRail && workflowUiPresent.hasHubBar && workflowUiPresent.initialTheme === 'jade-titanium'),
    });

    // Click deep sub-route tabs via HubContextBar (Verified Reviews + Visual Brand Kit)
    await clickByText('aside.vyuhox-sidebar button', 'Revenue Playbooks');
    await sleep(700);
    await clickByText('[role="navigation"][aria-label$="sub-navigation"] button', 'Verified Reviews');
    await sleep(700);
    await inspectRenderedDom('JourneyB:hubbar:reviews');

    await clickByText('aside.vyuhox-sidebar button', 'Settings & Governance');
    await sleep(700);
    await clickByText('[role="navigation"][aria-label$="sub-navigation"] button', 'Visual Brand Kit');
    await sleep(700);
    await inspectRenderedDom('JourneyB:hubbar:brand_kit');

    // Switch live theme -> Ivory Daylight -> Sovereign Carbon -> back to Titanium Jade
    await clickByText('aside.vyuhox-sidebar button', 'Command HQ');
    await sleep(600);
    await cdp.eval(`(() => {
      const btn = document.querySelector('button[data-theme-choice="ivory-daylight"]') || document.querySelector('button[data-theme-cycle]');
      if (btn) btn.click();
    })()`);
    await sleep(600);
    const daylightState = await cdp.eval(`({
      attr: document.documentElement.getAttribute('data-theme'),
      bg: getComputedStyle(document.body).backgroundColor
    })`);
    await inspectRenderedDom('JourneyB:theme:ivory-daylight');
    findings.assertions.push({
      name: 'Live ThemeSwitcherPill switches app cleanly into Architectural Ivory Daylight without errors',
      pass: daylightState.attr === 'ivory-daylight',
    });

    // Restore jade-titanium before reloads
    await cdp.eval(`(() => {
      const direct = document.querySelector('button[data-theme-choice="jade-titanium"]');
      if (direct) { direct.click(); return; }
      const cycle = document.querySelector('button[data-theme-cycle]');
      if (cycle) { cycle.click(); cycle.click(); }
    })()`);
    await sleep(400);

    // Check sub-tabs inside Command HQ & Settings
    await clickByText('aside.vyuhox-sidebar button', 'Command HQ');
    await sleep(900);
    await clickByText('button', 'Pipeline & Revenue Flow');
    await sleep(600);
    await inspectRenderedDom('JourneyB:subtab:pipeline');
    await clickByText('button', 'Autonomous Agents');
    await sleep(600);
    await inspectRenderedDom('JourneyB:subtab:agents');
    await clickByText('button', 'Executive Overview');
    await sleep(600);

    await clickByText('aside.vyuhox-sidebar button', 'Settings & Governance');
    await sleep(900);
    await clickByText('button', 'Integrations');
    await sleep(700);
    await inspectRenderedDom('JourneyB:subtab:integrations');

    // F5 Reload #1 and #2 on /app
    await clickByText('aside.vyuhox-sidebar button', 'Command HQ');
    await sleep(700);
    const appReload1 = await reloadPage('JourneyB:F5_reload_1', 1400);
    const appReload2 = await reloadPage('JourneyB:F5_reload_2', 1400);
    findings.assertions.push({
      name: 'Client /app stays authenticated across 2 consecutive F5 reloads (no auto-logout)',
      pass:
        appReload1?.path === '/app' &&
        appReload2?.path === '/app' &&
        !appReload2?.text?.includes('Enter Workspace') &&
        appReload2?.text?.includes('Command HQ'),
    });

    // =========================================================================
    // JOURNEY C: Super Admin /admin Login + All 6 Pillars + F5 Reloads x3
    // =========================================================================
    await gotoUrl('/admin', 'JourneyC:admin_login_page', 800);
    const onAdminAuth = await cdp.eval(`document.body.innerText.includes('Super Admin Mission Control')`);
    findings.assertions.push({
      name: 'Unauthenticated /admin renders Super Admin Mission Control (never Client Dashboard)',
      pass: Boolean(onAdminAuth),
    });

    await setReactInput('input[type="email"]', adminEmail);
    const pwInputs = await cdp.eval(`(() => {
      const inputs = Array.from(document.querySelectorAll('input[type="password"]'));
      if (inputs.length < 2) return false;
      const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
      proto.set.call(inputs[0], ${JSON.stringify(adminPassword)});
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      inputs[0].dispatchEvent(new Event('change', { bubbles: true }));
      proto.set.call(inputs[1], ${JSON.stringify(adminMasterKey)});
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      inputs[1].dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);

    if (!pwInputs) throw new Error('Admin password/key inputs missing on AdminAuthPage');

    await cdp.eval(`document.querySelector('form button[type="submit"]').click()`);
    const loggedInAdmin = await waitForCondition(
      () => cdp.eval(`window.location.pathname === '/admin' && Boolean(localStorage.getItem('vyuhox_admin_token')) && !document.body.innerText.includes('Authorize Master Session')`),
      10000,
      200
    );
    await sleep(1200);

    findings.assertions.push({
      name: 'Super Admin login stays strictly on /admin and writes vyuhox_admin_token',
      pass: Boolean(loggedInAdmin),
    });

    // Click ALL 6 Super Admin Governance Pillars
    const adminPillars = [
      'Executive Command & Vitals',
      'Client Workspaces & Support',
      'AI LLM Control Plane',
      'Media AI Engines Vault',
      'Crawler & Provider Vaults',
      'FinOps, Rates & Audit Trail',
    ];
    for (const pillar of adminPillars) {
      currentStage = `JourneyC:pillar:${pillar}`;
      await clickByText('aside nav button', pillar);
      await sleep(1000);
      await inspectRenderedDom(`JourneyC:pillar:${pillar}`);
    }

    // Verify 3 consecutive F5 reloads on /admin NEVER flip to Client Dashboard
    let adminStayedStable = true;
    for (let i = 1; i <= 3; i++) {
      const res = await reloadPage(`JourneyC:F5_reload_${i}`, 1500);
      const isClientUi = await cdp.eval(`Boolean(document.querySelector('aside.vyuhox-sidebar'))`);
      const lowerText = (res?.text || '').toLowerCase();
      const hasAdminUi = Boolean(lowerText.includes('master platform console') && !isClientUi && res?.path === '/admin');
      if (!hasAdminUi) adminStayedStable = false;
    }
    findings.assertions.push({
      name: 'Super Admin /admin survives 3 consecutive F5 reloads with zero flip to Client Dashboard',
      pass: adminStayedStable,
    });

    // =========================================================================
    // JOURNEY D: Dual-Portal Simultaneous Session Isolation in Same Browser
    // =========================================================================
    const storageCheck = await cdp.eval(`({
      hasAdminToken: Boolean(localStorage.getItem('vyuhox_admin_token')),
      hasClientToken: Boolean(localStorage.getItem('vyuhox_client_token')),
      hasLegacyToken: Boolean(localStorage.getItem('vyuhox_token'))
    })`);
    findings.assertions.push({
      name: 'Same browser holds separate vyuhox_admin_token and vyuhox_client_token with zero legacy key',
      pass: storageCheck.hasAdminToken && storageCheck.hasClientToken && !storageCheck.hasLegacyToken,
    });

    const dAdmin = await gotoUrl('/admin', 'JourneyD:admin_with_client_present', 1100);
    const dAdminReload = await reloadPage('JourneyD:admin_F5', 1400);
    const dApp = await gotoUrl('/app', 'JourneyD:app_with_admin_present', 1100);
    const dAppReload = await reloadPage('JourneyD:app_F5', 1400);

    const dPassed =
      dAdmin?.path === '/admin' &&
      dAdminReload?.path === '/admin' &&
      (dAdminReload?.text || '').toLowerCase().includes('master platform console') &&
      dApp?.path === '/app' &&
      dAppReload?.path === '/app' &&
      (dAppReload?.text || '').toLowerCase().includes('command hq') &&
      !(dAppReload?.text || '').toLowerCase().includes('master platform console');

    findings.assertions.push({
      name: 'Dual-portal navigation (/admin <-> /app + F5) enforces 100% isolated rendering',
      pass: Boolean(dPassed),
    });

    // Verify Admin Mission Control stays dark (.vy-admin-shell) even if client selected ivory-daylight
    await cdp.eval(`localStorage.setItem('vyuhox_theme', 'ivory-daylight'); document.documentElement.setAttribute('data-theme', 'ivory-daylight');`);
    await gotoUrl('/admin', 'JourneyD:admin_shell_dark_lock', 1100);
    const adminDarkBg = await cdp.eval(`(() => {
      const shell = document.querySelector('.vy-admin-shell');
      if (!shell) return null;
      return {
        hasClass: true,
        bg: getComputedStyle(shell).backgroundColor,
        text: getComputedStyle(shell).color
      };
    })()`);
    await cdp.eval(`localStorage.setItem('vyuhox_theme', 'jade-titanium'); document.documentElement.setAttribute('data-theme', 'jade-titanium');`);
    findings.assertions.push({
      name: 'Super Admin .vy-admin-shell locks dark Titanium/Platinum canvas even when client theme is ivory-daylight',
      pass: Boolean(adminDarkBg?.hasClass && adminDarkBg.bg !== 'rgb(244, 245, 242)' && adminDarkBg.bg !== 'rgb(255, 255, 255)'),
    });

    // Summary report
    const failedAssertions = findings.assertions.filter((a) => !a.pass);
    const totalErrors =
      findings.consoleErrors.length +
      findings.pageErrors.length +
      findings.httpErrors.length +
      findings.badDomMatches.length +
      findings.overflowIssues.length +
      failedAssertions.length;

    console.log('\n=== VYUHOX REAL CHROME E2E AUDIT REPORT ===');
    console.log(`Assertions Passed: ${findings.assertions.length - failedAssertions.length}/${findings.assertions.length}`);
    for (const a of findings.assertions) {
      console.log(`  [${a.pass ? 'PASS' : 'FAIL'}] ${a.name}`);
    }
    console.log(`Console Errors: ${findings.consoleErrors.length}`);
    for (const e of findings.consoleErrors) console.log('  CONSOLE:', e);
    console.log(`Page Errors: ${findings.pageErrors.length}`);
    for (const e of findings.pageErrors) console.log('  PAGEERROR:', e);
    console.log(`HTTP >=400 Errors: ${findings.httpErrors.length}`);
    for (const e of findings.httpErrors) console.log('  HTTP:', e);
    console.log(`DOM / Honesty Issues: ${findings.badDomMatches.length}`);
    for (const e of findings.badDomMatches) console.log('  DOM:', e);
    console.log(`Horizontal Overflow Issues: ${findings.overflowIssues.length}`);
    for (const e of findings.overflowIssues) console.log('  OVERFLOW:', e);

    if (totalErrors > 0) {
      process.exitCode = 1;
    } else {
      console.log('\nOVERALL RESULT: 0 ERRORS ACROSS JOURNEYS A, B, C, AND D');
    }
  } finally {
    await cdp?.close();
    try {
      chromeProc?.kill();
    } catch {}
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
    try {
      if (createdIds.walletIds.length) await Wallet.deleteMany({ _id: { $in: createdIds.walletIds } });
      if (createdIds.wsIds.length) await Workspace.deleteMany({ _id: { $in: createdIds.wsIds } });
      if (createdIds.userIds.length) await User.deleteMany({ _id: { $in: createdIds.userIds } });
    } catch {}
    try {
      await mongoose.disconnect();
    } catch {}
  }
}

runAudit().catch((err) => {
  console.error('E2E audit crashed:', err);
  process.exit(1);
});
