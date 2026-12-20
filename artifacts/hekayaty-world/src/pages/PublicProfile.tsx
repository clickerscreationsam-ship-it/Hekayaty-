import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { trackWriterProfileVisit } from '@/lib/analytics';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Building2,
  Calendar,
  ChevronLeft,
  Crown,
  ExternalLink,
  Feather,
  FolderHeart,
  Globe,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Settings,
  Share2,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToast } from '@/hooks/use-toast';
import { SEOHead } from '@/components/common/SEOHead';

const FALLBACK_BOOK_COVER =
  'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80';

const SOCIAL_LABELS: Record<string, string> = {
  website: 'الموقع الرسمي',
  twitter: 'تويتر / X',
  instagram: 'إنستغرام',
  facebook: 'فيسبوك',
  youtube: 'يوتيوب',
  goodreads: 'جودريدز',
};

export default function PublicProfile() {
  const params = useParams<{ username?: string }>();
  const identifier = params?.username || '';
  const { user, isAuthenticated } = useAuthStore();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'not_found' | 'hidden'>('none');
  const [errorMessage, setErrorMessage] = useState('');
  const [data, setData] = useState<any | null>(null);
  const [votingWins, setVotingWins] = useState<any[]>([]);
  const [following, setFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState<number | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    if (!identifier) {
      setErrorState('not_found');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorState('none');
    setAvatarBroken(false);

    api
      .getPublicProfile(identifier)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setFollowing(Boolean(res?.profile?.isFollowing));
        setFollowersCount(
          res?.profile?.followersCount !== undefined ? res.profile.followersCount : null
        );
        setLoading(false);

        if (res?.profile?.id) {
          trackWriterProfileVisit(res.profile.role, res.profile.username, res.profile.displayName);
          api
            .getUserVotingWins(res.profile.id)
            .then((winsRes) => {
              if (!cancelled && Array.isArray(winsRes?.wins)) {
                setVotingWins(winsRes.wins);
              }
            })
            .catch(() => {});
        }
      })
      .catch((err: any) => {
        if (cancelled) return;
        const msg = String(err?.message || '');
        if (msg.includes('خاص') || msg.includes('معلق')) {
          setErrorState('hidden');
          setErrorMessage(msg);
        } else {
          setErrorState('not_found');
          setErrorMessage(msg || 'الملف الشخصي غير موجود');
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [identifier, user?.id]);

  const profile = data?.profile;
  const isOwner = Boolean(data?.isOwner || (user?.id && profile?.id === user.id));
  const isPublisher = profile?.role === 'publishing_house';
  const isWriter = profile?.role === 'writer';

  const handleFollowToggle = async () => {
    if (!profile) return;
    if (!isAuthenticated || !user) {
      toast({
        title: 'سجّل دخولك أولاً',
        description: 'يجب تسجيل الدخول لتتمكن من متابعة أعضاء مجتمع حكاياتي.',
      });
      setLocation('/login');
      return;
    }
    if (isOwner || followBusy) return;

    setFollowBusy(true);
    try {
      const res = await api.toggleCommunityFollow(profile.id);
      setFollowing(res.following);
      if (followersCount !== null) {
        setFollowersCount(res.followersCount);
      }
      toast({
        title: res.following ? 'تمت المتابعة' : 'تم إلغاء المتابعة',
        description: res.following
          ? `أصبحت تتابع ${profile.displayName} الآن.`
          : `تمت إزالة ${profile.displayName} من متابعاتك.`,
      });
    } catch (err: any) {
      toast({
        title: 'تعذر تحديث المتابعة',
        description: err?.message || 'حدث خطأ غير متوقع',
        variant: 'destructive',
      });
    } finally {
      setFollowBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!profile) return;
    const shareUrl = `${window.location.origin}${profile.profileUrl}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: 'تم نسخ رابط الملف العام',
        description: shareUrl,
      });
    } catch {
      toast({ title: 'رابط الملف الشخصي', description: shareUrl });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 font-arabic" dir="rtl">
        <Loader2 className="w-8 h-8 animate-spin text-[#C5A15B]" />
        <p className="text-sm text-[#604735] dark:text-[#D5C7B2]">جاري فتح الملف العام...</p>
      </div>
    );
  }

  if (errorState !== 'none' || !profile) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 font-arabic" dir="rtl">
        <SEOHead
          noIndex
          title={errorState === 'hidden' ? 'ملف شخصي خاص' : 'تعذر العثور على الحساب'}
          description="هذا الملف غير متاح للفهرسة العامة."
        />
        <div className="max-w-md w-full rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/30 bg-[#FAF5ED] dark:bg-[#1B130D] p-8 text-center space-y-4 shadow-xl">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#C5A15B]/15 border border-[#C5A15B]/40 flex items-center justify-center text-[#8C6B32] dark:text-[#E1C58B]">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6]">
            {errorState === 'hidden' ? 'الملف الشخصي غير متاح للعرض العام' : 'تعذر العثور على الحساب'}
          </h1>
          <p className="text-xs text-[#604735] dark:text-[#D5C7B2]/80 leading-relaxed">
            {errorMessage || 'قد يكون هذا الحساب خاصاً أو تم تعليقه أو تغيير اسم المستخدم الخاص به.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/community?tab=directory"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] text-xs font-bold shadow-md"
            >
              تصفح دليل المجتمع
            </Link>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-xl border border-[#D8C5A8] dark:border-[#C5A15B]/30 text-xs font-bold text-[#4A3525] dark:text-[#E1C58B]"
            >
              العودة للرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const books: any[] = Array.isArray(data?.books) ? data.books : [];
  const products: any[] = Array.isArray(data?.products) ? data.products : [];
  const collections: any[] = Array.isArray(data?.collections) ? data.collections : [];
  const readingLists: any[] = Array.isArray(data?.readingLists) ? data.readingLists : [];
  const followersPreview: any[] = Array.isArray(data?.followersPreview) ? data.followersPreview : [];
  const followingPreview: any[] = Array.isArray(data?.followingPreview) ? data.followingPreview : [];
  const socialEntries = Object.entries(profile.socialLinks || {}).filter(([, val]) => Boolean(val));
  const genres: string[] = Array.from(
    new Set([...(profile.favoriteGenres || []), ...(profile.interests || [])])
  );
  const pubInfo = profile.publishingInfo || {};

  const initialChar =
    String(profile.displayName || '')
      .replace(/^(د\.|الكاتب|دار نشر|دار)\s+/i, '')
      .trim()
      .charAt(0) || 'ح';

  return (
    <div
      className="min-h-screen pb-16 bg-gradient-to-b from-[#FAF5ED] via-[#F4EBD9]/50 to-[#FAF5ED] dark:from-[#120C08] dark:via-[#19110B] dark:to-[#100B07] font-arabic notranslate"
      dir="rtl"
      translate="no"
    >
      <SEOHead
        title={`${profile.displayName} (@${profile.username}) — ${isPublisher ? 'دار نشر' : isWriter ? 'كاتب' : 'قارئ'}`}
        description={
          profile.bio ||
          `${profile.displayName} على منصة حكاياتي. تصفح الأعمال المنشورة والمجموعات الأدبية.`
        }
        canonicalUrl={profile.profileUrl}
        ogImage={profile.avatarUrl || profile.coverUrl}
        ogImageAlt={profile.displayName}
        ogType="profile"
        jsonLd={[
          isPublisher
            ? {
                '@context': 'https://schema.org',
                '@type': 'Organization',
                name: profile.displayName,
                url: `https://hekayaty.com${profile.profileUrl}`,
                logo: profile.avatarUrl || profile.coverUrl || 'https://hekayaty.com/assets/og-cover.jpg',
                description: profile.bio || undefined,
              }
            : {
                '@context': 'https://schema.org',
                '@type': 'Person',
                name: profile.displayName,
                alternateName: `@${profile.username}`,
                url: `https://hekayaty.com${profile.profileUrl}`,
                image: profile.avatarUrl || profile.coverUrl || 'https://hekayaty.com/assets/og-cover.jpg',
                description: profile.bio || undefined,
                jobTitle: isWriter ? 'Writer' : 'Reader',
              },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: 'https://hekayaty.com/' },
              { '@type': 'ListItem', position: 2, name: 'المجتمع', item: 'https://hekayaty.com/community' },
              {
                '@type': 'ListItem',
                position: 3,
                name: profile.displayName,
                item: `https://hekayaty.com${profile.profileUrl}`,
              },
            ],
          },
        ]}
      />

      {/* Cover Banner */}
      <div className="relative h-56 sm:h-72 w-full overflow-hidden border-b border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-gradient-to-br from-[#3B2A1E] via-[#241810] to-[#120C08]">
        {profile.coverUrl ? (
          <img
            src={profile.coverUrl}
            alt={`غلاف ${profile.displayName}`}
            className="w-full h-full object-cover opacity-80"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_30%,rgba(197,161,91,0.28),transparent_55%),radial-gradient(circle_at_75%_65%,rgba(140,107,50,0.22),transparent_50%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#120C08]/90 via-[#120C08]/35 to-transparent" />
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 -mt-20 relative z-10 space-y-8">
        {/* Main Profile Header Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/35 bg-[#FAF5ED]/95 dark:bg-[#1C140E]/95 backdrop-blur-md p-6 sm:p-8 shadow-2xl"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-right">
              {/* Avatar / Logo */}
              <div className="relative shrink-0">
                <div
                  className={`w-28 h-28 sm:w-32 sm:h-32 overflow-hidden border-4 border-[#C5A15B] shadow-xl bg-[#2A1F17] flex items-center justify-center ${
                    isPublisher ? 'rounded-3xl' : 'rounded-full'
                  }`}
                >
                  {profile.avatarUrl && !avatarBroken ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      onError={() => setAvatarBroken(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#5C4028] to-[#1F1610] text-[#E1C58B] text-3xl font-black">
                      {isPublisher ? <Building2 className="w-10 h-10" /> : initialChar}
                    </div>
                  )}
                </div>
                {profile.isFeatured && (
                  <span
                    title="عضو مميز"
                    className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-gradient-to-br from-[#E1C58B] to-[#A67C37] text-[#1A120B] flex items-center justify-center border-2 border-[#FAF5ED] dark:border-[#1C140E] shadow-md"
                  >
                    <Crown className="w-4 h-4" />
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#8C6B32]/15 dark:bg-[#C5A15B]/20 text-[#6D4F1D] dark:text-[#E1C58B] border border-[#C5A15B]/40">
                    {isPublisher ? (
                      <Building2 className="w-3.5 h-3.5" />
                    ) : isWriter ? (
                      <Feather className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isPublisher
                        ? 'دار نشر رسمية'
                        : isWriter
                        ? 'كاتب ومبدع'
                        : profile.role === 'admin'
                        ? 'إدارة حكاياتي'
                        : 'قارئ في المجتمع'}
                    </span>
                  </span>

                  {votingWins.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#C5A15B]/20 text-[#8C6B32] dark:text-[#F3DC9B] border border-[#C5A15B]/45">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>فائز بالتصويت ({votingWins.length})</span>
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-4xl font-black text-[#2A1F17] dark:text-[#F7F1E6]">
                  {profile.displayName}
                </h1>

                <p className="text-xs sm:text-sm font-mono text-[#7C634B] dark:text-[#C5A15B]" dir="ltr">
                  @{profile.username}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5 shrink-0">
              {!isOwner && (
                <button
                  type="button"
                  onClick={handleFollowToggle}
                  disabled={followBusy}
                  className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-md disabled:opacity-60 ${
                    following
                      ? 'bg-[#2A1F17] text-[#E1C58B] border border-[#C5A15B]/60 hover:bg-[#3B2A1E]'
                      : 'bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] hover:brightness-110 text-[#1A120B]'
                  }`}
                >
                  {following ? (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>تتابع</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>متابعة</span>
                    </>
                  )}
                </button>
              )}

              {isOwner && (
                <Link
                  href="/profile"
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] text-xs font-bold flex items-center gap-1.5 shadow-md hover:brightness-110"
                >
                  <Settings className="w-4 h-4" />
                  <span>إدارة ملفك والخصوصية</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="px-4 py-2.5 rounded-xl border border-[#D8C5A8] dark:border-[#C5A15B]/35 bg-[#EFE5D4]/80 dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] text-xs font-bold flex items-center gap-1.5 hover:border-[#C5A15B]"
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة</span>
              </button>
            </div>
          </div>

          {/* Bio */}
          {profile.bio && (
            <p className="mt-5 text-sm text-[#4A3525] dark:text-[#E7D8C3] leading-relaxed max-w-3xl">
              {profile.bio}
            </p>
          )}

          {/* Metrics & Joined Date */}
          <div className="mt-6 pt-5 border-t border-[#D8C5A8]/60 dark:border-[#C5A15B]/15 flex flex-wrap items-center gap-6 text-xs text-[#594332] dark:text-[#D5C7B2]">
            {followersCount !== null && (
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
                <strong className="text-[#2A1F17] dark:text-[#F7F1E6]">{followersCount}</strong> متابِع
              </span>
            )}
            {profile.followingCount !== null && profile.followingCount !== undefined && (
              <span className="flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
                <strong className="text-[#2A1F17] dark:text-[#F7F1E6]">{profile.followingCount}</strong> يتابِع
              </span>
            )}
            {(isWriter || isPublisher) && (
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
                <strong className="text-[#2A1F17] dark:text-[#F7F1E6]">{books.length}</strong> أعمال منشورة
              </span>
            )}
            {profile.createdAt && (
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
                <span>انضم {new Date(profile.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long' })}</span>
              </span>
            )}
          </div>

          {/* Social Links & Favorite Genres */}
          {(socialEntries.length > 0 || genres.length > 0) && (
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {genres.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-[#7C634B] dark:text-[#C5A15B]">الاهتمامات والتصنيفات:</span>
                  {genres.map((g) => (
                    <span
                      key={g}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#EFE5D4] dark:bg-[#291D14] text-[#4A3525] dark:text-[#E1C58B] border border-[#C5A15B]/30"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {socialEntries.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {socialEntries.map(([key, url]) => (
                    <a
                      key={key}
                      href={String(url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D8C5A8] dark:border-[#C5A15B]/30 bg-[#EFE5D4]/70 dark:bg-[#241A12] text-xs font-semibold text-[#4A3525] dark:text-[#E1C58B] hover:border-[#C5A15B] transition-colors"
                    >
                      {key === 'website' ? <Globe className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>{SOCIAL_LABELS[key] || key}</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* PUBLISHING HOUSE INFO SECTION */}
        {isPublisher && (pubInfo.foundedYear || pubInfo.headquarters || pubInfo.catalogNote || (pubInfo.specialties && pubInfo.specialties.length > 0)) && (
          <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 sm:p-8 space-y-4">
            <h2 className="text-lg font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#C5A15B]" />
              <span>معلومات دار النشر</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              {pubInfo.headquarters && (
                <div className="p-4 rounded-2xl bg-[#EFE5D4]/60 dark:bg-[#241A12] border border-[#D8C5A8]/60 dark:border-[#C5A15B]/20 flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#C5A15B]" />
                  <div>
                    <p className="text-[#7C634B] dark:text-[#A89680]">المقر</p>
                    <p className="font-bold text-[#2A1F17] dark:text-[#F7F1E6]">{pubInfo.headquarters}</p>
                  </div>
                </div>
              )}
              {pubInfo.foundedYear && (
                <div className="p-4 rounded-2xl bg-[#EFE5D4]/60 dark:bg-[#241A12] border border-[#D8C5A8]/60 dark:border-[#C5A15B]/20 flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#C5A15B]" />
                  <div>
                    <p className="text-[#7C634B] dark:text-[#A89680]">سنة التأسيس</p>
                    <p className="font-bold text-[#2A1F17] dark:text-[#F7F1E6]">{pubInfo.foundedYear}</p>
                  </div>
                </div>
              )}
              {pubInfo.submissionOpen !== undefined && (
                <div className="p-4 rounded-2xl bg-[#EFE5D4]/60 dark:bg-[#241A12] border border-[#D8C5A8]/60 dark:border-[#C5A15B]/20 flex items-center gap-2.5">
                  <Feather className="w-4 h-4 text-[#C5A15B]" />
                  <div>
                    <p className="text-[#7C634B] dark:text-[#A89680]">استقبال المخطوطات</p>
                    <p className="font-bold text-[#2A1F17] dark:text-[#F7F1E6]">
                      {pubInfo.submissionOpen ? 'مفتوح حالياً' : 'مغلق مؤقتاً'}
                    </p>
                  </div>
                </div>
              )}
            </div>
            {pubInfo.catalogNote && (
              <p className="text-xs text-[#594332] dark:text-[#D5C7B2] leading-relaxed">{pubInfo.catalogNote}</p>
            )}
          </section>
        )}

        {/* WRITER / PUBLISHER PUBLISHED BOOKS & CATALOG */}
        {(isWriter || isPublisher || books.length > 0) && (
          <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#C5A15B]" />
                <span>{isPublisher ? 'الكتالوج المنشور لدار النشر' : 'الأعمال والكتب المنشورة'}</span>
              </h2>
              <span className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B]">
                {books.length} عمل
              </span>
            </div>

            {books.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-[#D8C5A8] dark:border-[#C5A15B]/25 text-center text-xs text-[#7C634B] dark:text-[#A89680]">
                لم يتم نشر أعمال مرتبطة بهذا الحساب بعد.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {books.map((book) => (
                  <Link
                    key={`${book.type}-${book.id}`}
                    href={book.url}
                    className="group rounded-2xl border border-[#D8C5A8] dark:border-[#C5A15B]/20 bg-[#F4EBD9]/60 dark:bg-[#231911] p-4 hover:border-[#C5A15B] transition-all flex gap-4 items-start"
                  >
                    <img
                      src={book.coverImage || FALLBACK_BOOK_COVER}
                      alt={book.titleAr}
                      className="w-20 h-28 rounded-xl object-cover shrink-0 border border-[#C5A15B]/30 group-hover:scale-105 transition-transform"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#C5A15B]/15 text-[#6D4F1D] dark:text-[#E1C58B]">
                        {book.type === 'series' ? 'سلسلة' : book.type === 'comic' ? 'كوميكس' : 'رواية'}
                      </span>
                      <h3 className="text-sm font-bold text-[#2A1F17] dark:text-[#F7F1E6] group-hover:text-[#8C6B32] dark:group-hover:text-[#E1C58B] line-clamp-1">
                        {book.titleAr}
                      </h3>
                      {book.genre && (
                        <p className="text-[11px] text-[#7C634B] dark:text-[#C5A15B]/80">{book.genre}</p>
                      )}
                      {book.descriptionAr && (
                        <p className="text-[11px] text-[#594332] dark:text-[#D5C7B2]/80 line-clamp-2">
                          {book.descriptionAr}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* PUBLISHER PRODUCTS / STORE CATALOG */}
        {isPublisher && products.length > 0 && (
          <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 sm:p-8 space-y-5">
            <h2 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#C5A15B]" />
              <span>الإصدارات والمنتجات المتاحة</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="rounded-2xl border border-[#D8C5A8] dark:border-[#C5A15B]/20 bg-[#F4EBD9]/60 dark:bg-[#231911] p-4 flex gap-4 items-center"
                >
                  <img
                    src={prod.coverImage || FALLBACK_BOOK_COVER}
                    alt={prod.nameAr}
                    className="w-16 h-20 rounded-xl object-cover shrink-0 border border-[#C5A15B]/30"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-sm font-bold text-[#2A1F17] dark:text-[#F7F1E6] truncate">
                      {prod.nameAr}
                    </h3>
                    {prod.descriptionAr && (
                      <p className="text-[11px] text-[#594332] dark:text-[#D5C7B2]/80 line-clamp-2">
                        {prod.descriptionAr}
                      </p>
                    )}
                    <p className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B]">
                      {prod.priceEgp} ج.م • {prod.isDigital ? 'نسخة رقمية' : 'نسخة مطبوعة'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* READER PUBLIC READING LISTS */}
        {(profile.role === 'reader' || readingLists.length > 0) && (
          <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 sm:p-8 space-y-5">
            <h2 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#C5A15B]" />
              <span>قوائم القراءة العامة</span>
            </h2>
            {readingLists.length === 0 ? (
              <p className="text-xs text-[#7C634B] dark:text-[#A89680]">
                لا توجد قوائم قراءة عامة ظاهرة حالياً.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {readingLists.map((item) => (
                  <Link
                    key={`${item.contentType}-${item.contentId}`}
                    href={item.url}
                    className="rounded-2xl border border-[#D8C5A8] dark:border-[#C5A15B]/20 bg-[#F4EBD9]/60 dark:bg-[#231911] p-3.5 hover:border-[#C5A15B] transition-all flex items-center gap-3.5"
                  >
                    <img
                      src={item.coverImage || FALLBACK_BOOK_COVER}
                      alt={item.titleAr}
                      className="w-12 h-16 rounded-lg object-cover shrink-0 border border-[#C5A15B]/25"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#2A1F17] dark:text-[#F7F1E6] truncate">
                        {item.titleAr}
                      </p>
                      <p className="text-[11px] text-[#7C634B] dark:text-[#C5A15B]/80 mt-0.5">
                        {item.isCompleted
                          ? 'مكتمل القراءة'
                          : item.progress > 0
                          ? `تقدم القراءة: ${item.progress}%`
                          : 'في المفضلة العامة'}
                      </p>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* PUBLIC COLLECTIONS */}
        <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 sm:p-8 space-y-5">
          <h2 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
            <FolderHeart className="w-5 h-5 text-[#C5A15B]" />
            <span>المجموعات العامة</span>
          </h2>
          {collections.length === 0 ? (
            <p className="text-xs text-[#7C634B] dark:text-[#A89680]">
              لا توجد مجموعات عامة منشورة حتى الآن.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {collections.map((col) => (
                <div
                  key={col.id}
                  className="rounded-2xl border border-[#D8C5A8] dark:border-[#C5A15B]/20 bg-[#F4EBD9]/60 dark:bg-[#231911] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-[#2A1F17] dark:text-[#F7F1E6]">{col.nameAr}</h3>
                  <p className="text-xs text-[#7C634B] dark:text-[#C5A15B]">
                    {col.itemsCount} عناصر محفوظة
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* VERIFIED VOTING WINS */}
        {votingWins.length > 0 && (
          <section className="rounded-3xl border border-[#C5A15B]/40 bg-gradient-to-br from-[#FAF5ED] to-[#EFE5D4] dark:from-[#231911] dark:to-[#16100B] p-6 sm:p-8 space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#C5A15B]" />
              <span>أوسمة التصويت الموثقة</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {votingWins.map((win: any, idx: number) => (
                <div
                  key={win.roundId || idx}
                  className="p-4 rounded-2xl border border-[#C5A15B]/35 bg-[#FAF5ED]/80 dark:bg-[#1C140E] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B]">
                      المركز #{win.rank} • {win.roundTitle}
                    </p>
                    <p className="text-[11px] text-[#594332] dark:text-[#D5C7B2]">
                      {win.eventTitle}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#2A1F17] dark:text-[#F7F1E6]">
                    {win.votesCount} صوت
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* FOLLOWERS & FOLLOWING NETWORK */}
        {(followersPreview.length > 0 || followingPreview.length > 0) && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {followersPreview.length > 0 && (
              <div className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 space-y-4">
                <h3 className="text-base font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#C5A15B]" />
                  <span>المتابعون ({followersCount ?? followersPreview.length})</span>
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {followersPreview.map((m) => (
                    <Link
                      key={m.id}
                      href={m.profileUrl}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#EFE5D4]/60 dark:bg-[#241A12] hover:border-[#C5A15B] text-xs font-semibold text-[#2A1F17] dark:text-[#F7F1E6]"
                    >
                      <span className="w-5 h-5 rounded-full overflow-hidden bg-[#2A1F17] text-[#E1C58B] text-[10px] flex items-center justify-center shrink-0">
                        {m.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.displayName} className="w-full h-full object-cover" />
                        ) : (
                          m.displayName.charAt(0)
                        )}
                      </span>
                      <span>{m.displayName}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {followingPreview.length > 0 && (
              <div className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-6 space-y-4">
                <h3 className="text-base font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#C5A15B]" />
                  <span>يتابعهم ({profile.followingCount ?? followingPreview.length})</span>
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {followingPreview.map((m) => (
                    <Link
                      key={m.id}
                      href={m.profileUrl}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#EFE5D4]/60 dark:bg-[#241A12] hover:border-[#C5A15B] text-xs font-semibold text-[#2A1F17] dark:text-[#F7F1E6]"
                    >
                      <span className="w-5 h-5 rounded-full overflow-hidden bg-[#2A1F17] text-[#E1C58B] text-[10px] flex items-center justify-center shrink-0">
                        {m.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.displayName} className="w-full h-full object-cover" />
                        ) : (
                          m.displayName.charAt(0)
                        )}
                      </span>
                      <span>{m.displayName}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
