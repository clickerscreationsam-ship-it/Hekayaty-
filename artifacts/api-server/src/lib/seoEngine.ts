import { fetchAllRows, supabaseAdmin } from './supabase';
import { isDraft, syncPublicationStatuses } from './publicationStatus';
import { buildFallbackUsername, communityService, profilePathForRole } from '../services/communityService';

export const SITE_URL = 'https://hekayaty-v3.vercel.app';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/og-cover.jpg`;
export const SITE_LOGO_URL = `${SITE_URL}/favicon.svg`;

export function resolveRequestSiteUrl(
  headers?: Record<string, string | string[] | undefined>
): string {
  const rawHost = headers?.['x-forwarded-host'] || headers?.host;
  const hostVal = (Array.isArray(rawHost) ? rawHost[0] : String(rawHost || ''))
    .split(',')[0]
    .trim()
    .toLowerCase()
    .split(':')[0];
  if (hostVal === 'hekayaty.com' || hostVal === 'www.hekayaty.com') {
    return 'https://hekayaty.com';
  }
  return SITE_URL;
}

export function applySiteUrl(content: string, siteUrl: string): string {
  if (!siteUrl || siteUrl === SITE_URL) return content;
  return content.split(SITE_URL).join(siteUrl);
}

export type SeoLang = 'ar' | 'en';

export interface SitemapAlternate {
  hreflang: 'ar' | 'en' | 'x-default';
  href: string;
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: string;
  alternates?: SitemapAlternate[];
}

export interface SeoInternalLink {
  href: string;
  label: string;
}

export interface RenderedSeoPayload {
  statusCode: number;
  lang: SeoLang;
  dir: 'rtl' | 'ltr';
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article' | 'book' | 'profile';
  ogImage: string;
  ogImageAlt: string;
  robots: string;
  alternates: SitemapAlternate[];
  jsonLd: Record<string, any>[];
  h1: string;
  subtitle?: string;
  paragraphs: string[];
  heroImage?: { src: string; alt: string };
  breadcrumbs: SeoInternalLink[];
  links: SeoInternalLink[];
}

const CRAWLER_USER_AGENT_RE =
  /(googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|applebot|facebookexternalhit|facebot|twitterbot|whatsapp|linkedinbot|slackbot|discordbot|telegrambot|gptbot|oai-searchbot|claudebot|perplexitybot|adsbot-google|mediapartners-google|chrome-lighthouse)/i;

const PRIVATE_PREFIXES = [
  '/admin',
  '/publishing-studio',
  '/editorial',
  '/following',
  '/my-series',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/welcome',
  '/welcome-aboard',
  '/subscribe/payment',
  '/subscribe/redeem',
  '/reader',
  '/voting',
];

export function isSearchCrawler(userAgent: string | string[] | undefined): boolean {
  const ua = Array.isArray(userAgent) ? userAgent.join(' ') : String(userAgent || '');
  if (!ua) return false;
  return CRAWLER_USER_AGENT_RE.test(ua);
}

export function detectSeoLang(query: Record<string, unknown> | URLSearchParams | undefined): SeoLang {
  if (!query) return 'ar';
  let raw: unknown;
  if (query instanceof URLSearchParams) {
    raw = query.get('lang');
  } else {
    raw = query.lang;
  }
  const normalized = String(raw || '').trim().toLowerCase();
  return normalized === 'en' ? 'en' : 'ar';
}

export function normalizePathname(rawPath: string): string {
  const withoutHash = String(rawPath || '/').split('#')[0] || '/';
  const withoutQuery = withoutHash.split('?')[0] || '/';
  let cleaned = withoutQuery.trim();
  if (!cleaned.startsWith('/')) {
    cleaned = `/${cleaned}`;
  }
  cleaned = cleaned.replace(/\/{2,}/g, '/');
  if (cleaned.length > 1 && cleaned.endsWith('/')) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned || '/';
}

export function normalizeCanonicalUrl(rawPathOrUrl: string, lang: SeoLang = 'ar'): string {
  let pathname = '/';
  try {
    if (rawPathOrUrl.startsWith('http://') || rawPathOrUrl.startsWith('https://')) {
      const parsed = new URL(rawPathOrUrl);
      pathname = normalizePathname(parsed.pathname);
    } else {
      pathname = normalizePathname(rawPathOrUrl);
    }
  } catch {
    pathname = normalizePathname(rawPathOrUrl);
  }

  const base = pathname === '/' ? `${SITE_URL}/` : `${SITE_URL}${pathname}`;
  return lang === 'en' ? `${base}?lang=en` : base;
}

export function buildAlternateLinks(rawPath: string): SitemapAlternate[] {
  const pathname = normalizePathname(rawPath);
  const arHref = normalizeCanonicalUrl(pathname, 'ar');
  const enHref = normalizeCanonicalUrl(pathname, 'en');
  return [
    { hreflang: 'ar', href: arHref },
    { hreflang: 'en', href: enHref },
    { hreflang: 'x-default', href: arHref },
  ];
}

export function toAbsoluteAssetUrl(rawUrl: string | null | undefined): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return DEFAULT_OG_IMAGE;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${SITE_URL}${trimmed}`;
  }
  return `${SITE_URL}/${trimmed}`;
}

export function isPrivateOrNonIndexablePath(rawPath: string): boolean {
  const pathname = normalizePathname(rawPath).toLowerCase();
  if (pathname === '/profile') return true;
  if (PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true;
  }
  if (
    /^\/comics\/[^/]+\/read$/i.test(pathname) ||
    /^\/stories\/[^/]+\/read$/i.test(pathname) ||
    /^\/series\/[^/]+\/read\/[^/]+$/i.test(pathname) ||
    /^\/mystery\/[^/]+\/episode\/[^/]+$/i.test(pathname)
  ) {
    return true;
  }
  return false;
}

