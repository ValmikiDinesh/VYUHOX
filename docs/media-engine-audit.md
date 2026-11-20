# VYUHOX Platform-Wide Media Engine Architecture & Cross-Module Audit
**Milestone:** WP-05.1 Discovery & WP-05.5 Architecture Blueprint  
**Date:** November 2026  
**Status:** Complete Technical Inventory & Keep/Upgrade/Remove Blueprint  
**Security Classification:** Strict Zero-Secret (ZERO Plaintext Keys Logged or Printed)

---

## Executive Summary

This document presents a comprehensive 360-degree audit of all existing media generation, video composition, audio/TTS, and digital asset storage subsystems across the **VYUHOX Autonomous GTM SaaS Platform**. It establishes the complete technical foundation and multi-provider blueprint for **WP-05.5 (World-Class Platform-Wide Multi-Provider AI Image & Video Studio)**.

Currently, VYUHOX incorporates visual generation and video preview capabilities distributed across `src/services/visual/`, `src/services/social/`, `src/services/media/`, and `src/services/ads/`. While the core multi-tenant storage foundation (`WorkspaceAsset` + `LocalStorageAdapter` / `R2StorageAdapter`) is strictly partitioned and secure, several media generation pathways still point to deprecated model endpoints, unkeyed external services, hardcoded stock photo URLs (Unsplash), or CSS-based mock renders.

This audit catalogs all existing media tools, classifies each into a definitive **Keep / Upgrade / Remove** decision matrix, maps media linking into all 7 functional modules of VYUHOX, surveys installed dependencies and host binaries, reports live configured key status and live Gemini account models (with zero secrets exposed), and blueprints the durable, workspace-scoped storage architecture for WP-05.5.

---

## Section 1: Complete Inventory of ALL Existing Backend Media Tools (`src/`)

