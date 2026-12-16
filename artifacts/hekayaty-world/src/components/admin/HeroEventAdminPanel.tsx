import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ImageUploadField } from '@/components/common/ImageUploadField';
import { GrandCarnivalHero, type HeroThemePreset } from '@/components/common/GrandCarnivalHero';
import {
  Sparkles,
  Eye,
  Save,
  Rocket,
  Trash2,
  Edit3,
  Power,
  Plus,
  Calendar,
  Link2,
  Crown,
} from 'lucide-react';

interface Props {
  events: any[];
  toast: any;
}

const PHASE_BADGE: Record<string, { label: string; cls: string }> = {
  live: {
    label: 'مباشر الآن على الرئيسية',
    cls: 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50',
  },
  scheduled: {
    label: 'مجدول • يظهر بالعد التنازلي',
    cls: 'bg-amber-950/70 text-amber-300 border-amber-500/50',
  },
  draft: {
    label: 'مسودة (مخفي)',
    cls: 'bg-zinc-800 text-zinc-300 border-zinc-600',
  },
  disabled: {
    label: 'معطّل يدوياً',
    cls: 'bg-zinc-900 text-zinc-400 border-zinc-700',
  },
  expired: {
    label: 'منتهي الوقت',
    cls: 'bg-red-950/60 text-red-300 border-red-500/40',
  },
};

const THEME_OPTIONS: Array<{ value: HeroThemePreset; label: string }> = [
  { value: 'carnival', label: 'كرنفال حكاياتي الكبير (Carnival)' },
  { value: 'awards', label: 'حفل الجوائز والتتويج (Awards)' },
  { value: 'competition', label: 'مسابقة أدبية كبرى (Competition)' },
  { value: 'festival', label: 'مهرجان ثقافي (Festival)' },
  { value: 'announcement', label: 'إعلان خاص (Special Announcement)' },
];

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

function defaultStartLocal(): string {
  return toDatetimeLocalValue(new Date(Date.now() + 2 * 3_600_000).toISOString());
}

function defaultEndLocal(): string {
  return toDatetimeLocalValue(new Date(Date.now() + 72 * 3_600_000).toISOString());
}