export function escapeXml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateRobotsTxt(siteUrl: string = SITE_URL): string {
  return [
    `# Robots.txt for Hekayaty (${siteUrl.replace(/^https?:\/\//, '')})`,
    'User-agent: *',
    'Allow: /',
    'Allow: /about-us',
    'Allow: /discover',
    'Allow: /stories',
    'Allow: /comics',
    'Allow: /series',
    'Allow: /selected',
    'Allow: /characters',
    'Allow: /worlds',
    'Allow: /timeline',
    'Allow: /encyclopedia',
    'Allow: /news',
    'Allow: /events',
    'Allow: /carnival/',
    'Allow: /community',
    'Allow: /writer/',
    'Allow: /publisher/',
    'Allow: /awards',
    'Allow: /card-game',
    'Allow: /mystery',
    'Allow: /subscribe',
    'Allow: /assets/',
    'Allow: /favicon.svg',
    '',
    '# Private, Account, Auth, Admin & Reader Routes',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /publishing-studio',
    'Disallow: /editorial',
    'Disallow: /profile',
    'Disallow: /following',
    'Disallow: /my-series',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /welcome',
    'Disallow: /welcome-aboard',
    'Disallow: /subscribe/payment',
    'Disallow: /subscribe/redeem',
    'Disallow: /reader',
    'Disallow: /voting/',
    'Disallow: /comics/*/read',
    'Disallow: /stories/*/read',
    'Disallow: /series/*/read/',
    'Disallow: /mystery/*/episode/',
    'Disallow: /api/',
    'Disallow: /mockup/',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

export function generateSitemapIndexXml(
  sitemaps: Array<{ loc: string; lastmod: string }>
): string {
  const rows = sitemaps
    .map(
      (item) =>
        `  <sitemap>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>\n  </sitemap>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</sitemapindex>\n`;
}

export function generateUrlSetXml(entries: SitemapUrlEntry[]): string {
  const rows = entries
    .map((entry) => {
      const lines = [`    <loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      if (entry.changefreq) lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
      if (entry.priority) lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
      if (entry.alternates?.length) {
        for (const alt of entry.alternates) {
          lines.push(
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
          );
        }
      }
      return `  <url>\n${lines.join('\n')}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows}\n</urlset>\n`;
}

interface StaticPortalDefinition {
  path: string;
  priority: string;
  changefreq: SitemapUrlEntry['changefreq'];
  ar: { title: string; description: string; h1: string; subtitle: string; paragraphs: string[] };
  en: { title: string; description: string; h1: string; subtitle: string; paragraphs: string[] };
}

export const STATIC_PORTAL_PAGES: StaticPortalDefinition[] = [
  {
    path: '/',
    priority: '1.0',
    changefreq: 'daily',
    ar: {
      title: 'حكاياتي | اكتشف الروايات والكتب والكتّاب العرب',
      description:
        'اكتشف الروايات والكتب العربية والكتّاب والأعمال الأصلية على حكاياتي. استكشف عوالم أدبية جديدة، وتعرّف على الكتّاب، واعثر على حكايتك القادمة.',
      h1: 'حكاياتي — منصة الروايات والكتب والأعمال القصصية العربية',
      subtitle: 'منصة أدبية تفاعلية تجمع القراء والكتّاب ودور النشر في أكوان قصصية مترابطة.',
      paragraphs: [
        'اكتشف روايات عربية جديدة، وقصصاً مصورة أصلية، وسلاسل حكاياتي الحصرية، وتابع نخبة من الكتّاب ودور النشر العربية.',
      ],
    },
    en: {
      title: 'Hekayaty | Discover Arabic Books, Novels & Writers',
      description:
        'Discover Arabic books, novels, writers, and original stories on Hekayaty. Explore new literary worlds, connect with writers, and discover your next favorite story.',
      h1: 'Hekayaty — Discover Arabic Books, Novels, Writers & Original Story Worlds',
      subtitle: 'An Arabic-first literary and storytelling platform connecting readers, authors, publishers, and original creative universes.',
      paragraphs: [
        'Read Arabic novels, explore interconnected fictional universes, follow emerging Arabic writers, and discover curated works from publishing partners.',
      ],
    },
  },
  {
    path: '/about-us',
    priority: '0.85',
    changefreq: 'monthly',
    ar: {
      title: 'من نحن | حكاية حكاياتي ورؤيتنا لعالم القصص',
      description:
        'اكتشف حكاية حكاياتي، المنصة التي تجمع القراء والكتّاب ودور النشر، وتفتح آفاقًا جديدة للإبداع والقصص والأعمال الأصلية.',
      h1: 'كل حكاية عظيمة بدأت بحلم',
      subtitle: 'وهذه هي حكاية حكاياتي — من فكرة بين الأصدقاء إلى منظومة لصناعة العوالم القصصية.',
      paragraphs: [
        'بدأت حكاياتي بحلم المؤسس MN، وتطورت مع المؤسس المشارك AH في 2024 و2025، ثم دخلت مرحلة التوسع بقيادة المدير التنفيذي SS وفريق إبداعي متكامل.',
      ],
    },
    en: {
      title: 'About Hekayaty | Our Story, Vision & Creative Universe',
      description:
        'Discover the story of Hekayaty, a creative storytelling platform connecting readers, writers, publishers, and original story worlds.',
      h1: 'Every Great Story Begins With a Dream.',
      subtitle: 'And this is the story of Hekayaty.',
      paragraphs: [
        'Founded by MN, developed alongside co-founder AH during 2024–2025, and expanding under CEO SS and a dedicated team building a storytelling and original productions ecosystem.',
      ],
    },
  },
  {
    path: '/discover',
    priority: '0.9',
    changefreq: 'daily',
    ar: {
      title: 'اكتشف الكتب والروايات والعوالم | حكاياتي',
      description:
        'ابحث واكتشف مئات الروايات العربية والقصص المصورة والسلاسل والشخصيات والعوالم الخيالية على منصة حكاياتي.',
      h1: 'اكتشف مكتبة حكاياتي العربية',
      subtitle: 'تصفح الروايات والكتب والقصص المصورة حسب التصنيف والنوع الأدبي.',
      paragraphs: [
        'محرك البحث الأدبي في حكاياتي يتيح لك الوصول الفوري إلى الروايات العربية، قصص الفانتازيا، الكوميكس، والشخصيات الخيالية.',
      ],
    },
    en: {
      title: 'Discover Arabic Novels, Books & Worlds | Hekayaty',
      description:
        'Search and explore Arabic novels, illustrated comics, series, characters, and fictional universes on Hekayaty.',
      h1: 'Discover the Hekayaty Literary Catalog',
      subtitle: 'Browse Arabic books, fantasy novels, comics, and original series.',
      paragraphs: [
        'Explore curated Arabic stories, genre collections, writers, and original literary worlds.',
      ],
    },
  },
  {
    path: '/stories',
    priority: '0.9',
    changefreq: 'daily',
    ar: {
      title: 'روايات وقصص عربية أونلاين | مكتبة حكاياتي',
      description:
        'اقرأ أحدث الروايات العربية وقصص الفانتازيا والخيال العلمي والغموض أونلاين بأقلام كتّاب عرب مبدعين على حكاياتي.',
      h1: 'الروايات والقصص العربية',
      subtitle: 'أعمال أدبية مختارة وروايات رقمية من كتّاب حكاياتي ودور النشر الشريكة.',
      paragraphs: [
        'استمتع بقراءة الروايات العربية أونلاين عبر قارئ رقمي مريح يدعم اللغة العربية وتفاصيل العوالم القصصية.',
      ],
    },
    en: {
      title: 'Arabic Novels & Short Stories Online | Hekayaty',
      description:
        'Read Arabic novels and original stories online across fantasy, mystery, sci-fi, and contemporary fiction on Hekayaty.',
      h1: 'Arabic Novels & Stories',
      subtitle: 'Read original digital novels and curated literary works on Hekayaty.',
      paragraphs: [
        'Explore original Arabic stories and novels crafted by writers and independent publishers.',
      ],
    },
  },
  {
    path: '/comics',
    priority: '0.9',
    changefreq: 'daily',
    ar: {
      title: 'قصص مصورة وكوميكس عربية | حكاياتي',
      description:
        'تصفح واقرأ أضخم مكتبة للكوميكس والقصص المصورة العربية ذات الحبكة المترابطة والرسومات الأصلية على حكاياتي.',
      h1: 'القصص المصورة والكوميكس',
      subtitle: 'أعداد مصورة أصلية وسلاسل بصرية من صنّاع الكوميكس العرب.',
      paragraphs: [
        'شاهد أعداد الكوميكس العربية واستكشف السلاسل البصرية والشخصيات المرسومة باحترافية.',
      ],
    },
    en: {
      title: 'Arabic Comics & Graphic Novels | Hekayaty',
      description:
        'Browse and read original Arabic comics and interconnected graphic novel issues on Hekayaty.',
      h1: 'Arabic Comics & Graphic Novels',
      subtitle: 'Original illustrated issues and visual storytelling series.',
      paragraphs: [
        'Explore Arabic graphic storytelling crafted by writers and comic artists.',
      ],
    },
  },
  {
    path: '/series',
    priority: '0.9',
    changefreq: 'daily',
    ar: {
      title: 'سلاسل حكاياتي — روايات وكوميكس متسلسلة | حكاياتي',
      description:
        'تابع سلاسل حكاياتي الأصلية والحلقات الأسبوعية والفصول المتجددة للروايات والقصص المصورة العربية.',
      h1: 'منصة السلاسل الأدبية والمصورة',
      subtitle: 'مواسم وفصول متجددة للروايات والسلاسل الأصلية والمختارة.',
      paragraphs: [
        'اكتشف السلاسل الأدبية العربية وتابع حلقاتها وفصولها أولاً بأول.',
      ],
    },
    en: {
      title: 'Serialized Arabic Novels & Comic Series | Hekayaty',
      description:
        'Follow ongoing Arabic book series, episodic novels, and serialized graphic stories on Hekayaty.',
      h1: 'Hekayaty Serialized Stories & Series',
      subtitle: 'Ongoing seasons, chapters, and episodic story worlds.',
      paragraphs: [
        'Follow serialized novels and illustrated series updated chapter by chapter.',
      ],
    },
  },
  {
    path: '/community',
    priority: '0.9',
    changefreq: 'daily',
    ar: {
      title: 'مجتمع حكاياتي — اكتشف الكتّاب ودور النشر العربية',
      description:
        'تعرّف على الكتّاب العرب ودور النشر المشاركة في منصة حكاياتي وتابع أحدث إصداراتهم وأعمالهم الأدبية.',
      h1: 'مجتمع حكاياتي — الكتّاب ودور النشر',
      subtitle: 'دليل المبدعين والكتّاب ودور النشر العربية على منصة حكاياتي.',
      paragraphs: [
        'اكتشف الكتّاب العرب ودور النشر، وتصفح ملفاتهم العامة وإصداراتهم المنشورة.',
      ],
    },
    en: {
      title: 'Hekayaty Community — Discover Arabic Writers & Publishers',
      description:
        'Meet Arabic authors and publishing houses on Hekayaty. Explore verified writer profiles, catalogs, and published books.',
      h1: 'Hekayaty Literary Community',
      subtitle: 'Discover Arabic writers, authors, and partner publishing houses.',
      paragraphs: [
        'Explore public profiles of Arabic writers and publishing houses and discover their books.',
      ],
    },
  },
  {
    path: '/selected',
    priority: '0.85',
    changefreq: 'weekly',
    ar: {
      title: 'حكاياتي المختارة — أعمال دور النشر المختارة | حكاياتي',
      description:
        'مجموعة منتقاة من الروايات والكتب الأدبية لدور النشر العربية والكتّاب المعتمدين ضمن قسم حكاياتي المختارة.',
      h1: 'حكاياتي المختارة',
      subtitle: 'إصدارات أدبية منتقاة بالتعاون مع نخبة دور النشر والكتّاب.',
      paragraphs: [
        'استعرض الكتب والروايات المختارة بعناية لتناسب ذائقة القارئ العربي.',
      ],
    },
    en: {
      title: 'Hekayaty Selected — Curated Arabic Books & Publishers',
      description:
        'Curated selection of Arabic books and literary works published in partnership with Arabic publishing houses.',
      h1: 'Hekayaty Selected Catalog',
      subtitle: 'Handpicked books and novels from partner publishing houses.',
      paragraphs: [
        'Browse curated literary releases featured under Hekayaty Selected.',
      ],
    },
  },
  {
    path: '/characters',
    priority: '0.8',
    changefreq: 'weekly',
    ar: {
      title: 'سجل الأبطال والشخصيات الخيالية | حكاياتي',
      description:
        'تعرّف على شخصيات وأبطال العوالم القصصية في حكاياتي، قدراتهم، انتماءاتهم، وتاريخهم في الأكوان الأدبية.',
      h1: 'سجل الأبطال والشخصيات',
      subtitle: 'موسوعة الشخصيات الأصلية عبر عوالم وروايات حكاياتي.',
      paragraphs: [
        'استكشف تفاصيل الشخصيات الأدبية وعلاقاتها داخل عوالم حكاياتي.',
      ],
    },
    en: {
      title: 'Fictional Characters Directory | Hekayaty',
      description:
        'Explore original heroes, villains, and fictional characters from the literary worlds of Hekayaty.',
      h1: 'Hekayaty Character Registry',
      subtitle: 'Profiles, lore, and affiliations across Hekayaty universes.',
      paragraphs: [
        'Discover characters spanning Hekayaty novels, comics, and original productions.',
      ],
    },
  },
  {
    path: '/worlds',
    priority: '0.8',
    changefreq: 'weekly',
    ar: {
      title: 'العوالم والأكوان الخيالية العربية | حكاياتي',
      description:
        'استكشف العوالم الأدبية والأكوان القصصية المتكاملة على حكاياتي بكل ما تضمه من ممالك ومدن وتاريخ.',
      h1: 'الأكوان والعوالم الخيالية',
      subtitle: 'عوالم عربية مترابطة تحتضن الروايات والكوميكس والشخصيات.',
      paragraphs: [
        'تعمق في جغرافيا وتاريخ وممالك كل عالم قصصي على حكاياتي.',
      ],
    },
    en: {
      title: 'Fictional Worlds & Story Universes | Hekayaty',
      description:
        'Explore richly built fantasy and sci-fi literary universes created on Hekayaty.',
      h1: 'Hekayaty Story Universes & Worlds',
      subtitle: 'Explore realms, lore, kingdoms, and interconnected books.',
      paragraphs: [
        'Journey through interconnected Arabic story worlds built by our creators.',
      ],
    },
  },
  {
    path: '/timeline',
    priority: '0.75',
    changefreq: 'weekly',
    ar: {
      title: 'الخط الزمني للأحداث والعصور القصصية | حكاياتي',
      description:
        'تتبع التسلسل الزمني للحروب والعهود والأحداث المحورية داخل أكوان حكاياتي القصصية.',
      h1: 'الخط الزمني لأكوان حكاياتي',
      subtitle: 'تاريخ العصور والأحداث الرئيسية عبر العوالم المترابطة.',
      paragraphs: ['استعرض الحقب الزمنية الكبرى في عالم حكاياتي.'],
    },
    en: {
      title: 'Story Universe Timeline & Eras | Hekayaty',
      description:
        'Trace chronological eras, historical events, and turning points across Hekayaty universes.',
      h1: 'Hekayaty Chronological Timeline',
      subtitle: 'Key eras and lore milestones across our fictional universes.',
      paragraphs: ['Follow the chronological history of Hekayaty story worlds.'],
    },
  },
  {
    path: '/encyclopedia',
    priority: '0.75',
    changefreq: 'weekly',
    ar: {
      title: 'موسوعة حكاياتي للمفاهيم والأساطير | حكاياتي',
      description:
        'دليل موسوعي للممالك والأعراق والقطع الأثرية والمنظمات داخل عوالم حكاياتي الأدبية.',
      h1: 'موسوعة حكاياتي',
      subtitle: 'مرجع شامل لعناصر البناء العالمي والأساطير والمنظمات.',
      paragraphs: ['استكشف مقالات الموسوعة وتفاصيل الفصائل والقوى الخيالية.'],
    },
    en: {
      title: 'Hekayaty Lore Encyclopedia',
      description:
        'Browse encyclopedia articles covering factions, artifacts, magic systems, and kingdoms in Hekayaty.',
      h1: 'Hekayaty Lore Encyclopedia',
      subtitle: 'Factions, artifacts, realms, and worldbuilding entries.',
      paragraphs: ['Read verified lore entries from Hekayaty story universes.'],
    },
  },
  {
    path: '/news',
    priority: '0.8',
    changefreq: 'daily',
    ar: {
      title: 'أخبار حكاياتي وإصدارات الكتب والفعاليات',
      description:
        'تابع أحدث أخبار منصة حكاياتي، الإصدارات الأدبية الجديدة، ومستجدات الكرنفال والمسابقات.',
      h1: 'أخبار حكاياتي والتغطية الثقافية',
      subtitle: 'بيانات المنصة وأحدث الإصدارات والأخبار الأدبية.',
      paragraphs: ['تابع أحدث المستجدات والإعلانات الرسمية من فريق حكاياتي.'],
    },
    en: {
      title: 'Hekayaty News & Literary Releases',
      description:
        'Latest announcements, book release news, and festival updates from Hekayaty.',
      h1: 'Hekayaty News & Announcements',
      subtitle: 'Official platform news, releases, and editorial updates.',
      paragraphs: ['Stay up to date with Hekayaty literary news and community highlights.'],
    },
  },
  {
    path: '/events',
    priority: '0.8',
    changefreq: 'daily',
    ar: {
      title: 'كرنفال حكاياتي والفعاليات والمسابقات الأدبية',
      description:
        'شارك في كرنفال حكاياتي والمسابقات الأدبية وجولات التصويت للكتّاب ودور النشر العربية.',
      h1: 'الكرنفالات والفعاليات الأدبية',
      subtitle: 'مهرجانات القراءة والتصويت والجوائز السنوية على منصة حكاياتي.',
      paragraphs: ['تعرّف على فعاليات حكاياتي الكبرى والمسابقات الأدبية المفتوحة.'],
    },
    en: {
      title: 'Hekayaty Carnival, Literary Events & Competitions',
      description:
        'Join Hekayaty Carnival, literary awards, community voting rounds, and cultural events.',
      h1: 'Hekayaty Events & Literary Carnivals',
      subtitle: 'Festivals, writing competitions, and community celebrations.',
      paragraphs: ['Discover upcoming and past Hekayaty literary festivals and contests.'],
    },
  },
  {
    path: '/carnival/top-10',
    priority: '0.85',
    changefreq: 'weekly',
    ar: {
      title: 'أفضل 10 كتّاب في كرنفال حكاياتي | النتائج الرسمية',
      description:
        'القائمة الرسمية المعتمدة لأفضل 10 كتّاب في كرنفال حكاياتي وفق نتائج التصويت النهائية الموثقة.',
      h1: 'قائمة أفضل 10 كتّاب — كرنفال حكاياتي',
      subtitle: 'عشرة كتّاب. حكايات لا تُحصى. كرنفال واحد.',
      paragraphs: ['اطلع على النتائج الرسمية المعتمدة لأفضل عشرة كتّاب في كرنفال حكاياتي.'],
    },
    en: {
      title: 'THE TOP 10 Writers — Hekayaty Carnival Official Results',
      description:
        'Official verified leaderboard of the Top 10 Writers of Hekayaty Carnival with direct links to each author profile.',
      h1: 'THE TOP 10 — Ten Writers. Countless Stories. One Carnival.',
      subtitle: 'Official published leaderboard of the Top 10 Writers on Hekayaty.',
      paragraphs: ['Explore the officially published Top 10 Writers honored at Hekayaty Carnival.'],
    },
  },
  {
    path: '/awards',
    priority: '0.75',
    changefreq: 'monthly',
    ar: {
      title: 'جوائز وشهادات حكاياتي للأدب والإبداع',
      description: 'تكريم الأعمال الأدبية المتميزة والكتّاب ودور النشر الفائزة بجوائز حكاياتي.',
      h1: 'جوائز حكاياتي الأدبية',
      subtitle: 'أوسمة وتكريمات لأفضل الروايات والكتّاب في العالم العربي.',
      paragraphs: ['تعرّف على جوائز حكاياتي والشهادات التقديرية للمبدعين.'],
    },
    en: {
      title: 'Hekayaty Literary Awards & Honors',
      description: 'Honoring distinguished Arabic authors, novels, and publishers on Hekayaty.',
      h1: 'Hekayaty Literary Awards',
      subtitle: 'Celebrating creative excellence across Arabic literature and visual storytelling.',
      paragraphs: ['Browse award honors and recognitions on Hekayaty.'],
    },
  },
  {
    path: '/card-game',
    priority: '0.7',
    changefreq: 'monthly',
    ar: {
      title: 'لعبة بطاقات أبطال حكاياتي | عالم التحدي',
      description: 'اجمع بطاقات أبطال حكاياتي وقارن قدرات الشخصيات في مواجهات مستوحاة من الأكوان القصصية.',
      h1: 'لعبة بطاقات حكاياتي',
      subtitle: 'مبارزات استراتيجية مستوحاة من أبطال روايات وقصص حكاياتي.',
      paragraphs: ['اكتشف بطاقات الأبطال واستمتع بتجربة اللعب التفاعلية.'],
    },
    en: {
      title: 'Hekayaty Heroes Card Game',
      description: 'Explore character cards and abilities inspired by Hekayaty story worlds.',
      h1: 'Hekayaty Card Arena',
      subtitle: 'Collectible literary heroes and strategic character duels.',
      paragraphs: ['Discover hero cards rooted in Hekayaty worlds and stories.'],
    },
  },
  {
    path: '/mystery',
    priority: '0.75',
    changefreq: 'weekly',
    ar: {
      title: 'لغز حكاياتي اليومي | تحديات تفاعلية',
      description: 'اختبر ذكاءك الأدبي في ألغاز حكاياتي وحلقات التحقيق التفاعلية.',
      h1: 'لغز حكاياتي التفاعلي',
      subtitle: 'ألغاز أدبية وأسرار أصلية من عوالم حكاياتي.',
      paragraphs: ['شارك في حل ألغاز حكاياتي واكتشف القرائن المخفية.'],
    },
    en: {
      title: 'Hekayaty Mystery Interactive Challenges',
      description: 'Solve literary clues and interactive mystery episodes on Hekayaty.',
      h1: 'Hekayaty Mystery Challenges',
      subtitle: 'Interactive literary puzzles and clues.',
      paragraphs: ['Put your detective skills to the test across Hekayaty mystery challenges.'],
    },
  },
  {
    path: '/subscribe',
    priority: '0.75',
    changefreq: 'monthly',
    ar: {
      title: 'باقات الاشتراك في حكاياتي | اقرأ بلا حدود',
      description: 'استكشف باقات العضوية والقراءة على منصة حكاياتي لدعم الكتّاب العرب والوصول للأعمال الحصرية.',
      h1: 'باقات اشتراك حكاياتي',
      subtitle: 'خطط قراءة مرنة تدعم صناعة المحتوى الأدبي العربي.',
      paragraphs: ['اختر الخطة المناسبة لك للاستمتاع بالروايات والسلاسل والكتب المختارة.'],
    },
    en: {
      title: 'Hekayaty Membership & Reading Plans',
      description: 'Compare Hekayaty reading plans and support Arabic writers and original storytelling.',
      h1: 'Hekayaty Subscription Plans',
      subtitle: 'Flexible membership tiers for unlimited Arabic stories and original series.',
      paragraphs: ['Explore Hekayaty reading memberships and community benefits.'],
    },
  },
];

export const STATIC_PORTAL_MAP = new Map<string, StaticPortalDefinition>(
  STATIC_PORTAL_PAGES.map((p) => [p.path, p])
);

function buildDefaultOrganizationSchema(lang: SeoLang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: lang === 'en' ? 'Hekayaty' : 'حكاياتي | HEKAYATY',
    alternateName: 'Hekayaty',
    url: `${SITE_URL}/`,
    logo: SITE_LOGO_URL,
    description:
      lang === 'en'
        ? 'An Arabic-first storytelling and literary platform connecting readers, writers, publishers, books, novels, and original creative productions.'
        : 'منصة حكاياتي — الوجهة العربية الأولى التي تجمع القراء والكتّاب ودور النشر والروايات والأعمال القصصية الأصلية.',
  };
}

function buildWebSiteSchema(lang: SeoLang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: lang === 'en' ? 'Hekayaty' : 'حكاياتي | HEKAYATY',
    url: `${SITE_URL}/`,
    inLanguage: lang === 'en' ? 'en' : 'ar',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/discover?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

function buildBreadcrumbSchema(items: SeoInternalLink[]) {
  if (!items.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.label,
      item: item.href.startsWith('http') ? item.href : `${SITE_URL}${normalizePathname(item.href)}`,
    })),
  };
}

export async function getSectionSitemapXml(
  section: 'index' | 'core' | 'works' | 'community' | 'lore'
): Promise<string> {
  const nowDate = new Date().toISOString().split('T')[0];

  if (section === 'index') {
    return generateSitemapIndexXml([
      { loc: `${SITE_URL}/sitemap-core.xml`, lastmod: nowDate },
      { loc: `${SITE_URL}/sitemap-works.xml`, lastmod: nowDate },
      { loc: `${SITE_URL}/sitemap-community.xml`, lastmod: nowDate },
      { loc: `${SITE_URL}/sitemap-lore.xml`, lastmod: nowDate },
    ]);
  }

  if (section === 'core') {
    const coreEntries: SitemapUrlEntry[] = STATIC_PORTAL_PAGES.map((portal) => ({
      loc: normalizeCanonicalUrl(portal.path, 'ar'),
      lastmod: nowDate,
      changefreq: portal.changefreq,
      priority: portal.priority,
      alternates: buildAlternateLinks(portal.path),
    }));
    return generateUrlSetXml(coreEntries);
  }

  if (section === 'works') {
    await syncPublicationStatuses();
    const [comicsRes, storiesRes, seriesRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin.from('comics').select('id, updated_at').order('id', { ascending: true }).range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin.from('stories').select('id, updated_at').order('id', { ascending: true }).range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_platform')
          .select('id, slug, status, created_at')
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    const entries: SitemapUrlEntry[] = [];
    for (const s of storiesRes.data || []) {
      if (isDraft(s.id)) continue;
      entries.push({
        loc: `${SITE_URL}/stories/${encodeURIComponent(String(s.id))}`,
        lastmod: String(s.updated_at || nowDate).split('T')[0],
        changefreq: 'weekly',
        priority: '0.85',
      });
    }
    for (const c of comicsRes.data || []) {
      if (isDraft(c.id)) continue;
      entries.push({
        loc: `${SITE_URL}/comics/${encodeURIComponent(String(c.id))}`,
        lastmod: String(c.updated_at || nowDate).split('T')[0],
        changefreq: 'weekly',
        priority: '0.85',
      });
    }
    for (const ser of seriesRes.data || []) {
      if (ser.status === 'draft' || ser.status === 'archived') continue;
      const slugOrId = encodeURIComponent(String(ser.slug || ser.id));
      entries.push({
        loc: `${SITE_URL}/series/${slugOrId}`,
        lastmod: String(ser.created_at || nowDate).split('T')[0],
        changefreq: 'weekly',
        priority: '0.85',
      });
    }

    return generateUrlSetXml(entries);
  }

  if (section === 'community') {
    const entries: SitemapUrlEntry[] = [];
    const seen = new Set<string>();
    let page = 1;
    let hasMore = true;
    while (hasMore) {
      const dir = await communityService.getDiscoveryDirectory({
        role: 'all',
        page,
        limit: 48,
      });
      for (const member of dir.items || []) {
        const uname = member.username || buildFallbackUsername(member.displayName, member.id);
        const path = profilePathForRole(member.role, uname);
        if (seen.has(path)) continue;
        seen.add(path);
        entries.push({
          loc: `${SITE_URL}${path}`,
          lastmod: String(member.createdAt || nowDate).split('T')[0],
          changefreq: 'weekly',
          priority: '0.75',
        });
      }
      hasMore = Boolean(dir.hasMore);
      page += 1;
      if (page > 250) break;
    }
    return generateUrlSetXml(entries);
  }

  // lore section: characters, worlds, encyclopedia, news, active events
  const [charactersRes, worldsRes, encycRes, newsRes, eventsRes] = await Promise.all([
    fetchAllRows((from, to) =>
      supabaseAdmin.from('characters').select('id, updated_at').order('id', { ascending: true }).range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabaseAdmin.from('worlds').select('id, updated_at').order('id', { ascending: true }).range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from('encyclopedia_entries')
        .select('id, updated_at')
        .order('id', { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from('news_articles')
        .select('id, published_at, updated_at')
        .order('id', { ascending: true })
        .range(from, to)
    ),
    supabaseAdmin.from('events').select('*').order('id', { ascending: true }),
  ]);

  const entries: SitemapUrlEntry[] = [];
  for (const ch of charactersRes.data || []) {
    entries.push({
      loc: `${SITE_URL}/characters/${encodeURIComponent(String(ch.id))}`,
      lastmod: String(ch.updated_at || nowDate).split('T')[0],
      changefreq: 'monthly',
      priority: '0.7',
    });
  }
  for (const w of worldsRes.data || []) {
    entries.push({
      loc: `${SITE_URL}/worlds/${encodeURIComponent(String(w.id))}`,
      lastmod: String(w.updated_at || nowDate).split('T')[0],
      changefreq: 'monthly',
      priority: '0.75',
    });
  }
  for (const e of encycRes.data || []) {
    entries.push({
      loc: `${SITE_URL}/encyclopedia/${encodeURIComponent(String(e.id))}`,
      lastmod: String(e.updated_at || nowDate).split('T')[0],
      changefreq: 'monthly',
      priority: '0.65',
    });
  }
  for (const n of newsRes.data || []) {
    entries.push({
      loc: `${SITE_URL}/news/${encodeURIComponent(String(n.id))}`,
      lastmod: String(n.updated_at || n.published_at || nowDate).split('T')[0],
      changefreq: 'monthly',
      priority: '0.7',
    });
  }
  for (const ev of eventsRes.data || []) {
    if (ev.is_active === false || ev.status === 'draft' || ev.status === 'archived') continue;
    const slugOrId = encodeURIComponent(String(ev.slug || ev.id));
    entries.push({
      loc: `${SITE_URL}/events/${slugOrId}`,
      lastmod: String(ev.updated_at || ev.start_date || nowDate).split('T')[0],
      changefreq: 'weekly',
      priority: '0.75',
    });
  }

  return generateUrlSetXml(entries);
}

export async function resolveSeoPagePayload(
  rawPath: string,
  lang: SeoLang = 'ar'
): Promise<RenderedSeoPayload> {
  const pathname = normalizePathname(rawPath);
  const alternates = buildAlternateLinks(pathname);

  // 1. Strict Privacy / Admin / Auth / Reader Boundary
  if (isPrivateOrNonIndexablePath(pathname)) {
    return {
      statusCode: 200,
      lang,
      dir: lang === 'en' ? 'ltr' : 'rtl',
      title: lang === 'en' ? 'Private Area | Hekayaty' : 'صفحة خاصة | حكاياتي',
      description:
        lang === 'en'
          ? 'Restricted account or application area on Hekayaty.'
          : 'مساحة خاصة بالحساب أو الإدارة على منصة حكاياتي.',
      canonicalUrl: normalizeCanonicalUrl(pathname, lang),
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: 'Hekayaty',
      robots: 'noindex, nofollow',
      alternates: [],
      jsonLd: [],
      h1: lang === 'en' ? 'Restricted Access' : 'منطقة مقيّدة الوصول',
      paragraphs: [
        lang === 'en'
          ? 'This page is reserved for signed-in users or administrators and is excluded from search indexing.'
          : 'هذه الصفحة مخصصة للمستخدمين المسجلين أو الإدارة ولا تتم أرشفتها في محركات البحث.',
      ],
      breadcrumbs: [],
      links: [{ href: `${SITE_URL}/`, label: lang === 'en' ? 'Return to Hekayaty Home' : 'العودة إلى الرئيسية' }],
    };
  }

  // 2. Homepage & Static Portals
  const portal = STATIC_PORTAL_MAP.get(pathname);
  if (portal) {
    const copy = lang === 'en' ? portal.en : portal.ar;
    const links: SeoInternalLink[] = [
      { href: `${SITE_URL}/stories`, label: lang === 'en' ? 'Arabic Novels & Stories' : 'الروايات والقصص' },
      { href: `${SITE_URL}/comics`, label: lang === 'en' ? 'Arabic Comics' : 'القصص المصورة' },
      { href: `${SITE_URL}/series`, label: lang === 'en' ? 'Original Series' : 'السلاسل الأصلية' },
      { href: `${SITE_URL}/community`, label: lang === 'en' ? 'Writers & Publishers' : 'الكتّاب ودور النشر' },
      { href: `${SITE_URL}/selected`, label: lang === 'en' ? 'Hekayaty Selected' : 'حكاياتي المختارة' },
      { href: `${SITE_URL}/worlds`, label: lang === 'en' ? 'Story Worlds' : 'الأكوان والعوالم' },
      { href: `${SITE_URL}/characters`, label: lang === 'en' ? 'Characters' : 'سجل الأبطال' },
      { href: `${SITE_URL}/about-us`, label: lang === 'en' ? 'About Hekayaty' : 'من نحن' },
    ];

    if (pathname === '/') {
      const [storiesRes, creatorsRes] = await Promise.all([
        supabaseAdmin
          .from('stories')
          .select('id, title_ar, title_en')
          .order('updated_at', { ascending: false })
          .limit(8),
        communityService.getDiscoveryDirectory({ role: 'all', page: 1, limit: 8 }),
      ]);
      for (const s of storiesRes.data || []) {
        if (isDraft(s.id)) continue;
        links.push({
          href: `${SITE_URL}/stories/${encodeURIComponent(String(s.id))}`,
          label: lang === 'en' && s.title_en ? s.title_en : s.title_ar,
        });
      }
      for (const m of creatorsRes.items || []) {
        links.push({
          href: `${SITE_URL}${m.profileUrl}`,
          label: m.displayName,
        });
      }
    }

    if (pathname === '/carnival/top-10') {
      try {
        const { data: pub } = await supabaseAdmin
          .from('carnival_top10_publications')
          .select('is_published, snapshot')
          .eq('id', 'official-top-10')
          .maybeSingle();
        if (pub?.is_published && Array.isArray(pub.snapshot)) {
          for (const winner of pub.snapshot as any[]) {
            if (winner?.profileUrl && winner?.name) {
              links.push({
                href: `${SITE_URL}${winner.profileUrl}`,
                label: `#${winner.rank} ${winner.name}`,
              });
            }
          }
        }
      } catch {
        // Non-blocking fallback when Top 10 table isn't populated
      }
    }

    const breadcrumbs: SeoInternalLink[] =
      pathname === '/'
        ? [{ href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' }]
        : [
            { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
            { href: normalizeCanonicalUrl(pathname, lang), label: copy.h1 },
          ];

    const schemas: Record<string, any>[] = [
      buildDefaultOrganizationSchema(lang),
      ...(pathname === '/' ? [buildWebSiteSchema(lang)] : []),
      {
        '@context': 'https://schema.org',
        '@type': pathname === '/about-us' ? 'AboutPage' : 'WebPage',
        name: copy.title,
        description: copy.description,
        url: normalizeCanonicalUrl(pathname, lang),
        inLanguage: lang,
      },
    ];
    const bc = buildBreadcrumbSchema(breadcrumbs);
    if (bc) schemas.push(bc);

    return {
      statusCode: 200,
      lang,
      dir: lang === 'en' ? 'ltr' : 'rtl',
      title: copy.title,
      description: copy.description,
      canonicalUrl: normalizeCanonicalUrl(pathname, lang),
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: copy.h1,
      robots: 'index, follow, max-image-preview:large',
      alternates,
      jsonLd: schemas,
      h1: copy.h1,
      subtitle: copy.subtitle,
      paragraphs: copy.paragraphs,
      breadcrumbs,
      links,
    };
  }

  // 3. Dynamic Story Detail: /stories/:id
  const storyMatch = /^\/stories\/([^/]+)$/i.exec(pathname);
  if (storyMatch) {
    const id = decodeURIComponent(storyMatch[1]);
    await syncPublicationStatuses();
    if (!isDraft(id)) {
      const { data: story } = await supabaseAdmin
        .from('stories')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (story) {
        const title = lang === 'en' && story.title_en ? story.title_en : story.title_ar;
        const author = story.author_ar || story.author || 'حكاياتي';
        const synopsis = String(story.synopsis_ar || '').trim();
        const genres = Array.isArray(story.genres_ar) && story.genres_ar.length
          ? story.genres_ar
          : Array.isArray(story.genres)
          ? story.genres
          : [];
        const desc =
          synopsis.slice(0, 158) ||
          (lang === 'en'
            ? `Read ${title} by ${author} on Hekayaty.`
            : `اقرأ رواية ${title} للكاتب ${author} على منصة حكاياتي.`);
        const ogImg = toAbsoluteAssetUrl(story.cover_image_url);
        const canonicalUrl = normalizeCanonicalUrl(`/stories/${encodeURIComponent(String(story.id))}`, lang);
        const breadcrumbs = [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/stories`, label: lang === 'en' ? 'Stories' : 'الروايات والقصص' },
          { href: canonicalUrl, label: title },
        ];
        const bookSchema: Record<string, any> = {
          '@context': 'https://schema.org',
          '@type': 'Book',
          name: title,
          url: canonicalUrl,
          image: ogImg,
          inLanguage: 'ar',
          description: desc,
          author: { '@type': 'Person', name: author },
        };
        if (genres.length) bookSchema.genre = genres;
        if (story.year) bookSchema.copyrightYear = story.year;

        const bc = buildBreadcrumbSchema(breadcrumbs);
        return {
          statusCode: 200,
          lang,
          dir: lang === 'en' ? 'ltr' : 'rtl',
          title: `${title} — ${author} | ${lang === 'en' ? 'Hekayaty' : 'حكاياتي'}`,
          description: desc,
          canonicalUrl,
          ogType: 'book',
          ogImage: ogImg,
          ogImageAlt: `${title} - ${author}`,
          robots: 'index, follow, max-image-preview:large',
          alternates,
          jsonLd: bc ? [bookSchema, bc] : [bookSchema],
          h1: title,
          subtitle: lang === 'en' ? `By ${author}` : `تأليف: ${author}`,
          paragraphs: [synopsis || desc],
          heroImage: { src: ogImg, alt: `${title} - ${author}` },
          breadcrumbs,
          links: [
            { href: `${SITE_URL}/stories`, label: lang === 'en' ? 'All Novels & Stories' : 'جميع الروايات والقصص' },
            { href: `${SITE_URL}/discover`, label: lang === 'en' ? 'Discover More Books' : 'اكتشف المزيد' },
          ],
        };
      }
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 4. Dynamic Comic Detail: /comics/:id
  const comicMatch = /^\/comics\/([^/]+)$/i.exec(pathname);
  if (comicMatch) {
    const id = decodeURIComponent(comicMatch[1]);
    await syncPublicationStatuses();
    if (!isDraft(id)) {
      const { data: comic } = await supabaseAdmin
        .from('comics')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (comic) {
        const title = lang === 'en' && comic.title_en ? comic.title_en : comic.title_ar;
        const writer = comic.writer || 'فريق حكاياتي';
        const synopsis = String(
          (lang === 'en' ? comic.synopsis_en : comic.synopsis_ar) || comic.synopsis_ar || ''
        ).trim();
        const desc =
          synopsis.slice(0, 158) ||
          (lang === 'en'
            ? `Read comic ${title} written by ${writer} on Hekayaty.`
            : `اقرأ القصة المصورة ${title} على منصة حكاياتي.`);
        const ogImg = toAbsoluteAssetUrl(comic.cover_image_url);
        const canonicalUrl = normalizeCanonicalUrl(`/comics/${encodeURIComponent(String(comic.id))}`, lang);
        const breadcrumbs = [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/comics`, label: lang === 'en' ? 'Comics' : 'الكوميكس' },
          { href: canonicalUrl, label: title },
        ];
        const bookSchema: Record<string, any> = {
          '@context': 'https://schema.org',
          '@type': 'Book',
          bookFormat: 'GraphicNovel',
          name: title,
          url: canonicalUrl,
          image: ogImg,
          inLanguage: 'ar',
          description: desc,
          author: { '@type': 'Person', name: writer },
        };
        if (comic.artist) bookSchema.illustrator = { '@type': 'Person', name: comic.artist };
        if (comic.year) bookSchema.copyrightYear = comic.year;
        const bc = buildBreadcrumbSchema(breadcrumbs);

        return {
          statusCode: 200,
          lang,
          dir: lang === 'en' ? 'ltr' : 'rtl',
          title: `${title} | ${lang === 'en' ? 'Arabic Comics - Hekayaty' : 'قصص مصورة - حكاياتي'}`,
          description: desc,
          canonicalUrl,
          ogType: 'book',
          ogImage: ogImg,
          ogImageAlt: `${title} - ${writer}`,
          robots: 'index, follow, max-image-preview:large',
          alternates,
          jsonLd: bc ? [bookSchema, bc] : [bookSchema],
          h1: title,
          subtitle: lang === 'en' ? `Written by ${writer}` : `تأليف: ${writer}`,
          paragraphs: [synopsis || desc],
          heroImage: { src: ogImg, alt: `${title} - ${writer}` },
          breadcrumbs,
          links: [
            { href: `${SITE_URL}/comics`, label: lang === 'en' ? 'All Comics' : 'جميع الكوميكس' },
          ],
        };
      }
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 5. Dynamic Series Landing Page: /series/:slug
  const seriesMatch = /^\/series\/([^/]+)$/i.exec(pathname);
  if (seriesMatch) {
    const slugOrId = decodeURIComponent(seriesMatch[1]);
    const { data: series } = await supabaseAdmin
      .from('series_platform')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();

    if (series && series.status !== 'draft' && series.status !== 'archived') {
      const title = lang === 'en' && series.title_en ? series.title_en : series.title_ar;
      const author = series.author_name || series.publisher_name || 'حكاياتي';
      const desc = String(series.short_description_ar || series.description_ar || '').trim().slice(0, 158) ||
        (lang === 'en' ? `Follow ${title} series on Hekayaty.` : `تابع سلسلة ${title} على منصة حكاياتي.`);
      const ogImg = toAbsoluteAssetUrl(series.cover_image_url || series.banner_image_url);
      const canonicalUrl = normalizeCanonicalUrl(
        `/series/${encodeURIComponent(String(series.slug || series.id))}`,
        lang
      );
      const breadcrumbs = [
        { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
        { href: `${SITE_URL}/series`, label: lang === 'en' ? 'Series' : 'السلاسل' },
        { href: canonicalUrl, label: title },
      ];
      const seriesSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'CreativeWorkSeries',
        name: title,
        url: canonicalUrl,
        image: ogImg,
        description: desc,
        author: { '@type': 'Person', name: author },
        inLanguage: series.language || 'ar',
      };
      const bc = buildBreadcrumbSchema(breadcrumbs);
      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${title} | ${lang === 'en' ? 'Hekayaty Series' : 'سلاسل حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: title,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: bc ? [seriesSchema, bc] : [seriesSchema],
        h1: title,
        subtitle: author,
        paragraphs: [String(series.description_ar || series.short_description_ar || desc)],
        heroImage: { src: ogImg, alt: title },
        breadcrumbs,
        links: [{ href: `${SITE_URL}/series`, label: lang === 'en' ? 'All Series' : 'جميع السلاسل' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 6. Public Community Profiles: /writer/:username, /publisher/:username, /profile/:username
  const profileMatch = /^\/(?:writer|publisher|profile)\/([^/]+)$/i.exec(pathname);
  if (profileMatch) {
    const identifier = decodeURIComponent(profileMatch[1]);
    const result = await communityService.getPublicProfileByIdentifier(identifier, null);
    if (!result) {
      return buildNotFoundSeoPayload(pathname, lang);
    }
    if (('hidden' in result && result.hidden) || !('profile' in result) || !result.profile) {
      return {
        statusCode: 403,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: lang === 'en' ? 'Private Profile | Hekayaty' : 'ملف شخصي خاص | حكاياتي',
        description:
          lang === 'en'
            ? 'This profile is private and cannot be indexed.'
            : 'هذا الملف الشخصي خاص ولا يمكن عرضه للزوار أو فهرسته.',
        canonicalUrl: normalizeCanonicalUrl(pathname, lang),
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: 'Hekayaty',
        robots: 'noindex, nofollow',
        alternates: [],
        jsonLd: [],
        h1: lang === 'en' ? 'Private Profile' : 'ملف شخصي خاص',
        paragraphs: [
          lang === 'en'
            ? 'This account profile is private by user preference.'
            : 'صاحب هذا الحساب اختار خصوصية الملف الشخصي.',
        ],
        breadcrumbs: [],
        links: [{ href: `${SITE_URL}/community`, label: lang === 'en' ? 'Explore Community' : 'مجتمع حكاياتي' }],
      };
    }

    const p = result.profile;
    const isPublisher = p.role === 'publishing_house';
    const canonicalPath = profilePathForRole(p.role, p.username);
    const canonicalUrl = normalizeCanonicalUrl(canonicalPath, lang);
    const ogImg = toAbsoluteAssetUrl(p.avatarUrl || p.coverUrl);
    const roleLabel = isPublisher
      ? lang === 'en'
        ? 'Publishing House'
        : 'دار نشر'
      : lang === 'en'
      ? 'Writer'
      : 'كاتب';
    const bio = String(p.bio || '').trim();
    const desc =
      bio.slice(0, 158) ||
      (lang === 'en'
        ? `${p.displayName} (${roleLabel}) on Hekayaty. Explore published books and story collections.`
        : `${p.displayName} (${roleLabel}) على منصة حكاياتي. تصفح الأعمال المنشورة والملف الأدبي.`);

    const entitySchema: Record<string, any> = isPublisher
      ? {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: p.displayName,
          url: canonicalUrl,
          logo: ogImg,
          description: desc,
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: p.displayName,
          alternateName: `@${p.username}`,
          url: canonicalUrl,
          image: ogImg,
          description: desc,
          jobTitle: 'Writer',
        };

    const works = (Array.isArray(result.books) ? result.books : []).map((w: any) => ({
      href: `${SITE_URL}${w.url || `/stories/${encodeURIComponent(String(w.id))}`}`,
      label: (lang === 'en' && w.titleEn ? w.titleEn : w.titleAr) || w.title || String(w.id),
    }));

    const breadcrumbs = [
      { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
      { href: `${SITE_URL}/community`, label: lang === 'en' ? 'Community' : 'المجتمع' },
      { href: canonicalUrl, label: p.displayName },
    ];
    const bc = buildBreadcrumbSchema(breadcrumbs);

    return {
      statusCode: 200,
      lang,
      dir: lang === 'en' ? 'ltr' : 'rtl',
      title: `${p.displayName} (@${p.username}) — ${roleLabel} | ${lang === 'en' ? 'Hekayaty' : 'حكاياتي'}`,
      description: desc,
      canonicalUrl,
      ogType: 'profile',
      ogImage: ogImg,
      ogImageAlt: p.displayName,
      robots: 'index, follow, max-image-preview:large',
      alternates: buildAlternateLinks(canonicalPath),
      jsonLd: bc ? [entitySchema, bc] : [entitySchema],
      h1: p.displayName,
      subtitle: `${roleLabel} • @${p.username}`,
      paragraphs: [bio || desc],
      heroImage: { src: ogImg, alt: p.displayName },
      breadcrumbs,
      links: [...works.slice(0, 12), { href: `${SITE_URL}/community`, label: lang === 'en' ? 'All Creators' : 'جميع المبدعين' }],
    };
  }

  // 7. Character Detail: /characters/:id
  const charMatch = /^\/characters\/([^/]+)$/i.exec(pathname);
  if (charMatch) {
    const id = decodeURIComponent(charMatch[1]);
    const { data: ch } = await supabaseAdmin.from('characters').select('*').eq('id', id).maybeSingle();
    if (ch) {
      const name = lang === 'en' && ch.name_en ? ch.name_en : ch.name_ar;
      const bio = String((lang === 'en' ? ch.bio_en : ch.bio_ar) || ch.bio_ar || '').trim();
      const desc = bio.slice(0, 158) || `${name} — ${lang === 'en' ? 'Hekayaty Character' : 'شخصية من عالم حكاياتي'}`;
      const ogImg = toAbsoluteAssetUrl(ch.image_url);
      const canonicalUrl = normalizeCanonicalUrl(`/characters/${encodeURIComponent(String(ch.id))}`, lang);
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name,
        url: canonicalUrl,
        image: ogImg,
        description: desc,
      };
      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${name} | ${lang === 'en' ? 'Characters - Hekayaty' : 'سجل الأبطال - حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: name,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: [schema],
        h1: name,
        paragraphs: [bio || desc],
        heroImage: { src: ogImg, alt: name },
        breadcrumbs: [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/characters`, label: lang === 'en' ? 'Characters' : 'الشخصيات' },
          { href: canonicalUrl, label: name },
        ],
        links: [{ href: `${SITE_URL}/characters`, label: lang === 'en' ? 'All Characters' : 'كل الشخصيات' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 8. World Detail: /worlds/:id
  const worldMatch = /^\/worlds\/([^/]+)$/i.exec(pathname);
  if (worldMatch) {
    const id = decodeURIComponent(worldMatch[1]);
    const { data: world } = await supabaseAdmin.from('worlds').select('*').eq('id', id).maybeSingle();
    if (world) {
      const name = lang === 'en' && world.name_en ? world.name_en : world.name_ar;
      const body = String((lang === 'en' ? world.description_en : world.description_ar) || world.description_ar || '').trim();
      const desc = body.slice(0, 158) || `${name} — ${lang === 'en' ? 'Hekayaty Universe' : 'عالم قصصي على حكاياتي'}`;
      const ogImg = toAbsoluteAssetUrl(world.image_url);
      const canonicalUrl = normalizeCanonicalUrl(`/worlds/${encodeURIComponent(String(world.id))}`, lang);
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name,
        url: canonicalUrl,
        image: ogImg,
        description: desc,
      };
      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${name} | ${lang === 'en' ? 'Story Worlds - Hekayaty' : 'العوالم - حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: name,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: [schema],
        h1: name,
        paragraphs: [body || desc],
        heroImage: { src: ogImg, alt: name },
        breadcrumbs: [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/worlds`, label: lang === 'en' ? 'Worlds' : 'العوالم' },
          { href: canonicalUrl, label: name },
        ],
        links: [{ href: `${SITE_URL}/worlds`, label: lang === 'en' ? 'All Worlds' : 'كل العوالم' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 9. News Detail: /news/:id
  const newsMatch = /^\/news\/([^/]+)$/i.exec(pathname);
  if (newsMatch) {
    const id = decodeURIComponent(newsMatch[1]);
    const { data: article } = await supabaseAdmin.from('news_articles').select('*').eq('id', id).maybeSingle();
    if (article) {
      const title = lang === 'en' && article.title_en ? article.title_en : article.title_ar;
      const body = String(article.excerpt_ar || article.content_ar || '').trim();
      const desc = body.slice(0, 158) || title;
      const ogImg = toAbsoluteAssetUrl(article.image_url);
      const canonicalUrl = normalizeCanonicalUrl(`/news/${encodeURIComponent(String(article.id))}`, lang);
      const schema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: title,
        image: ogImg,
        description: desc,
        url: canonicalUrl,
      };
      if (article.published_at) schema.datePublished = article.published_at;
      if (article.updated_at) schema.dateModified = article.updated_at;

      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${title} | ${lang === 'en' ? 'Hekayaty News' : 'أخبار حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: title,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: [schema],
        h1: title,
        paragraphs: [body || desc],
        heroImage: { src: ogImg, alt: title },
        breadcrumbs: [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/news`, label: lang === 'en' ? 'News' : 'الأخبار' },
          { href: canonicalUrl, label: title },
        ],
        links: [{ href: `${SITE_URL}/news`, label: lang === 'en' ? 'All News' : 'جميع الأخبار' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 10. Event Detail: /events/:slug
  const eventMatch = /^\/events\/([^/]+)$/i.exec(pathname);
  if (eventMatch) {
    const slugOrId = decodeURIComponent(eventMatch[1]);
    const { data: ev } = await supabaseAdmin
      .from('events')
      .select('*')
      .or(`slug.eq.${slugOrId},id.eq.${slugOrId}`)
      .maybeSingle();
    if (ev && ev.is_active !== false && ev.status !== 'draft' && ev.status !== 'archived') {
      const title = lang === 'en' && ev.title_en ? ev.title_en : ev.title_ar;
      const body = String((lang === 'en' ? ev.description_en : ev.description_ar) || ev.description_ar || '').trim();
      const desc = body.slice(0, 158) || title;
      const ogImg = toAbsoluteAssetUrl(ev.image_url);
      const canonicalUrl = normalizeCanonicalUrl(`/events/${encodeURIComponent(String(ev.slug || ev.id))}`, lang);
      const eventSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: title,
        description: desc,
        image: ogImg,
        url: canonicalUrl,
        organizer: { '@type': 'Organization', name: 'Hekayaty', url: `${SITE_URL}/` },
      };
      if (ev.start_date) eventSchema.startDate = ev.start_date;
      if (ev.end_date) eventSchema.endDate = ev.end_date;

      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${title} | ${lang === 'en' ? 'Hekayaty Events' : 'فعاليات حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: title,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: [eventSchema],
        h1: title,
        paragraphs: [body || desc],
        heroImage: { src: ogImg, alt: title },
        breadcrumbs: [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/events`, label: lang === 'en' ? 'Events' : 'الفعاليات' },
          { href: canonicalUrl, label: title },
        ],
        links: [{ href: `${SITE_URL}/events`, label: lang === 'en' ? 'All Events' : 'جميع الفعاليات' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  // 11. Encyclopedia Entry Detail: /encyclopedia/:id
  const encMatch = /^\/encyclopedia\/([^/]+)$/i.exec(pathname);
  if (encMatch) {
    const id = decodeURIComponent(encMatch[1]);
    const { data: entry } = await supabaseAdmin
      .from('encyclopedia_entries')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (entry) {
      const title = lang === 'en' && entry.title_en ? entry.title_en : entry.title_ar;
      const body = String((lang === 'en' ? entry.description_en : entry.description_ar) || entry.description_ar || '').trim();
      const desc = body.slice(0, 158) || title;
      const ogImg = toAbsoluteAssetUrl(entry.image_url);
      const canonicalUrl = normalizeCanonicalUrl(`/encyclopedia/${encodeURIComponent(String(entry.id))}`, lang);
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description: desc,
        image: ogImg,
        url: canonicalUrl,
      };
      return {
        statusCode: 200,
        lang,
        dir: lang === 'en' ? 'ltr' : 'rtl',
        title: `${title} | ${lang === 'en' ? 'Hekayaty Encyclopedia' : 'موسوعة حكاياتي'}`,
        description: desc,
        canonicalUrl,
        ogType: 'article',
        ogImage: ogImg,
        ogImageAlt: title,
        robots: 'index, follow, max-image-preview:large',
        alternates,
        jsonLd: [schema],
        h1: title,
        paragraphs: [body || desc],
        heroImage: { src: ogImg, alt: title },
        breadcrumbs: [
          { href: `${SITE_URL}/`, label: lang === 'en' ? 'Home' : 'الرئيسية' },
          { href: `${SITE_URL}/encyclopedia`, label: lang === 'en' ? 'Encyclopedia' : 'الموسوعة' },
          { href: canonicalUrl, label: title },
        ],
        links: [{ href: `${SITE_URL}/encyclopedia`, label: lang === 'en' ? 'All Entries' : 'كل المقالات' }],
      };
    }
    return buildNotFoundSeoPayload(pathname, lang);
  }

  return buildNotFoundSeoPayload(pathname, lang);
}

export function buildNotFoundSeoPayload(pathname: string, lang: SeoLang): RenderedSeoPayload {
  return {
    statusCode: 404,
    lang,
    dir: lang === 'en' ? 'ltr' : 'rtl',
    title: lang === 'en' ? 'Page Not Found | Hekayaty' : 'الصفحة غير موجودة | حكاياتي',
    description:
      lang === 'en'
        ? 'The requested page could not be found on Hekayaty.'
        : 'الصفحة المطلوبة غير موجودة أو لم تعد متاحة على حكاياتي.',
    canonicalUrl: normalizeCanonicalUrl(pathname, lang),
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: 'Hekayaty',
    robots: 'noindex, nofollow',
    alternates: [],
    jsonLd: [],
    h1: lang === 'en' ? 'Page Not Found' : 'الصفحة غير موجودة',
    paragraphs: [
      lang === 'en'
        ? 'Explore books, writers, and story universes from the Hekayaty homepage.'
        : 'يمكنك تصفح الروايات والكتّاب والعوالم القصصية من الصفحة الرئيسية.',
    ],
    breadcrumbs: [],
    links: [
      { href: `${SITE_URL}/`, label: lang === 'en' ? 'Hekayaty Home' : 'الرئيسية' },
      { href: `${SITE_URL}/discover`, label: lang === 'en' ? 'Discover Library' : 'اكتشف المكتبة' },
    ],
  };
}

export function serializeSeoHtmlDocument(payload: RenderedSeoPayload): string {
  const ogLocale = payload.lang === 'en' ? 'en_US' : 'ar_SA';
  const altLocale = payload.lang === 'en' ? 'ar_SA' : 'en_US';

  const alternateTags = payload.alternates
    .map(
      (alt) =>
        `  <link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`
    )
    .join('\n');

  const jsonLdTags = payload.jsonLd
    .map((schema) => {
      const safeJson = JSON.stringify(schema).replace(/</g, '\\u003c');
      return `  <script type="application/ld+json">${safeJson}</script>`;
    })
    .join('\n');

  const breadcrumbHtml = payload.breadcrumbs.length
    ? `<nav aria-label="Breadcrumb">${payload.breadcrumbs
        .map((b) => `<a href="${escapeHtml(b.href)}">${escapeHtml(b.label)}</a>`)
        .join(' / ')}</nav>`
    : '';

  const linksHtml = payload.links.length
    ? `<ul>${payload.links
        .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
        .join('')}</ul>`
    : '';

  const heroHtml = payload.heroImage
    ? `<figure><img src="${escapeHtml(payload.heroImage.src)}" alt="${escapeHtml(
        payload.heroImage.alt
      )}" /></figure>`
    : '';

  return `<!doctype html>
<html lang="${escapeHtml(payload.lang)}" dir="${escapeHtml(payload.dir)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="google-site-verification" content="bsyr1O-5qh9cWFBNgguzah7bdDageBXR5aDQp3TceOA" />
  <title>${escapeHtml(payload.title)}</title>
  <meta name="description" content="${escapeHtml(payload.description)}" />
  <meta name="robots" content="${escapeHtml(payload.robots)}" />
  <link rel="canonical" href="${escapeHtml(payload.canonicalUrl)}" />
${alternateTags}
  <meta property="og:type" content="${escapeHtml(payload.ogType)}" />
  <meta property="og:site_name" content="${payload.lang === 'en' ? 'Hekayaty' : 'حكاياتي | HEKAYATY'}" />
  <meta property="og:locale" content="${ogLocale}" />
  <meta property="og:locale:alternate" content="${altLocale}" />
  <meta property="og:title" content="${escapeHtml(payload.title)}" />
  <meta property="og:description" content="${escapeHtml(payload.description)}" />
  <meta property="og:url" content="${escapeHtml(payload.canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(payload.ogImage)}" />
  <meta property="og:image:alt" content="${escapeHtml(payload.ogImageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(payload.title)}" />
  <meta name="twitter:description" content="${escapeHtml(payload.description)}" />
  <meta name="twitter:image" content="${escapeHtml(payload.ogImage)}" />
${jsonLdTags}
</head>
<body>
  <header>
    <a href="${SITE_URL}/">${payload.lang === 'en' ? 'Hekayaty' : 'حكاياتي | HEKAYATY'}</a>
    ${breadcrumbHtml}
  </header>
  <main>
    <article>
      <h1>${escapeHtml(payload.h1)}</h1>
      ${payload.subtitle ? `<p>${escapeHtml(payload.subtitle)}</p>` : ''}
      ${heroHtml}
      ${payload.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ')}
    </article>
    <section aria-label="${payload.lang === 'en' ? 'Explore Hekayaty' : 'استكشف حكاياتي'}">
      <h2>${payload.lang === 'en' ? 'Related Links' : 'روابط ذات صلة'}</h2>
      ${linksHtml}
    </section>
  </main>
  <footer>
    <a href="${SITE_URL}/about-us">${payload.lang === 'en' ? 'About Us' : 'من نحن'}</a>
    <a href="${SITE_URL}/stories">${payload.lang === 'en' ? 'Stories' : 'الروايات'}</a>
    <a href="${SITE_URL}/community">${payload.lang === 'en' ? 'Community' : 'المجتمع'}</a>
  </footer>
</body>
</html>`;
}
