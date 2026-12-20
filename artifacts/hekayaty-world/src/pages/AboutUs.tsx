import React, { useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, useSearch } from 'wouter';
import { SEOHead } from '@/components/common/SEOHead';
import { useAppStore } from '@/stores/useAppStore';
import {
  OpenBookCrest,
  ChapterVisual,
  LeaderMonogramCrest,
} from '@/components/about/AboutStoryEmblems';
import {
  BookOpen,
  Feather,
  Sparkles,
  Building2,
  ArrowUpRight,
  Globe,
  Compass,
  Users,
  CheckCircle2,
} from 'lucide-react';

import magicLibraryBg from '@assets/generated_images/magic_library_clouds.png';
import timelineArtifactImg from '@assets/generated_images/timeline_artifact.png';
import worldAlDhahabImg from '@assets/generated_images/world_al_dhahab.jpg';
import worldNovaQadimImg from '@assets/generated_images/world_nova_qadim.jpg';
import comicCoverImg from '@assets/generated_images/comic_1.jpg';

const ABOUT_ALTERNATE_LINKS = [
  { hreflang: 'ar', href: 'https://hekayaty-v3.vercel.app/about-us' },
  { hreflang: 'en', href: 'https://hekayaty-v3.vercel.app/about-us?lang=en' },
  { hreflang: 'x-default', href: 'https://hekayaty-v3.vercel.app/about-us' },
];