export function HeroEventAdminPanel({ events, toast }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [serverNow, setServerNow] = useState<string>(new Date().toISOString());
  const [activeId, setActiveId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewPhase, setPreviewPhase] = useState<'scheduled' | 'live'>('scheduled');

  const [form, setForm] = useState({
    enabled: true,
    publish_status: 'draft' as 'draft' | 'published',
    title_ar: '',
    title_en: 'COMING SOON',
    announcement_badge: 'قريباً • حدث استثنائي',
    description_ar: '',
    theme_preset: 'carnival' as HeroThemePreset,
    poster_url: '',
    mobile_poster_url: '',
    start_local: defaultStartLocal(),
    end_local: defaultEndLocal(),
    cta_label: 'اكتشف الفعالية',
    destination_url: '/events',
    linked_event_id: '',
  });

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm focus:border-[#C5A15B] focus:outline-none';

  const loadHeroItems = async () => {
    setLoading(true);
    try {
      const res = await api.adminGetHeroEvents();
      setItems(res.items || []);
      setServerNow(res.serverNow || new Date().toISOString());
      setActiveId(res.activeId || null);
    } catch (err: any) {
      toast({
        title: 'تعذر تحميل إعدادات حدث الواجهة',
        description: err?.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHeroItems();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      enabled: true,
      publish_status: 'draft',
      title_ar: '',
      title_en: 'COMING SOON',
      announcement_badge: 'قريباً • حدث استثنائي',
      description_ar: '',
      theme_preset: 'carnival',
      poster_url: '',
      mobile_poster_url: '',
      start_local: defaultStartLocal(),
      end_local: defaultEndLocal(),
      cta_label: 'اكتشف الفعالية',
      destination_url: '/events',
      linked_event_id: '',
    });
  };

  const handleEditItem = (item: any) => {
    setEditingId(item.id);
    setForm({
      enabled: Boolean(item.enabled),
      publish_status: item.publish_status === 'published' ? 'published' : 'draft',
      title_ar: item.title_ar || '',
      title_en: item.title_en || 'COMING SOON',
      announcement_badge: item.announcement_badge || 'قريباً • حدث استثنائي',
      description_ar: item.description_ar || '',
      theme_preset: (item.theme_preset || 'carnival') as HeroThemePreset,
      poster_url: item.poster_url || '',
      mobile_poster_url: item.mobile_poster_url || '',
      start_local: toDatetimeLocalValue(item.start_at) || defaultStartLocal(),
      end_local: toDatetimeLocalValue(item.end_at) || defaultEndLocal(),
      cta_label: item.cta_label || 'اكتشف الفعالية',
      destination_url: item.destination_url || '/events',
      linked_event_id: item.linked_event_id || '',
    });
    setShowPreview(false);
  };

  const handleLinkExistingEvent = (evId: string) => {
    const ev = events.find((e) => e.id === evId || e.slug === evId);
    if (!ev) {
      setForm((f) => ({ ...f, linked_event_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      linked_event_id: ev.id,
      title_ar: ev.title_ar || f.title_ar,
      description_ar: ev.description_ar || f.description_ar,
      poster_url: ev.image_url || f.poster_url,
      mobile_poster_url: ev.mobile_image_url || f.mobile_poster_url,
      theme_preset: (['carnival', 'awards', 'competition', 'festival'].includes(ev.event_type)
        ? ev.event_type
        : f.theme_preset) as HeroThemePreset,
      destination_url: `/events/${ev.slug || ev.id}`,
      cta_label: ev.custom_cta_label || f.cta_label,
      start_local: toDatetimeLocalValue(ev.start_date) || f.start_local,
      end_local: toDatetimeLocalValue(ev.end_date) || f.end_local,
    }));
  };

  const buildPayload = (publishMode: 'draft' | 'published') => {
    const startMs = new Date(form.start_local).getTime();
    const endMs = new Date(form.end_local).getTime();
    if (!form.title_ar.trim()) {
      throw new Error('يرجى إدخال عنوان الحدث بالعربية.');
    }
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      throw new Error('يرجى تحديد تاريخ ووقت بداية ونهاية الحدث بدقة.');
    }
    if (endMs <= startMs) {
      throw new Error('وقت انتهاء الحدث يجب أن يكون بعد وقت البداية.');
    }

    return {
      enabled: publishMode === 'published' ? form.enabled : false,
      publish_status: publishMode,
      title_ar: form.title_ar.trim(),
      title_en: form.title_en.trim() || null,
      announcement_badge: form.announcement_badge.trim() || null,
      description_ar: form.description_ar.trim() || null,
      theme_preset: form.theme_preset,
      poster_url: form.poster_url.trim() || null,
      mobile_poster_url: form.mobile_poster_url.trim() || null,
      start_at: new Date(startMs).toISOString(),
      end_at: new Date(endMs).toISOString(),
      cta_label: form.cta_label.trim() || 'اكتشف الفعالية',
      destination_url: form.destination_url.trim() || '/events',
      linked_event_id: form.linked_event_id || null,
    };
  };

  const handleSave = async (publishMode: 'draft' | 'published') => {
    setSaving(true);
    try {
      const payload = buildPayload(publishMode);
      const res = editingId
        ? await api.adminUpdateHeroEvent(editingId, payload)
        : await api.adminCreateHeroEvent(payload);

      toast({
        title: publishMode === 'published' ? 'تم النشر في الواجهة الرئيسية!' : 'تم حفظ المسودة',
        description: res.message,
      });
      await loadHeroItems();
      if (!editingId && res.item?.id) {
        setEditingId(res.item.id);
      }
    } catch (err: any) {
      toast({
        title: 'تعذر الحفظ',
        description: err?.message || 'تحقق من صحة التواريخ والروابط.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: any) => {
    try {
      const nextEnabled = !(item.enabled && item.publish_status === 'published');
      const res = await api.adminToggleHeroEvent(item.id, {
        enabled: nextEnabled,
        publish_status: nextEnabled ? 'published' : item.publish_status,
      });
      toast({ title: res.message });
      await loadHeroItems();
    } catch (err: any) {
      toast({ title: 'خطأ', description: err?.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف إعلان الواجهة الرئيسية هذا؟')) return;
    try {
      const res = await api.adminDeleteHeroEvent(id);
      toast({ title: res.message });
      if (editingId === id) resetForm();
      await loadHeroItems();
    } catch (err: any) {
      toast({ title: 'خطأ', description: err?.message, variant: 'destructive' });
    }
  };

  const previewEventData = {
    id: editingId || 'preview-hero',
    title_ar: form.title_ar.trim() || 'كرنفال حكاياتي الكبير — ليلة التتويج والأساطير',
    title_en: form.title_en.trim() || 'COMING SOON',
    announcement_badge: form.announcement_badge.trim() || 'قريباً في حكاياتي',
    description_ar:
      form.description_ar.trim() ||
      'أضخم احتفالية أدبية وفنية تجمع المبدعين والقرّاء مع جولات التصويت الحية وتوزيع الجوائز الكبرى.',
    theme_preset: form.theme_preset,
    poster_url: form.poster_url.trim() || null,
    mobile_poster_url: form.mobile_poster_url.trim() || null,
    start_at: form.start_local ? new Date(form.start_local).toISOString() : new Date(Date.now() + 86400000).toISOString(),
    end_at: form.end_local ? new Date(form.end_local).toISOString() : new Date(Date.now() + 172800000).toISOString(),
    cta_label: form.cta_label.trim() || 'اكتشف الفعالية',
    destination_url: form.destination_url.trim() || '/events',
  };

  return (
    <div className="space-y-6 font-arabic" dir="rtl">
      {/* Header Strip */}
      <div className="rounded-2xl border border-[#C5A15B]/35 bg-gradient-to-l from-[#3D0D1B]/50 via-[#0C1628] to-[#08101F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-black text-[#F5DFB0] flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#E1C58B]" />
            <span>استوديو الحدث الكبير في واجهة الصفحة الرئيسية (Grand Carnival Hero)</span>
          </h3>
          <p className="text-xs text-zinc-300">
            يستبدل القسم الترحيبي الرئيسي بتجربة كرنفال غامرة مع عدّ تنازلي بتوقيت الخادم، ويتحول تلقائياً لحالة البث الحي ثم يعود للوضع الطبيعي عند انتهاء الوقت. يُفعّل إعلان واحد فقط في كل وقت منعاً للتداخل.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[#E1C58B] border border-[#C5A15B]/40 text-xs font-bold flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>{showPreview ? 'إغلاق المعاينة' : 'معاينة حية'}</span>
          </button>

          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 rounded-xl bg-[#087C7B] hover:bg-[#075B5C] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>إعلان جديد</span>
          </button>
        </div>
      </div>

      {/* Live Preview Canvas */}
      {showPreview && (
        <div className="rounded-3xl border-2 border-[#C5A15B]/60 overflow-hidden bg-[#060D1A] shadow-2xl">
          <div className="px-4 py-2.5 bg-black/80 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#E1C58B] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>معاينة تجربة الواجهة الرئيسية قبل النشر</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewPhase('scheduled')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  previewPhase === 'scheduled'
                    ? 'bg-[#C5A15B] text-black'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                حالة العد التنازلي (قريباً)
              </button>
              <button
                type="button"
                onClick={() => setPreviewPhase('live')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  previewPhase === 'live'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                حالة الحدث المباشر (LIVE)
              </button>
            </div>
          </div>
          <div className="p-6 sm:p-8 flex justify-center bg-[radial-gradient(ellipse_at_top,#1B2845,#060D1A)]">
            <GrandCarnivalHero
              event={previewEventData}
              serverNow={serverNow}
              previewMode
              forcedPreviewPhase={previewPhase}
            />
          </div>
        </div>
      )}

      {/* Main Editor & Saved Events Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form Column */}
        <div className="xl:col-span-7 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <h4 className="font-black text-white text-base">
              {editingId ? 'تعديل إعلان الواجهة' : 'إنشاء إعلان جديد للواجهة'}
            </h4>

            {/* Global Toggle Switch */}
            <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                className="accent-[#C5A15B] w-4 h-4"
              />
              <span className="text-xs font-bold text-[#E1C58B]">
                {form.enabled ? 'مفعّل عند النشر' : 'معطّل (مخفي)'}
              </span>
            </label>
          </div>

          {/* Quick Populate from Existing Events */}
          {events.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                ربط سريع بفعالية أو كرنفال مسجل (اختياري)
              </label>
              <select
                className={inputCls}
                value={form.linked_event_id}
                onChange={(e) => handleLinkExistingEvent(e.target.value)}
              >
                <option value="">— إعلان مستقل / مخصص للواجهة —</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title_ar} ({ev.slug || ev.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Theme + Announcement Label */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                تصنيف الحدث والهوية البصرية
              </label>
              <select
                className={inputCls}
                value={form.theme_preset}
                onChange={(e) => setForm((f) => ({ ...f, theme_preset: e.target.value as HeroThemePreset }))}
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                شارة الإعلان (مثال: قريباً • حدث كبرى)
              </label>
              <input
                className={inputCls}
                value={form.announcement_badge}
                onChange={(e) => setForm((f) => ({ ...f, announcement_badge: e.target.value }))}
                placeholder="قريباً • حدث استثنائي"
              />
            </div>
          </div>

          {/* Titles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                العنوان الرئيسي للحدث *
              </label>
              <input
                required
                className={inputCls}
                value={form.title_ar}
                onChange={(e) => setForm((f) => ({ ...f, title_ar: e.target.value }))}
                placeholder="كرنفال حكاياتي الكبير 2027 — ليلة الأبطال"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                وسم فرعي (إنجليزي)
              </label>
              <input
                className={inputCls}
                dir="ltr"
                value={form.title_en}
                onChange={(e) => setForm((f) => ({ ...f, title_en: e.target.value }))}
                placeholder="COMING SOON"
              />
            </div>
          </div>

          {/* Exciting Short Description */}
          <div>
            <label className="block text-xs font-bold text-zinc-400 mb-1.5">
              الوصف التشويقي القصير
            </label>
            <textarea
              rows={3}
              className={inputCls}
              value={form.description_ar}
              onChange={(e) => setForm((f) => ({ ...f, description_ar: e.target.value }))}
              placeholder="وصف قصير ومثير يعرض تحت العنوان الرئيسي لجذب الزوار..."
            />
          </div>

          {/* Start & End Date/Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#E1C58B]" />
                <span>موعد بداية الحدث (التوقيت المحلي) *</span>
              </label>
              <input
                type="datetime-local"
                className={inputCls}
                dir="ltr"
                value={form.start_local}
                onChange={(e) => setForm((f) => ({ ...f, start_local: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                <span>موعد انتهاء الحدث (يختفي بعدها تلقائياً) *</span>
              </label>
              <input
                type="datetime-local"
                className={inputCls}
                dir="ltr"
                value={form.end_local}
                onChange={(e) => setForm((f) => ({ ...f, end_local: e.target.value }))}
              />
            </div>
          </div>

          {/* CTA Label & Destination */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5">
                نص زر الدعوة للإجراء (CTA)
              </label>
              <input
                className={inputCls}
                value={form.cta_label}
                onChange={(e) => setForm((f) => ({ ...f, cta_label: e.target.value }))}
                placeholder="اكتشف الفعالية"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5 flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-[#087C7B]" />
                <span>رابط الوجهة (صفحة داخلية أو خارجية)</span>
              </label>
              <input
                className={inputCls}
                dir="ltr"
                value={form.destination_url}
                onChange={(e) => setForm((f) => ({ ...f, destination_url: e.target.value }))}
                placeholder="/events/hekayaty-carnival-2026"
              />
            </div>
          </div>

          {/* Visual Background / Poster */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ImageUploadField
              label="صورة الخلفية والبوستر الرئيسية (Desktop)"
              folder="events"
              value={form.poster_url}
              onChange={(url) => setForm((f) => ({ ...f, poster_url: url }))}
            />
            <ImageUploadField
              label="صورة مخصصة للهاتف (اختياري)"
              folder="events"
              value={form.mobile_poster_url}
              onChange={(url) => setForm((f) => ({ ...f, mobile_poster_url: url }))}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('published')}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C5A15B] to-[#E1C58B] text-black font-black text-sm hover:brightness-110 transition-all flex items-center gap-2 disabled:opacity-60"
            >
              <Rocket className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'نشر وتفعيل في الواجهة الرئيسية'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm border border-zinc-700 transition-all flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>حفظ كمسودة</span>
            </button>
          </div>
        </div>

        {/* Saved Announcements Column */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-zinc-200">
              سجل إعلانات الواجهة المحفوظة ({items.length})
            </h4>
            <button
              type="button"
              onClick={loadHeroItems}
              className="text-xs text-[#C5A15B] hover:underline"
            >
              تحديث ⟳
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <div className="w-7 h-7 rounded-full border-2 border-[#C5A15B]/30 border-t-[#C5A15B] animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-zinc-700 text-center text-xs text-zinc-400">
              لا توجد إعلانات مسجلة بعد. أنشئ إعلاناً جديداً ليتحول الـ Hero إلى تجربة الكرنفال الكبيرة.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const badge = PHASE_BADGE[item.serverPhase || 'draft'] || PHASE_BADGE.draft;
                const isControllingHero = activeId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 space-y-3 transition-all ${
                      isControllingHero
                        ? 'bg-[#121D32] border-[#C5A15B] shadow-[0_0_25px_rgba(197,161,91,0.2)]'
                        : 'bg-zinc-900/70 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <h5 className="font-black text-white text-sm truncate">{item.title_ar}</h5>
                      </div>

                      {item.poster_url && (
                        <img
                          src={item.poster_url}
                          alt={item.title_ar}
                          className="w-16 h-11 rounded-lg object-cover border border-zinc-700 shrink-0"
                        />
                      )}
                    </div>

                    <div className="text-[11px] text-zinc-400 space-y-0.5">
                      <div>البداية: {new Date(item.start_at).toLocaleString('ar-EG')}</div>
                      <div>النهاية: {new Date(item.end_at).toLocaleString('ar-EG')}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                          item.enabled && item.publish_status === 'published'
                            ? 'bg-zinc-800 text-amber-300 hover:bg-zinc-700'
                            : 'bg-emerald-900/50 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-800'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>
                          {item.enabled && item.publish_status === 'published' ? 'تعطيل العرض' : 'تفعيل على الرئيسية'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleEditItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 text-xs font-bold flex items-center gap-1 mr-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