| File Path | Primary Exports / Endpoints | Target Provider / API URLs | Target Model IDs | Fallbacks / Mock Behavior | BusinessBrain / Brand Kit Injection |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `src/services/visual/MultiProviderVisualGateway.js` | `generateImage()`, `generateVideo()`, `commercialStylePrompt()` | OpenAI, Stability AI, Fal.ai, Replicate, HuggingFace, Google Flow / Imagen, Nano Banana, Runway, Luma, Kling, Pollinations | `dall-e-3`, `stable-diffusion-xl-1024-v1-0`, `flux-schnell`, `imagen-3.0-generate-002`, `runway-gen3`, `luma-dream-machine` | Unsplash stock URLs, dynamic SVG cards, CSS gradient backdrops | Injects `brandName`, `platform`, `style`, and `businessContext` |
| `src/services/visual/VisualAiService.js` | `generateVisualCreative()`, `generateAdImage()`, `generateReelAsset()` | Pollinations AI, S3 / R2, local storage | `flux`, `turbo` | Dynamic SVG card generator with brand hex styling | Partial: Injects category and company name |
| `src/services/visual/CommercialVisualSynthesizer.js` | `classifyBusinessModel()`, `resolveProductImage()`, `synthesizeAdVisual()` | Unsplash, Client Authorized Assets, MultiProviderVisualGateway | N/A (Asset resolver & layout orchestrator) | Hardcoded Unsplash stock arrays (`photo-1519741497674...`, `photo-1511499767150...`) | Resolves `authorizedProductAssets` and `realProductImages` |
| `src/services/visual/CommercialVisualCatalog.js` | `getCatalogVisuals()`, `getPresetsForIndustry()` | Local static catalog & curated photography | N/A (Static preset library) | Curated Unsplash CDN photography links | Vertical matching by industry keyword |
| `src/routes/visualRoutes.js` | `POST /api/visual/generate-image`, `POST /api/visual/generate-video`, `POST /api/visual/reroll` | Exposes `MultiProviderVisualGateway` via Express | Dynamic from request / PlatformConfig | Cascades to next provider or vector card | Validates workspace JWT and tenant access |
| `src/routes/assetRoutes.js` | `POST /api/assets/upload`, `GET /api/assets/workspace`, `DELETE /api/assets/:id` | Multer local / R2 upload pipeline | N/A (File upload & delivery) | Returns HTTP 400 on invalid mime or size | Scopes uploads strictly to authenticated `req.workspaceId` |
| `src/models/WorkspaceAsset.js` | Mongoose Schema: `WorkspaceAsset` | MongoDB collection `workspaceassets` | N/A (Database metadata model) | N/A | Tracks `workspaceId`, `assetType`, `status`, `publishedUrl`, `metadata` |
| `src/services/social/VideoRenderer.js` | `composeReel()`, `resolvePreset()`, `B_ROLL_PRESETS` | Client-side Remotion / Canvas compositor config | N/A (JSON animation recipe compiler) | Unsplash still images used as simulated `videoUrl` with CSS gradients | Selects preset based on `industry` and `brandName` |
| `src/services/social/VideoScriptAgent.js` | `generateVideoScript()`, `generateTimedCaptions()` | LlmGatewayService | Live balanced LLM tier | Canned script hooks and hashtags | Injects `strategy`, `category`, and `brandDNA` |
| `src/services/social/ImagePostAgent.js` | `generateImagePost()`, `formatCarouselDeck()` | Pollinations AI, LlmGatewayService | `flux`, balanced LLM | Canned caption strings | Injects workspace strategy and topic |
| `src/services/media/AssetDeliveryService.js` | `getAuthorizedStream()`, `signAssetUrl()` | Secure streaming with HMAC / signed JWT | N/A (Security gateway) | Returns HTTP 403 on tenant mismatch | Strictly enforces `{ _id, workspaceId }` |
| `src/services/media/storage/LocalStorageAdapter.js` | `put()`, `get()`, `delete()`, `getUrl()` | Local disk persistent storage (`storage/uploads/`) | N/A (Filesystem adapter) | Falls back to quarantine folder on error | Partitions folders by `/workspaceId/` |
| `src/services/media/storage/R2StorageAdapter.js` | `put()`, `get()`, `delete()`, `getUrl()` | Cloudflare R2 / AWS S3 compatible storage | N/A (Cloud storage adapter) | Fails closed in production if unconfigured | Uses workspace ID prefix in bucket keys |
| `src/services/ads/CreativeDirectorAgent.js` | `generateStrategicCampaignPlan()`, `stageAdCreatives()` | MultiProviderVisualGateway, LlmGatewayService | Multi-provider visual rotation | Curated commercial photo or vector card | Injects `BusinessBrain`, `brandVoiceAndProof`, and ICP |
| `src/services/ads/AdSelfHealingService.js` | `triggerCreativeFatigueSwap()` | CreativeDirectorAgent | Live LLM + Visual Gateway | Swaps fatigued image with new visual variation | Pulls approved assets from workspace library |

---

## Section 2: Keep / Upgrade / Remove Decision Matrix

To achieve enterprise-grade reliability and linear UI responsiveness in **WP-05.5**, every media tool identified in Section 1 is categorized into this strict decision framework:

### 1. KEEP & UPGRADE (Core Multi-Provider Gateway Foundation)
- **`src/services/visual/MultiProviderVisualGateway.js`**: Refactor and unify under the upcoming `MediaGatewayService`. Upgrade to late-2026 multi-provider adapters:
  - **fal.ai Gateway:** Ultra-low latency endpoint supporting `FLUX.2`, `FLUX.1 Schnell`, `Recraft V4.1` (SVG vectors), and `Ideogram 4.5` (ad typography).
  - **Gemini Nano Banana 2 & Omni Flash:** Native Google GenAI integration utilizing active `GEMINI_API_KEY` for image generation (`nano-banana-pro-preview`, `gemini-3.1-flash-image`) and TTS (`gemini-3.8-flash-tts`).
  - **Runway Dev API:** Video generation upgrading to official `runwayml` SDK for cinematic b-roll.
  - **OpenAI GPT Image 2:** High-fidelity photorealistic ad visuals.
  - **ElevenLabs & Bland AI:** Ultra-realistic multilingual voiceovers and audio branding.
  - **Layered HTML5 Canvas / Fabric Renderer:** Programmatic banner composition with crisp typography, price tags, and logo badges without hallucinated text.