export default function AboutUs() {
  const { language, setLanguage } = useAppStore();
  const searchStr = useSearch();
  const reducedMotion = Boolean(useReducedMotion());

  // Sync URL ?lang=en|ar with app language state when visited via localized links
  useEffect(() => {
    const params = new URLSearchParams(searchStr);
    const urlLang = params.get('lang');
    if (urlLang === 'en' && language !== 'en') {
      setLanguage('en');
    } else if (urlLang === 'ar' && language !== 'ar') {
      setLanguage('ar');
    }
  }, [searchStr, language, setLanguage]);

  const isAr = language !== 'en';
  const dir = isAr ? 'rtl' : 'ltr';

  const handleToggleLanguage = (nextLang: 'ar' | 'en') => {
    setLanguage(nextLang);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextLang === 'en') {
        url.searchParams.set('lang', 'en');
      } else {
        url.searchParams.delete('lang');
      }
      window.history.replaceState({}, '', url.toString());
    }
  };

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          name: isAr ? 'حكاياتي' : 'Hekayaty',
          alternateName: ['Hekayaty', 'حكاياتي'],
          url: 'https://hekayaty-v3.vercel.app',
          logo: 'https://hekayaty-v3.vercel.app/assets/og-cover.jpg',
          foundingDate: '2024',
          founders: [
            { '@type': 'Person', name: 'MN' },
            { '@type': 'Person', name: 'AH' },
          ],
          sameAs: [
            'https://www.facebook.com/share/1CynVnhFwJ/',
            'https://www.instagram.com/hekayaty3949',
            'https://www.tiktok.com/@hekayaty0',
            'https://x.com/hekayatyn6',
            'https://www.threads.com/@hekayaty3949',
          ],
        },
        {
          '@type': 'AboutPage',
          name: isAr
            ? 'من نحن | حكاية حكاياتي ورؤيتنا لعالم القصص'
            : 'About Hekayaty | Our Story, Vision & Creative Universe',
          description: isAr
            ? 'اكتشف حكاية حكاياتي، المنصة التي تجمع القراء والكتّاب ودور النشر، وتفتح آفاقًا جديدة للإبداع والقصص والأعمال الأصلية.'
            : 'Discover the story of Hekayaty, a creative storytelling platform connecting readers, writers, publishers, and original story worlds.',
          url: isAr ? 'https://hekayaty-v3.vercel.app/about-us' : 'https://hekayaty-v3.vercel.app/about-us?lang=en',
          inLanguage: isAr ? 'ar' : 'en',
        },
      ],
    }),
    [isAr]
  );

  const chapters = useMemo(
    () =>
      isAr
        ? [
            {
              num: '01',
              tag: 'الفصل الأول • THE GENESIS',
              title: 'حلم واحد',
              subtitle: 'A Dream Begins',
              paragraphs: [
                'بدأت الحكاية مع MN، حين تخيّل عالماً يجتمع فيه القرّاء والكتّاب معاً؛ عالماً لا يكتفي بعرض الكتب، بل يتيح اكتشاف القصص، ومشاركة الإبداع، وبناء أكوان روائية متكاملة تنبض بالحياة.',
                'كان حلمه أكبر من مجرد إنشاء موقع إلكتروني آخر لنشر الكتب. أراد مساحة حقيقية تصل بين الناس عبر الكلمة، ويتحوّل فيها الخيال إلى تجربة أعمق وأبقى أثراً.',
              ],
            },
            {
              num: '02',
              tag: 'الفصل الثاني • 2024 — 2025',
              title: 'لما الحلم لقى شريك',
              subtitle: 'A Shared Vision',
              paragraphs: [
                'شارك MN رؤيته مع صديقه AH، ومن هنا بدأت الرحلة تأخذ شكلها العملي لأول مرة.',
                'وخلال عامي 2024 و2025، عملا معاً على تطوير النسخة الأولى من منصة حكاياتي، لتكون المحطة التأسيسية الأولى التي انتقل فيها الحلم من فكرة إلى مشروع حقيقي على أرض الواقع.',
              ],
            },
            {
              num: '03',
              tag: 'الفصل الثالث • THE TURNING POINT',
              title: 'سنة التحول',
              subtitle: 'A New Era Opens',
              paragraphs: [
                'بدأ فصل جديد ومفصلي في مسيرة حكاياتي عندما التقى MN وAH بـ SS.',
                'شكّل هذا اللقاء نقطة تحوّل حقيقية فتحت الأبواب أمام طموحات أوسع، وأفكار متجددة، وتطوير جذري وضع المنصة على أعتاب مرحلة جديدة من النضج والانطلاق.',
              ],
            },
            {
              num: '04',
              tag: 'الفصل الرابع • COLLECTIVE SPIRIT',
              title: 'حلم أصبح فريقًا',
              subtitle: 'Collaboration & Shared Ambition',
              paragraphs: [
                'بالتدريج، اتسعت الرؤية لتتجاوز حدود مؤسسيها الأوائل، وتتحوّل إلى جهد جماعي متكامل.',
                'عمل كل من MN وAH وSS على بناء كيان أكبر، مسنودين بفريق متفانٍ أسهم بجهده وإبداعه والتزامه في كل تفصيل، ليؤكد أن الفريق كان ولا يزال شريكاً أساسياً في صناعة هذه القصة.',
              ],
            },
            {
              num: '05',
              tag: 'الفصل الخامس • ECOSYSTEM & AMBITION',
              title: 'ما وراء منصة الكتب',
              subtitle: 'An Evolving Storytelling Ecosystem',
              paragraphs: [
                'تعمل حكاياتي اليوم على ربط القرّاء بالقصص والروايات والكوميكس، وتمكين الكتّاب من بناء جمهورهم، والتعاون مع دور النشر لإيصال الأعمال الأدبية المختارة إلى قرّاء أوسع.',
                'وإلى جانب ما هو متاح حالياً على المنصة من قصص وسلاسل وعوالم وشخصيات، تتطلع حكاياتي في مسارها المستمر إلى التوسع نحو منظومة متكاملة تدعم اكتشاف الحكايات وتطويرها ونشرها وإنتاج أعمال أصلية ومشاريع قصصية مترابطة.',
              ],
              pillarsList: [
                { label: 'متاح اليوم', text: 'القرّاء وقصصهم المفضلة • الكتّاب وجمهورهم • دور النشر والأعمال المختارة' },
                { label: 'مسار النمو والتوسع', text: 'الروايات ومشاريع السرد الأصلية • الإنتاجات الأصلية والشخصيات والعوالم المترابطة' },
              ],
            },
            {
              num: '06',
              tag: 'الفصل السادس • ENDLESS HORIZON',
              title: 'الحكاية لسه مكملة',
              subtitle: 'The Story Continues',
              paragraphs: [
                'حكاياتي ليست مشروعاً مكتمل السطور، بل رحلة حيّة تُكتب فصولها كل يوم مع كل قارئ يفتح كتاباً، وكل كاتب يطلق عالماً جديداً.',
                'ما زالت أمامنا حكايات أكثر لتُكتشف، وكتّاب أكثر لندعم أصواتهم، وعوالم تنتظر أن تُبنى، وآفاق لا حدود لها.',
              ],
            },
          ]
        : [
            {
              num: '01',
              tag: 'CHAPTER 01 • THE GENESIS',
              title: 'A Dream Begins',
              subtitle: 'حلم واحد',
              paragraphs: [
                'The story began with MN, who envisioned a world where readers and writers could come together, discover stories, share creativity, and eventually build entire fictional universes.',
                'His dream was bigger than creating another book-publishing website. He wanted to create a place where stories could connect people and where imagination could become something greater.',
              ],
            },
            {
              num: '02',
              tag: 'CHAPTER 02 • 2024 — 2025 MILESTONE',
              title: 'A Shared Vision',
              subtitle: 'لما الحلم لقى شريك',
              paragraphs: [
                'MN shared his vision with his friend AH. Together, they began turning the idea into a real project.',
                'During 2024 and 2025, they developed the first version of Hekayaty, marking the first real milestone of the platform’s journey.',
              ],
            },
            {
              num: '03',
              tag: 'CHAPTER 03 • NEW ERA',
              title: 'The Turning Point',
              subtitle: 'سنة التحول',
              paragraphs: [
                'A new chapter began when MN and AH met SS.',
                'This meeting became an important turning point in Hekayaty’s journey, opening the door to broader ambitions, new ideas, and significant development toward a new era.',
              ],
            },
            {
              num: '04',
              tag: 'CHAPTER 04 • COLLECTIVE EFFORT',
              title: 'A Dream Becomes a Team',
              subtitle: 'حلم أصبح فريقًا',
              paragraphs: [
                'The vision gradually grew beyond its original founders.',
                'MN, AH, and SS worked toward building something bigger, supported by a dedicated team whose effort, creativity, and commitment became an essential pillar of Hekayaty’s ongoing journey.',
              ],
            },
            {
              num: '05',
              tag: 'CHAPTER 05 • EVOLVING VISION',
              title: 'Beyond a Reading Platform',
              subtitle: 'ما وراء منصة الكتب',
              paragraphs: [
                'Today, Hekayaty connects readers with stories, gives writers a home to reach their audiences, and collaborates with publishing houses to share selected literary works across interconnected story spaces.',
                'Looking ahead, our evolving vision moves beyond traditional digital publishing toward an integrated storytelling ecosystem that supports discovering, developing, publishing, and producing original stories, novels, characters, and interconnected worlds.',
              ],
              pillarsList: [
                {
                  label: 'Active Foundation',
                  text: 'Readers & stories • Writers & audiences • Publishers & selected literary works',
                },
                {
                  label: 'Evolving Ambition',
                  text: 'Original storytelling projects • Original productions, characters & interconnected story worlds',
                },
              ],
            },
            {
              num: '06',
              tag: 'CHAPTER 06 • CONTINUATION',
              title: 'The Story Continues',
              subtitle: 'الحكاية لسه مكملة',
              paragraphs: [
                'Hekayaty is an ongoing journey. Every story discovered and every writer welcomed adds a new page to what we are building together.',
                'There are more stories to discover, more writers to support, more worlds to create, and more possibilities ahead.',
              ],
            },
          ],
    [isAr]
  );

  const leaders = useMemo(
    () => [
      {
        initials: 'MN' as const,
        accent: 'gold' as const,
        roleEn: 'FOUNDER',
        roleAr: 'المؤسس',
        desc: isAr
          ? 'المؤسس الذي ألهم حلمه الأول ميلاد منصة حكاياتي وانطلاقة رؤيتها نحو عالم متكامل للقصص.'
          : 'The founder whose original dream inspired the creation of Hekayaty.',
      },
      {
        initials: 'AH' as const,
        accent: 'burgundy' as const,
        roleEn: 'CO-FOUNDER',
        roleAr: 'الشريك المؤسس',
        desc: isAr
          ? 'الشريك المؤسس الذي آمن بالرؤية الأولى وأسهم في تحويل الفكرة إلى مشروع حقيقي على أرض الواقع.'
          : 'The co-founder who joined the initial vision and helped turn the idea into a real project.',
      },
      {
        initials: 'SS' as const,
        accent: 'amber' as const,
        roleEn: 'CEO',
        roleAr: 'الرئيس التنفيذي',
        desc: isAr
          ? 'الرئيس التنفيذي الذي يقود المرحلة الجديدة من التطوير ويسهم في توسيع طموحات حكاياتي ومسارها.'
          : 'The CEO leading the new stage of development and helping expand Hekayaty’s ambitions and direction.',
      },
    ],
    [isAr]
  );

  const fourPillars = useMemo(
    () => [
      {
        key: 'readers',
        statusTag: isAr ? 'متاح على المنصة' : 'Live Ecosystem',
        title: isAr ? 'عالم للقرّاء' : 'A World for Readers',
        desc: isAr
          ? 'اكتشف القصص والروايات، تصفّح الكتب المصورة والسلاسل، وتنقّل بين عوالم أدبية مترابطة صُممت لقراءة غامرة.'
          : 'Discover stories, explore books and comics, and connect with different literary worlds built for immersive reading.',
        image: magicLibraryBg,
        alt: isAr ? 'مكتبة حكاياتي السحرية للقرّاء' : 'Hekayaty magical worlds for readers',
        href: '/stories',
        cta: isAr ? 'استكشف القصص والكتب' : 'Explore Stories',
        Icon: BookOpen,
      },
      {
        key: 'writers',
        statusTag: isAr ? 'مجتمع المبدعين' : 'Creator Community',
        title: isAr ? 'بيت للكتّاب' : 'A Home for Writers',
        desc: isAr
          ? 'مساحة مخصصة تمنح الكتّاب والمبدعين ملفات عامة لعرض أعمالهم، وبناء جمهور حقيقي، ومشاركة إبداعهم مباشرة.'
          : 'Give writers a dedicated home to showcase their work, build a real audience, and share creativity.',
        image: comicCoverImg,
        alt: isAr ? 'بيت للكتّاب والمبدعين في حكاياتي' : 'Creative space for Hekayaty writers',
        href: '/community',
        cta: isAr ? 'تعرّف على الكتّاب' : 'Meet Writers',
        Icon: Feather,
      },
      {
        key: 'productions',
        statusTag: isAr ? 'أعمال حالية ورؤية توسعية' : 'Catalog & Ongoing Vision',
        title: isAr ? 'إنتاجات أصلية' : 'Original Productions',
        desc: isAr
          ? 'نعمل على تطوير القصص والروايات والشخصيات والعوالم الأصلية داخل حكاياتي، مع رؤية مستمرة لإنتاج مشاريع إبداعية أوسع.'
          : 'Developing original stories, novels, characters, and story universes, alongside our evolving vision for broader original productions.',
        image: worldNovaQadimImg,
        alt: isAr ? 'عوالم وشخصيات الإنتاجات الأصلية في حكاياتي' : 'Original story universes and productions',
        href: '/selected',
        cta: isAr ? 'تصفح الأعمال والشخصيات' : 'View Originals',
        Icon: Sparkles,
      },
      {
        key: 'partnerships',
        statusTag: isAr ? 'مختارات النشر' : 'Publishing Collaborations',
        title: isAr ? 'شراكات النشر' : 'Publishing Partnerships',
        desc: isAr
          ? 'نتعاون مع دور النشر لإبراز الأعمال الأدبية المختارة وتقديمها إلى جمهور أوسع ضمن تجربة عرض احترافية.'
          : 'Collaborate with publishing houses and introduce selected literary works to a wider audience of readers.',
        image: worldAlDhahabImg,
        alt: isAr ? 'شراكات دور النشر والإصدارات المختارة' : 'Publishing house partnerships on Hekayaty',
        href: '/discover',
        cta: isAr ? 'اكتشف دور النشر' : 'Explore Publishers',
        Icon: Building2,
      },
    ],
    [isAr]
  );

  return (
    <article
      dir={dir}
      lang={isAr ? 'ar' : 'en'}
      className="min-h-screen bg-[#060D1A] text-white font-arabic notranslate overflow-hidden"
      translate="no"
    >
      <SEOHead
        exactTitle
        title={
          isAr
            ? 'من نحن | حكاية حكاياتي ورؤيتنا لعالم القصص'
            : 'About Hekayaty | Our Story, Vision & Creative Universe'
        }
        description={
          isAr
            ? 'اكتشف حكاية حكاياتي، المنصة التي تجمع القراء والكتّاب ودور النشر، وتفتح آفاقًا جديدة للإبداع والقصص والأعمال الأصلية.'
            : 'Discover the story of Hekayaty, a creative storytelling platform connecting readers, writers, publishers, and original story worlds.'
        }
        keywords={
          isAr
            ? ['من نحن', 'حكاياتي', 'منصة قصص عربية', 'كتّاب', 'دور نشر', 'عوالم خيالية', 'إنتاجات أصلية']
            : ['About Hekayaty', 'Hekayaty story', 'Arabic storytelling platform', 'writers', 'publishers', 'original productions']
        }
        canonicalUrl={
          isAr ? '/about-us' : '/about-us?lang=en'
        }
        alternateLinks={ABOUT_ALTERNATE_LINKS}
        jsonLd={jsonLd}
      />

      {/* ══ HERO PROLOGUE ══ */}
      <header className="relative pt-12 pb-20 sm:pt-16 sm:pb-28 px-4 sm:px-6 lg:px-8 border-b border-[#C5A15B]/25 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#490D1D]/65 via-[#091224]/95 to-[#060D1A]"
        />
        <div aria-hidden="true" className="absolute inset-0 opacity-20">
          <img
            src={magicLibraryBg}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A] via-[#060D1A]/75 to-[#060D1A]/60" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[760px] h-[380px] rounded-full bg-[#D98A2B]/18 blur-[160px]"
        />

        <div className="relative z-10 max-w-5xl mx-auto">
          {/* Top Bilingual Switcher + Chapter Bookmark Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#4E0D1E]/85 border border-[#E1C58B]/50 text-[#F5DFB0] text-xs font-black shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
              <span>{isAr ? 'حكاية حكاياتي • من نحن' : 'THE CHRONICLE OF HEKAYATY • ABOUT US'}</span>
            </span>

            <div
              role="group"
              aria-label={isAr ? 'اختيار اللغة' : 'Language selector'}
              className="inline-flex items-center rounded-xl bg-[#0A1324]/90 border border-[#C5A15B]/35 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => handleToggleLanguage('ar')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                  isAr ? 'bg-gradient-to-r from-[#C5A15B] to-[#F3DFB2] text-[#1A0E07]' : 'text-[#D9C7A6] hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>العربية</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleLanguage('en')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                  !isAr ? 'bg-gradient-to-r from-[#C5A15B] to-[#F3DFB2] text-[#1A0E07]' : 'text-[#D9C7A6] hover:text-white'
                }`}
              >
                <span>English</span>
              </button>
            </div>
          </div>

          <div className="text-center space-y-6">
            <OpenBookCrest isAr={isAr} />

            <motion.h1
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
              className="text-3xl sm:text-5xl lg:text-6xl font-black leading-[1.18] tracking-tight"
            >
              <span className="bg-gradient-to-b from-[#FFF8E6] via-[#F3DFB2] to-[#C5A15B] bg-clip-text text-transparent drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)]">
                {isAr ? 'كل حكاية عظيمة بدأت بحلم.' : 'Every Great Story Begins With a Dream.'}
              </span>
            </motion.h1>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="space-y-2 max-w-2xl mx-auto"
            >
              <p className="text-lg sm:text-xl font-bold text-[#F5DFB0]">
                {isAr ? 'وهذه هي حكاية حكاياتي.' : 'And this is the story of Hekayaty.'}
              </p>
              <p className="text-sm sm:text-base text-[#E5D7BF]/85 leading-relaxed">
                {isAr
                  ? 'من فكرةٍ وُلدت حول جمع القرّاء والكتّاب في مساحة واحدة، إلى منصة حية تنمو نحو منظومة متكاملة للسرد والكتب والأعمال الأصلية.'
                  : 'From a first spark uniting readers and writers, to an evolving storytelling, publishing, and original content universe.'}
              </p>
            </motion.div>

            {/* Quick Chapter Jump Links */}
            <nav
              aria-label={isAr ? 'فصول الحكاية' : 'Story Chapters'}
              className="flex flex-wrap items-center justify-center gap-2 pt-4"
            >
              {chapters.map((ch) => (
                <a
                  key={ch.num}
                  href={`#chapter-${ch.num}`}
                  className="px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-[#C5A15B]/20 border border-[#C5A15B]/25 hover:border-[#E1C58B]/60 text-xs font-bold text-[#E1C58B] transition-all"
                >
                  <span className="font-mono opacity-80">{ch.num}</span>
                  <span className="mx-1.5">•</span>
                  <span>{ch.title}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* ══ SIX-CHAPTER CONTINUOUS STORYTELLING TIMELINE ══ */}
      <section
        aria-label={isAr ? 'فصول قصة حكاياتي الستة' : 'The Six Chapters of Hekayaty'}
        className="relative max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24"
      >
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-2.5">
          <span className="text-xs font-black tracking-[0.2em] uppercase text-[#E1C58B]">
            {isAr ? 'رحلة من ستة فصول' : 'SIX CHAPTERS OF ONE JOURNEY'}
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-white">
            {isAr ? 'كيف كُتبت فصول حكاياتي' : 'How the Story Unfolded'}
          </h2>
        </div>

        {/* Continuous Vertical Luminous Story Line */}
        <div className="relative">
          <div
            aria-hidden="true"
            className={`hidden md:block absolute top-8 bottom-8 w-[2px] bg-gradient-to-b from-[#E1C58B] via-[#C5A15B]/55 to-[#6D1329] ${
              isAr ? 'right-1/2 translate-x-1/2' : 'left-1/2 -translate-x-1/2'
            }`}
          />

          <div className="space-y-12 sm:space-y-16">
            {chapters.map((chapter, idx) => {
              const isEven = idx % 2 === 1;
              return (
                <motion.section
                  key={chapter.num}
                  id={`chapter-${chapter.num}`}
                  initial={reducedMotion ? false : { opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55 }}
                  className="relative grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-center"
                >
                  {/* Center Milestone Jewel on Desktop */}
                  <div
                    aria-hidden="true"
                    className={`hidden md:flex absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-gradient-to-b from-[#5E1427] to-[#0B1426] border-2 border-[#E1C58B] shadow-[0_0_24px_rgba(217,138,43,0.45)] items-center justify-center z-20 ${
                      isAr ? 'right-1/2 translate-x-1/2' : 'left-1/2 -translate-x-1/2'
                    }`}
                  >
                    <span className="font-mono text-xs font-black text-[#FFF3D1]">{chapter.num}</span>
                  </div>

                  {/* Narrative Card */}
                  <div
                    className={`md:col-span-6 ${
                      isEven ? 'md:order-2 md:ps-10' : 'md:order-1 md:pe-10'
                    }`}
                  >
                    <div className="rounded-3xl border border-[#C5A15B]/30 bg-gradient-to-b from-[#170F1C]/85 via-[#0B1426]/95 to-[#070D19] p-6 sm:p-8 shadow-2xl space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black tracking-widest uppercase text-[#E1C58B]">
                          {chapter.tag}
                        </span>
                        <span className="md:hidden px-2.5 py-0.5 rounded-full bg-[#4E0D1E] border border-[#E1C58B]/50 font-mono text-xs font-black text-[#F5DFB0]">
                          {chapter.num}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-2xl sm:text-3xl font-black text-white">
                          {chapter.title}
                        </h3>
                        <p className="text-xs font-semibold text-[#C5A15B]">
                          {chapter.subtitle}
                        </p>
                      </div>

                      <div className="space-y-3 text-sm sm:text-base text-[#EAE2D3]/90 leading-relaxed">
                        {chapter.paragraphs.map((p, pIdx) => (
                          <p key={pIdx}>{p}</p>
                        ))}
                      </div>

                      {chapter.pillarsList && (
                        <div className="pt-2 space-y-2 border-t border-white/10">
                          {chapter.pillarsList.map((row) => (
                            <div
                              key={row.label}
                              className="rounded-xl bg-black/40 border border-[#C5A15B]/25 px-3.5 py-2.5 text-xs space-y-1"
                            >
                              <span className="inline-flex items-center gap-1.5 font-black text-[#F5DFB0]">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942]" />
                                {row.label}
                              </span>
                              <p className="text-[#D9C7A6]/90">{row.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Symbolic Visual Companion */}
                  <div
                    className={`md:col-span-6 ${
                      isEven ? 'md:order-1 md:pe-10' : 'md:order-2 md:ps-10'
                    }`}
                  >
                    <ChapterVisual chapterIndex={idx} isAr={isAr} />
                  </div>
                </motion.section>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══ FOUNDERS & LEADERSHIP SECTION ══ */}
      <section
        aria-label={isAr ? 'المؤسسون والقيادة وفريق العمل' : 'Founders, Leadership & Team'}
        className="relative py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-y border-[#C5A15B]/25 bg-gradient-to-b from-[#170A13] via-[#091224] to-[#060D1A]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[300px] bg-[#D98A2B]/10 blur-[140px]"
        />

        <div className="relative z-10 max-w-[1200px] mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-black tracking-[0.2em] uppercase text-[#E1C58B]">
              {isAr ? 'القيادة والمؤسسون' : 'FOUNDERS & LEADERSHIP'}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              {isAr ? 'ثلاثة أضواء قادت المسيرة' : 'Three Lights Behind the Vision'}
            </h2>
            <p className="text-sm text-[#D9C7A6]/85">
              {isAr
                ? 'من الحلم الأول إلى البناء والتطوير والانطلاق نحو آفاق أوسع — جنباً إلى جنب مع فريق العمل الذي يشكّل قلب حكاياتي النابض.'
                : 'From the original spark to building and guiding the next stage—alongside the wider team who make every milestone possible.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {leaders.map((leader, idx) => (
              <motion.article
                key={leader.initials}
                initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                className="rounded-3xl p-[1.5px] bg-gradient-to-b from-[#E1C58B]/70 via-[#C5A15B]/30 to-[#5C1124]/85 shadow-2xl"
              >
                <div className="h-full rounded-[1.42rem] bg-gradient-to-b from-[#250E1B]/80 via-[#0C1629] to-[#060D1A] p-7 text-center flex flex-col items-center gap-5">
                  <LeaderMonogramCrest initials={leader.initials} accent={leader.accent} />

                  <div className="space-y-1.5">
                    <h3 dir="ltr" className="text-2xl font-black tracking-widest text-white">
                      {leader.initials}
                    </h3>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#4E0D1E]/80 border border-[#E1C58B]/45 text-xs font-black text-[#F5DFB0]">
                      <span dir="ltr">{leader.roleEn}</span>
                      {isAr && (
                        <>
                          <span className="opacity-50">•</span>
                          <span>{leader.roleAr}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#EAE2D3]/90 leading-relaxed">
                    {leader.desc}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>

          {/* Dedicated Wider Team Recognition Banner */}
          <div className="rounded-3xl border border-[#C5A15B]/30 bg-[#0A1324]/90 p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 shadow-xl">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4E0D1E] to-[#12203B] border border-[#E1C58B]/50 flex items-center justify-center shrink-0">
              <Users className="w-7 h-7 text-[#F5DFB0]" />
            </div>
            <div className="space-y-1.5 text-center sm:text-start">
              <h3 className="text-lg font-black text-[#F5DFB0]">
                {isAr
                  ? 'وفريق حكاياتي — الشريك الأساسي في كل إنجاز'
                  : 'And the Hekayaty Team — Essential to Every Step'}
              </h3>
              <p className="text-sm text-[#D9C7A6]/90 leading-relaxed">
                {isAr
                  ? 'لم يكن تحوّل الحلم إلى واقع ممكناً لولا تضافر جهود فريقٍ آمن بالرسالة ووضع شغفه والتزامه في كل صفحة وتجربة داخل المنصة.'
                  : 'Turning a dream into reality belongs equally to the dedicated team whose collaboration, creativity, and daily commitment shape Hekayaty.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══ WHAT IS HEKAYATY TODAY? (4 PILLARS) ══ */}
      <section
        aria-label={isAr ? 'ماذا تقدم حكاياتي اليوم؟' : 'What Is Hekayaty Today?'}
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12"
      >
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-black tracking-[0.2em] uppercase text-[#E1C58B]">
            {isAr ? 'ركائز المنصة' : 'WHAT IS HEKAYATY TODAY?'}
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-white">
            {isAr ? 'أربعة أعمدة لعالم قصصي متكامل' : 'Four Pillars of One Literary World'}
          </h2>
          <p className="text-sm text-[#D9C7A6]/85">
            {isAr
              ? 'مساحة تجمع بين ما يعيشه القرّاء والكتّاب ودور النشر اليوم، وما نبنيه بخطوات واثقة للمستقبل.'
              : 'Bringing together what readers, writers, and publishers experience today with the original productions we continue to grow.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {fourPillars.map((pillar, idx) => {
            const Icon = pillar.Icon;
            return (
              <motion.article
                key={pillar.key}
                initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className="group rounded-3xl overflow-hidden border border-[#C5A15B]/30 hover:border-[#E1C58B]/70 bg-gradient-to-b from-[#130E1A] via-[#0B1426] to-[#070D19] shadow-2xl flex flex-col justify-between transition-all hover:-translate-y-1"
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={pillar.image}
                    alt={pillar.alt}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D1528] via-[#0D1528]/45 to-transparent" />
                  <div className="absolute top-3.5 start-3.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 border border-[#C5A15B]/45 text-[11px] font-bold text-[#F5DFB0] backdrop-blur-md">
                      <Icon className="w-3.5 h-3.5 text-[#F5B942]" />
                      <span>{pillar.statusTag}</span>
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <h3 className="text-xl sm:text-2xl font-black text-white group-hover:text-[#F5DFB0] transition-colors">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#EAE2D3]/85 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>

                  <Link
                    href={pillar.href}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/8 hover:bg-gradient-to-r hover:from-[#C5A15B] hover:to-[#F3DFB2] text-[#F5DFB0] hover:text-[#1A0E07] border border-[#C5A15B]/35 text-xs font-black transition-all w-fit"
                  >
                    <span>{pillar.cta}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* ══ EPILOGUE / CLOSING STATEMENT ══ */}
      <footer className="relative py-20 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-[#C5A15B]/30 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#4E0D1E]/70 via-[#091224] to-[#060D1A]"
        />
        <div aria-hidden="true" className="absolute inset-0 opacity-15 pointer-events-none">
          <img
            src={timelineArtifactImg}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover object-center"
          />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/50 border border-[#E1C58B]/45 text-[#F5DFB0] text-xs font-black">
            <Compass className="w-4 h-4 text-[#F5B942]" />
            <span>{isAr ? 'الفصل القادم نكتبه معكم' : 'THE NEXT CHAPTER BEGINS WITH YOU'}</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black leading-tight bg-gradient-to-b from-[#FFF7DF] via-[#F3DFB2] to-[#C5A15B] bg-clip-text text-transparent">
            {isAr
              ? 'بدأنا بحلم... ولسه بنكتب الحكاية.'
              : "We Started With a Dream. We're Building a Universe."}
          </h2>

          <p className="text-sm sm:text-base text-[#EAE2D3]/85 max-w-xl mx-auto leading-relaxed">
            {isAr
              ? 'انضم إلينا كقارئ يكتشف العوالم، أو كاتب يشارك خياله، أو شريك نشر يصنع معنا مستقبل السرد العربي.'
              : 'Explore our growing library, discover voices across the community, and become part of the next chapter.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <Link
              href="/stories"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] text-[#1A0E07] font-black text-sm shadow-[0_10px_32px_rgba(217,138,43,0.4)] hover:scale-[1.03] transition-all"
            >
              <BookOpen className="w-4 h-4" />
              <span>{isAr ? 'ابدأ استكشاف الكتب' : 'Explore Books & Stories'}</span>
            </Link>
            <Link
              href="/community"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-black/55 hover:bg-black/80 border border-[#C5A15B]/45 text-white font-bold text-sm transition-all"
            >
              <Users className="w-4 h-4 text-[#E1C58B]" />
              <span>{isAr ? 'تعرّف على الكتّاب ودور النشر' : 'Discover Writers & Publishers'}</span>
            </Link>
          </div>
        </div>
      </footer>
    </article>
  );
}
