import { Router, type IRouter } from 'express';
import { authMiddleware, requireAuth, requireRole } from '../middlewares/auth';
import { communityService } from '../services/communityService';
import { supabaseAdmin } from '../lib/supabase';

const router: IRouter = Router();

// Attach optional auth user on all community routes (public visitors remain null)
router.use(authMiddleware);

// ---------------------------------------------------------------------------
// GET /api/community/homepage — Curated sections for homepage discovery
// ---------------------------------------------------------------------------
router.get('/homepage', async (req, res) => {
  try {
    const data = await communityService.getHomepageDiscovery(req.user?.id || null);
    return res.json(data);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل أقسام المجتمع' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/community/discovery — Searchable, filterable, paginated directory
// ---------------------------------------------------------------------------
router.get('/discovery', async (req, res) => {
  try {
    const { role, q, genre, sort, page, limit, featured } = req.query;
    const data = await communityService.getDiscoveryDirectory(
      {
        role: role ? String(role) : 'all',
        q: q ? String(q) : '',
        genre: genre ? String(genre) : '',
        sort: sort ? String(sort) : 'featured',
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 12,
        featuredOnly: featured === 'true' || featured === '1',
      },
      req.user?.id || null
    );
    return res.json(data);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل دليل المجتمع' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/community/profile/:identifier — Public profile by username or UUID
// ---------------------------------------------------------------------------
router.get('/profile/:identifier', async (req, res) => {
  try {
    const identifier = Array.isArray(req.params.identifier)
      ? req.params.identifier[0]
      : String(req.params.identifier || '');
    const result = await communityService.getPublicProfileByIdentifier(
      identifier,
      req.user?.id || null
    );

    if (!result) {
      return res.status(404).json({ error: 'الملف الشخصي غير موجود' });
    }

    if (result.hidden) {
      return res.status(403).json({
        hidden: true,
        reason: result.reason,
        error:
          result.reason === 'private_profile'
            ? 'هذا الملف الشخصي مضبوط على الوضع الخاص من قِبل صاحبه.'
            : 'هذا الحساب معلق أو غير متاح للعرض العام.',
      });
    }

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل الملف الشخصي' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/community/follow — Follow / unfollow a writer, publisher, or reader
// ---------------------------------------------------------------------------
router.post('/follow', requireAuth, async (req, res) => {
  try {
    const followerUserId = req.user!.id;
    const { targetUserId, follow } = req.body ?? {};

    if (!targetUserId) {
      return res.status(400).json({ error: 'معرّف الحساب المستهدف مطلوب' });
    }

    const result = await communityService.toggleAccountFollow(
      followerUserId,
      String(targetUserId),
      follow !== undefined ? Boolean(follow) : undefined
    );

    return res.json({
      success: true,
      ...result,
      message: result.following ? 'تمت المتابعة بنجاح' : 'تم إلغاء المتابعة',
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return res.status(status).json({ error: err.message || 'تعذر تحديث حالة المتابعة' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/community/me/settings — Authenticated user's public & privacy settings
// ---------------------------------------------------------------------------
router.get('/me/settings', requireAuth, async (req, res) => {
  try {
    const settings = await communityService.getMyCommunitySettings(req.user!.id);
    return res.json(settings);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر استرجاع إعدادات الملف العام' });
  }
});

// ---------------------------------------------------------------------------
// PUT /api/community/me/settings — Update username, cover, interests, social & privacy
// ---------------------------------------------------------------------------
router.put('/me/settings', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;
    const { displayName, bio, avatarUrl } = req.body ?? {};

    // Also update core profile fields if supplied alongside community settings
    const corePatch: Record<string, any> = {};
    if (displayName !== undefined) {
      const trimmed = String(displayName).trim();
      if (trimmed.length < 2) {
        return res.status(400).json({ error: 'يجب ألا يقل الاسم المعروض عن حرفين' });
      }
      corePatch.display_name = trimmed.slice(0, 60);
    }
    if (bio !== undefined) {
      corePatch.bio = bio === null || bio === '' ? null : String(bio).trim().slice(0, 500);
    }
    if (avatarUrl !== undefined) {
      corePatch.avatar_url = avatarUrl || null;
    }

    if (Object.keys(corePatch).length > 0) {
      corePatch.updated_at = new Date().toISOString();
      await supabaseAdmin.from('profiles').update(corePatch).eq('id', userId);
    }

    const updated = await communityService.updateMyCommunitySettings(userId, req.body ?? {});
    return res.json({
      success: true,
      message: 'تم حفظ إعدادات الملف العام والخصوصية بنجاح',
      settings: updated,
    });
  } catch (err: any) {
    const status = err?.statusCode || 500;
    return res.status(status).json({ error: err.message || 'تعذر حفظ الإعدادات' });
  }
});

// ---------------------------------------------------------------------------
// ADMIN MODERATION ENDPOINTS
// ---------------------------------------------------------------------------
router.get('/admin/users', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const users = await communityService.getAdminCommunityUsers();
    return res.json(users);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل قائمة أعضاء المجتمع' });
  }
});

router.put('/admin/users/:userId/moderate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const userId = Array.isArray(req.params.userId)
      ? req.params.userId[0]
      : String(req.params.userId || '');
    const { isActive, isFeatured, isApproved, role } = req.body ?? {};
    const result = await communityService.moderateUserAccount(req.user!.id, userId, {
      isActive,
      isFeatured,
      isApproved,
      role,
    });
    return res.json({
      ...result,
      message: 'تم تحديث إعدادات الحساب والمجتمع بنجاح',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحديث صلاحيات الحساب' });
  }
});

export default router;