- **`src/models/WorkspaceAsset.js`**: Retain and expand with additional fields for `providerUsed`, `generationPrompt`, `aspectRatio`, `variants`, `blurHash`, and `durabilityStatus`.
- **`src/services/media/storage/*`**: Retain existing `StorageAdapter` pattern. Add S3-compatible automated uploads for all externally generated AI images to eliminate expiring provider links.

### 2. FIX RETIRED MODELS & DEPRECATED ENDPOINTS
- **DALL-E 2 / Legacy Imagen Calls:** In `MultiProviderVisualGateway.js`, remove references to retired `dall-e-2` and `imagen-3.0-generate-002`; replace with OpenAI `dall-e-3` / `gpt-image-2` and Google `nano-banana-pro-preview` / `gemini-3.1-flash-image`.
- **Veo Preview & Sora Placeholders:** Modernize video endpoints to `fal.ai/luma-dream-machine` or `runway-gen3` with asynchronous webhook polling instead of blocking HTTP requests.
- **Pollinations GET URL Encoding:** Replace raw query-parameter image generation with authenticated, rate-limited POST requests to eliminate broken URL edge cases.

### 3. REMOVE (Silent Fallbacks & Simulated Mocks)
- **Hardcoded Unsplash Photo Arrays:** Remove static stock image arrays in `CommercialVisualSynthesizer.js` (`photo-1519741497674...`, `photo-1511499767150...`) and `VideoRenderer.js` (`B_ROLL_PRESETS`).
- **Simulated Still-Photo Video Reels:** Remove fake "9:16 Video Reels" that merely display a static JPEG with a CSS pulse gradient; replace with real MP4 video assembly or authentic HTML5 Canvas frame rendering.
- **CSS-Only Mock Cards Labeled "8K Render":** Purge deceptive UI badges claiming "8K Photorealistic 3D Render" when displaying pure CSS cards; require genuine generated images or honest draft vector placeholders.

---

## Section 3: Frontend Creative Studios (`client/src/`)

### 1. Social Studio (`client/src/pages/SocialStudio.jsx`)
- **Visual Display & Mockups:**
  - Displays social post creatives across two main tabs: *Creative Production Engine* (Text & Graphics) and *9:16 Video Reel Studio* (Vertical Video Player).
  - Renders an interactive smartphone mockup frame (9:16 aspect ratio) for Instagram Reels and TikTok.
  - Includes a *Slide Deck Navigator* for carousels (1 to 5 slides) with real-time text editing, slide reordering, and PowerPoint (`.pptx`) export via `pptxgenjs`.
- **Identified Frontend Gaps:**
  - Video preview currently renders a static background image with timed CSS text overlays simulating kinetic captions rather than an actual video element (`<video>`).
  - Lacks an inline image cropping, aspect ratio switching (1:1, 4:5, 9:16, 16:9), or canvas layer editor.
  - External CDN images (Unsplash/Pollinations) occasionally fail to load when CORS headers are absent.

### 2. Ads Manager (`client/src/pages/AdsManager.jsx`)
- **Creative Preview & Re-Roll Workflow:**
  - Renders ad variations in a multi-card grid displaying headline, primary text, description, call-to-action button, and media card.
  - Supports instant visual re-rolling via `handleRerollVisual(creativeIndex, preferredProvider)`, which calls `POST /api/visual/reroll`.
  - Displays provider attribution pills (`Curated 8K Commercial Photography`, `OpenAI DALL-E 3`, `Fal.ai Flux`, etc.).
  - Includes a direct bridge button (`🎨 Open Google Flow`) to copy styled prompts into Google Flow Studio.
- **Identified Frontend Gaps:**
  - Preview card assumes 1:1 square aspect ratio; widescreen (1.91:1) and vertical (9:16) formats have minor letterboxing.
  - Video ad variations cannot be played inline within the ad card.

---

## Section 4: Full Cross-Module Media Linking Map (Entire VYUHOX)

The upcoming unified `MediaGatewayService` and shared Workspace `MediaAsset` Library must interconnect seamlessly across all 7 functional areas of VYUHOX:

```mermaid
flowchart TD
    subgraph Control Plane
        MGS["MediaGatewayService (WP-05.5)"]
        WAL["Workspace MediaAsset Library (MongoDB + Storage)"]
    end

    subgraph Module 1: Social Studio
        SS["SocialStudio.jsx / SocialPost.js"]
        SS -->|Fetch / Store Creatives| WAL
        MGS -->|Generate 1:1, 4:5, 9:16, Carousels| SS
    end

    subgraph Module 2: Paid Ads & Self-Healing
        ADS["AdsManager.jsx / AdCreative.js / AdSelfHealingService.js"]
        ADS -->|Creative Fatigue Visual Swap| MGS
        MGS -->|Deliver High-CTR Ad Assets| ADS
    end

    subgraph Module 3: SEO & AEO Studio (WP-06)
        SEO["SeoAeoStudio.jsx / SeoAuditReport.js"]
        MGS -->|Generate og:image & Infographics| SEO
        SEO -->|Inject Schema ImageObject/VideoObject| WAL
    end

    subgraph Module 4: Sanjaya Boss Mode (WP-05)
        SAN["SanjayaVoiceCommander.js / CampaignOrchestratorService.js"]
        SAN -->|Spoken Image/Video Directives| MGS
        MGS -->|Return Inline Asset Previews to HUD| SAN
    end

    subgraph Module 5: CRM & Omnichannel Outreach
        CRM["LeadFinder.jsx / OmnichannelInbox.jsx / AiOutreachDrafter.js"]
        WAL -->|Attach Product Cards & Brochures| CRM
    end

    subgraph Module 6: Onboarding & Brand Kit
        OB["BusinessBrain.js / SettingsWalletView.jsx"]
        OB -->|Inject Logo, Palette, Brand Mood| MGS
    end

    subgraph Module 7: AI Company HQ & Dashboards
        HQ["AICompanyHQ.jsx / SuperAdminDashboard.jsx"]
        WAL -->|Consistent Workspace Avatars & Banners| HQ
    end
```

### Module-by-Module Integration Blueprint:
1. **Social Media Manager (`SocialPost.js`, `socialRoutes.js`, `PromptContentAgent.js`, `SocialStudio.jsx`):**
   - Stores generated graphics, carousel slides, and reel video URLs into `SocialPost.mediaUrls` and `SocialPost.carouselSlides`.
   - Links directly to `WorkspaceAsset` records so published posts reference immutable, durable assets.
2. **Paid Ads Optimizer & Self-Healing (`AdCampaign.js`, `AdCreative.js`, `adsRoutes.js`, `CreativeDirectorAgent.js`, `AdSelfHealingService.js`):**
   - Automatically provisions 3–5 distinct visual variations (pain-point, lifestyle, product-hero, social-proof) per ad campaign.
   - When `AdSelfHealingService` detects CTR dropping below threshold (creative fatigue), it calls `MediaGatewayService.generateAdVariation()` to stage an automated visual swap.
3. **SEO & AEO Studio (`SeoAuditReport.js`, `AeoIntelligenceService.js`, `seoToolsRoutes.js`, `SeoAeoStudio.jsx`):**
   - Generates high-authority `og:image` social share cards, topic-cluster infographics, and structured `ImageObject` / `VideoObject` JSON-LD schema assets for AI engine citation (Perplexity, Gemini, ChatGPT).
4. **Sanjaya Co-Founder & One-Brief Campaigns (`SanjayaVoiceCommander.js`, `CampaignOrchestratorService.js`):**
   - Allows the founder to say: *"Ethan, create an Instagram post and a Meta ad for our summer launch with a sleek luxury vibe"*, which orchestrates simultaneous visual generation and stages previews in the Sanjaya HUD.
5. **CRM, Outreach & Omnichannel Inbox (`Lead.js`, `Conversation.js`, `AiOutreachDrafter.js`, `OmnichannelInbox.jsx`):**
   - Supplies rich product visual cards, dynamic pricing sheets, and tailored 1-pagers to WhatsApp and email outbound sequences.
