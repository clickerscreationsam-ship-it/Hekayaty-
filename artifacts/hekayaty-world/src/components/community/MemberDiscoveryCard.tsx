import React, { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Building2,
  Feather,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  ChevronLeft,
  Crown,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToast } from '@/hooks/use-toast';

export interface CommunityMemberCardData {
  id: string;
  displayName: string;
  username: string;
  role: 'writer' | 'publishing_house' | 'reader' | 'admin';
  avatarUrl?: string | null;
  coverUrl?: string | null;
  bio?: string | null;
  interests?: string[];
  publishedBooksCount?: number;
  followersCount?: number | null;
  followingCount?: number | null;
  isFollowing?: boolean;
  isFeatured?: boolean;
  createdAt?: string;
  profileUrl: string;
}

interface MemberDiscoveryCardProps {
  member: CommunityMemberCardData;
  index?: number;
  onFollowChanged?: (targetId: string, following: boolean, followersCount: number) => void;
  className?: string;
}

export function MemberDiscoveryCard({
  member,
  index = 0,
  onFollowChanged,
  className = '',
}: MemberDiscoveryCardProps) {
  const { user, isAuthenticated } = useAuthStore();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [following, setFollowing] = useState(Boolean(member.isFollowing));
  const [followersCount, setFollowersCount] = useState<number | null>(
    member.followersCount !== undefined ? member.followersCount : null
  );
  const [followBusy, setFollowBusy] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);

  const isOwnAccount = Boolean(user?.id && user.id === member.id);
  const isPublisher = member.role === 'publishing_house';
  const isWriter = member.role === 'writer';

  const roleBadgeLabel = isPublisher
    ? 'دار نشر'
    : isWriter
    ? 'كاتب ومبدع'
    : 'قارئ';

  const viewButtonLabel = isPublisher ? 'زيارة الدار' : 'عرض الملف الشخصي';

  const initialChar =
    String(member.displayName || '')
      .replace(/^(د\.|الكاتب|دار نشر|دار)\s+/i, '')
      .trim()
      .charAt(0) || 'ح';

  const handleFollowClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || !user) {
      toast({
        title: 'سجّل دخولك أولاً',
        description: 'يمكنك متابعة الكتّاب ودور النشر والقرّاء بعد تسجيل الدخول.',
      });
      setLocation('/login');
      return;
    }

    if (isOwnAccount || followBusy) return;

    setFollowBusy(true);
    try {
      const res = await api.toggleCommunityFollow(member.id);
      setFollowing(res.following);
      if (followersCount !== null) {
        setFollowersCount(res.followersCount);
      }
      onFollowChanged?.(member.id, res.following, res.followersCount);
      toast({
        title: res.following ? 'تمت المتابعة' : 'تم إلغاء المتابعة',
        description: res.following
          ? `أصبحت تتابع ${member.displayName} الآن.`
          : `تمت إزالة ${member.displayName} من قائمة متابعاتك.`,
      });
    } catch (err: any) {
      toast({
        title: 'تعذر تحديث المتابعة',
        description: err?.message || 'حدث خطأ أثناء تنفيذ الطلب',
        variant: 'destructive',
      });
    } finally {
      setFollowBusy(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.24) }}
      className={`group relative rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-gradient-to-b from-[#FAF5ED] via-[#F4EBD9] to-[#EFE5D4] dark:from-[#261B12] dark:via-[#1C140E] dark:to-[#140E09] p-5 shadow-md hover:shadow-[0_14px_34px_rgba(140,107,50,0.22)] hover:border-[#A67C37] dark:hover:border-[#C5A15B]/65 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between ${className}`}
      dir="rtl"
    >
      {/* Subtle Top Antique Gold Accent */}
      <div className="absolute top-0 inset-x-6 h-[2px] bg-gradient-to-r from-transparent via-[#C5A15B]/75 to-transparent opacity-60 group-hover:opacity-100 transition-opacity" />

      <div className="space-y-4">
        {/* Top Header: Avatar/Logo + Name + Role/Featured */}
        <div className="flex items-start gap-3.5">
          <Link href={member.profileUrl} className="shrink-0 relative block">
            <div
              className={`w-16 h-16 overflow-hidden border-2 border-[#C5A15B]/60 shadow-inner bg-[#2A1F17] flex items-center justify-center ${
                isPublisher ? 'rounded-2xl' : 'rounded-full'
              }`}
            >
              {member.avatarUrl && !imgBroken ? (
                <img
                  src={member.avatarUrl}
                  alt={member.displayName}
                  onError={() => setImgBroken(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#5C4028] via-[#3B2A1E] to-[#1F1610] text-[#E1C58B] font-bold text-xl">
                  {isPublisher ? <Building2 className="w-6 h-6" /> : initialChar}
                </div>
              )}
            </div>
            {member.isFeatured && (
              <span
                title="عضو مميز في المجتمع"
                className="absolute -bottom-1 -left-1 w-6 h-6 rounded-full bg-gradient-to-br from-[#E1C58B] to-[#A67C37] text-[#1A120B] flex items-center justify-center shadow-md border border-[#FAF5ED] dark:border-[#140E09]"
              >
                <Crown className="w-3.5 h-3.5" />
              </span>
            )}
          </Link>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#8C6B32]/15 dark:bg-[#C5A15B]/15 text-[#6D4F1D] dark:text-[#E1C58B] border border-[#C5A15B]/35">
                {isPublisher ? (
                  <Building2 className="w-3 h-3" />
                ) : isWriter ? (
                  <Feather className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{roleBadgeLabel}</span>
              </span>
            </div>

            <Link href={member.profileUrl} className="block">
              <h3 className="text-base font-bold text-[#2A1F17] dark:text-[#F7F1E6] group-hover:text-[#8C6B32] dark:group-hover:text-[#E1C58B] transition-colors truncate">
                {member.displayName}
              </h3>
            </Link>

            <p className="text-xs font-mono text-[#7C634B] dark:text-[#C5A15B]/80 truncate" dir="ltr">
              @{member.username}
            </p>
          </div>
        </div>

        {/* Short Bio / Description */}
        <p className="text-xs text-[#594332] dark:text-[#D5C7B2]/85 leading-relaxed line-clamp-2 min-h-[2.4rem]">
          {member.bio
            ? member.bio
            : isPublisher
            ? 'دار نشر مشاركة في منظومة حكاياتي للأعمال الأدبية والقصص المصورة.'
            : isWriter
            ? 'كاتب ومبدع في عوالم حكاياتي يشارك القراء بأعماله القصصية.'
            : 'قارئ ومتابع شغوف بالروايات والقصص المصورة في مجتمع حكاياتي.'}
        </p>

        {/* Stats Row & Reader Literary Interests */}
        {member.role === 'reader' ? (
          <div className="space-y-2">
            {member.interests && member.interests.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {member.interests.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#E5D7BF]/80 dark:bg-[#2F2217] text-[#4A3525] dark:text-[#E1C58B] border border-[#C5A15B]/30"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-[#7C634B] dark:text-[#A89680] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#A67C37] dark:text-[#C5A15B]" />
                <span>قارئ نشط في مجتمع حكاياتي</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-4 text-[11px] font-semibold text-[#594332] dark:text-[#D5C7B2]/85">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#8C6B32] dark:text-[#C5A15B]" />
              <span>{member.publishedBooksCount || 0} أعمال منشورة</span>
            </span>
            {followersCount !== null && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#8C6B32] dark:text-[#C5A15B]" />
                <span>{followersCount} متابع</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 pt-3.5 border-t border-[#D8C5A8]/60 dark:border-[#C5A15B]/15 flex items-center gap-2">
        <Link
          href={member.profileUrl}
          className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] hover:brightness-110 text-[#1A120B] font-bold text-xs flex items-center justify-center gap-1 transition-all shadow-sm"
        >
          <span>{viewButtonLabel}</span>
          <ChevronLeft className="w-3.5 h-3.5" />
        </Link>

        {!isOwnAccount && (
          <button
            type="button"
            onClick={handleFollowClick}
            disabled={followBusy}
            className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 shrink-0 disabled:opacity-60 ${
              following
                ? 'bg-[#2A1F17] text-[#E1C58B] border-[#C5A15B]/60 hover:bg-[#3B2A1E]'
                : 'bg-[#EFE5D4]/90 dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] border-[#C5A15B]/45 hover:bg-[#C5A15B]/20'
            }`}
          >
            {following ? (
              <>
                <UserCheck className="w-3.5 h-3.5" />
                <span>تتابع</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>متابعة</span>
              </>
            )}
          </button>
        )}
      </div>
    </motion.article>
  );
}
