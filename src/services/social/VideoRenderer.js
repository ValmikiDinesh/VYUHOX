/**
 * VideoRenderer.js
 * Programmatic Video Compositor for 1080x1920 (9:16) Vertical Reels & Shorts (WP-05.5A)
 * Coordinates B-roll background footage, word-by-word karaoke captions,
 * brand watermark, and audio voiceover.
 * Zero-Hardcode Law: Purged all static Unsplash stock photo arrays.
 */

export class VideoRenderer {
  /**
   * Industry-adaptive vertical reel themes (100% neutral and commercial-grade)
   */
  static REEL_THEMES = [
    {
      id: 'modern_commercial_cinematic',
      name: 'Modern Commercial & Brand Spotlight',
      videoUrl: null,
      fallbackGradient: 'linear-gradient(180deg, #090D16 0%, #1E293B 50%, #030712 100%)',
      accentColor: '#38BDF8',
    },
    {
      id: 'luxury_wedding_event',
      name: 'Luxury Wedding, Stationery & Celebration',
      videoUrl: null,
      fallbackGradient: 'linear-gradient(180deg, #180512 0%, #4A0E2E 50%, #0D0208 100%)',
      accentColor: '#F59E0B',
    },
    {
      id: 'retail_fashion_lifestyle',
      name: 'Retail, Fashion & Lifestyle Studio',
      videoUrl: null,
      fallbackGradient: 'linear-gradient(180deg, #0F172A 0%, #312E81 50%, #020617 100%)',
      accentColor: '#EC4899',
    },
    {
      id: 'growth_tech_saas',
      name: 'Technology, Enterprise & Innovation',
      videoUrl: null,
      fallbackGradient: 'linear-gradient(180deg, #020617 0%, #0F766E 50%, #020617 100%)',
      accentColor: '#10B981',
    },
  ];

  /**
   * Resolves the best matching reel theme based on workspace industry and brand DNA
   */
  static resolvePreset(industry = '', brandName = '') {
    const text = `${industry} ${brandName}`.toLowerCase();
    if (/wedding|invite|invitation|stationery|matrimony|bridal|event/i.test(text)) {
      return this.REEL_THEMES.find(p => p.id === 'luxury_wedding_event') || this.REEL_THEMES[1];
    }
    if (/fashion|apparel|jewelry|luxury|boutique|sunglass|eyewear/i.test(text)) {
      return this.REEL_THEMES.find(p => p.id === 'retail_fashion_lifestyle') || this.REEL_THEMES[2];
    }
    if (/tech|software|saas|ai|cloud|data|platform/i.test(text)) {
      return this.REEL_THEMES.find(p => p.id === 'growth_tech_saas') || this.REEL_THEMES[3];
    }
    return this.REEL_THEMES[0];
  }

  /**
   * Compiles video reel configuration with animated subtitle tracks and assets
   */
  static async composeReel({
    title,
    scriptHook,
    scriptBody,
    scriptCta,
    timedCaptions = [],
    audioUrl = null,
    backgroundVideoUrl = null,
    brandName = 'VYUHOX',
    theme = 'modern_commercial_cinematic',
  }) {
    const cleanTheme = (theme === 'cyber_crypto_matrix' || theme === 'abstract_ai_cube')
      ? 'modern_commercial_cinematic'
      : theme;

    const preset =
      this.REEL_THEMES.find((p) => p.id === cleanTheme) || this.REEL_THEMES[0];

    const totalDuration =
      timedCaptions.length > 0
        ? timedCaptions[timedCaptions.length - 1].end + 1
        : 30;

    const reelConfig = {
      format: 'VERTICAL_9_16',
      resolution: { width: 1080, height: 1920 },
      aspectRatio: '9:16',
      durationSeconds: Math.ceil(totalDuration),
      bRollPreset: preset,
      backgroundVideoUrl: backgroundVideoUrl || preset.videoUrl || null,
      fallbackGradient: preset.fallbackGradient,
      audioUrl: audioUrl || null,
      watermark: {
        text: `${brandName.toUpperCase()} • OFFICIAL SHOWCASE`,
        position: 'top-left',
        glowColor: preset.accentColor,
      },
      timedCaptions,
      subtitleStyle: {
        fontFamily: 'Montserrat, Inter, sans-serif',
        fontSize: '28px',
        fontWeight: '900',
        textTransform: 'uppercase',
        activeWordColor: '#FACC15',
        activeWordBg: 'rgba(0, 0, 0, 0.75)',
        normalWordColor: '#FFFFFF',
        textShadow: '0 4px 16px rgba(0,0,0,0.9), 0 0 20px rgba(6,182,212,0.6)',
      },
      renderedAt: new Date(),
      status: 'COMPOSED_PREVIEW_READY',
    };

    return reelConfig;
  }
}

export default VideoRenderer;