6. **Onboarding & Visual Brand Kit (`Workspace.js`, `BusinessBrain.js`, `ScannerService.js`):**
   - Ingests company logos, brand color palettes (primary/secondary/accent hexes), font typography, and client-uploaded reference assets to guide all visual AI generation.
7. **AI Company HQ & Dashboards (`AICompanyHQ.jsx`, `DashboardView.jsx`):**
   - Replaces external placeholder avatar URLs with workspace-themed SVG identity badges and verified executive avatars.

---

## Section 5: Installed Dependencies & Host Binaries

### 1. Root `package.json` Dependencies
- `bcryptjs`: `^2.4.3` (Security auth)
- `cheerio`: `^1.2.0` (Web crawling & HTML extraction)
- `cors`: `^2.8.5` (CORS headers)
- `dotenv`: `^16.4.5` (Environment variables)
- `express`: `^4.21.1` (REST API server)
- `jsonwebtoken`: `^9.0.2` (Authentication tokens)
- `marked`: `^15.0.12` (Markdown compilation)
- `mongoose`: `^8.8.0` (MongoDB ODM)
- `multer`: `^2.5.0` (File uploads)
- `pptxgenjs`: `^4.0.1` (Presentation slide export)
- `socket.io`: `^4.8.1` (Real-time telemetry)
- `concurrently`: `^9.1.0` (Development process orchestration)

### 2. Client `package.json` Dependencies
- `@vitejs/plugin-react`: `^6.1.2`
- `lucide-react`: `^1.61.0` (UI icons)
- `pptxgenjs`: `^4.0.1` (Client-side slide generation)
- `react`: `^19.3.1`
- `react-dom`: `^19.3.1`
- `socket.io-client`: `^4.8.4`
- `vite`: `^8.3.4`
- `oxlint`: `^1.88.0`

### 3. Host Binary Verification: FFmpeg
- Command executed: `ffmpeg -version`
- Status: **NOT INSTALLED** on host environment.
- **Architectural Recommendation for WP-05.5:** Do not depend on local host `ffmpeg` binaries. Instead, utilize cloud serverless video rendering APIs (e.g., Remotion Lambda, Shotstack, or Fal.ai video endpoints) with zero host binary dependencies.

---

## Section 6: Configured Media/Storage Key Status (.env Audit)
> **STRICT SECURITY RULE:** Zero plaintext keys, hashes, or credentials are printed or logged. Only presence (`SET`) or absence (`EMPTY`) is reported.

| Environment Variable | Status | Purpose / Provider |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | **SET** | Primary LLM, Vision, Nano-Banana Image & TTS |
| `OPENAI_API_KEY` | **EMPTY** | OpenAI DALL-E 3 & GPT Image 2 |
| `ANTHROPIC_API_KEY` | **EMPTY** | Anthropic Claude Vision |
| `FAL_KEY` | **EMPTY** | Fal.ai Multi-Model Gateway (Flux / Recraft) |
| `REPLICATE_API_TOKEN` | **EMPTY** | Replicate Serverless Image/Video |
| `RUNWAY_API_KEY` | **EMPTY** | Runway Cinematic Video Engine |
| `KLING_API_KEY` | **EMPTY** | Kling AI Fast Video Reels |
| `HEYGEN_API_KEY` | **EMPTY** | HeyGen AI Avatar & Video Presentation |
| `ELEVENLABS_API_KEY` | **EMPTY** | ElevenLabs Ultra-Realistic TTS |
| `RECRAFT_API_KEY` | **EMPTY** | Recraft V4.1 SVG & Brand Vector Engine |
| `IDEOGRAM_API_KEY` | **EMPTY** | Ideogram 4.5 Ad Typography & Layout |
| `STABILITY_API_KEY` | **EMPTY** | Stability AI SD 3.5 / SDXL |
| `LUMA_API_KEY` | **EMPTY** | Luma Dream Machine Video Engine |
| `CANVA_CLIENT_ID` | **EMPTY** | Canva Connect Autofill Integration |
| `CANVA_CLIENT_SECRET` | **EMPTY** | Canva Connect Secret |
| `CLOUDINARY_URL` | **EMPTY** | Cloudinary Image/Video Management |
| `AWS_ACCESS_KEY_ID` | **EMPTY** | AWS S3 Durable Storage |
| `R2_ACCESS_KEY_ID` | **EMPTY** | Cloudflare R2 S3-Compatible Storage |
| `BLAND_AI_API_KEY` | **EMPTY** | Bland AI Sub-800ms Voice Telephony |
| `OUTSCRAPER_API_KEY` | **EMPTY** | Google Maps & B2B Lead Scraping |
| `APOLLO_API_KEY` | **EMPTY** | Apollo B2B Lead Enrichment |
| `PEXELS_API_KEY` | **EMPTY** | Pexels Commercial Stock API |
| `UNSPLASH_ACCESS_KEY` | **EMPTY** | Unsplash Commercial Stock API |

