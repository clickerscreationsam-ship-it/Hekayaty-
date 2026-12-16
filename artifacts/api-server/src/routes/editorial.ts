import { Router, type IRouter } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth';
import { fetchAllRows, supabaseAdmin } from '../lib/supabase';

const router: IRouter = Router();

interface SubmissionRecord {
  id: string;
  title: string;
  author: string;
  authorId: string;
  type: 'comic' | 'story';
  submittedDate: string;
  status: 'under_review' | 'approved' | 'revision_requested';
  synopsis: string;
  feedback?: string;
}

// ---------------------------------------------------------------------------
// GET /api/editorial/submissions
// Readers/Writers see their own; Admins see all (supports optional ?page=&limit=)
// ---------------------------------------------------------------------------
router.get('/editorial/submissions', requireAuth, async (req, res) => {
  try {
    const user = req.user!;

    // Query audit_logs chronologically using actual columns (resource_type, resource_id, metadata)
    const { data: logs, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('id, user_id, action, resource_id, metadata, created_at')
        .eq('resource_type', 'submission')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (error) {
      return res.status(500).json({ error: error.message || 'خطأ أثناء استرجاع التقديمات' });
    }

    const submissionsMap = new Map<string, SubmissionRecord>();

    for (const log of logs || []) {
      const payload = (log as any).metadata;
      if (log.action === 'submission_created' && payload && payload.id) {
        submissionsMap.set(String(payload.id), payload as SubmissionRecord);
      } else if (log.action === 'submission_status_updated' && payload) {
        const subId = String(payload.id || log.resource_id || '');
        const existing = submissionsMap.get(subId);
        if (existing) {
          existing.status = payload.status || existing.status;
          if (payload.feedback !== undefined) {
            existing.feedback = payload.feedback;
          }
        }
      }
    }

    // Newest submissions first
    const all = Array.from(submissionsMap.values()).reverse();
    const visible = user.role === 'admin' ? all : all.filter((s) => s.authorId === user.id);

    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    if (hasPagination) {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const start = (page - 1) * limit;
      return res.json({
        items: visible.slice(start, start + limit),
        total: visible.length,
        page,
        limit,
        hasMore: start + limit < visible.length,
      });
    }

    return res.json(visible);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء استرجاع التقديمات' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/editorial/submissions
// Writer / Publisher / Creator submit new work
// ---------------------------------------------------------------------------
router.post('/editorial/submissions', requireAuth, async (req, res) => {
  try {
    const user = req.user!;
    const { title, type, synopsis } = req.body;

    if (!title || !type || !synopsis) {
      return res.status(400).json({ error: 'العنوان، النوع، والملخص هي حقول إلزامية' });
    }

    const submissionId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newSubmission: SubmissionRecord = {
      id: submissionId,
      title: String(title).trim(),
      author: user.displayName,
      authorId: user.id,
      type: type === 'story' ? 'story' : 'comic',
      submittedDate: new Date().toISOString().split('T')[0],
      status: 'under_review',
      synopsis: String(synopsis).trim(),
    };

    const { error } = await supabaseAdmin.from('audit_logs').insert({
      user_id: user.id,
      action: 'submission_created',
      resource_type: 'submission',
      resource_id: submissionId,
      metadata: newSubmission,
    });

    if (error) {
      return res.status(500).json({ error: error.message || 'تعذر حفظ التقديم في قاعدة البيانات' });
    }

    return res.status(201).json({
      success: true,
      submission: newSubmission,
      message: 'تم إرسال العمل بنجاح إلى هيئة التحرير والتدقيق الفني في حكاياتي!',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء حفظ التقديم' });
  }
});

// ---------------------------------------------------------------------------
// PUT /api/editorial/submissions/:id/status
// Admin status update & editorial feedback
// ---------------------------------------------------------------------------
router.put('/editorial/submissions/:id/status', requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, feedback } = req.body;

    if (!['under_review', 'approved', 'revision_requested'].includes(status)) {
      return res.status(400).json({ error: 'الحالة المحددة غير صالحة' });
    }

    const { data: existingRows, error: lookupErr } = await supabaseAdmin
      .from('audit_logs')
      .select('id')
      .eq('resource_type', 'submission')
      .eq('resource_id', id)
      .eq('action', 'submission_created')
      .limit(1);

    if (lookupErr) {
      return res.status(500).json({ error: lookupErr.message });
    }
    if (!existingRows || existingRows.length === 0) {
      return res.status(404).json({ error: 'التقديم غير موجود' });
    }

    const { error: insertErr } = await supabaseAdmin.from('audit_logs').insert({
      user_id: req.user!.id,
      action: 'submission_status_updated',
      resource_type: 'submission',
      resource_id: id,
      metadata: { id, status, feedback, updatedAt: new Date().toISOString() },
    });

    if (insertErr) {
      return res.status(500).json({ error: insertErr.message || 'تعذر تحديث حالة التقديم' });
    }

    return res.json({
      success: true,
      message: 'تم تحديث حالة التقديم وإشعار الكاتب بالقرار التحريري.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تحديث حالة التقديم' });
  }
});

// ---------------------------------------------------------------------------
// ADMIN USERS MANAGEMENT
// ---------------------------------------------------------------------------
router.get('/admin/users', requireRole('admin'), async (_req, res) => {
  try {
    const { data: profiles, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('profiles')
        .select('id, email, display_name, avatar_url, role, is_active, created_at, last_login_at')
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json(
      (profiles || []).map((p) => ({
        id: p.id,
        email: p.email,
        display_name: p.display_name,
        displayName: p.display_name,
        avatar_url: p.avatar_url || null,
        avatarUrl: p.avatar_url || null,
        role: p.role,
        is_active: p.is_active,
        isActive: p.is_active,
        created_at: p.created_at,
        createdAt: p.created_at,
        lastLoginAt: p.last_login_at,
      }))
    );
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء استرجاع المستخدمين' });
  }
});

router.put('/admin/users/:id/role', requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!['reader', 'writer', 'publishing_house', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'الرتبة المحددة غير صالحة' });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ role, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.json({
      success: true,
      message: `تم تحديث رتبة المستخدم إلى: ${role}`,
      user: data,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تحديث الصلاحية' });
  }
});

// ---------------------------------------------------------------------------
// CREATOR APPLICATION (Reader applying for Writer/Publisher)
// ---------------------------------------------------------------------------
router.post('/creators/apply', requireAuth, async (req, res) => {
  try {
    const user = req.user!;
    const { type, portfolioUrl, bio } = req.body;

    const requestedType = type === 'publishing_house' ? 'publishing_house' : 'writer';

    // Persist application in audit_logs
    await supabaseAdmin.from('audit_logs').insert({
      user_id: user.id,
      action: 'creator_application_submitted',
      entity_type: 'creator_application',
      entity_id: user.id,
      new_data: {
        userId: user.id,
        displayName: user.displayName,
        email: user.email,
        requestedType,
        portfolioUrl: portfolioUrl || '',
        bio: bio || '',
        appliedAt: new Date().toISOString(),
        status: 'pending_review',
      },
    });

    return res.status(201).json({
      success: true,
      message: 'تم استلام طلب انضمامك إلى مبدعي حكاياتي بنجاح! سيقوم فريق التحرير بمراجعة ملفك والتواصل معك.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء إرسال طلب الانضمام' });
  }
});

export default router;
