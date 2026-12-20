import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAlternateLinks,
  buildNotFoundSeoPayload,
  detectSeoLang,
  escapeXml,
  generateRobotsTxt,
  generateSitemapIndexXml,
  generateUrlSetXml,
  isPrivateOrNonIndexablePath,
  isSearchCrawler,
  normalizeCanonicalUrl,
  normalizePathname,
  serializeSeoHtmlDocument,
} from './seoEngine';

test('normalizePathname cleans trailing slashes, duplicate slashes, and queries', () => {
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/stories/'), '/stories');
  assert.equal(normalizePathname('about-us?utm_source=x#top'), '/about-us');
  assert.equal(normalizePathname('//writer//ahmad/'), '/writer/ahmad');
});

test('normalizeCanonicalUrl builds absolute canonicals for ar and en without tracking noise', () => {
  assert.equal(normalizeCanonicalUrl('/'), 'https://hekayaty-v3.vercel.app/');
  assert.equal(normalizeCanonicalUrl('/', 'en'), 'https://hekayaty-v3.vercel.app/?lang=en');
  assert.equal(normalizeCanonicalUrl('/about-us/'), 'https://hekayaty-v3.vercel.app/about-us');
  assert.equal(
    normalizeCanonicalUrl('https://www.hekayaty.com/stories/123?fbclid=xyz', 'ar'),
    'https://hekayaty-v3.vercel.app/stories/123'
  );
  assert.equal(normalizeCanonicalUrl('/stories/123', 'en'), 'https://hekayaty-v3.vercel.app/stories/123?lang=en');
});

test('buildAlternateLinks returns reciprocal ar, en, and x-default hreflang entries', () => {
  const links = buildAlternateLinks('/about-us');
  assert.deepEqual(links, [
    { hreflang: 'ar', href: 'https://hekayaty-v3.vercel.app/about-us' },
    { hreflang: 'en', href: 'https://hekayaty-v3.vercel.app/about-us?lang=en' },
    { hreflang: 'x-default', href: 'https://hekayaty-v3.vercel.app/about-us' },
  ]);
});

test('detectSeoLang accurately distinguishes English vs default Arabic', () => {
  assert.equal(detectSeoLang({}), 'ar');
  assert.equal(detectSeoLang({ lang: 'ar' }), 'ar');
  assert.equal(detectSeoLang({ lang: 'en' }), 'en');
  assert.equal(detectSeoLang({ lang: 'EN' }), 'en');
});

test('isSearchCrawler detects major search & social crawlers while rejecting normal browsers', () => {
  assert.equal(isSearchCrawler('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true);
  assert.equal(isSearchCrawler('Bingbot/2.0'), true);
  assert.equal(isSearchCrawler('facebookexternalhit/1.1'), true);
  assert.equal(isSearchCrawler('WhatsApp/2.23.20 A'), true);
  assert.equal(isSearchCrawler('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0'), false);
  assert.equal(isSearchCrawler(undefined), false);
});

test('isPrivateOrNonIndexablePath blocks admin, auth, account, and reader routes', () => {
  const privateRoutes = [
    '/admin',
    '/admin/studio',
    '/publishing-studio',
    '/editorial',
    '/profile',
    '/following',
    '/my-series',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/subscribe/payment',
    '/subscribe/redeem',
    '/reader',
    '/voting/best-writer',
    '/comics/c1/read',
    '/stories/s1/read',
    '/series/my-series/read/ep1',
  ];
  for (const route of privateRoutes) {
    assert.equal(isPrivateOrNonIndexablePath(route), true, `Expected private path: ${route}`);
  }

  const publicRoutes = [
    '/',
    '/about-us',
    '/stories',
    '/stories/s1',
    '/comics',
    '/comics/c1',
    '/series/my-series',
    '/writer/ahmad',
    '/publisher/dar-hekayaty',
    '/carnival/top-10',
    '/discover',
    '/community',
  ];
  for (const route of publicRoutes) {
    assert.equal(isPrivateOrNonIndexablePath(route), false, `Expected public path: ${route}`);
  }
});

test('generateRobotsTxt enforces indexing boundaries and references main sitemap', () => {
  const txt = generateRobotsTxt();
  assert.match(txt, /Disallow: \/admin/);
  assert.match(txt, /Disallow: \/my-series/);
  assert.match(txt, /Disallow: \/comics\/\*\/read/);
  assert.match(txt, /Allow: \/writer\//);
  assert.match(txt, /Allow: \/carnival\//);
  assert.match(txt, /Sitemap: https:\/\/hekayaty-v3\.vercel\.app\/sitemap\.xml/);
});

test('generateSitemapIndexXml & generateUrlSetXml escape entities and emit valid XML structure', () => {
  assert.equal(escapeXml('a&b<c>"d"'), 'a&amp;b&lt;c&gt;&quot;d&quot;');

  const indexXml = generateSitemapIndexXml([
    { loc: 'https://hekayaty-v3.vercel.app/sitemap-core.xml', lastmod: '2026-12-20' },
  ]);
  assert.match(indexXml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(indexXml, /<sitemapindex xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(indexXml, /<loc>https:\/\/hekayaty-v3\.vercel\.app\/sitemap-core\.xml<\/loc>/);

  const urlSet = generateUrlSetXml([
    {
      loc: 'https://hekayaty-v3.vercel.app/stories/test?a=1&b=2',
      lastmod: '2026-12-20',
      priority: '0.85',
      alternates: buildAlternateLinks('/about-us'),
    },
  ]);
  assert.match(urlSet, /<loc>https:\/\/hekayaty-v3\.vercel\.app\/stories\/test\?a=1&amp;b=2<\/loc>/);
  assert.match(urlSet, /xhtml:link rel="alternate" hreflang="ar"/);
  assert.match(urlSet, /xhtml:link rel="alternate" hreflang="en"/);
});

test('serializeSeoHtmlDocument renders valid bilingual HTML with escaped text, JSON-LD, canonical, and robots', () => {
  const payload = buildNotFoundSeoPayload('/missing', 'en');
  const html = serializeSeoHtmlDocument(payload);
  assert.match(html, /<html lang="en" dir="ltr">/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/hekayaty-v3\.vercel\.app\/missing\?lang=en" \/>/);
  assert.match(html, /<h1>Page Not Found<\/h1>/);
});
