import { useEffect } from 'react';

/**
 * Sets route-specific SEO & AEO meta tags and JSON-LD schema dynamically in the DOM head.
 */
export default function SeoHead({
  title = 'VYUHOX — The Autonomous AI Company Platform',
  description = 'Replace human agency bloat with autonomous AI executives and multi-agent revenue teams. Sanjaya omniscient voice co-founder, waterfall lead discovery, autonomous ads, and AI CRM.',
  canonicalUrl,
  ogType = 'website',
  schema,
}) {
  useEffect(() => {
    // 1. Update Title
    const formattedTitle = title.includes('VYUHOX') ? title : `${title} | VYUHOX`;
    document.title = formattedTitle;

    // Helper to update or create meta tags
    const setMetaTag = (attrName, attrValue, content) => {
      let element = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attrName, attrValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', content);
    };

    // 2. Standard Meta Tags
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', formattedTitle);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:type', ogType);

    const href = canonicalUrl || (typeof window !== 'undefined' ? window.location.href.split('?')[0] : 'https://vyuhox.com');
    setMetaTag('property', 'og:url', href);

    // 3. Canonical Link
    let canonicalLink = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', href);

    // 4. JSON-LD Schema
    const schemaId = 'vyuhox-jsonld-schema';
    let scriptTag = document.getElementById(schemaId);
    if (schema) {
      if (!scriptTag) {
        scriptTag = document.createElement('script');
        scriptTag.id = schemaId;
        scriptTag.type = 'application/ld+json';
        document.head.appendChild(scriptTag);
      }
      scriptTag.textContent = JSON.stringify(schema);
    } else if (scriptTag) {
      scriptTag.remove();
    }
  }, [title, description, canonicalUrl, ogType, schema]);

  return null;
}
