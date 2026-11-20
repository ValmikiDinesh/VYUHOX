/**
 * src/services/seo/AeoIntelligenceService.js
 * 
 * WP-06: 100% Live LLM AEO & Schema Generator
 * 
 * Powered by centralized LlmGatewayService ('seoAeo' module) grounded strictly in
 * verified crawl metrics and UniversalBusinessContext (Living Brain, Brand Voice & Proof Library).
 * 
 * STRICT ZERO-HARDCODE LAW: Zero static JSON-LD templates, zero fallback /llms.txt,
 * honest LLM_UNAVAILABLE error reporting on outage.
 */

import { LlmGatewayService } from '../ai/LlmGatewayService.js';
import { UniversalBusinessContext } from '../ai/UniversalBusinessContext.js';

export class AeoIntelligenceService {
  /**
   * Synthesizes full AEO Intelligence Pack:
   * 1. AEO Citation Readiness Assessment
   * 2. Business-Accurate JSON-LD Structured Data Pack
   * 3. Markdown /llms.txt Declaration File
   * 4. Topical Content Clusters & Buyer Q&A Map
   */
  static async synthesizeAeoPack({ workspaceId, crawlResult }) {
    if (!workspaceId) {
      throw new Error('workspaceId is required for AeoIntelligenceService');
    }
    if (!crawlResult || !crawlResult.technicalMetrics) {
      throw new Error('crawlResult with technicalMetrics is required for AeoIntelligenceService');
    }

    // 1. Fetch Universal Business Context (Living Brain, Brand Voice, Proof Library)
    let businessIntel = null;
    let formattedContext = '';
    try {
      businessIntel = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
      formattedContext = UniversalBusinessContext.formatIntelligenceForPrompt(businessIntel);
    } catch (err) {
      console.warn('[AeoIntelligenceService] Context fetch warning:', err.message);
    }

    const metrics = crawlResult.technicalMetrics;
    const businessName = businessIntel?.companyName || 'Enterprise';
    const brandVoice = businessIntel?.brandVoiceAndProof || {};

    const systemInstruction = `You are VYUHOX's Principal AEO (Answer Engine Optimization) & Semantic Search Architect.
Your mandate is to analyze live website crawl signals and enterprise business context to engineer complete AI Answer Engine visibility across ChatGPT Search, Google Gemini Live, Perplexity AI, and Claude.

STRICT ZERO-HARDCODE ARCHITECTURAL LAW:
1. Every piece of analysis, JSON-LD schema, /llms.txt declaration, and content cluster MUST be authentically synthesized for ${businessName} using their real business details, verified proof points, and crawl evidence.
2. ZERO placeholder text (NEVER use "Acme Corp", "John Doe", "example.com", or fabricated testimonials).
3. JSON-LD schemas must be valid Schema.org vocabulary.
4. If Brand Voice bans words, strictly avoid them.
5. Output STRICTLY valid JSON matching the exact output schema.`;

    const userPrompt = `LIVE WEBSITE TECHNICAL CRAWL RESULTS:
- Target URL: ${crawlResult.url}
- Final URL: ${crawlResult.finalUrl}
- HTTPS Active: ${metrics.isHttps}
- HTTP Status: ${metrics.httpStatus} (TTFB: ${metrics.ttfbMs}ms)
- Page Title: "${metrics.title}" (${metrics.titleLength} chars)
- Meta Description: "${metrics.metaDescription}" (${metrics.metaDescriptionLength} chars)
- Canonical: "${metrics.canonicalUrl}"
- H1 Headings (${metrics.h1Count}): ${metrics.h1Headings.join(' | ') || 'None'}
- Top H2 Headings (${metrics.h2Count}): ${metrics.h2Headings.join(' | ') || 'None'}
- Image Alt Coverage: ${metrics.totalImages - metrics.missingAltCount}/${metrics.totalImages} images have alt text
- Visible Word Count: ${metrics.wordCount} words
- Existing JSON-LD Schemas on Page: ${metrics.existingJsonLdTypes.join(', ') || 'None detected'}
- robots.txt AI Bot Disallow: GPTBot=${metrics.robotsTxt.gptBotBlocked}, PerplexityBot=${metrics.robotsTxt.perplexityBotBlocked}, ClaudeBot=${metrics.robotsTxt.claudeBotBlocked}, Google-Extended=${metrics.robotsTxt.googleExtendedBlocked}
- sitemap.xml: ${metrics.sitemapXml.found ? 'Found' : 'Not found'}
- /llms.txt on Server: ${metrics.llmsTxt.found ? 'Found' : 'Not found'}
- Technical Audit Score: ${crawlResult.technicalScore}/100

ENTERPRISE BUSINESS CONTEXT & BRAND VOICE:
${formattedContext || `Business: ${businessName}`}

${brandVoice.toneStyle ? `TONE & EXECUTIVE STYLE: ${brandVoice.toneStyle}` : ''}
${brandVoice.bannedWords?.length ? `STRICT BANNED WORDS: ${brandVoice.bannedWords.join(', ')}` : ''}

TASK:
Produce the complete, copy-ready AEO Intelligence Pack for ${businessName}.
Output STRICTLY valid JSON matching this exact structure:
{
  "aeoAnalysis": {
    "readinessScore": 75,
    "summary": "2-3 sentence executive assessment of how well ChatGPT, Gemini, and Perplexity understand and recommend this company right now based on technical crawl and entity signals.",
    "entityGaps": [
      "Exact entity gap 1 (e.g. Missing clear Founder/Leadership Schema binding the company to its core patents)",
      "Exact entity gap 2"
    ],
    "unansweredBuyerQuestions": [
      "High-intent question buyers ask AI engines that this page fails to explicitly answer",
      "Second high-intent question"
    ],
    "priorityFixes": [
      "Tactical fix 1 with highest citation impact",
      "Tactical fix 2"
    ],
    "aiEngineVisibility": {
      "chatGpt": "STRONG" | "MODERATE" | "UNCERTAIN",
      "gemini": "STRONG" | "MODERATE" | "UNCERTAIN",
      "perplexity": "STRONG" | "MODERATE" | "UNCERTAIN",
      "claude": "STRONG" | "MODERATE" | "UNCERTAIN"
    }
  },
  "jsonLdSchemas": [
    {
      "schemaType": "Organization" | "LocalBusiness" | "SoftwareApplication",
      "title": "Primary Entity Schema",
      "schemaJson": {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "${businessName}",
        "url": "${crawlResult.finalUrl}",
        "description": "Factual business description grounded in actual context"
      }
    },
    {
      "schemaType": "FAQPage",
      "title": "AEO High-Intent Q&A Schema",
      "schemaJson": {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "High-intent buyer question",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Factual answer referencing proof points"
            }
          }
        ]
      }
    },
    {
      "schemaType": "Service" | "Product",
      "title": "Core Offering & Pricing Schema",
      "schemaJson": {
        "@context": "https://schema.org",
        "@type": "Service",
        "name": "Core Service Name from context",
        "provider": {
          "@type": "Organization",
          "name": "${businessName}"
        }
      }
    }
  ],
  "llmsTxt": {
    "content": "# ${businessName}\\n\\n> Executive Value Proposition\\n\\n## Overview\\nConcise 2-paragraph factual summary for LLM answer engines.\\n\\n## Core Solutions\\n- **Solution 1**: Details\\n\\n## Target Audience\\n- Persona\\n\\n## Verified Proof Points\\n- Real metric\\n\\n## Canonical Links\\n- Website: ${crawlResult.finalUrl}"
  },
  "contentClusters": [
    {
      "pillarTopic": "Pillar Theme Name",
      "clusterArticles": [
        "Supporting In-Depth Article 1",
        "Supporting In-Depth Article 2",
        "Supporting In-Depth Article 3"
      ],
      "buyerQuestions": [
        "Question 1 buyers ask ChatGPT about this topic",
        "Question 2"
      ],
      "recommendedSocialPost": {
        "platform": "LINKEDIN",
        "type": "CAROUSEL",
        "title": "Executive Hook for Social Studio",
        "scriptHook": "First 3 seconds hook",
        "caption": "Post body",
        "hashtags": ["#Topic", "#B2B"]
      },
      "recommendedAdAngle": {
        "platform": "META_WHATSAPP",
        "headline": "High-converting Ad Headline",
        "primaryText": "Ad copy targeting this cluster",
        "callToAction": "LEARN_MORE"
      }
    }
  ]
}`;

    // 2. Call Centralized LlmGatewayService
    let llmRes = null;
    try {
      llmRes = await LlmGatewayService.execute({
        workspaceId,
        module: 'seoAeo',
        tier: 'deep',
        prompt: userPrompt,
        systemInstruction,
        jsonResponse: true,
        maxOutputTokens: 2400,
        temperature: 0.25,
        timeoutMs: 30000,
      });
    } catch (llmErr) {
      console.warn('[AeoIntelligenceService] LLM Gateway call failed:', llmErr.message);
      return {
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        error: llmErr.message || 'Central AI LLM synthesis unavailable for AEO generation.',
      };
    }

    // 3. Parse and Validate Output
    let parsed = llmRes?.parsedJson;
    if (!parsed && typeof llmRes?.text === 'string') {
      try {
        const clean = llmRes.text.replace(/```json|```/g, '').trim();
        parsed = JSON.parse(clean);
      } catch (pErr) {
        console.warn('[AeoIntelligenceService] JSON parse error:', pErr.message);
      }
    }

    if (!parsed || !parsed.aeoAnalysis || !Array.isArray(parsed.jsonLdSchemas) || !parsed.llmsTxt) {
      return {
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        error: 'LLM returned malformed AEO response structure.',
      };
    }

    // Ensure llmsTxt characterCount is set
    const llmsTxtContent = parsed.llmsTxt.content || '';
    const llmsTxtObj = {
      content: llmsTxtContent,
      characterCount: llmsTxtContent.length,
    };

    return {
      success: true,
      liveLlm: true,
      aeoAnalysis: parsed.aeoAnalysis,
      jsonLdSchemas: parsed.jsonLdSchemas,
      llmsTxt: llmsTxtObj,
      contentClusters: Array.isArray(parsed.contentClusters) ? parsed.contentClusters : [],
      llmTelemetry: {
        provider: llmRes.provider || llmRes.llmTelemetry?.provider || 'gateway',
        model: llmRes.model || llmRes.llmTelemetry?.model || 'deep',
        latencyMs: llmRes.latencyMs || llmRes.llmTelemetry?.latencyMs || 0,
        liveLlm: true,
      },
    };
  }
}

export default AeoIntelligenceService;
