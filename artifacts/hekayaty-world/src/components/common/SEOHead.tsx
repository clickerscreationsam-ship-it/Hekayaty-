import React, { useEffect } from 'react';
import { useAppStore } from '@/stores/useAppStore';
import { trackSeoPageView } from '@/lib/analytics';

export interface SEOHeadProps {
  title?: string;
  exactTitle?: boolean;
  description?: string;
  keywords?: string[];
  canonicalUrl?: string;
  ogImage?: string;
  ogImageAlt?: string;
  ogType?: 'website' | 'article' | 'book' | 'profile';
  author?: string;
  publishedTime?: string;
  noIndex?: boolean;
  alternateLinks?: Array<{ hreflang: string; href: string }>;
  jsonLd?: Record<string, any> | Array<Record<string, any>>;
}

export const SITE_URL =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'hekayaty.com' || window.location.hostname === 'www.hekayaty.com')
    ? 'https://hekayaty.com'
    : 'https://hekayaty-v3.vercel.app';
export const DEFAULT_SITE_TITLE = 'حكاياتي | اكتشف الروايات والكتب والكتّاب العرب';
export const DEFAULT_DESCRIPTION =
  'اكتشف الروايات والكتب العربية والكتّاب والأعمال الأصلية على حكاياتي. استكشف عوالم أدبية جديدة، وتعرّف على الكتّاب، واعثر على حكايتك القادمة.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/og-cover.jpg`;

export function normalizeClientPathname(rawPath: string): string {
  const withoutHash = String(rawPath || '/').split('#')[0] || '/';
  const withoutQuery = withoutHash.split('?')[0] || '/';
  let cleaned = withoutQuery.trim();
  if (!cleaned.startsWith('/')) cleaned = `/${cleaned}`;
  cleaned = cleaned.replace(/\/{2,}/g, '/');
  if (cleaned.length > 1 && cleaned.endsWith('/')) cleaned = cleaned.slice(0, -1);
  return cleaned || '/';
}

export function normalizeClientCanonical(rawUrlOrPath?: string, lang: 'ar' | 'en' = 'ar'): string {
  let pathname = '/';
  const source = rawUrlOrPath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  try {
    if (source.startsWith('http://') || source.startsWith('https://')) {
      pathname = normalizeClientPathname(new URL(source).pathname);
    } else {
      pathname = normalizeClientPathname(source);
    }
  } catch {
    pathname = normalizeClientPathname(source);
  }
  const base = pathname === '/' ? `${SITE_URL}/` : `${SITE_URL}${pathname}`;
  return lang === 'en' ? `${base}?lang=en` : base;
}

export function buildClientAlternates(rawUrlOrPath?: string): Array<{ hreflang: string; href: string }> {
  const arHref = normalizeClientCanonical(rawUrlOrPath, 'ar');
  const enHref = normalizeClientCanonical(rawUrlOrPath, 'en');
  return [
    { hreflang: 'ar', href: arHref },
    { hreflang: 'en', href: enHref },
    { hreflang: 'x-default', href: arHref },
  ];
}

export function toAbsoluteOgImage(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return DEFAULT_OG_IMAGE;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  if (trimmed.startsWith('/')) return `${SITE_URL}${trimmed}`;
  return `${SITE_URL}/${trimmed}`;
}

export function SEOHead({
  title,
  exactTitle = false,
  description = DEFAULT_DESCRIPTION,
  keywords,
  canonicalUrl,
  ogImage = DEFAULT_OG_IMAGE,
  ogImageAlt,
  ogType = 'website',
  author,
  publishedTime,
  noIndex = false,
  alternateLinks,
  jsonLd,
}: SEOHeadProps) {
  const { language } = useAppStore();

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const langCode: 'ar' | 'en' = language === 'en' ? 'en' : 'ar';
    const isArabic = langCode === 'ar';

    // 1. Language, direction & anti-auto-translation attributes
    document.documentElement.lang = langCode;
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('translate', 'no');
    document.documentElement.classList.add('notranslate');

    // 2. Document Title
    const brandSuffix = isArabic ? 'حكاياتي' : 'Hekayaty';
    const fullTitle = title
      ? exactTitle
        ? title
        : `${title} | ${brandSuffix}`
      : isArabic
      ? DEFAULT_SITE_TITLE
      : 'Hekayaty | Discover Arabic Books, Novels & Writers';
    document.title = fullTitle;

    const setMeta = (nameAttr: string, key: string, content: string) => {
      let el = document.querySelector(`meta[${nameAttr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(nameAttr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // 3. Standard Meta
    setMeta('name', 'description', description);
    if (keywords && keywords.length > 0) {
      setMeta('name', 'keywords', keywords.join(', '));
    }
    setMeta(
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    if (author) setMeta('name', 'author', author);

    // 4. Canonical URL & OG Image Normalization
    const resolvedCanonical = normalizeClientCanonical(canonicalUrl, langCode);
    const resolvedOgImage = toAbsoluteOgImage(ogImage);
    const resolvedOgAlt = ogImageAlt || title || fullTitle;

    setMeta('property', 'og:title', title || fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', ogType);
    setMeta('property', 'og:url', resolvedCanonical);
    setMeta('property', 'og:image', resolvedOgImage);
    setMeta('property', 'og:image:alt', resolvedOgAlt);
    setMeta('property', 'og:site_name', isArabic ? 'حكاياتي | HEKAYATY' : 'Hekayaty');
    setMeta('property', 'og:locale', isArabic ? 'ar_SA' : 'en_US');
    setMeta('property', 'og:locale:alternate', isArabic ? 'en_US' : 'ar_SA');
    if (publishedTime) {
      setMeta('property', 'article:published_time', publishedTime);
    }

    // 5. Twitter / X Card
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:site', '@hekayatyn6');
    setMeta('name', 'twitter:title', title || fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', resolvedOgImage);

    // 6. Canonical link
    let linkCanonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.setAttribute('rel', 'canonical');
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute('href', resolvedCanonical);

    // 6.5 Localized hreflang alternates
    document
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((node) => node.remove());
    if (!noIndex) {
      const resolvedAlternates =
        alternateLinks && alternateLinks.length > 0
          ? alternateLinks
          : buildClientAlternates(canonicalUrl);
      for (const alt of resolvedAlternates) {
        const linkEl = document.createElement('link');
        linkEl.setAttribute('rel', 'alternate');
        linkEl.setAttribute('hreflang', alt.hreflang);
        linkEl.setAttribute('href', alt.href);
        linkEl.setAttribute('data-seo-alternate', 'true');
        document.head.appendChild(linkEl);
      }
    }

    // 7. Dynamic JSON-LD structured data injection
    document
      .querySelectorAll('script[data-dynamic-jsonld="true"], #dynamic-jsonld')
      .forEach((n) => n.remove());
    if (jsonLd && !noIndex) {
      const schemas = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      for (const schema of schemas) {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-dynamic-jsonld', 'true');
        script.text = JSON.stringify(schema).replace(/</g, '\\u003c');
        document.head.appendChild(script);
      }
    }

    // 8. Optional GA4 pageview tracking when configured
    trackSeoPageView(
      typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/',
      fullTitle,
      langCode
    );

    return () => {
      if (typeof document !== 'undefined') {
        document
          .querySelectorAll('link[data-seo-alternate="true"]')
          .forEach((node) => node.remove());
      }
    };
  }, [
    title,
    exactTitle,
    description,
    keywords,
    canonicalUrl,
    ogImage,
    ogImageAlt,
    ogType,
    author,
    publishedTime,
    noIndex,
    alternateLinks,
    jsonLd,
    language,
  ]);

  return null;
}
