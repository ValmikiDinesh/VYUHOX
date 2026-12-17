/**
 * client/src/theme/themeEngine.js
 *
 * VYUHOX Multi-Theme Engine (Vyuha Design System v3.0)
 * Supports instant zero-reload theme transitions across CSS, HTML5 2D Canvas, and WebGL2 shaders:
 *  1. 'jade-titanium'    — Flagship Midnight Titanium & Kinetic Jade (Default)
 *  2. 'ivory-daylight'   — Architectural Ivory & Forest Ink (Crisp Enterprise Daylight)
 *  3. 'sovereign-carbon' — Heritage Sovereign Carbon & Burnished Copper-Gold
 */

export const VYUHOX_THEMES = [
  {
    id: 'jade-titanium',
    label: 'Titanium Jade',
    shortLabel: 'Titanium',
    polarity: 'dark',
    swatch: '#18B77E',
    canvasHex: '#070B0E',
    description: 'Deep machined titanium graphite with kinetic emerald-jade precision',
  },
  {
    id: 'ivory-daylight',
    label: 'Ivory Daylight',
    shortLabel: 'Daylight',
    polarity: 'light',
    swatch: '#0F8A5F',
    canvasHex: '#F4F5F2',
    description: 'Warm gallery alabaster & porcelain surfaces with deep forest ink',
  },
  {
    id: 'sovereign-carbon',
    label: 'Carbon Gold',
    shortLabel: 'Carbon',
    polarity: 'dark',
    swatch: '#DAAE62',
    canvasHex: '#09090B',
    description: 'Warm obsidian carbon with burnished champagne-gold accents',
  },
];

const VALID_THEME_IDS = new Set(VYUHOX_THEMES.map((t) => t.id));
const STORAGE_KEY = 'vyuhox_theme';

/**
 * Numeric RGB & Canvas palettes for HTML5 2D Canvas and WebGL2 Shaders
 */
export const THEME_CANVAS_PALETTES = {
  'jade-titanium': {
    isLight: false,
    canvasHex: '#070B0E',
    elevatedHex: '#111920',
    primaryHex: '#18B77E',
    primaryHiHex: '#3FE0A6',
    secondaryHex: '#C88A55',
    inkHex: '#F2F7F5',
    primaryRgbaPrefix: 'rgba(24, 183, 126, ',
    hiRgbaPrefix: 'rgba(63, 224, 166, ',
    fadeZeroRgba: 'rgba(7, 11, 14, 0)',
    shaderCanvasVec3: [0.027, 0.043, 0.055],
    shaderElevatedVec3: [0.067, 0.098, 0.125],
    shaderAccentVec3: [0.094, 0.718, 0.494],
    shaderHiVec3: [0.247, 0.878, 0.651],
  },
  'ivory-daylight': {
    isLight: true,
    canvasHex: '#F4F5F2',
    elevatedHex: '#E6EAE6',
    primaryHex: '#0F8A5F',
    primaryHiHex: '#18B77E',
    secondaryHex: '#B57038',
    inkHex: '#0B1512',
    primaryRgbaPrefix: 'rgba(15, 138, 95, ',
    hiRgbaPrefix: 'rgba(24, 183, 126, ',
    fadeZeroRgba: 'rgba(244, 245, 242, 0)',
    shaderCanvasVec3: [0.945, 0.953, 0.941],
    shaderElevatedVec3: [0.890, 0.914, 0.898],
    shaderAccentVec3: [0.059, 0.541, 0.373],
    shaderHiVec3: [0.094, 0.718, 0.494],
  },
  'sovereign-carbon': {
    isLight: false,
    canvasHex: '#09090B',
    elevatedHex: '#18181D',
    primaryHex: '#DAAE62',
    primaryHiHex: '#ECC986',
    secondaryHex: '#22C58B',
    inkHex: '#F4F1EA',
    primaryRgbaPrefix: 'rgba(218, 174, 98, ',
    hiRgbaPrefix: 'rgba(236, 201, 134, ',
    fadeZeroRgba: 'rgba(9, 9, 11, 0)',
    shaderCanvasVec3: [0.035, 0.035, 0.043],
    shaderElevatedVec3: [0.094, 0.094, 0.114],
    shaderAccentVec3: [0.855, 0.682, 0.384],
    shaderHiVec3: [0.925, 0.788, 0.525],
  },
};

export function normalizeThemeId(themeId) {
  return VALID_THEME_IDS.has(themeId) ? themeId : 'jade-titanium';
}

export function getActiveTheme() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (VALID_THEME_IDS.has(attr)) return attr;
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (VALID_THEME_IDS.has(saved)) return saved;
    } catch {}
  }
  return 'jade-titanium';
}

export function getThemeCanvasPalette(themeId = null) {
  const resolved = normalizeThemeId(themeId || getActiveTheme());
  return THEME_CANVAS_PALETTES[resolved] || THEME_CANVAS_PALETTES['jade-titanium'];
}

export function applyTheme(themeId, { persist = true } = {}) {
  const next = normalizeThemeId(themeId);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', next);
  }
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent('vyuhox:theme-changed', {
        detail: {
          theme: next,
          palette: getThemeCanvasPalette(next),
        },
      })
    );
  }
  return next;
}

export default {
  VYUHOX_THEMES,
  THEME_CANVAS_PALETTES,
  normalizeThemeId,
  getActiveTheme,
  getThemeCanvasPalette,
  applyTheme,
};
