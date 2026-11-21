/**
 * client/src/theme/sovereignTokens.js
 * 
 * VYUHOX: Single Source of Truth Brand Tokens
 * Option A — Sovereign Carbon, Burnished Gold & Alabaster
 * 
 * Provides canonical references to CSS variables with exact fallback values
 * so JS, Canvas, SVG charts, and WebGL shaders never hardcode stray hexes.
 */

export const SOVEREIGN_TOKENS = {
  // Surfaces & Backgrounds
  canvas: 'var(--vy-bg-canvas, #09090B)',
  surface: 'var(--vy-bg-surface, #111114)',
  elevated: 'var(--vy-bg-elevated, #18181D)',
  overlay: 'var(--vy-bg-overlay, #22222A)',
  input: 'var(--vy-bg-input, #0C0C0F)',

  // Borders
  borderSubtle: 'var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
  borderHairline: 'var(--vy-border-hairline, rgba(244, 241, 234, 0.08))',
  borderGold: 'var(--vy-border-accent, rgba(218, 174, 98, 0.42))',

  // Typography
  textPrimary: 'var(--vy-text-primary, #F4F1EA)',
  textSecondary: 'var(--vy-text-secondary, #A1A1AA)',
  textMuted: 'var(--vy-text-tertiary, #63666E)',
  textDim: 'var(--vy-text-dim, #524F4A)',

  // Sovereign Gold Brand Accents
  accentGold: 'var(--vy-accent-gold, #DAAE62)',
  accentGoldHi: 'var(--vy-accent-gold-hi, #ECC986)',
  accentBronze: 'var(--vy-accent-bronze, #9A7230)',
  accentGoldGlow: 'var(--vy-accent-gold-glow, rgba(218, 174, 98, 0.28))',

  // Gradients
  goldCtaGradient: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
  goldHoverGradient: 'linear-gradient(135deg, #F5DCA3 0%, #ECC986 60%, #DAAE62 100%)',
  goldRadialGlow: 'radial-gradient(circle at 50% 0%, rgba(218, 174, 98, 0.18) 0%, transparent 70%)',
  carbonGlassGradient: 'linear-gradient(180deg, rgba(24, 24, 29, 0.75) 0%, rgba(17, 17, 20, 0.90) 100%)',

  // Editorial Alabaster Contrast (Invoices / Public Proof)
  alabasterSurface: '#F7F5F0',
  alabasterInk: '#0F1014',
  alabasterBronze: '#9A6E24',

  // Super Admin Mission Control Accents
  platinum: '#D4D4D8',
  adminAccentBar: 'linear-gradient(90deg, #D4D4D8 0%, #DAAE62 100%)',

  // Semantic Telemetry Only
  statusLive: 'var(--vy-status-live, #22C58B)',
  statusLiveGlow: 'rgba(34, 197, 139, 0.35)',
  statusWarn: 'var(--vy-status-warn, #F59E0B)',
  statusDanger: 'var(--vy-status-danger, #E5484D)',

  // Fonts
  fontSans: "var(--font-sans, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
  fontDisplay: "var(--font-display, 'Plus Jakarta Sans', 'Inter', sans-serif)",
  fontMono: "var(--font-mono, 'JetBrains Mono', 'Geist Mono', monospace)",

  // Radii
  radiusSm: '8px',
  radiusMd: '12px',
  radiusLg: '16px',
  radiusPill: '9999px',
};

export default SOVEREIGN_TOKENS;
