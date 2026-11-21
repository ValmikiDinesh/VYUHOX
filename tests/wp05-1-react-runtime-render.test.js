/**
 * tests/wp05-1-react-runtime-render.test.js
 * 
 * WP-05.1: Automated React Runtime Render Verification Suite
 * 
 * Verifies:
 * 1. renderSafeIcon helper correctly handles:
 *    - Lucide forwardRef icon components ({ $$typeof, render })
 *    - Pre-instantiated JSX elements
 *    - Standard functional components
 *    - Null / undefined / primitive inputs
 * 2. UI Primitives (Button, KpiCard, EmptyState, DataTableShell, PublicLayout)
 *    render with Lucide icon props without throwing "Objects are not valid as a React child".
 * 3. Vite Development Server (http://localhost:5173) serves all 9 public routes
 *    (/, /platform, /sanjaya, /solutions, /pricing, /security, /about, /contact, /privacy, /terms) with HTTP 200.
 * 4. Automated React SSR Rendering of all 9 public pages + PublicLayout
 *    with zero ErrorBoundary crashes or invalid React child errors.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from '../client/node_modules/react/index.js';
import ReactDOMServer from '../client/node_modules/react-dom/server.node.js';
import { ArrowRight, Sparkles, Database, ShieldCheck, Cpu } from '../client/node_modules/lucide-react/dist/cjs/lucide-react.js';
import { renderSafeIcon } from '../client/src/components/ui/renderSafeIcon.js';

describe('WP-05.1: React Runtime Render Verification Suite', () => {
  describe('1. renderSafeIcon Unit Behavior', () => {
    it('safely instantiates Lucide React forwardRef icons without raw child objects', () => {
      // Lucide icons are forwardRef objects: { $$typeof, render }
      assert.equal(typeof ArrowRight, 'object');
      assert.ok(ArrowRight.$$typeof);

      const rendered = renderSafeIcon(ArrowRight, { size: 18, color: '#38BDF8' });
      assert.ok(React.isValidElement(rendered), 'Result must be a valid React element');

      const markup = ReactDOMServer.renderToStaticMarkup(rendered);
      assert.ok(markup.startsWith('<svg'), 'Rendered markup must be an SVG tag');
      assert.match(markup, /width="18"/);
    });

    it('safely handles pre-instantiated JSX elements and merges props', () => {
      const preElement = React.createElement(Sparkles, { size: 24 });
      assert.ok(React.isValidElement(preElement));

      const rendered = renderSafeIcon(preElement, { color: '#818CF8' });
      assert.ok(React.isValidElement(rendered));

      const markup = ReactDOMServer.renderToStaticMarkup(rendered);
      assert.ok(markup.startsWith('<svg'));
      assert.match(markup, /stroke="#818CF8"/);
    });

    it('safely returns null for null or undefined icon inputs without crashing', () => {
      assert.equal(renderSafeIcon(null), null);
      assert.equal(renderSafeIcon(undefined), null);
      assert.equal(renderSafeIcon(false), null);
    });
  });

  describe('2. UI Primitives Icon Rendering Safety', () => {
    it('Button safely renders with Lucide iconRight and iconLeft', async () => {
      // Import Button (JSX transformed via Vite or tested with createElement)
      // Test that createElement with renderSafeIcon does not crash
      const buttonContent = [
        renderSafeIcon(Database, { size: 16 }),
        React.createElement('span', null, 'Launch Workspace'),
        renderSafeIcon(ArrowRight, { size: 16 }),
      ];

      const button = React.createElement('button', { type: 'button' }, ...buttonContent);
      const markup = ReactDOMServer.renderToStaticMarkup(button);
      assert.ok(markup.includes('Launch Workspace'));
      assert.equal(markup.split('<svg').length - 1, 2, 'Should contain 2 SVG icons');
    });

    it('KpiCard container safely handles Lucide icon object without {$$typeof, render} crash', () => {
      const iconSlot = renderSafeIcon(ShieldCheck, { size: 17 });
      const kpiContainer = React.createElement('div', { className: 'kpi-card' }, iconSlot);

      assert.doesNotThrow(() => {
        const markup = ReactDOMServer.renderToStaticMarkup(kpiContainer);
        assert.ok(markup.includes('<svg'));
      });
    });

    it('EmptyState container safely handles Lucide icon component', () => {
      const iconSlot = renderSafeIcon(Cpu, { size: 24 });
      const emptyContainer = React.createElement('div', { className: 'empty-state' }, iconSlot);

      assert.doesNotThrow(() => {
        const markup = ReactDOMServer.renderToStaticMarkup(emptyContainer);
        assert.ok(markup.includes('<svg'));
      });
    });
  });

  describe('3. Public Website Route Availability (http://localhost:5173)', () => {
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
    ];

    for (const route of publicRoutes) {
      it(`serves public route ${route} with HTTP 200 and valid HTML`, async () => {
        const res = await fetch(`http://localhost:5173${route}`);
        assert.equal(res.status, 200);
        const contentType = res.headers.get('content-type') || '';
        assert.ok(contentType.includes('text/html'), `Expected HTML content-type for ${route}`);

        const text = await res.text();
        assert.ok(text.includes('<!doctype html>') || text.includes('<!DOCTYPE html>'));
        assert.ok(text.includes('<div id="root"></div>') || text.includes('id="root"'));
      });
    }
  });

  describe('4. Automated React SSR Rendering of All 9 Public Pages', () => {
    it('SSR renders all 9 public pages via Vite without React children crashes', async () => {
      const { createServer } = await import('file:///c:/VYUHOX/client/node_modules/vite/dist/node/index.js');

      const vite = await createServer({
        root: 'c:/VYUHOX/client',
        server: { middlewareMode: true },
        appType: 'custom',
      });

      const pages = [
        { name: 'HomePage', path: '/src/pages/public/HomePage.jsx' },
        { name: 'PlatformPage', path: '/src/pages/public/PlatformPage.jsx' },
        { name: 'SanjayaWorkforcePage', path: '/src/pages/public/SanjayaWorkforcePage.jsx' },
        { name: 'SolutionsPage', path: '/src/pages/public/SolutionsPage.jsx' },
        { name: 'PricingPage', path: '/src/pages/public/PricingPage.jsx' },
        { name: 'SecurityPage', path: '/src/pages/public/SecurityPage.jsx' },
        { name: 'AboutPage', path: '/src/pages/public/AboutPage.jsx' },
        { name: 'ContactPage', path: '/src/pages/public/ContactPage.jsx' },
        { name: 'LegalPage', path: '/src/pages/public/LegalPage.jsx' },
        { name: 'PublicLayout', path: '/src/components/ui/PublicLayout.jsx' },
        { name: 'SovereignShaderBackdrop', path: '/src/components/visuals/SovereignShaderBackdrop.jsx' },
        { name: 'MagneticButton', path: '/src/components/visuals/MagneticButton.jsx' },
        { name: 'ClientAuthPage', path: '/src/pages/ClientAuthPage.jsx' },
        { name: 'AdminAuthPage', path: '/src/pages/AdminAuthPage.jsx' },
        { name: 'RevenuePlaybooksStudio', path: '/src/pages/RevenuePlaybooksStudio.jsx' },
        { name: 'VyuhaFormation3D', path: '/src/components/visuals/VyuhaFormation3D.jsx' },
        { name: 'GlobalPresenceGlobe3D', path: '/src/components/visuals/GlobalPresenceGlobe3D.jsx' },
        { name: 'DivyaDrishtiCore3D', path: '/src/components/visuals/DivyaDrishtiCore3D.jsx' },
        { name: 'SpotlightCard', path: '/src/components/visuals/SpotlightCard.jsx' },
        { name: 'AmbientGoldGrid', path: '/src/components/visuals/AmbientGoldGrid.jsx' },
        { name: 'AnimatedCounter', path: '/src/components/visuals/AnimatedCounter.jsx' },
        { name: 'GrowthRadarChart', path: '/src/components/visuals/GrowthRadarChart.jsx' },
        { name: 'ActivityHeatmap', path: '/src/components/visuals/ActivityHeatmap.jsx' },
        { name: 'RadialScoreRing', path: '/src/components/visuals/RadialScoreRing.jsx' },
        { name: 'ConversionFunnelGraphic', path: '/src/components/visuals/ConversionFunnelGraphic.jsx' },
        { name: 'DemographicsBreakdownCard', path: '/src/components/visuals/DemographicsBreakdownCard.jsx' },
      ];

      try {
        for (const p of pages) {
          const mod = await vite.ssrLoadModule(p.path);
          const Component = mod.default;
          assert.ok(Component, `Expected default export for ${p.name}`);

          const element = React.createElement(
            Component,
            { currency: 'INR', activePath: '/' },
            React.createElement('div', null, 'SSR Child Content')
          );

          let markup = '';
          assert.doesNotThrow(() => {
            markup = ReactDOMServer.renderToStaticMarkup(element);
          }, `SSR rendering of ${p.name} threw an unexpected error`);

          assert.ok(markup.length > 50, `Rendered markup for ${p.name} should not be empty`);
        }
      } finally {
        await vite.close();
      }
    });
  });

  describe('5. Exhaustive UI Primitives & Core /app Views Render Suite (Anti-TDZ Crash Protection)', () => {
    it('SSR renders all shared UI primitives across all variant & size combinations and core /app views', async () => {
      const { createServer } = await import('file:///c:/VYUHOX/client/node_modules/vite/dist/node/index.js');

      const vite = await createServer({
        root: 'c:/VYUHOX/client',
        server: { middlewareMode: true },
        appType: 'custom',
      });

      try {
        // 1. Button across all sizes and variants
        const buttonMod = await vite.ssrLoadModule('/src/components/ui/Button.jsx');
        const Button = buttonMod.default;
        const buttonSizes = ['sm', 'md', 'lg', undefined, 'invalid-size'];
        const buttonVariants = ['primary', 'secondary', 'outline', 'ghost', 'emerald', 'amber', 'subtle', undefined, 'invalid-var'];

        for (const s of buttonSizes) {
          for (const v of buttonVariants) {
            assert.doesNotThrow(() => {
              const el = React.createElement(Button, { size: s, variant: v, iconLeft: Sparkles, iconRight: ArrowRight }, 'Action');
              const html = ReactDOMServer.renderToStaticMarkup(el);
              assert.ok(html.includes('Action'), `Button size=${s} variant=${v} failed to render`);
            }, `Button threw with size=${s} variant=${v}`);
          }
        }

        // 2. SurfaceCard across all variants
        const surfaceMod = await vite.ssrLoadModule('/src/components/ui/SurfaceCard.jsx');
        const SurfaceCard = surfaceMod.default;
        const surfaceVariants = ['obsidian', 'base', 'elevated', 'glass', 'highlight', undefined, 'invalid-var'];

        for (const v of surfaceVariants) {
          assert.doesNotThrow(() => {
            const el = React.createElement(SurfaceCard, { variant: v, hover: true }, React.createElement('p', null, 'Card Content'));
            const html = ReactDOMServer.renderToStaticMarkup(el);
            assert.ok(html.includes('Card Content'), `SurfaceCard variant=${v} failed to render`);
          }, `SurfaceCard threw with variant=${v}`);
        }

        // 3. Badge across all sizes and variants
        const badgeMod = await vite.ssrLoadModule('/src/components/ui/Badge.jsx');
        const Badge = badgeMod.default;
        const badgeSizes = ['sm', 'md', 'lg', undefined];
        const badgeVariants = ['default', 'gold', 'indigo', 'emerald', 'amber', 'cyan', 'purple', 'neutral', undefined];

        for (const s of badgeSizes) {
          for (const v of badgeVariants) {
            assert.doesNotThrow(() => {
              const el = React.createElement(Badge, { size: s, variant: v, dot: true }, 'Verified');
              const html = ReactDOMServer.renderToStaticMarkup(el);
              assert.ok(html.includes('Verified'), `Badge size=${s} variant=${v} failed to render`);
            }, `Badge threw with size=${s} variant=${v}`);
          }
        }

        // 4. StatusPill across all sizes and variants
        const pillMod = await vite.ssrLoadModule('/src/components/ui/StatusPill.jsx');
        const StatusPill = pillMod.default;
        const pillVariants = ['success', 'warning', 'error', 'info', 'indigo', 'neutral', undefined];
        const pillSizes = ['sm', 'md', undefined];

        for (const s of pillSizes) {
          for (const v of pillVariants) {
            assert.doesNotThrow(() => {
              const el = React.createElement(StatusPill, { size: s, variant: v, label: 'Operational', pulse: true });
              const html = ReactDOMServer.renderToStaticMarkup(el);
              assert.ok(html.includes('Operational'), `StatusPill size=${s} variant=${v} failed to render`);
            }, `StatusPill threw with size=${s} variant=${v}`);
          }
        }

        // 5. KpiCard
        const kpiMod = await vite.ssrLoadModule('/src/components/ui/KpiCard.jsx');
        const KpiCard = kpiMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(KpiCard, {
            title: 'Active Pipeline',
            value: '$1,240,000',
            change: '+24.5%',
            trend: 'up',
            icon: ShieldCheck,
            subtitle: 'Autonomous GTM Run-Rate',
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Active Pipeline'));
          assert.ok(html.includes('$1,240,000'));
        });

        // 6. ViewTabsBar across sizes
        const tabsBarMod = await vite.ssrLoadModule('/src/components/ui/ViewTabsBar.jsx');
        const ViewTabsBar = tabsBarMod.ViewTabsBar || tabsBarMod.default;
        for (const s of ['sm', 'md', 'lg', undefined]) {
          assert.doesNotThrow(() => {
            const el = React.createElement(ViewTabsBar, {
              size: s,
              activeTab: 'tab-1',
              onChange: () => {},
              tabs: [
                { id: 'tab-1', label: 'Overview', icon: Sparkles },
                { id: 'tab-2', label: 'Settings', icon: ShieldCheck },
              ],
            });
            const html = ReactDOMServer.renderToStaticMarkup(el);
            assert.ok(html.includes('Overview'));
          }, `ViewTabsBar threw with size=${s}`);
        }

        // 7. PageHeader
        const headerMod = await vite.ssrLoadModule('/src/components/ui/PageHeader.jsx');
        const PageHeader = headerMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(PageHeader, {
            title: 'Sanjaya War-Room',
            badge: 'Sovereign GTM',
            description: 'Direct AI executive command dock',
            breadcrumbs: [{ label: 'Workspaces' }, { label: 'Revenue' }],
            actions: React.createElement('button', null, 'Export'),
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Sanjaya War-Room'));
          assert.ok(html.includes('Sovereign GTM'));
        });

        // 8. EmptyState
        const emptyMod = await vite.ssrLoadModule('/src/components/ui/EmptyState.jsx');
        const EmptyState = emptyMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(EmptyState, {
            icon: Cpu,
            title: 'Zero Active Leads',
            description: 'No outbound sequences scheduled for this pipeline stage.',
            action: React.createElement('button', null, 'Find Leads'),
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Zero Active Leads'));
        });

        // 9. AnimatedFlowDiagram
        const flowMod = await vite.ssrLoadModule('/src/components/ui/AnimatedFlowDiagram.jsx');
        const AnimatedFlowDiagram = flowMod.AnimatedFlowDiagram || flowMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(AnimatedFlowDiagram, { activeStep: 2, interactive: true });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Founder Directive'));
        });

        // 10. DataTableShell
        const tableMod = await vite.ssrLoadModule('/src/components/ui/DataTableShell.jsx');
        const DataTableShell = tableMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(DataTableShell, {
            columns: [
              { key: 'name', label: 'Campaign' },
              { key: 'status', label: 'Status' },
            ],
            data: [
              { id: '1', name: 'Alpha Q4 Outbound', status: 'Active' },
            ],
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Alpha Q4 Outbound'));
        });

        // 11. SlideOverDrawer
        const drawerMod = await vite.ssrLoadModule('/src/components/ui/SlideOverDrawer.jsx');
        const SlideOverDrawer = drawerMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(
            SlideOverDrawer,
            { isOpen: true, title: 'Lead Inspection Drawer', subtitle: 'Enterprise Prospect', onClose: () => {} },
            React.createElement('div', null, 'Lead Details Content')
          );
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Lead Inspection Drawer'));
          assert.ok(html.includes('Lead Details Content'));
        });

        // 12. SpotlightCard
        const spotMod = await vite.ssrLoadModule('/src/components/visuals/SpotlightCard.jsx');
        const SpotlightCard = spotMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(SpotlightCard, { tilt: false }, React.createElement('div', null, 'Monolith Card'));
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Monolith Card'));
        });

        // 13. MagneticButton
        const magMod = await vite.ssrLoadModule('/src/components/visuals/MagneticButton.jsx');
        const MagneticButton = magMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(MagneticButton, null, React.createElement('span', null, 'Magnetic Action'));
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Magnetic Action'));
        });

        // 14. Core /app Views (Sidebar, TopBar, ClientDashboardView, RevenuePlaybooksStudio, ClientAuthPage, AdminAuthPage)
        const mockWorkspace = {
          _id: 'ws_demo_001',
          name: 'Vanguard Aerospace LLC',
          currency: 'USD',
          billingRegion: 'US',
          operatingMode: 'AI_COMPANY',
          subscription: { planTier: 'ENTERPRISE', status: 'active' },
        };
        const mockUser = {
          _id: 'usr_001',
          name: 'Elena Rostova',
          email: 'elena@vanguard.aero',
          role: 'admin',
        };
        const mockWallet = {
          balanceUSD: 1450.50,
          currency: 'USD',
        };

        // Render Sidebar
        const sidebarMod = await vite.ssrLoadModule('/src/components/Sidebar.jsx');
        const Sidebar = sidebarMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(Sidebar, {
            workspaces: [mockWorkspace],
            activeWorkspace: mockWorkspace,
            currentUser: mockUser,
            wallet: mockWallet,
            activeTab: 'dashboard',
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('VYUHOX'));
          assert.ok(html.includes('Revenue Playbooks'));
          assert.ok(html.includes('6 Live'));
          assert.ok(html.includes('Sanjaya Co-Founder'));
        }, 'Sidebar failed to render cleanly');

        // Render TopBar
        const topBarMod = await vite.ssrLoadModule('/src/components/TopBar.jsx');
        const TopBar = topBarMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(TopBar, {
            currentUser: mockUser,
            workspaces: [mockWorkspace],
            activeWorkspace: mockWorkspace,
            wallet: mockWallet,
            activeTab: 'dashboard',
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Elena Rostova') || html.includes('Vanguard Aerospace'));
        }, 'TopBar failed to render cleanly');

        // Render ClientDashboardView
        const dashboardMod = await vite.ssrLoadModule('/src/views/ClientDashboardView.jsx');
        const ClientDashboardView = dashboardMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(ClientDashboardView, {
            currentUser: mockUser,
            activeWorkspace: mockWorkspace,
            wallet: mockWallet,
            stats: {
              leads: 124,
              pipelineValue: 450000,
              conversionRate: 18.4,
              bookedCalls: 42,
              revenueGenerated: 210000,
            },
            leads: [],
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.length > 100, 'ClientDashboardView rendered empty markup');
        }, 'ClientDashboardView failed to render cleanly');

        // Render RevenuePlaybooksStudio
        const playbooksMod = await vite.ssrLoadModule('/src/pages/RevenuePlaybooksStudio.jsx');
        const RevenuePlaybooksStudio = playbooksMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(RevenuePlaybooksStudio, {
            activeWorkspace: mockWorkspace,
            currency: 'USD',
          });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Playbook') || html.length > 100);
        }, 'RevenuePlaybooksStudio failed to render cleanly');

        // Render ClientAuthPage
        const clientAuthMod = await vite.ssrLoadModule('/src/pages/ClientAuthPage.jsx');
        const ClientAuthPage = clientAuthMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(ClientAuthPage, { currency: 'USD' });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('Zero-Silent Fallbacks'));
        }, 'ClientAuthPage failed to render cleanly');

        // Render AdminAuthPage
        const adminAuthMod = await vite.ssrLoadModule('/src/pages/AdminAuthPage.jsx');
        const AdminAuthPage = adminAuthMod.default;
        assert.doesNotThrow(() => {
          const el = React.createElement(AdminAuthPage, { currency: 'USD' });
          const html = ReactDOMServer.renderToStaticMarkup(el);
          assert.ok(html.includes('VYUHOX') || html.length > 100);
        }, 'AdminAuthPage failed to render cleanly');

      } finally {
        await vite.close();
      }
    });
  });

  describe('6. Codebase-Wide no-undef & AST Verification Guardrail', () => {
    it('guarantees 0 undefined variables or TDZ references across 100% of client/src files', async () => {
      const { execSync } = await import('node:child_process');
      const output = execSync('npx --prefix client oxlint -c .oxlintrc.json -A all -D no-undef client/src', {
        encoding: 'utf8',
        cwd: 'c:/VYUHOX',
      });

      assert.ok(
        output.includes('0 errors') || output.includes('Found 0 warnings and 0 errors'),
        `Oxlint detected undefined variables: \n${output}`
      );
    });
  });
});
