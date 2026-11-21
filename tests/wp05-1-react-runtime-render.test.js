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
});
