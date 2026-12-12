import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useParams } from 'wouter';
import {
  User,
  BookOpen,
  Bookmark,
  Heart,
  Clock,
  Award,
  Trophy,
  ChevronLeft,
  Trash2,
  Sparkles,
  LogIn,
  LogOut,
  UserCheck,
  Shield,
  KeyRound,
  PenTool,
  Building2,
  Settings,
  CheckCircle2,
  AlertCircle,
  FolderHeart,
  Plus,
  Upload,
  Bell,
  FileText,
  RefreshCw,
  Camera,
  Crown,
  CreditCard,
  Ticket,
  Calendar,
  Pencil,
  X,
  ExternalLink,
} from 'lucide-react';
import { useAuthStore } from '@/stores/useAuthStore';
import { useAppStore } from '@/stores/useAppStore';
import { useComics, useCharacters, useWorlds, useStories, useSeries } from '@/lib/hooks';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import { CommunitySettingsCard } from '@/components/community/CommunitySettingsCard';

const CLOUDINARY_CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'x2f63nf1';
const FALLBACK_WORK_COVER = 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80';

function resolveEngagementWork(
  item: any,
  catalog: { stories: any[]; comics: any[]; seriesList: any[] }
) {
  const rawType = String(item.content_type || item.contentType || '').toLowerCase();
  const contentId = String(item.content_id || item.contentId || '');
  const isStory = rawType === 'story' || rawType === 'novel';
  const isComic = rawType === 'comic';
  const isSeries = rawType === 'series';
  const isEpisode = rawType === 'episode';

  let title = item.resolvedTitle || 'عمل إبداعي';
  let cover = item.resolvedCover || '';
  let link = item.resolvedLink || '/';
  let author = item.resolvedAuthor || '';
  let genre = item.resolvedGenre || '';
  let format = item.resolvedFormat || '';

  if (isStory) {
    const s = catalog.stories.find((x) => String(x.id) === contentId);
    if (s) {
      title = s.titleAr || s.title_ar || title;
      cover = cover || s.coverImage || s.imageUrl || s.image_url || s.cover_image_url || '';
      author = author || s.authorAr || s.author || '';
      genre = genre || (Array.isArray(s.genresAr) ? s.genresAr[0] : '') || '';
      link = `/stories/${s.id}`;
    } else if (link === '/') {
      link = `/stories/${contentId}`;
    }
  } else if (isComic) {
    const c = catalog.comics.find((x) => String(x.id) === contentId);
    if (c) {
      title = c.titleAr || c.title_ar || title;
      cover = cover || c.coverImage || c.imageUrl || c.cover_image_url || '';
      author = author || c.writer || '';
      genre = genre || (Array.isArray(c.genresAr) ? c.genresAr[0] : '') || '';
      link = `/comics/${c.id}`;
    } else if (link === '/') {
      link = `/comics/${contentId}`;
    }
  } else if (isSeries) {
    const ser = catalog.seriesList.find(
      (x) => String(x.id) === contentId || (x.slug && String(x.slug) === contentId)
    );
    if (ser) {
      title = ser.titleAr || ser.title_ar || title;
      cover = cover || ser.coverImage || ser.imageUrl || ser.cover_image_url || '';
      author = author || ser.author_name || ser.authorAr || '';
      genre = genre || ser.genre || (Array.isArray(ser.genresAr) ? ser.genresAr[0] : '') || '';
      format = format || ser.format || '';
      link = `/series/${ser.slug || ser.id}`;
    } else if (link === '/') {
      link = `/series/${contentId}`;
    }
  }

  let badgeLabel = 'عمل إبداعي';
  if (isStory) badgeLabel = 'رواية';
  else if (isComic) badgeLabel = 'كوميكس';
  else if (isEpisode) badgeLabel = 'فصل';
  else if (isSeries) {
    badgeLabel = format === 'comic' ? 'سلسلة كوميكس' : format === 'novel' ? 'سلسلة روايات' : 'سلسلة';
  }

  return {
    contentType: item.content_type || item.contentType,
    contentId,
    title,
    cover: cover || FALLBACK_WORK_COVER,
    link,
    author,
    genre,
    badgeLabel,
  };
}

