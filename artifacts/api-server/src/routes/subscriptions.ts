import { Router, type IRouter } from 'express';
import crypto from 'node:crypto';
import { requireAuth, requireRole } from '../middlewares/auth';
import { chunkArray, fetchAllRows, supabaseAdmin } from '../lib/supabase';
import {
  defaultPlans,
  getPlansFromDb,
  getSettingsFromDb,
  mapDbPlan,
  getInMemoryPlans,
  setInMemoryPlans,
  getInMemorySubscriptions,
  addInMemorySubscription,
  getInMemoryPaymentRequests,
  addInMemoryPaymentRequest,
  getInMemoryCodes,
  setInMemoryCodes,
  getInMemorySettings,
  setInMemorySettings,
  calculateQueueDates,
  checkUserSubscriptionStatus,
  logSubscriptionAudit,
  type SubscriptionPlan,
  type UserSubscription,
  type PaymentRequest,
  type SubscriptionCode,
} from '../services/subscriptionService';

export const subscriptionsRouter: IRouter = Router();
export const adminSubscriptionsRouter: IRouter = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Helper: Cryptographically Secure Code Generator
// ---------------------------------------------------------------------------
function generateSecureCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid ambiguous 0, O, 1, I
  let part1 = '';
  let part2 = '';
  const randBytes = crypto.randomBytes(8);
  for (let i = 0; i < 4; i++) {
    part1 += chars[randBytes[i] % chars.length];
    part2 += chars[randBytes[i + 4] % chars.length];
  }
  return `HKY-${part1}-${part2}`;
}

async function fetchProfilesMap(userIds: string[]): Promise<Map<string, { display_name?: string; email?: string }>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const map = new Map<string, { display_name?: string; email?: string }>();
  if (uniqueIds.length === 0) return map;
  try {
    const chunks = chunkArray(uniqueIds, 250);
    const results = await Promise.all(
      chunks.map((chunk) =>
        supabaseAdmin.from('profiles').select('id, display_name, email').in('id', chunk)
      )
    );
    for (const { data } of results) {
      (data || []).forEach((p: any) => {
        map.set(p.id, { display_name: p.display_name, email: p.email });
      });
    }
  } catch {
    // Ignore profile enrichment errors
  }
  return map;
}

// ===========================================================================
// PUBLIC & USER SUBSCRIPTION ENDPOINTS
// ===========================================================================

// GET /api/subscriptions/plans — Public list of active subscription plans
subscriptionsRouter.get('/plans', async (_req, res) => {
  try {
    const plans = await getPlansFromDb({ onlyActive: true, includeArchived: false });
    return res.json(
      plans.map((p) => ({
        id: p.id,
        nameAr: p.name_ar,
        nameEn: p.name_en,
        descriptionAr: p.description_ar,
        descriptionEn: p.description_en,
        priceEgp: p.price_egp,
        durationDays: p.duration_days,
        features: p.features,
        isFeatured: p.is_featured,
        displayOrder: p.display_order,
      }))
    );
  } catch {
    return res.json(defaultPlans);
  }
});

// GET /api/subscriptions/settings — Public InstaPay details & instructions
subscriptionsRouter.get('/settings', async (_req, res) => {
  try {
    const s = await getSettingsFromDb(false);
    return res.json({
      instapayAddress: s.instapay_address,
      recipientName: s.recipient_name,
      phoneNumber: s.phone_number,
      instructionsAr: s.instructions_ar,
      instructionsEn: s.instructions_en,
      qrCodeUrl: s.qr_code_url,
      isEnabled: s.is_enabled,
    });
  } catch {
    const s = getInMemorySettings();
    return res.json({
      instapayAddress: s.instapay_address,
      recipientName: s.recipient_name,
      phoneNumber: s.phone_number,
      instructionsAr: s.instructions_ar,
      instructionsEn: s.instructions_en,
      qrCodeUrl: s.qr_code_url,
      isEnabled: s.is_enabled,
    });
  }
});

