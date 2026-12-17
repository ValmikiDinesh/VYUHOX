/**
 * client/src/theme/sovereignTokens.js
 *
 * VYUHOX: Single Source of Truth Brand Tokens (Vyuha Design System v3.0)
 * Dynamically resolves via CSS Custom Properties across all 3 live themes:
 *  - 'jade-titanium' (Default: Midnight Titanium & Kinetic Jade)
 *  - 'ivory-daylight' (Architectural Ivory & Forest Ink)
 *  - 'sovereign-carbon' (Heritage Carbon & Burnished Copper-Gold)
 */

export const SOVEREIGN_TOKENS = {
  // Surfaces & Backgrounds
  canvas: 'var(--vy-bg-canvas, #070B0E)',
  surface: 'var(--vy-bg-surface, #0C1217)',
  elevated: 'var(--vy-bg-elevated, #111920)',
  overlay: 'var(--vy-bg-overlay, #17212B)',
  input: 'var(--vy-bg-input, #090E13)',

  // Borders
  borderSubtle: 'var(--vy-border-subtle, rgba(235, 245, 240, 0.08))',
  borderHairline: 'var(--vy-border-hairline, rgba(235, 245, 240, 0.08))',
  borderStrong: 'var(--vy-border-strong, rgba(235, 245, 240, 0.15))',
  borderAccent: 'var(--vy-border-accent, rgba(24, 183, 126, 0.42))',
  borderGold: 'var(--vy-border-accent, rgba(24, 183, 126, 0.42))',

  // Typography
  textPrimary: 'var(--vy-text-primary, #F2F7F5)',
  textSecondary: 'var(--vy-text-secondary, #93A39D)',
  textMuted: 'var(--vy-text-tertiary, #5E6E68)',
  textDim: 'var(--vy-text-dim, #46544F)',
  onAccent: 'var(--vy-on-accent, #04150E)',

  // Primary Brand Accents (Mapped dynamically via --vy-accent-gold / --vy-accent-primary)
  accentPrimary: 'var(--vy-accent-primary, #18B77E)',
  accentHi: 'var(--vy-accent-hi, #3FE0A6)',
  accentCopper: 'var(--vy-accent-copper, #C88A55)',
  accentGold: 'var(--vy-accent-gold, #18B77E)',
  accentGoldHi: 'var(--vy-accent-gold-hi, #3FE0A6)',
  accentBronze: 'var(--vy-accent-deep, #0E8A5E)',
  accentGoldGlow: 'var(--vy-accent-gold-glow, rgba(24, 183, 126, 0.26))',
  accentSoft: 'var(--vy-accent-soft, rgba(24, 183, 126, 0.12))',

  // Gradients
  ctaGradient: 'var(--vy-cta-gradient, linear-gradient(135deg, #3FE0A6 0%, #18B77E 55%, #0E8A5E 100%))',
  goldCtaGradient: 'var(--vy-cta-gradient, linear-gradient(135deg, #3FE0A6 0%, #18B77E 55%, #0E8A5E 100%))',
  goldHoverGradient: 'var(--vy-cta-gradient-hover, linear-gradient(135deg, #63EBB9 0%, #24CA8F 55%, #139E6C 100%))',
  goldRadialGlow: 'var(--vy-gradient-glow, radial-gradient(circle at 50% 0%, rgba(24, 183, 126, 0.16) 0%, transparent 70%))',
  carbonGlassGradient: 'var(--vy-card-gradient, linear-gradient(180deg, rgba(17, 25, 32, 0.82) 0%, rgba(12, 18, 23, 0.94) 100%))',

  // Editorial Alabaster Contrast (Invoices / Public Proof)
  alabasterSurface: '#F5F6F3',
  alabasterInk: '#0B1512',
  alabasterBronze: '#0F8A5F',

  // Super Admin Mission Control Accents
  platinum: '#DCE4E0',
  adminAccentBar: 'linear-gradient(90deg, #DCE4E0 0%, #18B77E 100%)',

  // Semantic Telemetry
  statusLive: 'var(--vy-status-live, #22C58B)',
  statusLiveGlow: 'rgba(34, 197, 139, 0.35)',
  statusWarn: 'var(--vy-status-warn, #F59E0B)',
  statusDanger: 'var(--vy-status-danger, #E5484D)',

  // Fonts
  fontSans: "var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
  fontDisplay: "var(--font-display, 'Plus Jakarta Sans', 'Inter', sans-serif)",
  fontSerif: "var(--font-serif, 'Instrument Serif', Georgia, serif)",
  fontMono: "var(--font-mono, 'JetBrains Mono', 'Geist Mono', monospace)",

  // Radii
  radiusSm: '8px',
  radiusMd: '12px',
  radiusLg: '16px',
  radiusPill: '9999px',
};

export default SOVEREIGN_TOKENS;
