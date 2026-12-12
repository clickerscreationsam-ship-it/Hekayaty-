import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToast } from '@/hooks/use-toast';

const SUGGESTED_GENRES = [
  'فانتازيا',
  'خيال علمي',
  'غموض وتحقيق',
  'دراما تاريخية',
  'مغامرات',
  'رعب نفسي',
  'كوميكس',
  'أساطير عربية',
];

export function CommunitySettingsCard({
  onLoadedProfileUrl,
}: {
  onLoadedProfileUrl?: (url: string) => void;
}) {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [username, setUsername] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [genreInput, setGenreInput] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({
    website: '',
    twitter: '',
    instagram: '',
    facebook: '',
    youtube: '',
    goodreads: '',
  });
  const [publishingInfo, setPublishingInfo] = useState({
    foundedYear: '',
    headquarters: '',
    submissionOpen: true,
    catalogNote: '',
  });
  const [privacySettings, setPrivacySettings] = useState({
    isPublicProfile: true,
    showBio: true,
    showSocialLinks: true,
    showReadingLists: true,
    showCollections: true,
    showFavoriteGenres: true,
    showFollowers: true,
  });

  useEffect(() => {
    let active = true;
    api
      .getMyCommunitySettings()
      .then((res) => {
        if (!active || !res) return;
        setUsername(res.username || '');
        setCoverUrl(res.coverUrl || '');
        const mergedGenres = Array.from(
          new Set([...(res.favoriteGenres || []), ...(res.interests || [])])
        );
        setInterests(mergedGenres);
        setSocialLinks({
          website: res.socialLinks?.website || '',
          twitter: res.socialLinks?.twitter || '',
          instagram: res.socialLinks?.instagram || '',
          facebook: res.socialLinks?.facebook || '',
          youtube: res.socialLinks?.youtube || '',
          goodreads: res.socialLinks?.goodreads || '',
        });
        setPublishingInfo({
          foundedYear: res.publishingInfo?.foundedYear || '',
          headquarters: res.publishingInfo?.headquarters || '',
          submissionOpen: res.publishingInfo?.submissionOpen !== false,
          catalogNote: res.publishingInfo?.catalogNote || '',
        });
        setPrivacySettings({
          isPublicProfile: res.privacySettings?.isPublicProfile !== false,
          showBio: res.privacySettings?.showBio !== false,
          showSocialLinks: res.privacySettings?.showSocialLinks !== false,
          showReadingLists: res.privacySettings?.showReadingLists !== false,
          showCollections: res.privacySettings?.showCollections !== false,
          showFavoriteGenres: res.privacySettings?.showFavoriteGenres !== false,
          showFollowers: res.privacySettings?.showFollowers !== false,
        });
        setProfileUrl(res.profileUrl || '');
        onLoadedProfileUrl?.(res.profileUrl || '');
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'ملف غير صالح', description: 'يرجى اختيار صورة صالحة للغلاف.', variant: 'destructive' });
      return;
    }

    setUploadingCover(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadMedia(dataUrl, 'covers');
      if (res?.url) {
        setCoverUrl(res.url);
        toast({ title: 'تم رفع صورة الغلاف', description: 'اضغط "حفظ إعدادات الملف العام" لتثبيتها.' });
      }
    } catch (err: any) {
      toast({
        title: 'تعذر رفع الغلاف',
        description: err?.message || 'حدث خطأ أثناء رفع الصورة',
        variant: 'destructive',
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const addInterest = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (interests.some((i) => i.toLowerCase() === clean.toLowerCase())) return;
    if (interests.length >= 12) return;
    setInterests((prev) => [...prev, clean]);
    setGenreInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload: any = {
        username: username.trim(),
        coverUrl: coverUrl.trim() || null,
        interests,
        favoriteGenres: interests,
        socialLinks,
        privacySettings,
      };
      if (user?.role === 'publishing_house') {
        payload.publishingInfo = publishingInfo;
      }

      const res = await api.updateMyCommunitySettings(payload);
      const updatedUrl = res?.settings?.profileUrl || profileUrl;
      if (updatedUrl) {
        setProfileUrl(updatedUrl);
        onLoadedProfileUrl?.(updatedUrl);
      }
      if (res?.settings?.username) {
        setUsername(res.settings.username);
      }
      setMsg({ type: 'success', text: 'تم حفظ إعدادات الملف العام والخصوصية بنجاح!' });
      toast({
        title: 'تم حفظ الإعدادات',
        description: 'أصبحت إعدادات ملفك العام والخصوصية محدثة الآن.',
      });
    } catch (err: any) {
      const errText = err?.message || 'تعذر حفظ إعدادات الملف العام';
      setMsg({ type: 'error', text: errText });
      toast({
        title: 'خطأ في الحفظ',
        description: errText,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-soft-sand/50 dark:border-white/10 lg:col-span-2 flex items-center gap-2 text-xs text-foreground/70">
        <RefreshCw className="w-4 h-4 animate-spin text-[#C5A15B]" />
        <span>جاري تحميل إعدادات الملف العام والخصوصية...</span>
      </div>
    );
  }

  return (
    <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-soft-sand/50 dark:border-white/10 lg:col-span-2 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-soft-sand/40 dark:border-white/10 pb-4">
        <div>
          <h3 className="text-base font-bold text-foreground font-cinzel flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B]" />
            <span>إعدادات الملف العام، الرابط الشخصي، والخصوصية</span>
          </h3>
          <p className="text-[11px] text-foreground/60 mt-1">
            تحكّم في اسم المستخدم العام، صورة الغلاف، التصنيفات الأدبية، الروابط، وما يراه زوار المجتمع (بريدك الإلكتروني مخفي دائماً ولا يظهر للعامة).
          </p>
        </div>

        {profileUrl && (
          <Link
            href={profileUrl}
            className="px-4 py-2 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] text-xs font-bold flex items-center gap-1.5 shadow-sm hover:brightness-110 shrink-0 self-start"
          >
            <span>معاينة ملفي العام</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {msg && (
        <div
          className={`p-3 rounded-2xl text-xs flex items-center gap-2 border ${
            msg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
          }`}
        >
          {msg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Username & Cover */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-1.5">
              اسم المستخدم العام (Username URL)
            </label>
            <div className="flex items-center rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 overflow-hidden" dir="ltr">
              <span className="px-3 text-xs font-mono text-foreground/50 select-none">@</span>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your-username"
                className="flex-1 py-2.5 pr-3 bg-transparent text-foreground text-sm font-mono focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-foreground/50 mt-1">
              يُستخدم في رابطك الدائم مثل <span className="font-mono" dir="ltr">{profileUrl || `/profile/${username || 'username'}`}</span>
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground/80 mb-1.5">
              صورة الغلاف (Cover Banner)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                dir="ltr"
                className="flex-1 px-3 py-2.5 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={uploadingCover}
                className="px-3.5 py-2.5 rounded-xl border border-[#C5A15B]/50 text-[#8C6B32] dark:text-[#E1C58B] text-xs font-bold flex items-center gap-1.5 hover:bg-[#C5A15B]/10 shrink-0 disabled:opacity-50"
              >
                {uploadingCover ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>رفع</span>
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleCoverUpload}
              />
            </div>
            {coverUrl && (
              <div className="mt-2 relative h-16 rounded-xl overflow-hidden border border-[#C5A15B]/30">
                <img src={coverUrl} alt="معاينة الغلاف" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setCoverUrl('')}
                  className="absolute top-1 left-1 px-2 py-0.5 rounded bg-black/70 text-white text-[10px]"
                >
                  حذف
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Literary Interests / Favorite Genres */}
        <div className="space-y-2.5">
          <label className="block text-xs font-bold text-foreground/80 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C5A15B]" />
            <span>الاهتمامات والتصنيفات الأدبية المفضلة</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={genreInput}
              onChange={(e) => setGenreInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addInterest(genreInput);
                }
              }}
              placeholder="أضف تصنيفاً مثل: فانتازيا، خيال علمي..."
              className="flex-1 px-4 py-2 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addInterest(genreInput)}
              className="px-4 py-2 rounded-xl bg-[#EFE5D4] dark:bg-[#2A1F17] border border-[#C5A15B]/40 text-xs font-bold text-[#4A3525] dark:text-[#E1C58B]"
            >
              إضافة
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {interests.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#C5A15B]/20 text-[#6D4F1D] dark:text-[#E1C58B] border border-[#C5A15B]/40"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => setInterests((prev) => prev.filter((x) => x !== tag))}
                  className="hover:text-red-500"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] text-foreground/50">اقتراحات:</span>
            {SUGGESTED_GENRES.filter((g) => !interests.includes(g)).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => addInterest(g)}
                className="px-2 py-0.5 rounded-lg text-[10px] border border-soft-sand/60 dark:border-white/10 text-foreground/70 hover:border-[#C5A15B]"
              >
                + {g}
              </button>
            ))}
          </div>
        </div>

        {/* Social Media Links */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-foreground/80 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-[#C5A15B]" />
            <span>روابط التواصل والموقع الإلكتروني (اختياري)</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'website', label: 'الموقع الشخصي / الدار', placeholder: 'https://example.com' },
              { key: 'twitter', label: 'تويتر / X', placeholder: 'https://x.com/...' },
              { key: 'instagram', label: 'إنستغرام', placeholder: 'https://instagram.com/...' },
              { key: 'facebook', label: 'فيسبوك', placeholder: 'https://facebook.com/...' },
              { key: 'youtube', label: 'يوتيوب', placeholder: 'https://youtube.com/...' },
              { key: 'goodreads', label: 'جودريدز', placeholder: 'https://goodreads.com/...' },
            ].map((item) => (
              <div key={item.key}>
                <span className="block text-[10px] text-foreground/60 mb-1">{item.label}</span>
                <input
                  type="url"
                  dir="ltr"
                  value={socialLinks[item.key] || ''}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, [item.key]: e.target.value }))
                  }
                  placeholder={item.placeholder}
                  className="w-full px-3 py-2 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-foreground text-xs focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Publishing House Metadata */}
        {user?.role === 'publishing_house' && (
          <div className="p-4 rounded-2xl border border-[#C5A15B]/30 bg-[#C5A15B]/5 space-y-3">
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C5A15B]" />
              <span>تفاصيل دار النشر العامة</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="block text-[10px] text-foreground/60 mb-1">المقر</span>
                <input
                  type="text"
                  value={publishingInfo.headquarters}
                  onChange={(e) =>
                    setPublishingInfo((prev) => ({ ...prev, headquarters: e.target.value }))
                  }
                  placeholder="القاهرة / الرياض..."
                  className="w-full px-3 py-2 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-xs"
                />
              </div>
              <div>
                <span className="block text-[10px] text-foreground/60 mb-1">سنة التأسيس</span>
                <input
                  type="text"
                  value={publishingInfo.foundedYear}
                  onChange={(e) =>
                    setPublishingInfo((prev) => ({ ...prev, foundedYear: e.target.value }))
                  }
                  placeholder="2020"
                  className="w-full px-3 py-2 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-xs"
                />
              </div>
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-soft-sand/60 dark:border-white/10 cursor-pointer self-end">
                <span className="text-xs font-semibold">استقبال مخطوطات النشر</span>
                <input
                  type="checkbox"
                  checked={publishingInfo.submissionOpen}
                  onChange={(e) =>
                    setPublishingInfo((prev) => ({ ...prev, submissionOpen: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#C5A15B]"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={publishingInfo.catalogNote}
              onChange={(e) =>
                setPublishingInfo((prev) => ({ ...prev, catalogNote: e.target.value }))
              }
              placeholder="نبذة عن سياسة النشر والكتالوج..."
              className="w-full px-3 py-2 rounded-xl bg-soft-cream/80 dark:bg-white/[0.04] border border-soft-sand dark:border-white/10 text-xs"
            />
          </div>
        )}

        {/* Privacy Controls */}
        <div className="space-y-3 pt-2 border-t border-soft-sand/40 dark:border-white/10">
          <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#C5A15B]" />
            <span>إعدادات الخصوصية والظهور في المجتمع</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {[
              { key: 'isPublicProfile', label: 'إتاحة ملفي العام للزوار واكتشاف المجتمع' },
              { key: 'showBio', label: 'إظهار النبذة التعريفية للعامة' },
              { key: 'showFavoriteGenres', label: 'إظهار الاهتمامات والتصنيفات المفضلة' },
              { key: 'showSocialLinks', label: 'إظهار روابط التواصل الاجتماعي' },
              { key: 'showCollections', label: 'إظهار المجموعات العامة' },
              { key: 'showReadingLists', label: 'إظهار قوائم القراءة العامة' },
              { key: 'showFollowers', label: 'إظهار أعداد وقائمة المتابعين' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-soft-cream/60 dark:bg-white/[0.02] border border-soft-sand/40 dark:border-white/5 cursor-pointer"
              >
                <span className="text-[11px] font-medium text-foreground/85">{item.label}</span>
                <input
                  type="checkbox"
                  checked={(privacySettings as any)[item.key]}
                  onChange={(e) =>
                    setPrivacySettings((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[#8C6B32] dark:accent-[#C5A15B] shrink-0"
                />
              </label>
            ))}
          </div>
          <p className="text-[10px] text-foreground/50 flex items-center gap-1">
            <Shield className="w-3 h-3 text-[#C5A15B]" />
            <span>ملاحظة أمنية: البريد الإلكتروني وبيانات الحساب الداخلية لا يتم عرضها لأي زائر نهائياً.</span>
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-7 py-3 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] font-bold text-xs shadow-md hover:brightness-110 transition-all disabled:opacity-50"
        >
          {saving ? 'جاري حفظ الإعدادات...' : 'حفظ إعدادات الملف العام والخصوصية'}
        </button>
      </form>
    </div>
  );
}