async function prepareAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP, GIF)');
  }

  // Keep small GIFs intact so animation is preserved
  if (file.type === 'image/gif' && file.size <= 2 * 1024 * 1024) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
      reader.readAsDataURL(file);
    });
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر معالجة الصورة، يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP'));
      el.src = objectUrl;
    });

    const MAX_DIM = 512;
    let width = img.naturalWidth || img.width || MAX_DIM;
    let height = img.naturalHeight || img.height || MAX_DIM;
    if (width > MAX_DIM || height > MAX_DIM) {
      const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('المتصفح لا يدعم معالجة الصور');
    }

    if (file.type === 'image/png' || file.type === 'image/webp') {
      ctx.drawImage(img, 0, 0, width, height);
      const pngDataUrl = canvas.toDataURL('image/png');
      if (pngDataUrl.length <= 2_000_000) {
        return pngDataUrl;
      }
      ctx.clearRect(0, 0, width, height);
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function Profile() {
  const [, setLocation] = useLocation();
  const routeParams = useParams<{ id?: string }>();
  const { toast } = useToast();
  const { user, isAuthenticated, logout, updateProfile, changePassword, deactivateAccount } = useAuthStore();
  const { readingProgress, favorites, collections, removeFromFavorites, removeFromCollection } = useAppStore();

  const viewingOtherProfile = Boolean(routeParams?.id && routeParams.id !== user?.id);
  const targetUserId = routeParams?.id || user?.id || '';

  const { data: comics = [] } = useComics();
  const { data: characters = [] } = useCharacters();
  const { data: worlds = [] } = useWorlds();
  const { data: stories = [] } = useStories();
  const { data: seriesList = [] } = useSeries();

  const isWriter = user?.role === 'writer' || user?.role === 'publishing_house';
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState<'reading' | 'favorites' | 'following' | 'likes' | 'collections' | 'submissions' | 'notifications' | 'membership' | 'wins' | 'settings'>(
    viewingOtherProfile ? 'wins' : 'reading'
  );

  // Voting Wins State (shown only after event time finishes)
  const [votingWins, setVotingWins] = useState<any[]>([]);
  const [winsLoading, setWinsLoading] = useState(false);
  const [viewedProfile, setViewedProfile] = useState<any | null>(null);

  // Engagement State
  const [followingList, setFollowingList] = useState<any[]>([]);
  const [likedList, setLikedList] = useState<any[]>([]);
  const [notifPrefs, setNotifPrefs] = useState({
    notifyChapters: true,
    notifyEpisodes: true,
    notifyNewWorks: true,
    notifyAuthorUpdates: true,
    emailNotifications: false,
  });
  const [prefsLoading, setPrefsLoading] = useState(false);

  // Subscription / Membership State
  const [subscriptionData, setSubscriptionData] = useState<{
    isSubscriber?: boolean;
    isAdmin?: boolean;
    status?: string;
    remainingDays?: number;
    hasActiveSubscription?: boolean;
    isAdminBypass?: boolean;
    daysRemaining?: number;
    activeSubscription: any;
    scheduledSubscriptions?: any[];
    queuedSubscriptions?: any[];
    activePaymentRequest?: any;
    history: any[];
    recentPaymentRequests?: any[];
  } | null>(null);
  const [subLoading, setSubLoading] = useState(false);

  // Profile Edit State
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [myPublicProfileUrl, setMyPublicProfileUrl] = useState('');

  // Avatar Upload State
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [avatarError, setAvatarError] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Submissions State
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [newSubmission, setNewSubmission] = useState({ title: '', type: 'story' as 'comic' | 'story', synopsis: '' });
  const [submitting, setSubmitting] = useState(false);

  // Notifications State
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);

  // Sync user fields when user changes
  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setBio(user.bio || '');
      setAvatarUrl(user.avatarUrl || '');
      setAvatarError(false);
      api.getMyCommunitySettings().then((res) => {
        if (res?.profileUrl) setMyPublicProfileUrl(res.profileUrl);
      }).catch(() => {});
    }
  }, [user]);

  // Load submissions when tab opens
  useEffect(() => {
    if (activeTab === 'submissions' && isAuthenticated) {
      setSubmissionsLoading(true);
      api.getSubmissions().then(d => { setSubmissions(Array.isArray(d) ? d : []); setSubmissionsLoading(false); }).catch(() => setSubmissionsLoading(false));
    }
  }, [activeTab, isAuthenticated]);

  // Load notifications when tab opens
  useEffect(() => {
    if (activeTab === 'notifications' && isAuthenticated) {
      setNotifLoading(true);
      api.getNotifications().then(d => { setNotifications(Array.isArray(d) ? d : []); setNotifLoading(false); }).catch(() => setNotifLoading(false));
    }
  }, [activeTab, isAuthenticated]);

  // Load subscription details when membership tab opens
  useEffect(() => {
    if (activeTab === 'membership' && isAuthenticated) {
      setSubLoading(true);
      api.getMySubscription()
        .then((data) => {
          setSubscriptionData(data);
          setSubLoading(false);
        })
        .catch(() => setSubLoading(false));
    }
  }, [activeTab, isAuthenticated]);

  // Load following & likes when user opens profile or tabs
  useEffect(() => {
    if (isAuthenticated && !viewingOtherProfile) {
      api.getUserFollowing().then(res => setFollowingList(res.following || [])).catch(() => {});
      api.getUserLikes().then(res => setLikedList(res.likes || [])).catch(() => {});
      api.getNotificationPreferences().then(res => {
        if (res.preferences) setNotifPrefs(res.preferences);
      }).catch(() => {});
    }
  }, [isAuthenticated, activeTab, viewingOtherProfile]);

  // Load verified voting wins (revealed only after parent event finishes)
  useEffect(() => {
    if (!targetUserId) {
      setVotingWins([]);
      setViewedProfile(null);
      return;
    }
    setWinsLoading(true);
    api
      .getUserVotingWins(targetUserId)
      .then((res) => {
        setVotingWins(Array.isArray(res?.wins) ? res.wins : []);
        setViewedProfile(res?.user || null);
        setWinsLoading(false);
      })
      .catch(() => setWinsLoading(false));
  }, [targetUserId]);

  useEffect(() => {
    if (viewingOtherProfile) {
      setActiveTab('wins');
    }
  }, [viewingOtherProfile, routeParams?.id]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    setProfileMsg(null);
    try {
      const dataUrl = await prepareAvatarDataUrl(file);
      const result = await api.uploadMedia(dataUrl, 'avatars');
      if (!result?.url) {
        throw new Error('لم يتم استلام رابط الصورة من الخادم');
      }

      const saveRes = await updateProfile({ avatarUrl: result.url });
      if (!saveRes.success) {
        throw new Error(saveRes.error || 'فشل حفظ الصورة في ملفك الشخصي');
      }

      setAvatarUrl(result.url);
      setAvatarError(false);
      setProfileMsg({ type: 'success', text: 'تم تحديث الصورة الشخصية بنجاح!' });
      toast({
        title: 'تم تحديث الصورة الشخصية',
        description: 'تم رفع وحفظ صورتك الجديدة في ملفك الشخصي.',
      });
    } catch (err: any) {
      const msg = err?.message || 'فشل رفع الصورة. حاول مرة أخرى.';
      setProfileMsg({ type: 'error', text: msg });
      toast({
        title: 'فشل تحديث الصورة',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setProfileMsg(null);
    try {
      const res = await updateProfile({ avatarUrl: null });
      if (!res.success) {
        throw new Error(res.error || 'فشل إزالة الصورة الشخصية');
      }
      setAvatarUrl('');
      setAvatarError(false);
      setProfileMsg({ type: 'success', text: 'تمت إزالة الصورة الشخصية بنجاح!' });
      toast({
        title: 'تمت إزالة الصورة',
        description: 'تم استعادة الصورة الافتراضية لملفك الشخصي.',
      });
    } catch (err: any) {
      const msg = err?.message || 'فشل إزالة الصورة الشخصية';
      setProfileMsg({ type: 'error', text: msg });
      toast({
        title: 'خطأ',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);

    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      const msg = 'يجب ألا يقل الاسم المعروض عن حرفين';
      setProfileMsg({ type: 'error', text: msg });
      toast({ title: 'بيانات غير مكتملة', description: msg, variant: 'destructive' });
      return;
    }

    setProfileLoading(true);
    try {
      const res = await updateProfile({
        displayName: trimmedName,
        bio: bio.trim(),
        avatarUrl: avatarUrl || null,
      });
      if (res.success) {
        setProfileMsg({ type: 'success', text: 'تم تحديث بيانات ملفك الشخصي بنجاح!' });
        toast({
          title: 'تم حفظ التعديلات',
          description: 'تم تحديث اسمك وبيانات ملفك الشخصي بنجاح.',
        });
        setEditModalOpen(false);
      } else {
        const msg = res.error || 'فشل تحديث البيانات';
        setProfileMsg({ type: 'error', text: msg });
        toast({ title: 'فشل الحفظ', description: msg, variant: 'destructive' });
      }
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: 'يجب ألا تقل كلمة المرور عن 8 خانات' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMsg({ type: 'error', text: 'كلمتا المرور غير متطابقتين' });
      return;
    }
    setPasswordLoading(true);
    const res = await changePassword({ currentPassword, newPassword });
    if (res.success) {
      setPasswordMsg({ type: 'success', text: 'تم تغيير كلمة المرور بنجاح!' });
      setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword('');
    } else {
      setPasswordMsg({ type: 'error', text: res.error || 'فشل تغيير كلمة المرور' });
    }
    setPasswordLoading(false);
  };

  const handleDeactivate = async () => {
    if (window.confirm('هل أنت متأكد من رغبتك في تعطيل حسابك؟ يمكنك التواصل مع الإدارة لإعادة تنشيطه لاحقاً.')) {
      await deactivateAccount();
      setLocation('/');
    }
  };

  const handleLogout = async () => {
    await logout();
    setLocation('/');
  };

  const handleNewSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubmission.title.trim()) return;
    setSubmitting(true);
    try {
      await api.createSubmission(newSubmission);
      const updated = await api.getSubmissions();
      setSubmissions(Array.isArray(updated) ? updated : []);
      setNewSubmission({ title: '', type: 'story', synopsis: '' });
    } catch {}
    setSubmitting(false);
  };

  const favoriteComics = comics.filter((c) => favorites.some((f) => f.id === c.id && f.type === 'comic'));
  const favoriteChars = characters.filter((ch) => favorites.some((f) => f.id === ch.id && f.type === 'character'));
  const favoriteWorlds = worlds.filter((w) => favorites.some((f) => f.id === w.id && f.type === 'world'));

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40',
      under_review: 'bg-blue-500/20 text-blue-400 border-blue-500/40',
      approved: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
      rejected: 'bg-red-500/20 text-red-400 border-red-500/40',
    };
    const labels: Record<string, string> = { pending: 'قيد الانتظار', under_review: 'قيد المراجعة', approved: 'مقبول', rejected: 'مرفوض' };
    return { cls: map[s] || 'bg-zinc-500/20 text-zinc-400', label: labels[s] || s };
  };

  const shownUser = viewingOtherProfile ? viewedProfile : user;
  const shownRole = shownUser?.role;
  const shownIsAdmin = shownRole === 'admin';
  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(shownUser?.displayName || 'H')}&background=087C7B&color=fff&size=200&font-size=0.4`;
  const displayAvatar = viewingOtherProfile
    ? shownUser?.avatarUrl || fallbackAvatar
    : !avatarError && avatarUrl
    ? avatarUrl
    : fallbackAvatar;

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto font-arabic" dir="rtl">
      {/* Profile Header */}
      <div className="glass-panel p-6 sm:p-10 rounded-3xl border border-soft-sand/50 dark:border-white/10 mb-8 shadow-xl flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-right">
        {/* Avatar with Upload */}
        <div className="relative shrink-0 group">
          <button
            type="button"
            onClick={() => !viewingOtherProfile && isAuthenticated && fileInputRef.current?.click()}
            disabled={viewingOtherProfile || !isAuthenticated || uploadingAvatar}
            title={!viewingOtherProfile && isAuthenticated ? 'اضغط لتغيير الصورة الشخصية' : undefined}
            className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-deep-teal dark:border-antique-gold bg-background shadow-md block relative disabled:cursor-default focus:outline-none focus:ring-2 focus:ring-deep-teal dark:focus:ring-antique-gold"
          >
            <img
              src={displayAvatar}
              alt={shownUser?.displayName || 'Avatar'}
              onError={() => !viewingOtherProfile && setAvatarError(true)}
              className="w-full h-full object-cover"
            />
            {!viewingOtherProfile && isAuthenticated && (
              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold gap-1">
                {uploadingAvatar ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{uploadingAvatar ? 'جاري الرفع' : 'تغيير'}</span>
              </div>
            )}
          </button>
          {!viewingOtherProfile && isAuthenticated && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="تغيير الصورة الشخصية"
              className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-deep-teal dark:bg-antique-gold text-white dark:text-midnight-navy flex items-center justify-center shadow-md hover:brightness-105 transition-all disabled:opacity-60"
            >
              {uploadingAvatar ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy flex items-center justify-center text-xs font-bold shadow-md">
            ★
          </div>
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="text-2xl font-bold text-foreground font-cinzel">
              {shownUser?.displayName || 'مستكشف حكاياتي'}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-deep-teal/15 text-deep-teal dark:bg-antique-gold/20 dark:text-antique-gold border border-deep-teal/30 dark:border-antique-gold/40">
              {shownIsAdmin ? 'مدير النظام التحريري' : shownRole === 'writer' ? 'كاتب ومبدع معتمد' : shownRole === 'publishing_house' ? 'دار نشر رسمية' : 'قارئ ومستكشف'}
            </span>
            {!viewingOtherProfile && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {isAuthenticated ? 'جلسة موثقة عبر Supabase' : 'وضع التصفح كزائر'}
              </span>
            )}
            {votingWins.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/35">
                <Trophy className="w-3.5 h-3.5" />
                <span>فائز بالتصويت ({votingWins.length})</span>
              </span>
            )}
          </div>

          <p className="text-xs text-foreground/60">
            {viewingOtherProfile ? (
              <span>{shownUser?.bio || 'عضو ومبدع في مجتمع حكاياتي'}</span>
            ) : isAuthenticated ? (
              <span className="flex items-center justify-center sm:justify-start gap-2 text-foreground/75">
                <span>البريد الإلكتروني: {user?.email}</span>
                {user?.bio && <span>• {user.bio}</span>}
              </span>
            ) : (
              'حساب زائر محلي • سجل دخولك لمزامنة سجلات القراءة والمفضلة عبر قاعدة بيانات Supabase السحابية.'
            )}
          </p>

          {!viewingOtherProfile && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-6 pt-2 text-xs text-foreground/75">
              <span className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-deep-teal dark:text-antique-gold" />
                <strong>{readingProgress.length}</strong> أعداد مقروءة
              </span>
              <span className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-red-500" />
                <strong>{favorites.length}</strong> في المفضلة
              </span>
              <span className="flex items-center gap-1.5">
                <FolderHeart className="w-4 h-4 text-rich-turquoise" />
                <strong>{collections.length}</strong> مجموعات
              </span>
              {isWriter && (
                <span className="flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#C5A15B]" />
                  <strong>{submissions.length}</strong> تقديمات
                </span>
              )}
            </div>
          )}
        </div>

        {/* Auth Actions */}
        {!viewingOtherProfile && (
          <div className="flex flex-col gap-2 shrink-0">
            {isAuthenticated ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMsg(null);
                    setDisplayName(user?.displayName || '');
                    setBio(user?.bio || '');
                    setEditModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-deep-teal/40 dark:border-antique-gold/40 bg-deep-teal/10 dark:bg-antique-gold/10 text-deep-teal dark:text-antique-gold hover:bg-deep-teal/15 dark:hover:bg-antique-gold/20 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>تعديل الاسم والصورة</span>
                </button>
                {myPublicProfileUrl && (
                  <Link href={myPublicProfileUrl} className="px-4 py-2 rounded-xl border border-[#C5A15B]/50 bg-[#C5A15B]/10 text-[#8C6B32] dark:text-[#E1C58B] hover:bg-[#C5A15B]/20 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm">
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>عرض ملفي العام</span>
                  </Link>
                )}
                {isAdmin ? (
                  <Link href="/admin" className="px-4 py-2 rounded-xl bg-gradient-to-r from-deep-teal to-[#119B98] dark:from-antique-gold dark:to-[#927849] text-white dark:text-midnight-navy text-xs font-bold flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] transition-transform">
                    <Shield className="w-3.5 h-3.5" />
                    <span>لوحة الإدارة والتحرير</span>
                  </Link>
                ) : isWriter ? (
                  <Link href="/editorial" className="px-4 py-2 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm hover:scale-[1.02] transition-transform">
                    <PenTool className="w-3.5 h-3.5" />
                    <span>لوحة التحرير والمبدعين</span>
                  </Link>
                ) : null}
                <button type="button" onClick={handleLogout} className="px-4 py-2 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm">
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <Link href="/login" className="px-4 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy text-xs font-bold flex items-center justify-center gap-1.5 shadow-md hover:scale-[1.02] transition-transform">
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول</span>
                </Link>
                <Link href="/register" className="px-4 py-2.5 rounded-xl border border-soft-sand dark:border-white/10 hover:border-deep-teal dark:hover:border-antique-gold text-foreground text-xs font-bold flex items-center justify-center gap-1.5 transition-colors">
                  <span>إنشاء حساب</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Golden Voting Honors Banner (visible after event finishes) */}
      {votingWins.length > 0 && (
        <div className="mb-8 rounded-3xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-[#FAF5ED] to-[#F3E8D2] dark:from-amber-500/15 dark:via-[#151E2E] dark:to-[#0F1726] p-5 sm:p-6 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-500">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-foreground font-cinzel">
                  إنجازات الفوز في تصويت حكاياتي
                </h2>
                <p className="text-xs text-foreground/65">
                  أوسمة فوز رسمية معتمدة بعد اختتام وقت الفعالية والكرنفال
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-black shadow-sm">
              {votingWins.length} {votingWins.length === 1 ? 'لقب معتمد' : 'ألقاب معتمدة'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {votingWins.map((win) => (
              <div
                key={win.roundId}
                className="p-4 rounded-2xl bg-white/70 dark:bg-black/35 border border-amber-500/30 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      🏆 فاز بالتصويت الجماهيري
                    </span>
                    <span className="text-[11px] font-mono text-amber-600 dark:text-amber-300 font-bold">
                      {win.votesCount} صوت ({win.percentage}%)
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-black text-foreground">
                    المسابقة: {win.competitionName}
                  </h3>
                  {win.votingTitle && win.votingTitle !== win.competitionName && (
                    <p className="text-xs text-foreground/75">
                      جولة التصويت: {win.votingTitle}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-deep-teal dark:text-[#E1C58B]">
                    الكرنفال / الفعالية:{' '}
                    <Link href={`/events/${win.eventSlug}`} className="underline hover:brightness-110">
                      {win.carnivalName}
                    </Link>
                  </p>
                </div>

                <div className="pt-2.5 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground/70">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      وقت الفوز:{' '}
                      {new Date(win.wonAt).toLocaleString('ar-EG', {
                        dateStyle: 'long',
                        timeStyle: 'short',
                      })}
                    </span>
                  </span>
                  <Link
                    href={`/voting/${win.roundId}`}
                    className="text-deep-teal dark:text-antique-gold font-bold hover:underline inline-flex items-center gap-1"
                  >
                    <span>عرض النتيجة</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 border-b border-soft-sand/40 dark:border-white/10 pb-4">
        {([
          ...(viewingOtherProfile
            ? [{ key: 'wins', icon: Trophy, label: `جوائز التصويت (${votingWins.length})` }]
            : [
                { key: 'reading', icon: Clock, label: `سجل القراءة (${readingProgress.length})` },
                { key: 'wins', icon: Trophy, label: `جوائز التصويت (${votingWins.length})` },
                { key: 'following', icon: Bookmark, label: `متابعاتي (${followingList.length})` },
                { key: 'likes', icon: Heart, label: `إعجاباتي (${likedList.length})` },
                { key: 'favorites', icon: FolderHeart, label: `المفضلة (${favorites.length})` },
                { key: 'collections', icon: FolderHeart, label: `مجموعاتي (${collections.length})` },
                ...(isWriter || isAdmin ? [{ key: 'submissions', icon: FileText, label: 'تقديماتي' }] : []),
                ...(isAuthenticated ? [{ key: 'membership', icon: Crown, label: 'عضويتي واشتراكي' }] : []),
                ...(isAuthenticated ? [{ key: 'notifications', icon: Bell, label: 'الإشعارات' }] : []),
                ...(isAuthenticated ? [{ key: 'settings', icon: Settings, label: 'إعدادات الحساب' }] : []),
              ]),
        ] as Array<{ key: string; icon: React.ElementType; label: string }>).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 ${
              activeTab === tab.key
                ? 'bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold shadow-md'
                : 'bg-soft-cream/60 dark:bg-white/[0.03] text-foreground/70 dark:text-zinc-300 hover:text-foreground'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ══ Tab: Voting Wins (جوائز التصويت) ══ */}
      {activeTab === 'wins' && (
        <div className="space-y-4">
          {winsLoading ? (
            <div className="py-12 text-center text-xs text-foreground/60">جاري تحميل سجل الجوائز...</div>
          ) : votingWins.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
              <Trophy className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground font-cinzel mb-1">
                لا توجد جوائز تصويت معلنة بعد
              </h3>
              <p className="text-xs text-foreground/60 max-w-md mx-auto">
                تظهر نتائج الفوز في جولات التصويت تلقائياً في الملف الشخصي بعد انتهاء وقت الفعالية أو الكرنفال المرتبط.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {votingWins.map((win) => (
                <div
                  key={win.roundId}
                  className="glass-panel p-5 rounded-3xl border border-amber-500/35 space-y-3 shadow-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>فائز بالتصويت الجماهيري</span>
                    </span>
                    <span className="text-xs font-mono text-foreground/70">
                      {win.votesCount} / {win.totalVotes} صوت ({win.percentage}%)
                    </span>
                  </div>
                  <div>
                    <h4 className="text-base font-black text-foreground">{win.competitionName}</h4>
                    <p className="text-xs text-deep-teal dark:text-[#E1C58B] font-semibold mt-1">
                      الكرنفال: {win.carnivalName}
                    </p>
                    <p className="text-xs text-foreground/65 mt-1">
                      تم الفوز بتاريخ:{' '}
                      {new Date(win.wonAt).toLocaleString('ar-EG', {
                        dateStyle: 'full',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-soft-sand/40 dark:border-white/10 flex items-center justify-between text-xs">
                    <Link href={`/events/${win.eventSlug}`} className="text-deep-teal dark:text-antique-gold font-bold hover:underline">
                      صفحة الكرنفال ↗
                    </Link>
                    <Link href={`/voting/${win.roundId}`} className="text-purple-400 font-bold hover:underline">
                      تفاصيل التصويت ↗
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Reading Progress ══ */}
      {activeTab === 'reading' && (
        <div className="space-y-4">
          {readingProgress.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
              <BookOpen className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground font-cinzel mb-1">لم تبدأ قراءة أي عدد بعد</h3>
              <p className="text-xs text-foreground/60 mb-6">تصفح مكتبة الكوميكس وابدأ قراءة أعدادك الأولى.</p>
              <Link href="/comics" className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md">تصفح مكتبة الكوميكس</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
              {readingProgress.map((prog) => {
                const comic = comics.find((c) => c.id === prog.comicId);
                if (!comic) return null;
                const percent = Math.min(100, Math.round((prog.lastPage / Math.max(1, prog.totalPages)) * 100));
                return (
                  <Link key={prog.comicId} href={`/comics/${comic.id}/read`} className="group block">
                    <div className="glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col h-full">
                      <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                        <img
                          src={comic.coverImage || FALLBACK_WORK_COVER}
                          alt={comic.titleAr}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/75 backdrop-blur-md text-amber-300 border border-white/10">
                          {percent}% مكتمل
                        </span>
                        <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/15">
                          <div className="h-full bg-deep-teal dark:bg-antique-gold transition-all" style={{ width: `${percent}%` }} />
                        </div>
                      </div>
                      <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-foreground font-cinzel line-clamp-1 group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">
                            {comic.titleAr}
                          </h4>
                          <p className="text-[11px] text-foreground/60 mt-0.5">
                            الصفحة {prog.lastPage} من {prog.totalPages}
                          </p>
                        </div>
                        <span className="text-xs text-deep-teal dark:text-antique-gold font-bold flex items-center gap-1 pt-1">
                          <span>استئناف القراءة</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Following (متابعاتي) ══ */}
      {activeTab === 'following' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground font-cinzel">الأعمال التي تتابعها</h3>
              <p className="text-xs text-foreground/60">ستصلك إشعارات وتحديثات الفصول الجديدة لهذه الأعمال فور نشرها.</p>
            </div>
            <Link href="/following" className="text-xs font-bold text-deep-teal dark:text-antique-gold hover:underline flex items-center gap-1">
              <span>صفحة المتابعات الكاملة</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          {followingList.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10 space-y-3">
              <Bookmark className="w-12 h-12 text-foreground/20 mx-auto" />
              <h3 className="text-base font-bold text-foreground font-cinzel">قائمة متابعاتك فارغة حالياً</h3>
              <p className="text-xs text-foreground/60 max-w-sm mx-auto">
                اضغط على زر "متابعة" في صفحات الروايات والقصص المصورة والسلاسل لتصلك إشعارات فورية بكل جديد.
              </p>
              <div className="pt-2">
                <Link href="/discover" className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md">
                  استكشف الأعمال الأدبية
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
              {followingList.map((f) => {
                const work = resolveEngagementWork(f, { stories, comics, seriesList });

                return (
                  <div
                    key={`${work.contentType}_${work.contentId}`}
                    className="group relative glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                  >
                    <Link href={work.link} className="block">
                      <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                        <img
                          src={work.cover}
                          alt={work.title}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_WORK_COVER; }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/75 backdrop-blur-md text-amber-300 border border-white/10">
                          {work.badgeLabel}
                        </span>
                      </div>
                    </Link>

                    <button
                      type="button"
                      title="إلغاء المتابعة"
                      onClick={async () => {
                        await api.toggleFollow(work.contentType, work.contentId);
                        setFollowingList((prev) =>
                          prev.filter((item) => !( (item.content_type || item.contentType) === work.contentType && String(item.content_id || item.contentId) === work.contentId ))
                        );
                      }}
                      className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 hover:bg-rose-600 text-white/90 transition-colors backdrop-blur-md"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        {work.genre && (
                          <span className="text-[10px] font-bold text-deep-teal dark:text-antique-gold block truncate">
                            {work.genre}
                          </span>
                        )}
                        <Link href={work.link}>
                          <h4 className="text-xs sm:text-sm font-bold text-foreground truncate group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">
                            {work.title}
                          </h4>
                        </Link>
                        {work.author && (
                          <p className="text-[11px] text-foreground/60 truncate">{work.author}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-soft-sand/30 dark:border-white/10">
                        <Link href={work.link} className="text-[11px] text-deep-teal dark:text-antique-gold font-bold hover:underline flex items-center gap-1">
                          <span>فتح العمل</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.toggleFollow(work.contentType, work.contentId);
                            setFollowingList((prev) =>
                              prev.filter((item) => !( (item.content_type || item.contentType) === work.contentType && String(item.content_id || item.contentId) === work.contentId ))
                            );
                          }}
                          className="text-[11px] text-rose-500 hover:underline font-medium"
                        >
                          إلغاء المتابعة
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Likes (إعجاباتي) ══ */}
      {activeTab === 'likes' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-base font-bold text-foreground font-cinzel">الأعمال التي أبدت إعجابك بها</h3>
            <p className="text-xs text-foreground/60">جميع الروايات والقصص المصورة التي حازت على إعجابك وتقديرك.</p>
          </div>

          {likedList.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10 space-y-3">
              <Heart className="w-12 h-12 text-foreground/20 mx-auto" />
              <h3 className="text-base font-bold text-foreground font-cinzel">لم تسجل إعجابك بأي عمل بعد</h3>
              <p className="text-xs text-foreground/60 max-w-sm mx-auto">
                انقر على زر القلب في أي عمل أدبي أو قصصي للتعبير عن تقديرك والرجوع إليه هنا في أي وقت.
              </p>
              <div className="pt-2">
                <Link href="/comics" className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md">
                  تصفح الأعمال الأدبية
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
              {likedList.map((l) => {
                const work = resolveEngagementWork(l, { stories, comics, seriesList });

                return (
                  <div
                    key={`${work.contentType}_${work.contentId}`}
                    className="group relative glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                  >
                    <Link href={work.link} className="block">
                      <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                        <img
                          src={work.cover}
                          alt={work.title}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_WORK_COVER; }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/75 backdrop-blur-md text-rose-300 border border-white/10">
                          {work.badgeLabel}
                        </span>
                      </div>
                    </Link>

                    <button
                      type="button"
                      title="إزالة الإعجاب"
                      onClick={async () => {
                        await api.toggleLike(work.contentType, work.contentId);
                        setLikedList((prev) =>
                          prev.filter((item) => !( (item.content_type || item.contentType) === work.contentType && String(item.content_id || item.contentId) === work.contentId ))
                        );
                      }}
                      className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 hover:bg-rose-600 text-rose-300 hover:text-white transition-colors backdrop-blur-md"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                    </button>

                    <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        {work.genre && (
                          <span className="text-[10px] font-bold text-deep-teal dark:text-antique-gold block truncate">
                            {work.genre}
                          </span>
                        )}
                        <Link href={work.link}>
                          <h4 className="text-xs sm:text-sm font-bold text-foreground truncate group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">
                            {work.title}
                          </h4>
                        </Link>
                        {work.author && (
                          <p className="text-[11px] text-foreground/60 truncate">{work.author}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-soft-sand/30 dark:border-white/10">
                        <Link href={work.link} className="text-[11px] text-deep-teal dark:text-antique-gold font-bold hover:underline flex items-center gap-1">
                          <span>فتح العمل</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.toggleLike(work.contentType, work.contentId);
                            setLikedList((prev) =>
                              prev.filter((item) => !( (item.content_type || item.contentType) === work.contentType && String(item.content_id || item.contentId) === work.contentId ))
                            );
                          }}
                          className="text-[11px] text-rose-500 hover:underline font-medium"
                        >
                          إزالة الإعجاب
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Favorites ══ */}
      {activeTab === 'favorites' && (
        <div className="space-y-6">
          {favorites.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
              <Heart className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground font-cinzel mb-1">قائمة المفضلة فارغة</h3>
              <p className="text-xs text-foreground/60 mb-6">انقر على زر القلب عند تصفح الشخصيات أو الكوميكس أو العوالم.</p>
              <Link href="/discover" className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md">استكشف الأكوان</Link>
            </div>
          ) : (
            <div className="space-y-6">
              {favoriteComics.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-foreground font-cinzel mb-3">القصص المصورة المفضلة</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                    {favoriteComics.map((comic) => (
                      <div key={comic.id} className="relative group">
                        <Link href={`/comics/${comic.id}`} className="block">
                          <div className="glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300">
                            <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                              <img src={comic.coverImage || FALLBACK_WORK_COVER} alt={comic.titleAr} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            </div>
                            <div className="p-3">
                              <h4 className="text-xs sm:text-sm font-bold text-foreground truncate group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">{comic.titleAr}</h4>
                            </div>
                          </div>
                        </Link>
                        <button type="button" onClick={() => removeFromFavorites(comic.id, 'comic')} title="إزالة من المفضلة" className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 text-red-400 hover:bg-black/90 transition-all backdrop-blur-md">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {favoriteChars.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-foreground font-cinzel mb-3">الشخصيات المفضلة</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                    {favoriteChars.map((ch) => (
                      <div key={ch.id} className="relative group">
                        <Link href={`/characters/${ch.id}`} className="block">
                          <div className="glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300">
                            <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                              <img src={ch.image || FALLBACK_WORK_COVER} alt={ch.nameAr} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            </div>
                            <div className="p-3">
                              <h4 className="text-xs sm:text-sm font-bold text-foreground text-center truncate w-full group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">{ch.nameAr}</h4>
                            </div>
                          </div>
                        </Link>
                        <button type="button" onClick={() => removeFromFavorites(ch.id, 'character')} title="إزالة من المفضلة" className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 text-red-400 hover:bg-black/90 transition-all backdrop-blur-md">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {favoriteWorlds.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-foreground font-cinzel mb-3">العوالم المفضلة</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {favoriteWorlds.map((w) => {
                      const worldCover = (w as any).image || (w as any).imageUrl || (w as any).image_url || FALLBACK_WORK_COVER;
                      return (
                        <div key={w.id} className="relative group">
                          <Link href={`/worlds/${w.id}`} className="block">
                            <div className="glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300">
                              <div className="relative aspect-[16/10] overflow-hidden bg-black/40">
                                <img src={worldCover} alt={w.nameAr} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                              </div>
                              <div className="p-4">
                                <h4 className="text-sm font-bold text-foreground font-cinzel truncate group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">{w.nameAr}</h4>
                                <p className="text-xs text-foreground/60 mt-1 line-clamp-2">{w.descriptionAr}</p>
                              </div>
                            </div>
                          </Link>
                          <button type="button" onClick={() => removeFromFavorites(w.id, 'world')} title="إزالة من المفضلة" className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 text-red-400 hover:bg-black/90 transition-all backdrop-blur-md">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Collections ══ */}
      {activeTab === 'collections' && (
        <div className="space-y-6">
          <h3 className="text-sm font-bold text-foreground font-cinzel">مجموعات القراءة المخصصة</h3>
          {collections.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
              <FolderHeart className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground font-cinzel mb-1">لا توجد مجموعات حتى الآن</h3>
              <p className="text-xs text-foreground/60 mb-6">أنشئ قوائم قراءة مخصصة لتصنيف أعمالك المفضلة.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
              {collections.map((col) => {
                const comic = comics.find((c) => c.id === col.id);
                const story = stories.find((s) => s.id === col.id);
                const ser = seriesList.find((s: any) => s.id === col.id || s.slug === col.id);
                const char = characters.find((ch) => ch.id === col.id);
                const world = worlds.find((w) => w.id === col.id);

                const itemTitle =
                  comic?.titleAr ||
                  story?.titleAr ||
                  (ser as any)?.titleAr ||
                  char?.nameAr ||
                  world?.nameAr ||
                  col.id;
                const itemCover =
                  comic?.coverImage ||
                  story?.coverImage ||
                  (ser as any)?.coverImage ||
                  char?.image ||
                  (world as any)?.image ||
                  (world as any)?.imageUrl ||
                  FALLBACK_WORK_COVER;
                const itemLink = comic
                  ? `/comics/${comic.id}`
                  : story
                  ? `/stories/${story.id}`
                  : ser
                  ? `/series/${(ser as any).slug || (ser as any).id}`
                  : char
                  ? `/characters/${char.id}`
                  : world
                  ? `/worlds/${world.id}`
                  : '/';

                return (
                  <div key={`${col.type}_${col.id}`} className="relative group">
                    <Link href={itemLink} className="block">
                      <div className="glass-panel rounded-2xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 overflow-hidden shadow-md hover:-translate-y-1 transition-all duration-300">
                        <div className="relative aspect-[3/4] overflow-hidden bg-black/40">
                          <img
                            src={itemCover}
                            alt={itemTitle}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).src = FALLBACK_WORK_COVER; }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                          <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/75 backdrop-blur-md text-amber-300 border border-white/10">
                            {col.type}
                          </span>
                        </div>
                        <div className="p-3.5">
                          <h4 className="text-xs sm:text-sm font-bold text-foreground font-cinzel truncate group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors">
                            {itemTitle}
                          </h4>
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeFromCollection(col.id, col.type)}
                      title="إزالة من المجموعة"
                      className="absolute top-2.5 left-2.5 p-1.5 rounded-xl bg-black/65 text-red-400 hover:bg-black/90 transition-all backdrop-blur-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Submissions (Writers/Publishers) ══ */}
      {activeTab === 'submissions' && isAuthenticated && (
        <div className="space-y-6">
          {/* New Submission Form */}
          <div className="glass-panel p-6 rounded-3xl border border-soft-sand/50 dark:border-[#C5A15B]/30 space-y-4">
            <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
              <Plus className="w-4 h-4 text-deep-teal dark:text-antique-gold" />
              تقديم عمل إبداعي جديد للمراجعة التحريرية
            </h3>
            <form onSubmit={handleNewSubmission} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">عنوان العمل *</label>
                  <input
                    type="text" required
                    value={newSubmission.title}
                    onChange={(e) => setNewSubmission({ ...newSubmission, title: e.target.value })}
                    placeholder="عنوان الرواية أو الكوميكس"
                    className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">نوع العمل</label>
                  <select
                    value={newSubmission.type}
                    onChange={(e) => setNewSubmission({ ...newSubmission, type: e.target.value as 'comic' | 'story' })}
                    className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold"
                  >
                    <option value="story">رواية / قصة</option>
                    <option value="comic">قصة مصورة (كوميكس)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1">الملخص السردي</label>
                <textarea
                  rows={3}
                  value={newSubmission.synopsis}
                  onChange={(e) => setNewSubmission({ ...newSubmission, synopsis: e.target.value })}
                  placeholder="نبذة تعريفية عن أحداث العمل وشخصياته الرئيسية..."
                  className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold"
                />
              </div>
              <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-105 transition-all disabled:opacity-50">
                {submitting ? 'جاري الإرسال...' : 'إرسال التقديم للمراجعة'}
              </button>
            </form>
          </div>

          {/* Submissions List */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-foreground font-cinzel">تقديماتي السابقة ({submissions.length})</h3>
              <button onClick={() => { setSubmissionsLoading(true); api.getSubmissions().then(d => { setSubmissions(Array.isArray(d) ? d : []); setSubmissionsLoading(false); }).catch(() => setSubmissionsLoading(false)); }} className="text-xs text-deep-teal dark:text-antique-gold flex items-center gap-1 hover:underline">
                <RefreshCw className="w-3 h-3" /> تحديث
              </button>
            </div>

            {submissionsLoading ? (
              <div className="text-center py-10 text-foreground/40 text-sm">جاري تحميل التقديمات...</div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-12 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
                <FileText className="w-10 h-10 text-foreground/20 mx-auto mb-3" />
                <p className="text-xs text-foreground/60">لا توجد تقديمات بعد. استخدم النموذج أعلاه لإرسال أول عمل.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {submissions.map((sub: any) => {
                  const { cls, label } = statusBadge(sub.status || 'pending');
                  return (
                    <div key={sub.id} className="glass-panel p-5 rounded-2xl border border-soft-sand/50 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-foreground font-cinzel">{sub.title}</h4>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>{label}</span>
                          <span className="text-[11px] text-foreground/50 px-2 py-0.5 rounded bg-soft-cream dark:bg-white/5">{sub.type === 'comic' ? 'كوميكس' : 'رواية'}</span>
                        </div>
                        {sub.synopsis && <p className="text-xs text-foreground/60 line-clamp-2">{sub.synopsis}</p>}
                        {sub.admin_feedback && (
                          <div className="mt-1.5 p-2.5 rounded-lg bg-blue-500/5 border border-blue-500/20 text-xs text-blue-600 dark:text-blue-300">
                            💬 ملاحظة المحرر: {sub.admin_feedback}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] text-foreground/40 shrink-0">
                        {sub.created_at ? new Date(sub.created_at).toLocaleDateString('ar-EG') : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ Tab: Notifications ══ */}
      {activeTab === 'notifications' && isAuthenticated && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-foreground font-cinzel">مركز الإشعارات</h3>
            <button onClick={() => { setNotifLoading(true); api.getNotifications().then(d => { setNotifications(Array.isArray(d) ? d : []); setNotifLoading(false); }).catch(() => setNotifLoading(false)); }} className="text-xs text-deep-teal dark:text-antique-gold flex items-center gap-1 hover:underline">
              <RefreshCw className="w-3 h-3" /> تحديث
            </button>
          </div>

          {notifLoading ? (
            <div className="text-center py-10 text-foreground/40 text-sm">جاري تحميل الإشعارات...</div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-16 glass-panel rounded-3xl p-8 border border-soft-sand/50 dark:border-white/10">
              <Bell className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <h3 className="text-base font-bold text-foreground font-cinzel mb-1">لا توجد إشعارات جديدة</h3>
              <p className="text-xs text-foreground/60">ستظهر هنا إشعارات الأحداث، الموافقات التحريرية، والتحديثات المهمة.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n: any, idx: number) => (
                <div key={n.id || idx} className={`glass-panel p-4 rounded-2xl border flex items-start gap-3 ${n.is_read ? 'border-soft-sand/40 dark:border-white/5 opacity-70' : 'border-deep-teal/30 dark:border-antique-gold/30 bg-deep-teal/5 dark:bg-antique-gold/5'}`}>
                  <Bell className={`w-4 h-4 mt-0.5 shrink-0 ${n.is_read ? 'text-foreground/30' : 'text-deep-teal dark:text-antique-gold'}`} />
                  <div className="flex-1">
                    <p className="text-sm text-foreground font-semibold">{n.message || n.title}</p>
                    {n.body && <p className="text-xs text-foreground/60 mt-0.5">{n.body}</p>}
                    <span className="text-[11px] text-foreground/40 mt-1 block">
                      {n.created_at ? new Date(n.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-deep-teal dark:bg-antique-gold shrink-0 mt-1.5" />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Membership & Subscriptions ══ */}
      {activeTab === 'membership' && isAuthenticated && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
              <Crown className="w-5 h-5 text-antique-gold" />
              <span>بيانات العضوية والاشتراك المميز</span>
            </h3>
            <button
              onClick={() => {
                setSubLoading(true);
                api.getMySubscription()
                  .then((d) => { setSubscriptionData(d); setSubLoading(false); })
                  .catch(() => setSubLoading(false));
              }}
              className="text-xs text-deep-teal dark:text-antique-gold flex items-center gap-1.5 hover:underline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${subLoading ? 'animate-spin' : ''}`} />
              <span>تحديث الحالة</span>
            </button>
          </div>

          {subLoading ? (
            <div className="text-center py-16 text-foreground/50 text-sm flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-antique-gold/30 border-t-antique-gold animate-spin" />
              <span>جاري تحميل بيانات العضوية...</span>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Main Subscription Card */}
              <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-soft-sand/50 dark:border-white/10 relative overflow-hidden">
                <div className="absolute -top-12 -left-12 w-48 h-48 bg-antique-gold/10 rounded-full blur-3xl pointer-events-none" />

                {subscriptionData?.isAdmin || subscriptionData?.isAdminBypass ? (
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
                      <Shield className="w-4 h-4" />
                      <span>عضوية مسؤولي المنصة (وصول كامل دائم)</span>
                    </div>
                    <h2 className="text-2xl font-bold text-foreground font-cinzel">وصول فوري وشامل لجميع الأعداد الحصرية</h2>
                    <p className="text-xs sm:text-sm text-foreground/70 max-w-xl leading-relaxed">
                      حسابك يتمتع بصلاحيات الإشراف الإداري على منصة حكاياتي، مما يمنحك وصولاً مباشراً لجميع الروايات المصورة والفصول المحمية دون قيود اشتراك.
                    </p>
                  </div>
                ) : subscriptionData?.isSubscriber || subscriptionData?.hasActiveSubscription ? (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-antique-gold" />
                        <span>اشتراكك نشط وفعال</span>
                      </div>
                      <span className="text-xs text-foreground/60 font-mono">
                        معرّف الاشتراك: #{subscriptionData.activeSubscription?.reference_code || subscriptionData.activeSubscription?.id}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                      <div className="md:col-span-2 space-y-3">
                        <h2 className="text-xl sm:text-2xl font-black text-foreground font-cinzel">
                          {subscriptionData.activeSubscription?.plan_name_ar || subscriptionData.activeSubscription?.plan?.name_ar || 'اشتراك حكاياتي بلس'}
                        </h2>
                        <p className="text-xs text-foreground/70 leading-relaxed">
                          {subscriptionData.activeSubscription?.plan?.description_ar || 'وصول كامل لجميع الروايات المصورة والفصول الحصرية وأعلى دقة عرض.'}
                        </p>

                        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-soft-sand/40 dark:border-white/10 text-xs">
                          <div>
                            <span className="text-foreground/50 block mb-1">تاريخ البداية:</span>
                            <span className="font-bold text-foreground">
                              {(subscriptionData.activeSubscription?.start_date || subscriptionData.activeSubscription?.startDate || subscriptionData.activeSubscription?.current_period_start)
                                ? new Date(subscriptionData.activeSubscription?.start_date || subscriptionData.activeSubscription?.startDate || subscriptionData.activeSubscription?.current_period_start).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
                                : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-foreground/50 block mb-1">تاريخ الانتهاء:</span>
                            <span className="font-bold text-foreground">
                              {(subscriptionData.activeSubscription?.end_date || subscriptionData.activeSubscription?.endDate || subscriptionData.activeSubscription?.current_period_end)
                                ? new Date(subscriptionData.activeSubscription?.end_date || subscriptionData.activeSubscription?.endDate || subscriptionData.activeSubscription?.current_period_end).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
                                : '—'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Remaining Days Counter */}
                      <div className="p-5 rounded-2xl bg-antique-gold/10 border border-antique-gold/30 flex flex-col items-center justify-center text-center">
                        <Clock className="w-6 h-6 text-antique-gold mb-2" />
                        <span className="text-4xl font-black text-antique-gold font-mono">
                          {subscriptionData.remainingDays ?? subscriptionData.daysRemaining ?? 0}
                        </span>
                        <span className="text-xs font-bold text-foreground/80 mt-1">
                          {(subscriptionData.remainingDays ?? subscriptionData.daysRemaining ?? 0) === 1 ? 'يوم متبقي' : 'أيام متبقية'}
                        </span>
                        <span className="text-[10px] text-foreground/50 mt-1">تجديد تلقائي متسلسل عند التمديد</span>
                      </div>
                    </div>

                    {/* Queued Subscriptions Notice */}
                    {((subscriptionData.scheduledSubscriptions || subscriptionData.queuedSubscriptions || []).length > 0) && (
                      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/25 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
                          <Calendar className="w-4 h-4" />
                          <span>لديك {(subscriptionData.scheduledSubscriptions || subscriptionData.queuedSubscriptions || []).length} باقة مجدولة في الانتظار (Queue)</span>
                        </div>
                        <p className="text-[11px] text-foreground/75 leading-relaxed">
                          تم حفظ وتأمين أيام اشتراكك الإضافية، وستبدأ الباقات المجدولة تلقائياً فور انتهاء باقتك الحالية دون فقدان أي يوم!
                        </p>
                        <div className="space-y-1.5 pt-1">
                          {(subscriptionData.scheduledSubscriptions || subscriptionData.queuedSubscriptions || []).map((q: any) => (
                            <div key={q.id} className="text-[11px] flex justify-between p-2 rounded-xl bg-black/20 text-foreground/80 font-mono">
                              <span>{q.plan_name_ar || q.plan?.name_ar || 'باقة مجدولة'}</span>
                              <span>يبدأ: {new Date(q.start_date || q.startDate || q.current_period_start).toLocaleDateString('ar-EG')} • ينتهي: {new Date(q.end_date || q.endDate || q.current_period_end).toLocaleDateString('ar-EG')}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-4">
                    <div className="w-16 h-16 rounded-3xl bg-antique-gold/10 border border-antique-gold/30 flex items-center justify-center mx-auto text-antique-gold">
                      <Crown className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-xl sm:text-2xl font-bold text-foreground font-cinzel">ليس لديك اشتراك نشط حالياً</h2>
                      <p className="text-xs text-foreground/60 max-w-md mx-auto leading-relaxed">
                        انضم لعالم حكاياتي بلس واستمتع بقراءة غير محدودة لجميع الروايات المصورة والفصول الحصرية.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                      <Link
                        href="/subscribe"
                        className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-110 transition-all flex items-center gap-2"
                      >
                        <Crown className="w-4 h-4" />
                        <span>عرض باقات الاشتراك</span>
                      </Link>
                      <Link
                        href="/subscribe/redeem"
                        className="px-6 py-2.5 rounded-xl border border-soft-sand dark:border-white/10 hover:border-antique-gold text-foreground font-bold text-xs transition-colors flex items-center gap-2"
                      >
                        <Ticket className="w-4 h-4 text-antique-gold" />
                        <span>شحن كود اشتراك / هدية</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Pending / In-Review Payment Requests */}
              {((subscriptionData?.recentPaymentRequests && subscriptionData.recentPaymentRequests.length > 0) || subscriptionData?.activePaymentRequest) && (
                <div className="glass-panel p-5 rounded-3xl border border-soft-sand/50 dark:border-white/10 space-y-3">
                  <h4 className="text-xs font-bold text-foreground font-cinzel flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-antique-gold" />
                    <span>طلبات الدفع والتحويل الأخيرة عبر InstaPay</span>
                  </h4>

                  <div className="space-y-2">
                    {(subscriptionData?.recentPaymentRequests || [subscriptionData.activePaymentRequest]).filter(Boolean).map((req: any) => (
                      <div key={req.id} className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/[0.02] border border-soft-sand/40 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 font-bold text-foreground">
                            <span>{req.planNameAr || req.plan?.name_ar || 'باقة اشتراك'}</span>
                            <span className="text-foreground/40 font-mono">#{req.reference || String(req.id).slice(0, 8)}</span>
                          </div>
                          <div className="text-[11px] text-foreground/60 flex items-center gap-3">
                            <span>المبلغ: {Number(req.priceEgp ?? req.amount_egp ?? 0).toFixed(2)} ج.م</span>
                            {(req.transactionReference || req.transaction_reference) && (
                              <span>الرقم المرجعي: {req.transactionReference || req.transaction_reference}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            req.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            req.status === 'under_review' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            req.status === 'rejected' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}>
                            {req.status === 'approved' ? 'تمت الموافقة وتفعيل الاشتراك' :
                             req.status === 'under_review' ? 'قيد مراجعة الإشعار' :
                             req.status === 'rejected' ? 'تم الرفض' : 'بانتظار إرسال الإشعار'}
                          </span>

                          {req.status === 'pending_payment' && (
                            <Link
                              href="/subscribe/payment"
                              className="px-3 py-1 rounded-xl bg-antique-gold text-midnight-navy font-bold text-[10px] hover:brightness-110"
                            >
                              إرسال الإشعار
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons for active users */}
              {(subscriptionData?.isSubscriber || subscriptionData?.hasActiveSubscription) && (
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/subscribe"
                    className="px-5 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-110 transition-all flex items-center gap-2"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>تجديد أو تمديد الباقة الحالية</span>
                  </Link>
                  <Link
                    href="/subscribe/redeem"
                    className="px-5 py-2.5 rounded-xl border border-soft-sand dark:border-white/10 hover:border-antique-gold text-foreground font-bold text-xs transition-colors flex items-center gap-2"
                  >
                    <Ticket className="w-3.5 h-3.5 text-antique-gold" />
                    <span>تفعيل كود هدية</span>
                  </Link>
                </div>
              )}

              {/* Previous Subscription History */}
              {subscriptionData?.history && subscriptionData.history.length > 0 && (
                <div className="glass-panel p-5 rounded-3xl border border-soft-sand/50 dark:border-white/10 space-y-3">
                  <h4 className="text-xs font-bold text-foreground font-cinzel flex items-center gap-2">
                    <Clock className="w-4 h-4 text-foreground/60" />
                    <span>سجل الاشتراكات</span>
                  </h4>

                  <div className="divide-y divide-soft-sand/40 dark:divide-white/5 text-xs">
                    {subscriptionData.history.map((sub: any) => (
                      <div key={sub.id} className="py-2.5 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-foreground">{sub.planNameAr || sub.plan?.name_ar || 'باقة اشتراك'}</p>
                          <span className="text-[11px] text-foreground/50 font-mono">
                            {new Date(sub.startDate || sub.start_date || sub.current_period_start).toLocaleDateString('ar-EG')} - {new Date(sub.endDate || sub.end_date || sub.current_period_end).toLocaleDateString('ar-EG')}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 text-foreground/60">
                          {sub.status === 'active' ? 'نشط' : sub.status === 'scheduled' ? 'مجدول' : sub.status === 'expired' ? 'منتهي' : sub.status === 'revoked' ? 'ملغي' : sub.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══ Tab: Settings ══ */}
      {activeTab === 'settings' && isAuthenticated && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Profile Edit Form */}
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-soft-sand/50 dark:border-white/10 space-y-5">
            <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
              <User className="w-4 h-4 text-deep-teal dark:text-antique-gold" />
              <span>تعديل البيانات الشخصية</span>
            </h3>

            {profileMsg && (
              <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${profileMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'}`}>
                {profileMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span>{profileMsg.text}</span>
              </div>
            )}

            {/* Avatar Upload in Settings */}
            <div>
              <label className="block text-xs font-bold text-foreground/80 mb-2">الصورة الشخصية</label>
              <div className="flex flex-wrap items-center gap-3">
                <img
                  src={displayAvatar}
                  alt={user?.displayName || 'Avatar'}
                  onError={() => setAvatarError(true)}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-deep-teal/30 dark:border-antique-gold/30"
                />
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadingAvatar} className="px-4 py-2 rounded-xl border border-deep-teal/40 dark:border-antique-gold/40 text-deep-teal dark:text-antique-gold text-xs font-semibold flex items-center gap-2 hover:bg-deep-teal/5 dark:hover:bg-antique-gold/5 transition-all disabled:opacity-50">
                  {uploadingAvatar ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploadingAvatar ? 'جاري الرفع...' : 'تغيير الصورة'}
                </button>
                {avatarUrl && (
                  <button type="button" onClick={handleRemoveAvatar} disabled={uploadingAvatar} className="px-3 py-2 rounded-xl border border-red-500/30 text-red-500 text-xs font-semibold flex items-center gap-1.5 hover:bg-red-500/10 transition-all disabled:opacity-50">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إزالة الصورة</span>
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1">الاسم الكامل / المعروض</label>
                <input type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground/80 mb-1">النبذة التعريفية (Bio)</label>
                <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="شارك لمحة عن اهتماماتك الأدبية..." className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold" />
              </div>
              <button type="submit" disabled={profileLoading} className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-105 transition-all disabled:opacity-50">
                {profileLoading ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </form>
          </div>

          {/* Change Password */}
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-soft-sand/50 dark:border-white/10 space-y-5">
            <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-deep-teal dark:text-antique-gold" />
              <span>تغيير كلمة المرور</span>
            </h3>

            {passwordMsg && (
              <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${passwordMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'}`}>
                {passwordMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              {[
                { label: 'كلمة المرور الحالية', val: currentPassword, setter: setCurrentPassword },
                { label: 'كلمة المرور الجديدة', val: newPassword, setter: setNewPassword, placeholder: '8 خانات على الأقل' },
                { label: 'تأكيد كلمة المرور الجديدة', val: confirmNewPassword, setter: setConfirmNewPassword },
              ].map(({ label, val, setter, placeholder }) => (
                <div key={label}>
                  <label className="block text-xs font-bold text-foreground/80 mb-1">{label}</label>
                  <input type="password" required value={val} onChange={(e) => setter(e.target.value)} placeholder={placeholder} dir="ltr"
                    className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold" />
                </div>
              ))}
              <button type="submit" disabled={passwordLoading} className="px-6 py-2.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-105 transition-all disabled:opacity-50">
                {passwordLoading ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
              </button>
            </form>

            {/* Notification Preferences */}
            <div className="pt-6 border-t border-soft-sand/40 dark:border-white/10 space-y-4">
              <h4 className="text-xs font-bold text-foreground font-cinzel flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-deep-teal dark:text-antique-gold" />
                <span>تفضيلات إشعارات المتابعة</span>
              </h4>
              <p className="text-[11px] text-foreground/60 leading-relaxed">
                حدد التنبيهات التي ترغب في استلامها عند قيام المبدعين والأعمال التي تتابعها بنشر محتوى جديد.
              </p>

              <div className="space-y-2.5 text-xs">
                {[
                  { key: 'notifyChapters', label: 'إشعارات فصول الروايات الجديدة' },
                  { key: 'notifyEpisodes', label: 'إشعارات حلقات ومواسم السلاسل الجديدة' },
                  { key: 'notifyNewWorks', label: 'إشعارات إطلاق أعمال جديدة من المؤلفين المتابعين' },
                  { key: 'notifyAuthorUpdates', label: 'أخبار وتحديثات الكتاب ودور النشر' },
                  { key: 'emailNotifications', label: 'تفعيل إشعارات البريد الإلكتروني' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center justify-between p-2.5 rounded-xl bg-soft-cream/60 dark:bg-white/[0.02] border border-soft-sand/40 dark:border-white/5 cursor-pointer">
                    <span className="text-foreground/80 font-medium">{label}</span>
                    <input
                      type="checkbox"
                      checked={(notifPrefs as any)[key]}
                      disabled={prefsLoading}
                      onChange={async (e) => {
                        const next = { ...notifPrefs, [key]: e.target.checked };
                        setNotifPrefs(next);
                        setPrefsLoading(true);
                        try {
                          await api.updateNotificationPreferences(next);
                        } finally {
                          setPrefsLoading(false);
                        }
                      }}
                      className="rounded accent-deep-teal dark:accent-antique-gold w-4 h-4"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Danger Zone */}
            <div className="pt-6 border-t border-soft-sand/40 dark:border-white/10">
              <h4 className="text-xs font-bold text-red-500 mb-2">منطقة الخطر (تعطيل الحساب)</h4>
              <p className="text-[11px] text-foreground/60 mb-3 leading-relaxed">في حال تعطيل حسابك، سيتم إيقاف صلاحية الوصول الفوري.</p>
              <button type="button" onClick={handleDeactivate} className="px-4 py-2 rounded-xl border border-red-500/40 text-red-500 hover:bg-red-500/10 text-xs font-semibold transition-colors">
                تعطيل حسابي
              </button>
            </div>
          </div>

          <CommunitySettingsCard onLoadedProfileUrl={setMyPublicProfileUrl} />
        </div>
      )}

      {/* ══ Quick Edit Profile Modal (Name & Photo) ══ */}
      <AnimatePresence>
        {editModalOpen && isAuthenticated && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setEditModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#FAF5EB] dark:bg-[#0F1B2A] border border-soft-sand/60 dark:border-white/15 p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-soft-sand/40 dark:border-white/10 pb-3">
                <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-deep-teal dark:text-antique-gold" />
                  <span>تعديل الاسم والصورة الشخصية</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  aria-label="إغلاق"
                  className="w-8 h-8 rounded-xl bg-soft-cream/80 dark:bg-white/5 hover:bg-soft-sand/40 dark:hover:bg-white/10 flex items-center justify-center text-foreground/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {profileMsg && (
                <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${profileMsg.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'}`}>
                  {profileMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{profileMsg.text}</span>
                </div>
              )}

              {/* Photo Picker Section */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-soft-cream/70 dark:bg-white/[0.03] border border-soft-sand/40 dark:border-white/10">
                <img
                  src={displayAvatar}
                  alt={user?.displayName || 'Avatar'}
                  onError={() => setAvatarError(true)}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-deep-teal/40 dark:border-antique-gold/40 shrink-0"
                />
                <div className="flex flex-col gap-2 flex-1">
                  <span className="text-xs font-bold text-foreground/80">الصورة الشخصية</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="px-3 py-1.5 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy text-xs font-bold flex items-center gap-1.5 hover:brightness-105 transition-all disabled:opacity-50"
                    >
                      {uploadingAvatar ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                      <span>{uploadingAvatar ? 'جاري الرفع...' : 'تغيير الصورة'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        disabled={uploadingAvatar}
                        className="px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 text-xs font-semibold flex items-center gap-1 hover:bg-red-500/10 transition-all disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1.5">الاسم المعروض</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="اكتب اسمك الذي يظهر في المنصة..."
                    className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground/80 mb-1.5">النبذة التعريفية (اختياري)</label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="شارك لمحة عن اهتماماتك الأدبية..."
                    className="w-full px-4 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-sm focus:outline-none focus:border-deep-teal dark:focus:border-antique-gold"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-soft-sand dark:border-white/15 text-foreground/75 text-xs font-semibold hover:bg-soft-cream dark:hover:bg-white/5"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={profileLoading || uploadingAvatar}
                    className="px-5 py-2 rounded-xl bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold text-xs shadow-md hover:brightness-105 transition-all disabled:opacity-50"
                  >
                    {profileLoading ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