---

## Section 7: Live Provider Media Model Discovery (Gemini Account)
> Queried directly via `https://generativelanguage.googleapis.com/v1beta/models` using the verified live account key.

The active Google Gemini account currently has **50 active models**, including the following live media-capable model endpoints:

### 1. Image Generation & Vision Models:
- `models/nano-banana-pro-preview` (generateContent, batchGenerateContent)
- `models/gemini-3.1-flash-image` (generateContent, batchGenerateContent)
- `models/gemini-3.1-flash-lite-image` (generateContent, batchGenerateContent)
- `models/gemini-3-pro-image` (generateContent, batchGenerateContent)
- `models/gemini-2.5-flash-image` (generateContent, batchGenerateContent)

### 2. Text-to-Speech (TTS) & Audio Synthesis Models:
- `models/gemini-3.8-flash-tts` (generateContent, batchGenerateContent)
- `models/gemini-3.8-flash-lite-tts` (generateContent, batchGenerateContent)
- `models/gemini-3.1-flash-tts-preview` (generateContent, batchGenerateContent)
- `models/gemini-2.5-flash-preview-tts` (generateContent, countTokens)
- `models/gemini-2.5-pro-preview-tts` (generateContent, batchGenerateContent)

### 3. Core Multimodal & Reasoning Models:
- `models/gemini-3.5-flash-lite` (Active Central Super Admin Primary Model)
- `models/gemini-2.5-pro` (Active Complex Strategy & Long-Context Synthesis Model)
- `models/gemini-2.5-flash` (Active High-Throughput Fallback Model)

---

## Section 8: Asset Persistence & Serving Architecture

### 1. Current State
- Generated images from external providers (e.g. Pollinations, OpenAI DALL-E) currently return ephemeral external URLs. These links expire within 24 to 48 hours, causing broken image icons if viewed later.
- User-uploaded assets (logos, products) are persisted via `LocalStorageAdapter` inside `storage/uploads/private/{workspaceId}/` or `storage/uploads/published/{workspaceId}/`.
- Database metadata is indexed in MongoDB collection `workspaceassets` with strict `{ _id, workspaceId }` scoping.

### 2. Durable Strategy for WP-05.5
To eliminate broken images and protect client assets indefinitely:
1. **Automated Asset Ingestion Pipeline:** Whenever an external AI provider (Gemini, fal.ai, OpenAI, Runway) generates an image or video, the backend server must immediately stream and persist the bytes to workspace storage before returning the URL to the frontend.
2. **Dual-Adapter Durability:**
   - **Local / Self-Hosted Mode:** Persisted to local volume (`storage/uploads/published/{workspaceId}/`).
   - **Cloud Mode:** Persisted to Cloudflare R2 / AWS S3 with custom domain CDN caching (`https://cdn.vyuhox.com/assets/{workspaceId}/{assetId}.webp`).
3. **Optimized Formats:** Automatically convert and compress all generated images to modern `.webp` format and videos to `.mp4` (H.264 / AAC) with auto-generated BlurHash placeholders for zero cumulative layout shift (CLS).
4. **Strict Isolation:** Retain existing `AssetDeliveryService` security checks ensuring Workspace A can never access or delete assets belonging to Workspace B.

---

*This audit document serves as the binding architectural blueprint for WP-05.5.*