// GET /api/subscriptions/me — Current user's subscription status & queue
subscriptionsRouter.get('/me', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const [statusInfo, plans] = await Promise.all([
      checkUserSubscriptionStatus(userId, userRole),
      getPlansFromDb({ includeArchived: true }),
    ]);
    const planMap = new Map(plans.map((p) => [p.id, p]));

    // Fetch user's payment requests from Supabase
    let activeRequest: any = null;
    let recentPaymentRequests: any[] = [];
    try {
      const { data, error } = await supabaseAdmin
        .from('subscription_payment_requests')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error && Array.isArray(data)) {
        recentPaymentRequests = data.map((r: any) => ({
          id: r.id,
          reference: r.reference,
          planId: r.plan_id,
          planNameAr: r.plan_name_ar,
          priceEgp: Number(r.price_egp),
          durationDays: r.duration_days,
          status: r.status,
          rejectionReason: r.rejection_reason || null,
          transactionReference: r.transaction_reference || null,
          createdAt: r.created_at,
          reviewedAt: r.reviewed_at || null,
        }));
        const pending = recentPaymentRequests.find((r) =>
          ['pending_payment', 'under_review'].includes(r.status)
        );
        if (pending) activeRequest = pending;
      } else {
        throw new Error('fallback');
      }
    } catch {
      const memReqs = getInMemoryPaymentRequests().filter((r) => r.user_id === userId);
      recentPaymentRequests = memReqs.map((r) => ({
        id: r.id,
        reference: r.reference,
        planId: r.plan_id,
        planNameAr: r.plan_name_ar,
        priceEgp: Number(r.price_egp),
        durationDays: r.duration_days,
        status: r.status,
        rejectionReason: r.rejection_reason || null,
        transactionReference: r.transaction_reference || null,
        createdAt: r.created_at,
        reviewedAt: r.reviewed_at || null,
      }));
      activeRequest =
        recentPaymentRequests.find((r) => ['pending_payment', 'under_review'].includes(r.status)) || null;
    }

    // Fetch user's past subscriptions history
    let history: any[] = [];
    try {
      const { data, error } = await supabaseAdmin
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        history = data.map((s: any) => ({
          id: s.id,
          planId: s.plan_id,
          planNameAr:
            (s.plan_id ? planMap.get(s.plan_id)?.name_ar : undefined) ||
            (s.source === 'admin_grant' ? 'منحة إدارية' : s.source === 'code' ? 'كود هدية' : 'عضوية حكاياتي'),
          status: s.status,
          durationDays: s.duration_days,
          startDate: s.start_date,
          endDate: s.end_date,
          source: s.source,
          referenceCode: s.reference_code,
          createdAt: s.created_at,
        }));
      }
    } catch {
      history = getInMemorySubscriptions().filter((s) => s.user_id === userId);
    }

    return res.json({
      isSubscriber: statusInfo.isSubscriber,
      isAdmin: statusInfo.isAdmin,
      status: statusInfo.status,
      remainingDays: statusInfo.remainingDays,
      activeSubscription: statusInfo.activeSubscription || null,
      scheduledSubscriptions: statusInfo.scheduledSubscriptions || [],
      activePaymentRequest: activeRequest,
      recentPaymentRequests,
      history,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions/payment-requests — Create new InstaPay payment request
subscriptionsRouter.post('/payment-requests', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { planId } = req.body;

    if (!planId) {
      return res.status(400).json({ error: 'يرجى اختيار باقة الاشتراك المطلوبة' });
    }

    // Verify payment requests are currently enabled (read from DB)
    const settings = await getSettingsFromDb(true);
    if (!settings.is_enabled) {
      return res.status(400).json({
        error: 'طلبات الاشتراك عبر إنستاباي متوقفة مؤقتاً للصيانة. يرجى المحاولة لاحقاً.',
      });
    }

    // Enforce ONE active request per user in Supabase
    let existingReq: any = null;
    try {
      const { data } = await supabaseAdmin
        .from('subscription_payment_requests')
        .select('*')
        .eq('user_id', userId)
        .in('status', ['pending_payment', 'under_review'])
        .limit(1)
        .maybeSingle();
      existingReq = data;
    } catch {
      existingReq = getInMemoryPaymentRequests().find(
        (r) => r.user_id === userId && ['pending_payment', 'under_review'].includes(r.status)
      );
    }

    if (existingReq) {
      return res.status(400).json({
        error: 'لديك طلب اشتراك قيد الانتظار أو المراجعة بالفعل. لا يمكنك إنشاء طلب جديد قبل معالجة أو إلغاء الطلب الحالي.',
        existingRequest: existingReq,
      });
    }

    // Authoritative Plan Lookup from Supabase
    const activePlans = await getPlansFromDb({ onlyActive: true, includeArchived: false });
    const plan = activePlans.find((p) => p.id === planId);
    if (!plan) {
      return res.status(404).json({ error: 'باقة الاشتراك غير موجودة أو غير متاحة حالياً' });
    }

    const reference = `HKY-SUB-${Math.floor(100000 + Math.random() * 900000)}`;
    const newRequest: PaymentRequest = {
      id: Date.now(),
      reference,
      user_id: userId,
      user_email: req.user.email,
      user_name: req.user.displayName,
      plan_id: plan.id,
      plan_name_ar: plan.name_ar,
      price_egp: plan.price_egp,
      currency: 'EGP',
      duration_days: plan.duration_days,
      payment_method: 'instapay',
      status: 'pending_payment',
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from('subscription_payment_requests')
      .insert({
        reference: newRequest.reference,
        user_id: userId,
        plan_id: plan.id,
        plan_name_ar: plan.name_ar,
        price_egp: plan.price_egp,
        currency: 'EGP',
        duration_days: plan.duration_days,
        payment_method: 'instapay',
        status: 'pending_payment',
      })
      .select()
      .single();

    if (error && !data) {
      console.error('Supabase insert subscription_payment_requests failed:', error.message);
    } else if (data) {
      newRequest.id = data.id;
      newRequest.created_at = data.created_at;
    }

    addInMemoryPaymentRequest(newRequest);

    return res.status(201).json({
      success: true,
      request: newRequest,
      message: 'تم إنشاء طلب الاشتراك بنجاح. يرجى تحويل المبلغ عبر إنستاباي ورفع إثبات التحويل.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions/payment-requests/:id/submit-proof — Submit transfer screenshot & ref
subscriptionsRouter.post('/payment-requests/:id/submit-proof', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const requestId = req.params.id;
    const { proofImageUrl, transactionReference, transferAmount, transferDatetime, userNotes } = req.body;

    if (!proofImageUrl || !transactionReference) {
      return res.status(400).json({
        error: 'صورة إيصال التحويل ورقم المرجع (Transaction Reference) كلاهما مطلوبان لإتمام المراجعة.',
      });
    }

    const cleanTxRef = String(transactionReference).trim();

    // Check duplicate transaction reference across Supabase requests
    try {
      const { data: dupRows } = await supabaseAdmin
        .from('subscription_payment_requests')
        .select('id, status')
        .ilike('transaction_reference', cleanTxRef)
        .in('status', ['approved', 'under_review']);

      const isDupDb = (dupRows || []).some((r: any) => String(r.id) !== String(requestId));
      if (isDupDb) {
        return res.status(400).json({
          error: 'رقم المرجع هذا تم استخدامه مسبقاً في طلب آخر. يرجى التأكد من إدخال رقم العملية الصحيح.',
          code: 'DUPLICATE_TRANSACTION_REF',
        });
      }
    } catch {
      const isDuplicate = getInMemoryPaymentRequests().some(
        (r) =>
          String(r.id) !== String(requestId) &&
          r.transaction_reference?.toLowerCase() === cleanTxRef.toLowerCase() &&
          ['approved', 'under_review'].includes(r.status)
      );
      if (isDuplicate) {
        return res.status(400).json({
          error: 'رقم المرجع هذا تم استخدامه مسبقاً في طلب آخر. يرجى التأكد من إدخال رقم العملية الصحيح.',
          code: 'DUPLICATE_TRANSACTION_REF',
        });
      }
    }

    // Find user's request in Supabase first
    let request: any = null;
    try {
      const { data } = await supabaseAdmin
        .from('subscription_payment_requests')
        .select('*')
        .eq('id', requestId)
        .eq('user_id', userId)
        .maybeSingle();
      request = data;
    } catch {
      request = null;
    }

    if (!request) {
      request = getInMemoryPaymentRequests().find(
        (r) => String(r.id) === String(requestId) && r.user_id === userId
      );
    }

    if (!request) {
      return res.status(404).json({ error: 'طلب الاشتراك غير موجود أو لا يتبع حسابك' });
    }

    if (request.status !== 'pending_payment') {
      return res.status(400).json({
        error: 'لا يمكن تعديل إثبات الدفع لهذا الطلب؛ الطلب بالفعل قيد المراجعة أو تم اتخاذ قرار بشأنه.',
      });
    }

    const amount = Number(transferAmount) || Number(request.price_egp);
    const txTime = transferDatetime || new Date().toISOString();
    const notes = userNotes || null;

    // Update in-memory copy if present
    const memReq = getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (memReq) {
      memReq.status = 'under_review';
      memReq.proof_image_url = proofImageUrl;
      memReq.transaction_reference = cleanTxRef;
      memReq.transfer_amount = amount;
      memReq.transfer_datetime = txTime;
      memReq.user_notes = notes;
    }

    // Persist to Supabase
    const { error: updErr } = await supabaseAdmin
      .from('subscription_payment_requests')
      .update({
        status: 'under_review',
        proof_image_url: proofImageUrl,
        transaction_reference: cleanTxRef,
        transfer_amount: amount,
        transfer_datetime: txTime,
        user_notes: notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .eq('user_id', userId);

    if (updErr) {
      console.error('Supabase submit-proof update error:', updErr.message);
    }

    return res.json({
      success: true,
      status: 'under_review',
      message: 'تم إرسال إثبات التحويل بنجاح! سيتم مراجعة الطلب وتفعيل اشتراكك بواسطة إدارة حكاياتي في أقرب وقت.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions/payment-requests/:id/cancel — User cancels own pending request
subscriptionsRouter.post('/payment-requests/:id/cancel', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const requestId = req.params.id;

    let request: any = null;
    try {
      const { data } = await supabaseAdmin
        .from('subscription_payment_requests')
        .select('*')
        .eq('id', requestId)
        .eq('user_id', userId)
        .maybeSingle();
      request = data;
    } catch {
      request = null;
    }

    if (!request) {
      request = getInMemoryPaymentRequests().find(
        (r) => String(r.id) === String(requestId) && r.user_id === userId
      );
    }

    if (!request) {
      return res.status(404).json({ error: 'طلب الاشتراك غير موجود' });
    }

    if (request.status !== 'pending_payment') {
      return res.status(400).json({
        error: 'لا يمكنك إلغاء الطلب بعد دخوله مرحلة المراجعة الإدارية. يرجى التواصل مع الدعم الفني.',
      });
    }

    const memReq = getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (memReq) memReq.status = 'cancelled';

    await supabaseAdmin
      .from('subscription_payment_requests')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('user_id', userId);

    return res.json({ success: true, message: 'تم إلغاء طلب الاشتراك بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions/redeem — User redeems a subscription gift/promo code
subscriptionsRouter.post('/redeem', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { code } = req.body;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'يرجى إدخال كود الاشتراك' });
    }

    const cleanCode = code.toUpperCase().trim();

    let targetCode: SubscriptionCode | undefined;
    try {
      const { data } = await supabaseAdmin
        .from('subscription_codes')
        .select('*')
        .eq('code', cleanCode)
        .maybeSingle();

      if (data) {
        targetCode = {
          id: data.id,
          batch_id: data.batch_id,
          code: data.code,
          duration_days: data.duration_days,
          expires_at: data.expires_at,
          is_active: data.is_active,
          is_redeemed: data.is_redeemed,
          redeemed_by: data.redeemed_by,
          redeemed_at: data.redeemed_at,
          created_at: data.created_at,
        };
      }
    } catch {
      // fallback
    }

    if (!targetCode) {
      targetCode = getInMemoryCodes().find((c) => c.code === cleanCode);
    }

    if (!targetCode) {
      return res.status(404).json({ error: 'كود الاشتراك غير صحيح أو غير موجود' });
    }

    if (!targetCode.is_active) {
      return res.status(400).json({ error: 'هذا الكود تم تعطيله من قبل الإدارة' });
    }

    if (targetCode.is_redeemed) {
      return res.status(400).json({ error: 'هذا الكود تم استخدامه وتفعيله مسبقاً' });
    }

    if (targetCode.expires_at && new Date(targetCode.expires_at) < new Date()) {
      return res.status(400).json({ error: 'انتهت صلاحية استخدام هذا الكود' });
    }

    const durationDays = targetCode.duration_days || 30;
    const queueResult = await calculateQueueDates(userId, durationDays);

    const subRef = `HKY-CODE-${Math.floor(100000 + Math.random() * 900000)}`;
    const newSub: UserSubscription = {
      id: Date.now(),
      user_id: userId,
      plan_name_ar: 'تفعيل عبر كود العضوية',
      status: queueResult.status,
      duration_days: durationDays,
      start_date: queueResult.startDate.toISOString(),
      end_date: queueResult.endDate.toISOString(),
      source: 'code',
      reference_code: subRef,
      created_at: new Date().toISOString(),
    };

    const memCode = getInMemoryCodes().find((c) => c.code === cleanCode);
    if (memCode) {
      memCode.is_redeemed = true;
      memCode.redeemed_by = userId;
      memCode.redeemed_at = new Date().toISOString();
    }

    try {
      const { data: subData } = await supabaseAdmin
        .from('subscriptions')
        .insert({
          user_id: userId,
          status: queueResult.status,
          duration_days: durationDays,
          start_date: queueResult.startDate.toISOString(),
          end_date: queueResult.endDate.toISOString(),
          source: 'code',
          reference_code: subRef,
        })
        .select()
        .single();

      if (subData) {
        newSub.id = subData.id;
        await supabaseAdmin
          .from('subscription_codes')
          .update({
            is_redeemed: true,
            redeemed_by: userId,
            redeemed_at: new Date().toISOString(),
            subscription_id: subData.id,
          })
          .eq('code', cleanCode);

        if (targetCode.batch_id) {
          const { data: batch } = await supabaseAdmin
            .from('subscription_code_batches')
            .select('redeemed_count')
            .eq('id', targetCode.batch_id)
            .maybeSingle();
          if (batch) {
            await supabaseAdmin
              .from('subscription_code_batches')
              .update({ redeemed_count: Number(batch.redeemed_count || 0) + 1 })
              .eq('id', targetCode.batch_id);
          }
        }
      }
    } catch (err) {
      console.error('Supabase redeem code failed:', err);
    }

    addInMemorySubscription(newSub);

    return res.json({
      success: true,
      message:
        queueResult.status === 'active'
          ? `تم تفعيل الكود بنجاح! استمتع بعضوية حكاياتي لمدة ${durationDays} يوماً.`
          : `تم جدولة الكود بنجاح! تم إضافة ${durationDays} يوماً تبدأ فور انتهاء اشتراكك الحالي.`,
      subscription: newSub,
      status: queueResult.status,
      startDate: queueResult.startDate,
      endDate: queueResult.endDate,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ===========================================================================
// ADMIN SUBSCRIPTION MANAGEMENT ENDPOINTS
// ===========================================================================

adminSubscriptionsRouter.use(requireAuth);
adminSubscriptionsRouter.use(requireRole('admin'));

// GET /api/admin/subscriptions/overview — Real system metrics from Supabase
adminSubscriptionsRouter.get('/overview', async (_req, res) => {
  try {
    let allSubs: any[] = [];
    let allRequests: any[] = [];
    let allCodes: any[] = [];

    const [subsRes, reqsRes, codesRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscriptions')
          .select('status, source, end_date')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscription_payment_requests')
          .select('status, price_egp')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscription_codes')
          .select('is_redeemed, is_active')
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    allSubs = !subsRes.error && subsRes.data ? subsRes.data : getInMemorySubscriptions();
    allRequests = !reqsRes.error && reqsRes.data ? reqsRes.data : getInMemoryPaymentRequests();
    allCodes = !codesRes.error && codesRes.data ? codesRes.data : getInMemoryCodes();

    const now = Date.now();
    const activeSubs = allSubs.filter(
      (s) => s.status === 'active' && (!s.end_date || new Date(s.end_date).getTime() > now)
    ).length;
    const scheduledSubs = allSubs.filter((s) => s.status === 'scheduled').length;
    const expiredSubs = allSubs.filter(
      (s) => s.status === 'expired' || (s.status === 'active' && s.end_date && new Date(s.end_date).getTime() <= now)
    ).length;
    const revokedSubs = allSubs.filter((s) => s.status === 'revoked').length;

    const pendingRequests = allRequests.filter((r) => r.status === 'pending_payment').length;
    const underReviewRequests = allRequests.filter((r) => r.status === 'under_review').length;
    const approvedRequests = allRequests.filter((r) => r.status === 'approved').length;
    const rejectedRequests = allRequests.filter((r) => r.status === 'rejected').length;

    const confirmedRevenueEgp = allRequests
      .filter((r) => r.status === 'approved')
      .reduce((sum, r) => sum + (Number(r.price_egp) || 0), 0);

    const freeGrantsCount = allSubs.filter((s) => s.source === 'admin_grant').length;

    const totalCodes = allCodes.length;
    const redeemedCodes = allCodes.filter((c) => c.is_redeemed).length;
    const availableCodes = allCodes.filter((c) => !c.is_redeemed && c.is_active).length;

    return res.json({
      activeSubscriptions: activeSubs,
      scheduledSubscriptions: scheduledSubs,
      expiredSubscriptions: expiredSubs,
      revokedSubscriptions: revokedSubs,
      pendingRequests,
      underReviewRequests,
      approvedRequests,
      rejectedRequests,
      confirmedRevenueEgp,
      freeGrantsCount,
      totalCodes,
      redeemedCodes,
      availableCodes,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/plans — Admin list of all non-archived plans from Supabase
adminSubscriptionsRouter.get('/plans', async (_req, res) => {
  try {
    const plans = await getPlansFromDb({ onlyActive: false, includeArchived: false });
    return res.json(plans);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/plans — Create new plan
adminSubscriptionsRouter.post('/plans', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const { nameAr, nameEn, descriptionAr, descriptionEn, priceEgp, durationDays, features, isFeatured } = req.body;

    if (!nameAr || !priceEgp || !durationDays) {
      return res.status(400).json({ error: 'الاسم بالعربية، السعر بالجنيه، والمدة بالأيام كلها حقول إلزامية' });
    }

    const existingPlans = await getPlansFromDb({ includeArchived: true });
    const id = `plan_${Date.now()}`;
    const newPlan: SubscriptionPlan = {
      id,
      name_ar: nameAr,
      name_en: nameEn || nameAr,
      description_ar: descriptionAr || '',
      description_en: descriptionEn || '',
      price_egp: Number(priceEgp),
      duration_days: Math.max(1, Number(durationDays)),
      features: Array.isArray(features) ? features : [],
      display_order: existingPlans.length + 1,
      is_featured: !!isFeatured,
      is_active: true,
      is_archived: false,
      created_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from('subscription_plans').insert({
      id: newPlan.id,
      name_ar: newPlan.name_ar,
      name_en: newPlan.name_en,
      description_ar: newPlan.description_ar,
      description_en: newPlan.description_en,
      price_egp: newPlan.price_egp,
      price_egp_monthly: newPlan.price_egp,
      duration_days: newPlan.duration_days,
      features: newPlan.features,
      display_order: newPlan.display_order,
      is_featured: newPlan.is_featured,
      is_active: true,
      is_archived: false,
    });

    if (error) {
      return res.status(500).json({ error: `فشل حفظ الباقة في قاعدة البيانات: ${error.message}` });
    }

    const mem = getInMemoryPlans();
    mem.push(newPlan);
    setInMemoryPlans(mem);

    logSubscriptionAudit(adminId, 'create_plan', null, 'plan', newPlan.id, { plan: newPlan });

    return res.status(201).json({ success: true, plan: newPlan });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/subscriptions/plans/:id — Edit plan in Supabase
adminSubscriptionsRouter.put('/plans/:id', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const planId = req.params.id;
    const updates = req.body;

    const { data: dbPlan } = await supabaseAdmin
      .from('subscription_plans')
      .select('*')
      .eq('id', planId)
      .maybeSingle();

    const plans = getInMemoryPlans();
    const memPlan = plans.find((p) => p.id === planId);
    const current = dbPlan ? mapDbPlan(dbPlan) : memPlan;

    if (!current) return res.status(404).json({ error: 'الباقة غير موجودة' });

    const updated: SubscriptionPlan = {
      ...current,
      name_ar: updates.nameAr ?? current.name_ar,
      name_en: updates.nameEn ?? current.name_en,
      description_ar: updates.descriptionAr !== undefined ? updates.descriptionAr : current.description_ar,
      description_en: updates.descriptionEn !== undefined ? updates.descriptionEn : current.description_en,
      price_egp: updates.priceEgp !== undefined ? Number(updates.priceEgp) : current.price_egp,
      duration_days:
        updates.durationDays !== undefined ? Math.max(1, Number(updates.durationDays)) : current.duration_days,
      features: updates.features !== undefined ? updates.features : current.features,
      is_featured: updates.isFeatured !== undefined ? !!updates.isFeatured : current.is_featured,
      is_active: updates.isActive !== undefined ? !!updates.isActive : current.is_active,
      display_order: updates.displayOrder !== undefined ? Number(updates.displayOrder) : current.display_order,
    };

    const { error } = await supabaseAdmin
      .from('subscription_plans')
      .update({
        name_ar: updated.name_ar,
        name_en: updated.name_en,
        description_ar: updated.description_ar,
        description_en: updated.description_en,
        price_egp: updated.price_egp,
        duration_days: updated.duration_days,
        features: updated.features,
        is_featured: updated.is_featured,
        is_active: updated.is_active,
        display_order: updated.display_order,
        updated_at: new Date().toISOString(),
      })
      .eq('id', planId);

    if (error) {
      return res.status(500).json({ error: `فشل تحديث الباقة: ${error.message}` });
    }

    const idx = plans.findIndex((p) => p.id === planId);
    if (idx !== -1) plans[idx] = updated;
    else plans.push(updated);
    setInMemoryPlans(plans);

    logSubscriptionAudit(adminId, 'edit_plan', null, 'plan', planId, { updates });

    return res.json({ success: true, plan: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/subscriptions/plans/:id — Archive plan in Supabase
adminSubscriptionsRouter.delete('/plans/:id', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const planId = req.params.id;

    const { data: dbPlan } = await supabaseAdmin
      .from('subscription_plans')
      .select('id')
      .eq('id', planId)
      .maybeSingle();

    const plans = getInMemoryPlans();
    const memPlan = plans.find((p) => p.id === planId);
    if (!dbPlan && !memPlan) return res.status(404).json({ error: 'الباقة غير موجودة' });

    const { error } = await supabaseAdmin
      .from('subscription_plans')
      .update({ is_archived: true, is_active: false, updated_at: new Date().toISOString() })
      .eq('id', planId);

    if (error) {
      return res.status(500).json({ error: `فشل أرشفة الباقة: ${error.message}` });
    }

    if (memPlan) {
      memPlan.is_archived = true;
      memPlan.is_active = false;
      setInMemoryPlans(plans);
    }

    logSubscriptionAudit(adminId, 'archive_plan', null, 'plan', planId);

    return res.json({ success: true, message: 'تم أرشفة الباقة بنجاح دون حذف سجلاتها السابقة.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/payment-requests — List and filter payment requests from Supabase
adminSubscriptionsRouter.get('/payment-requests', async (req, res) => {
  try {
    const { status, search } = req.query;
    const { data, error } = await supabaseAdmin
      .from('subscription_payment_requests')
      .select('*')
      .order('created_at', { ascending: false });

    let list: any[] = !error && data ? data : getInMemoryPaymentRequests();

    const profileMap = await fetchProfilesMap(list.map((r) => r.user_id));
    list = list.map((r) => {
      const prof = profileMap.get(r.user_id);
      return {
        ...r,
        user_name: r.user_name || prof?.display_name || undefined,
        user_email: r.user_email || prof?.email || undefined,
      };
    });

    if (status && status !== 'all') {
      list = list.filter((r) => r.status === status);
    }

    if (search) {
      const q = String(search).toLowerCase();
      list = list.filter(
        (r) =>
          r.reference?.toLowerCase().includes(q) ||
          r.user_email?.toLowerCase().includes(q) ||
          r.user_name?.toLowerCase().includes(q) ||
          r.transaction_reference?.toLowerCase().includes(q)
      );
    }

    return res.json(list);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/payment-requests/:id/approve — Atomic approval & subscription queue activation
adminSubscriptionsRouter.post('/payment-requests/:id/approve', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const requestId = req.params.id;
    const { adminNotes } = req.body;

    let request: any = null;
    const { data: dbReq } = await supabaseAdmin
      .from('subscription_payment_requests')
      .select('*')
      .eq('id', requestId)
      .maybeSingle();

    request = dbReq || getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (!request) return res.status(404).json({ error: 'طلب الاشتراك غير موجود' });

    if (request.status === 'approved') {
      return res.status(400).json({ error: 'تمت الموافقة على هذا الطلب بالفعل مسبقاً' });
    }

    const durationDays = Number(request.duration_days) || 30;
    const queueResult = await calculateQueueDates(request.user_id, durationDays);

    const subRef = `HKY-SUB-${Math.floor(100000 + Math.random() * 900000)}`;
    const reviewedAt = new Date().toISOString();

    const { error: reqUpdErr } = await supabaseAdmin
      .from('subscription_payment_requests')
      .update({
        status: 'approved',
        admin_id: adminId,
        admin_notes: adminNotes || null,
        reviewed_at: reviewedAt,
        updated_at: reviewedAt,
      })
      .eq('id', requestId);

    if (reqUpdErr) {
      return res.status(500).json({ error: `فشل تحديث حالة الطلب: ${reqUpdErr.message}` });
    }

    const { data: subData, error: subInsErr } = await supabaseAdmin
      .from('subscriptions')
      .insert({
        user_id: request.user_id,
        plan_id: request.plan_id,
        status: queueResult.status,
        duration_days: durationDays,
        start_date: queueResult.startDate.toISOString(),
        end_date: queueResult.endDate.toISOString(),
        source: 'instapay',
        reference_code: subRef,
        payment_request_id: Number(requestId) || null,
      })
      .select()
      .single();

    if (subInsErr) {
      return res.status(500).json({ error: `فشل إنشاء سجل الاشتراك: ${subInsErr.message}` });
    }

    const newSub: UserSubscription = {
      id: subData?.id || Date.now(),
      user_id: request.user_id,
      plan_id: request.plan_id,
      plan_name_ar: request.plan_name_ar,
      status: queueResult.status,
      duration_days: durationDays,
      start_date: queueResult.startDate.toISOString(),
      end_date: queueResult.endDate.toISOString(),
      source: 'instapay',
      reference_code: subRef,
      payment_request_id: request.id,
      created_at: subData?.created_at || reviewedAt,
    };

    const memReq = getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (memReq) {
      memReq.status = 'approved';
      memReq.admin_id = adminId;
      memReq.admin_notes = adminNotes || null;
      memReq.reviewed_at = reviewedAt;
    }
    addInMemorySubscription(newSub);

    try {
      await supabaseAdmin.from('notifications').insert({
        user_id: request.user_id,
        type: 'system',
        title_ar: 'تم تأكيد وتفعيل اشتراكك في حكاياتي بنجاح!',
        body_ar: `تمت مراجعة تحويل إنستاباي بنجاح وتفعيل ${request.plan_name_ar} لمدة ${durationDays} يوماً.`,
        link_url: '/profile',
      });
    } catch {
      // Ignore notification insert failure
    }

    logSubscriptionAudit(adminId, 'approve_payment', request.user_id, 'payment_request', String(request.id), {
      subscription: newSub,
      queueStatus: queueResult.status,
    });

    return res.json({
      success: true,
      message: 'تمت الموافقة على الدفع وتفعيل الاشتراك وإضافته لجدول المستخدم بنجاح.',
      subscription: newSub,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/payment-requests/:id/reject — Rejection with required reason
adminSubscriptionsRouter.post('/payment-requests/:id/reject', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const requestId = req.params.id;
    const { rejectionReason, adminNotes } = req.body;

    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({ error: 'سبب الرفض إلزامي لتوضيح سبب رفض التحويل للمستخدم' });
    }

    const { data: dbReq } = await supabaseAdmin
      .from('subscription_payment_requests')
      .select('*')
      .eq('id', requestId)
      .maybeSingle();

    const request = dbReq || getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (!request) return res.status(404).json({ error: 'طلب الاشتراك غير موجود' });

    const reviewedAt = new Date().toISOString();
    const cleanReason = rejectionReason.trim();

    const { error } = await supabaseAdmin
      .from('subscription_payment_requests')
      .update({
        status: 'rejected',
        admin_id: adminId,
        rejection_reason: cleanReason,
        admin_notes: adminNotes || null,
        reviewed_at: reviewedAt,
        updated_at: reviewedAt,
      })
      .eq('id', requestId);

    if (error) {
      return res.status(500).json({ error: `فشل رفض الطلب: ${error.message}` });
    }

    const memReq = getInMemoryPaymentRequests().find((r) => String(r.id) === String(requestId));
    if (memReq) {
      memReq.status = 'rejected';
      memReq.admin_id = adminId;
      memReq.rejection_reason = cleanReason;
      memReq.admin_notes = adminNotes || null;
      memReq.reviewed_at = reviewedAt;
    }

    try {
      await supabaseAdmin.from('notifications').insert({
        user_id: request.user_id,
        type: 'system',
        title_ar: 'تنبيه بشأن طلب اشتراك حكاياتي',
        body_ar: `تعذر قبول طلب الاشتراك: ${cleanReason}. يمكنك المحاولة مجدداً عبر صفحة الباقات.`,
        link_url: '/profile',
      });
    } catch {
      // Ignore notification error
    }

    logSubscriptionAudit(adminId, 'reject_payment', request.user_id, 'payment_request', String(request.id), {
      reason: cleanReason,
    });

    return res.json({ success: true, message: 'تم تسجيل رفض الطلب وإرسال التنبيه للمستخدم.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/active — List all user subscriptions from Supabase
adminSubscriptionsRouter.get('/active', async (req, res) => {
  try {
    const { status, search } = req.query;
    const [{ data, error }, plans] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscriptions')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      getPlansFromDb({ includeArchived: true }),
    ]);

    const planMap = new Map(plans.map((p) => [p.id, p]));
    let list: any[] = !error && data ? data : getInMemorySubscriptions();

    const profileMap = await fetchProfilesMap(list.map((s) => s.user_id));
    list = list.map((s) => {
      const prof = profileMap.get(s.user_id);
      return {
        ...s,
        user_name: prof?.display_name || undefined,
        user_email: prof?.email || undefined,
        plan_name_ar:
          (s.plan_id ? planMap.get(s.plan_id)?.name_ar : undefined) ||
          (s.source === 'admin_grant' ? 'منحة إدارية مجانية' : s.source === 'code' ? 'كود هدية' : 'عضوية حكاياتي'),
      };
    });

    if (status && status !== 'all') {
      list = list.filter((s) => s.status === status);
    }

    if (search) {
      const q = String(search).toLowerCase();
      list = list.filter(
        (s) =>
          s.user_id?.toLowerCase().includes(q) ||
          s.reference_code?.toLowerCase().includes(q) ||
          s.user_email?.toLowerCase().includes(q) ||
          s.user_name?.toLowerCase().includes(q)
      );
    }

    return res.json(list);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/grant — Free manual grant (accepts UUID or email)
adminSubscriptionsRouter.post('/grant', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const { userId: rawIdentifier, durationDays, grantReason, internalNote } = req.body;

    if (!rawIdentifier || !durationDays || !grantReason) {
      return res.status(400).json({ error: 'معرف المستخدم (أو البريد الإلكتروني)، مدة الاشتراك، وسبب المنح كلها مطلوبة' });
    }

    const identifier = String(rawIdentifier).trim();
    let targetUserId = identifier;

    if (!UUID_REGEX.test(identifier)) {
      const { data: matchedProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, email, display_name')
        .ilike('email', identifier)
        .maybeSingle();

      if (!matchedProfile) {
        return res.status(404).json({ error: `لم يتم العثور على مستخدم بالبريد الإلكتروني: ${identifier}` });
      }
      targetUserId = matchedProfile.id;
    } else {
      const { data: matchedProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('id', identifier)
        .maybeSingle();
      if (!matchedProfile) {
        return res.status(404).json({ error: 'معرف المستخدم (UUID) غير مسجل في قاعدة بيانات القراء' });
      }
    }

    const days = Math.max(1, Number(durationDays));
    const queueResult = await calculateQueueDates(targetUserId, days);

    const subRef = `HKY-GRANT-${Math.floor(100000 + Math.random() * 900000)}`;
    const { data: inserted, error: insErr } = await supabaseAdmin
      .from('subscriptions')
      .insert({
        user_id: targetUserId,
        status: queueResult.status,
        duration_days: days,
        start_date: queueResult.startDate.toISOString(),
        end_date: queueResult.endDate.toISOString(),
        source: 'admin_grant',
        reference_code: subRef,
        grant_reason: grantReason,
        grant_admin_id: adminId,
      })
      .select()
      .single();

    if (insErr) {
      return res.status(500).json({ error: `فشل منح الاشتراك: ${insErr.message}` });
    }

    const newSub: UserSubscription = {
      id: inserted?.id || Date.now(),
      user_id: targetUserId,
      plan_name_ar: 'منحة إدارية مجانية',
      status: queueResult.status,
      duration_days: days,
      start_date: queueResult.startDate.toISOString(),
      end_date: queueResult.endDate.toISOString(),
      source: 'admin_grant',
      reference_code: subRef,
      grant_reason: grantReason,
      grant_admin_id: adminId,
      created_at: inserted?.created_at || new Date().toISOString(),
    };

    addInMemorySubscription(newSub);

    try {
      await supabaseAdmin.from('notifications').insert({
        user_id: targetUserId,
        type: 'promotion',
        title_ar: 'هدية حصرية من إدارة حكاياتي!',
        body_ar: `تم منحك اشتراكاً مجانياً لمدة ${days} يوماً (${grantReason}). استمتع بكافة العوالم والقصص!`,
        link_url: '/profile',
      });
    } catch {
      // Ignore notification error
    }

    logSubscriptionAudit(adminId, 'grant_subscription', targetUserId, 'subscription', subRef, {
      durationDays: days,
      grantReason,
      internalNote,
    });

    return res.json({ success: true, subscription: newSub });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/revoke — Revoke subscription in Supabase
adminSubscriptionsRouter.post('/revoke', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const { subscriptionId, revocationReason } = req.body;

    if (!subscriptionId || !revocationReason) {
      return res.status(400).json({ error: 'معرف الاشتراك وسبب الإلغاء كلاهما مطلوبان' });
    }

    let sub: any = null;
    const isNumeric = /^\d+$/.test(String(subscriptionId));
    const { data: dbSub } = isNumeric
      ? await supabaseAdmin.from('subscriptions').select('*').eq('id', Number(subscriptionId)).maybeSingle()
      : await supabaseAdmin
          .from('subscriptions')
          .select('*')
          .eq('reference_code', String(subscriptionId))
          .maybeSingle();

    sub =
      dbSub ||
      getInMemorySubscriptions().find(
        (s) => String(s.id) === String(subscriptionId) || s.reference_code === String(subscriptionId)
      );

    if (!sub) return res.status(404).json({ error: 'الاشتراك غير موجود' });

    const { error } = await supabaseAdmin
      .from('subscriptions')
      .update({
        status: 'revoked',
        revocation_reason: revocationReason,
        revocation_admin_id: adminId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', sub.id);

    if (error) {
      return res.status(500).json({ error: `فشل إيقاف الاشتراك: ${error.message}` });
    }

    const memSub = getInMemorySubscriptions().find((s) => String(s.id) === String(sub.id));
    if (memSub) {
      memSub.status = 'revoked';
      memSub.revocation_reason = revocationReason;
    }

    logSubscriptionAudit(adminId, 'revoke_subscription', sub.user_id, 'subscription', String(sub.id), {
      reason: revocationReason,
    });

    return res.json({ success: true, message: 'تم إيقاف الاشتراك وسحب الصلاحية بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/codes/generate — Bulk / Single code generator persisted to Supabase
adminSubscriptionsRouter.post('/codes/generate', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const { count = 1, durationDays = 30, batchName = 'حملة ترويجية', campaignNotes, expiresAt } = req.body;

    const numCodes = Math.min(500, Math.max(1, Number(count)));
    const days = Math.max(1, Number(durationDays));

    // Fetch all existing codes cleanly across pages to guarantee uniqueness
    const { data: existingDbCodes } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('subscription_codes')
        .select('code')
        .order('id', { ascending: true })
        .range(from, to)
    );
    const existingSet = new Set<string>([
      ...(existingDbCodes || []).map((c: any) => c.code),
      ...getInMemoryCodes().map((c) => c.code),
    ]);

    const { data: batchData, error: batchErr } = await supabaseAdmin
      .from('subscription_code_batches')
      .insert({
        batch_name: batchName,
        campaign_notes: campaignNotes || null,
        duration_days: days,
        total_count: numCodes,
        created_by: adminId,
        expires_at: expiresAt || null,
      })
      .select()
      .single();

    if (batchErr || !batchData) {
      return res.status(500).json({ error: `فشل إنشاء دفعة الأكواد: ${batchErr?.message || 'خطأ غير معروف'}` });
    }

    const batchId = batchData.id;
    const generatedStrings: string[] = [];

    for (let i = 0; i < numCodes; i++) {
      let codeStr = generateSecureCode();
      while (existingSet.has(codeStr)) {
        codeStr = generateSecureCode();
      }
      existingSet.add(codeStr);
      generatedStrings.push(codeStr);
    }

    const dbInserts = generatedStrings.map((code) => ({
      batch_id: batchId,
      code,
      duration_days: days,
      expires_at: expiresAt || null,
      is_active: true,
      is_redeemed: false,
    }));

    const { data: insertedCodes, error: codesErr } = await supabaseAdmin
      .from('subscription_codes')
      .insert(dbInserts)
      .select();

    if (codesErr) {
      return res.status(500).json({ error: `فشل حفظ الأكواد في قاعدة البيانات: ${codesErr.message}` });
    }

    const memList = getInMemoryCodes();
    (insertedCodes || []).forEach((c: any) => memList.unshift(c));
    setInMemoryCodes(memList);

    logSubscriptionAudit(adminId, 'generate_codes', null, 'code', String(batchId), {
      batchName,
      count: numCodes,
      durationDays: days,
    });

    return res.status(201).json({
      success: true,
      batchId,
      batchCode: `HKY-BATCH-${String(batchId).padStart(4, '0')}`,
      batchName,
      count: numCodes,
      codes: generatedStrings,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/codes — List codes from Supabase enriched with batch metadata
adminSubscriptionsRouter.get('/codes', async (req, res) => {
  try {
    const { search, status } = req.query;
    const [{ data, error }, { data: batchesData }] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscription_codes')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('subscription_code_batches')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    const batchMap = new Map<string, any>();
    (batchesData || []).forEach((b: any) => {
      batchMap.set(String(b.id), b);
    });

    let list: any[] = !error && data ? data : getInMemoryCodes();

    const profileMap = await fetchProfilesMap(list.map((c) => c.redeemed_by).filter(Boolean));
    list = list.map((c) => {
      const prof = c.redeemed_by ? profileMap.get(c.redeemed_by) : undefined;
      const batch = c.batch_id ? batchMap.get(String(c.batch_id)) : undefined;
      const batchIdStr = c.batch_id ? String(c.batch_id) : 'legacy';
      return {
        ...c,
        batch_name: batch?.batch_name || 'أكواد عامة',
        batch_code: c.batch_id ? `HKY-BATCH-${batchIdStr.padStart(4, '0')}` : 'HKY-BATCH-0000',
        campaign_notes: batch?.campaign_notes || null,
        batch_created_at: batch?.created_at || c.created_at,
        redeemed_by_label: prof?.email || prof?.display_name || c.redeemed_by || null,
      };
    });

    if (status === 'redeemed') list = list.filter((c) => c.is_redeemed);
    if (status === 'available') list = list.filter((c) => !c.is_redeemed && c.is_active);
    if (status === 'disabled') list = list.filter((c) => !c.is_active);

    if (search) {
      const q = String(search).toUpperCase();
      list = list.filter(
        (c) =>
          c.code.includes(q) ||
          String(c.batch_code || '').toUpperCase().includes(q) ||
          String(c.batch_name || '').toUpperCase().includes(q)
      );
    }

    return res.json(list);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/codes/export — Export codes as CSV from Supabase
adminSubscriptionsRouter.get('/codes/export', async (_req, res) => {
  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('subscription_codes')
        .select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    );

    const list = !error && data ? data : getInMemoryCodes();
    const csvRows = ['الكود,المدة (أيام),تاريخ الإنشاء,مستخدم,تاريخ الاستخدام,الحالة'];

    list.forEach((c: any) => {
      const status = c.is_redeemed ? 'مستخدم' : c.is_active ? 'متاح' : 'معطل';
      csvRows.push(
        `"${c.code}",${c.duration_days},"${c.created_at}",${c.is_redeemed ? 'نعم' : 'لا'},"${c.redeemed_at || ''}","${status}"`
      );
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hekayaty_subscription_codes.csv"');
    return res.send('\uFEFF' + csvRows.join('\n'));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/subscriptions/codes/:id/toggle — Enable/disable code in Supabase
adminSubscriptionsRouter.post('/codes/:id/toggle', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const codeId = req.params.id;

    const isNumeric = /^\d+$/.test(String(codeId));
    const { data: target } = isNumeric
      ? await supabaseAdmin.from('subscription_codes').select('*').eq('id', Number(codeId)).maybeSingle()
      : await supabaseAdmin.from('subscription_codes').select('*').eq('code', String(codeId)).maybeSingle();

    if (!target) return res.status(404).json({ error: 'الكود غير موجود' });

    const nextActive = !target.is_active;
    const { error } = await supabaseAdmin
      .from('subscription_codes')
      .update({ is_active: nextActive })
      .eq('id', target.id);

    if (error) {
      return res.status(500).json({ error: `فشل تعديل حالة الكود: ${error.message}` });
    }

    const memCode = getInMemoryCodes().find((c) => String(c.id) === String(target.id) || c.code === target.code);
    if (memCode) memCode.is_active = nextActive;

    logSubscriptionAudit(adminId, 'toggle_code', null, 'code', String(target.id), {
      isActive: nextActive,
    });

    return res.json({ success: true, isActive: nextActive });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscriptions/settings — Admin settings from Supabase
adminSubscriptionsRouter.get('/settings', async (_req, res) => {
  try {
    const s = await getSettingsFromDb(true);
    return res.json(s);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/subscriptions/settings — Update InstaPay & subscription gate settings
adminSubscriptionsRouter.put('/settings', async (req: any, res) => {
  try {
    const adminId = req.user.id;
    const body = req.body || {};

    const current = await getSettingsFromDb(true);
    const updated = {
      ...current,
      id: 'instapay',
      instapay_address: body.instapayAddress ?? body.instapay_address ?? current.instapay_address,
      recipient_name: body.recipientName ?? body.recipient_name ?? current.recipient_name,
      phone_number: body.phoneNumber ?? body.phone_number ?? current.phone_number,
      instructions_ar: body.instructionsAr ?? body.instructions_ar ?? current.instructions_ar,
      instructions_en: body.instructionsEn ?? body.instructions_en ?? current.instructions_en,
      qr_code_url: body.qrCodeUrl ?? body.qr_code_url ?? current.qr_code_url,
      is_enabled:
        body.isEnabled !== undefined
          ? !!body.isEnabled
          : body.is_enabled !== undefined
          ? !!body.is_enabled
          : current.is_enabled,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from('subscription_settings').upsert({
      id: 'instapay',
      instapay_address: updated.instapay_address,
      recipient_name: updated.recipient_name,
      phone_number: updated.phone_number,
      instructions_ar: updated.instructions_ar,
      instructions_en: updated.instructions_en,
      qr_code_url: updated.qr_code_url,
      is_enabled: updated.is_enabled,
      updated_at: updated.updated_at,
      updated_by: adminId,
    });

    if (error) {
      return res.status(500).json({ error: `فشل حفظ إعدادات الاشتراك: ${error.message}` });
    }

    setInMemorySettings(updated);
    logSubscriptionAudit(adminId, 'update_settings', null, 'settings', 'instapay', updated);

    return res.json({ success: true, settings: updated });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default subscriptionsRouter;
