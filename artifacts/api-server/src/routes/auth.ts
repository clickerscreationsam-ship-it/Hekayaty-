import { Router, type IRouter } from 'express';
import { requireAuth, createSessionToken } from '../middlewares/auth';
import {
  authLoginLimiter,
  authRegisterLimiter,
  authPasswordResetLimiter,
} from '../middlewares/rateLimiter';
import { supabaseAdmin } from '../lib/supabase';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://naxqsbyupqrljciubvyx.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5heHFzYnl1cHFybGpjaXVidnl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyNDMxNzYsImV4cCI6MjExMDgxOTE3Nn0.BaRd-HZPjx0DrowZ_hBuCOyY2sJ-B9iteSGdJNFU9NM';

const supabaseAnon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const router: IRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function translateAuthError(rawError: any, mode: 'register' | 'login'): { status: number; message: string; code: string } {
  const msg = String(rawError?.message || rawError || '').toLowerCase();
  const status = Number((rawError as any)?.status || 0);
  const pgCode = String((rawError as any)?.code || '');

  if (
    msg.includes('already') ||
    msg.includes('registered') ||
    msg.includes('exists') ||
    msg.includes('duplicate') ||
    status === 422 ||
    pgCode === '23505' ||
    pgCode === 'email_exists'
  ) {
    return {
      status: 409,
      code: 'EMAIL_EXISTS',
      message: 'هذا البريد الإلكتروني مسجل بالفعل في منصة حكاياتي. يمكنك تسجيل الدخول مباشرة أو استعادة كلمة المرور.',
    };
  }

  if (msg.includes('password') || msg.includes('weak') || msg.includes('least')) {
    return {
      status: 400,
      code: 'WEAK_PASSWORD',
      message: 'كلمة المرور غير مقبولة: يجب ألا تقل عن 8 خانات ويُفضل أن تحتوي على أحرف وأرقام.',
    };
  }

  if (msg.includes('invalid') && msg.includes('email')) {
    return {
      status: 400,
      code: 'INVALID_EMAIL',
      message: 'صيغة البريد الإلكتروني غير صالحة. يرجى كتابة بريد إلكتروني صحيح.',
    };
  }

  if (msg.includes('rate limit') || msg.includes('too many') || status === 429) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'تم إرسال عدة محاولات متتالية في وقت قصير. يرجى الانتظار دقيقة واحدة ثم المحاولة مجدداً.',
    };
  }

  if (msg.includes('email not confirmed')) {
    return {
      status: 403,
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'لم يتم تأكيد البريد الإلكتروني بعد. يرجى مراجعة بريدك الوارد لتفعيل الحساب.',
    };
  }

  if (mode === 'login') {
    return {
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق من البيانات أو استخدام «نسيت كلمة المرور؟».',
    };
  }

  return {
    status: 400,
    code: 'REGISTER_FAILED',
    message: rawError?.message
      ? `تعذر إنشاء الحساب: ${rawError.message}`
      : 'تعذر إنشاء الحساب في نظام التوثيق. يرجى التحقق من البيانات والمحاولة مرة أخرى.',
  };
}

// ---------------------------------------------------------------------------
// POST /api/auth/register (Rate-limited against automated spam / account stuffing)
// ---------------------------------------------------------------------------
router.post('/register', authRegisterLimiter, async (req, res) => {
  try {
    const { email, password, displayName, role } = req.body;

    if (!email || !password || !displayName) {
      return res.status(400).json({
        code: 'MISSING_FIELDS',
        error: 'جميع الحقول مطلوبة: الاسم المعروض، البريد الإلكتروني، وكلمة المرور.',
      });
    }

    const cleanName = String(displayName).trim();
    if (cleanName.length < 2) {
      return res.status(400).json({
        code: 'INVALID_NAME',
        error: 'يجب ألا يقل الاسم المعروض عن حرفين.',
      });
    }

    const cleanEmail = String(email).toLowerCase().trim();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        code: 'INVALID_EMAIL',
        error: 'صيغة البريد الإلكتروني غير صالحة. تأكد من كتابته بشكل صحيح (مثال: name@example.com).',
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        code: 'WEAK_PASSWORD',
        error: 'يجب ألا تقل كلمة المرور عن 8 خانات ويُفضل مزجها بين الأحرف والأرقام.',
      });
    }

    // Role Enforcement: Public registration CANNOT grant 'admin'
    const allowedRegistrationRoles = ['reader', 'writer', 'publishing_house'];
    const assignedRole = allowedRegistrationRoles.includes(role) ? role : 'reader';

    // 1. Create User in Supabase Auth
    const { data: createData, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password,
      email_confirm: true,
      user_metadata: {
        displayName: cleanName,
        role: assignedRole,
      },
    });

    if (createError || !createData?.user) {
      const translated = translateAuthError(createError, 'register');
      return res.status(translated.status).json({
        code: translated.code,
        error: translated.message,
      });
    }

    const userId = createData.user.id;

    // 2. Ensure Profile in public.profiles table
    await supabaseAdmin.from('profiles').upsert({
      id: userId,
      email: cleanEmail,
      display_name: cleanName,
      role: assignedRole,
      is_active: true,
      updated_at: new Date().toISOString(),
    });

    // 3. Obtain real session token via Supabase Anon client
    await supabaseAnon.auth.signInWithPassword({
      email: cleanEmail,
      password,
    }).catch(() => {});

    // Generate persistent 90-day signed session token
    const token = createSessionToken(userId, 90);

    res.cookie('session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 90 * 24 * 60 * 60 * 1000,
    });

    return res.status(201).json({
      user: {
        id: userId,
        email: cleanEmail,
        displayName: displayName.trim(),
        role: assignedRole,
      },
      token,
      message: 'تم إنشاء حسابك بنجاح في حكاياتي! مرحباً بك.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ غير متوقع أثناء معالجة التسجيل' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
router.post('/login', authLoginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        code: 'MISSING_FIELDS',
        error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.',
      });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        code: 'INVALID_EMAIL',
        error: 'صيغة البريد الإلكتروني غير صالحة. يرجى كتابة بريد إلكتروني صحيح.',
      });
    }

    // Authenticate with Supabase
    const { data: signData, error: signError } = await supabaseAnon.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (signError || !signData?.user || !signData?.session) {
      const translated = translateAuthError(signError, 'login');
      return res.status(translated.status).json({
        code: translated.code,
        error: translated.message,
      });
    }

    const u = signData.user;

    // Fetch verified profile from public.profiles
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', u.id)
      .maybeSingle();

    if (profile && profile.is_active === false) {
      return res.status(403).json({
        code: 'ACCOUNT_DISABLED',
        error: 'تم تعطيل هذا الحساب. يرجى التواصل مع إدارة حكاياتي للاستفسار.',
      });
    }

    // Update last_login_at
    await supabaseAdmin
      .from('profiles')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', u.id);

    // Generate persistent 90-day signed session token
    const token = createSessionToken(u.id, 90);

    res.cookie('session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 90 * 24 * 60 * 60 * 1000,
    });

    const userPayload = {
      id: u.id,
      email: u.email || cleanEmail,
      displayName: profile?.display_name || u.user_metadata?.displayName || u.email?.split('@')[0],
      role: profile?.role || u.user_metadata?.role || 'reader',
      avatarUrl: profile?.avatar_url || null,
      bio: profile?.bio || null,
    };

    return res.json({
      user: userPayload,
      token,
      message: 'تم تسجيل الدخول بنجاح، مرحباً بك مجدداً!',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تسجيل الدخول' });
  }
});

// ---------------------------------------------------------------------------
// GET /api/auth/me
// ---------------------------------------------------------------------------
router.get('/me', async (req, res) => {
  if (!req.user) {
    return res.json({
      user: null,
      isAuthenticated: false,
    });
  }

  try {
    // Check subscription status in Supabase
    const { data: sub } = await supabaseAdmin
      .from('subscriptions')
      .select('*, subscription_plans(name_ar)')
      .eq('user_id', req.user.id)
      .eq('status', 'active')
      .maybeSingle();

    return res.json({
      user: req.user,
      isAuthenticated: true,
      subscription: sub
        ? {
            status: sub.status,
            planName: sub.subscription_plans?.name_ar || 'اشتراك حكاياتي بلس',
            currentPeriodEnd: sub.current_period_end,
          }
        : null,
    });
  } catch {
    return res.json({
      user: req.user,
      isAuthenticated: true,
      subscription: null,
    });
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/logout
// ---------------------------------------------------------------------------
router.post('/logout', async (req, res) => {
  try {
    res.clearCookie('session_token');
    if (req.sessionToken) {
      await supabaseAnon.auth.signOut();
    }
    return res.json({ message: 'تم تسجيل الخروج بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ error: 'خطأ أثناء تسجيل الخروج' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/forgot-password
// ---------------------------------------------------------------------------
router.post('/forgot-password', authPasswordResetLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'يرجى تزويد البريد الإلكتروني' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const origin = req.headers.origin || process.env.APP_URL || (process.env.NODE_ENV === 'production' ? 'https://hekayaty-v3.vercel.app' : 'http://localhost:3000');

    await supabaseAnon.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${origin}/reset-password`,
    });

    return res.json({
      message: 'إذا كان البريد الإلكتروني مسجلاً لدينا، فستتلقى تعليمات استعادة كلمة المرور عبر بريدك.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر إرسال طلب استعادة كلمة المرور' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/reset-password
// ---------------------------------------------------------------------------
router.post('/reset-password', authPasswordResetLimiter, async (req, res) => {
  try {
    const { newPassword, accessToken } = req.body;

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'يجب ألا تقل كلمة المرور الجديدة عن 8 خانات' });
    }

    const token = accessToken || req.cookies?.['session_token'];
    if (!token) {
      return res.status(401).json({ error: 'جلسة إعادة التعيين غير صالحة أو منتهية، يرجى إعادة الطلب' });
    }

    // Update password with token
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      return res.status(400).json({ error: error.message || 'فشل تحديث كلمة المرور' });
    }

    return res.json({ message: 'تم تعيين كلمة المرور الجديدة بنجاح. يمكنك الآن تسجيل الدخول بها.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء إعادة تعيين كلمة المرور' });
  }
});

// ---------------------------------------------------------------------------
// POST /api/auth/change-password (Authenticated User)
// ---------------------------------------------------------------------------
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'يرجى إدخال كلمة المرور الحالية والجديدة' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'يجب ألا تقل كلمة المرور الجديدة عن 8 خانات' });
    }

    // Verify current password by signing in
    const { error: verifyError } = await supabaseAnon.auth.signInWithPassword({
      email: req.user!.email,
      password: currentPassword,
    });

    if (verifyError) {
      return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
    }

    // Update to new password via admin client
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(req.user!.id, {
      password: newPassword,
    });

    if (updateError) {
      return res.status(400).json({ error: updateError.message || 'فشل تحديث كلمة المرور' });
    }

    return res.json({ message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تغيير كلمة المرور' });
  }
});

// ---------------------------------------------------------------------------
// PUT /api/auth/profile (Update Profile Info)
// ---------------------------------------------------------------------------
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { displayName, bio, avatarUrl } = req.body ?? {};
    const userId = req.user!.id;

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (displayName !== undefined) {
      if (typeof displayName !== 'string') {
        return res.status(400).json({ error: 'صيغة الاسم غير صالحة' });
      }
      const trimmed = displayName.trim();
      if (!trimmed || trimmed.length < 2) {
        return res.status(400).json({ error: 'يجب ألا يقل الاسم المعروض عن حرفين' });
      }
      if (trimmed.length > 60) {
        return res.status(400).json({ error: 'الاسم المعروض طويل جداً (الحد الأقصى 60 حرفاً)' });
      }
      updates.display_name = trimmed;
    }

    if (bio !== undefined) {
      if (bio === null || bio === '') {
        updates.bio = null;
      } else {
        const trimmedBio = String(bio).trim();
        if (trimmedBio.length > 500) {
          return res.status(400).json({ error: 'النبذة التعريفية طويلة جداً (الحد الأقصى 500 حرف)' });
        }
        updates.bio = trimmedBio || null;
      }
    }

    if (avatarUrl !== undefined) {
      if (avatarUrl === null || avatarUrl === '') {
        updates.avatar_url = null;
      } else if (typeof avatarUrl === 'string') {
        const trimmedAvatar = avatarUrl.trim();
        if (!trimmedAvatar) {
          updates.avatar_url = null;
        } else if (
          !trimmedAvatar.startsWith('https://') &&
          !trimmedAvatar.startsWith('http://') &&
          !trimmedAvatar.startsWith('/')
        ) {
          return res.status(400).json({ error: 'رابط الصورة الشخصية غير صالح' });
        } else {
          updates.avatar_url = trimmedAvatar;
        }
      } else {
        return res.status(400).json({ error: 'رابط الصورة الشخصية غير صالح' });
      }
    }

    if (Object.keys(updates).length === 1) {
      return res.status(400).json({ error: 'لم يتم إرسال أي بيانات للتحديث' });
    }

    const { data: updatedProfile, error } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      return res.status(400).json({ error: error.message || 'فشل تحديث الملف الشخصي' });
    }

    // Best-effort sync to Supabase Auth metadata while preserving role
    supabaseAdmin.auth.admin
      .updateUserById(userId, {
        user_metadata: {
          displayName: updatedProfile.display_name,
          avatarUrl: updatedProfile.avatar_url,
          role: updatedProfile.role,
        },
      })
      .catch(() => {});

    return res.json({
      message: 'تم تحديث الملف الشخصي بنجاح',
      user: {
        id: updatedProfile.id,
        email: updatedProfile.email,
        displayName: updatedProfile.display_name,
        role: updatedProfile.role,
        avatarUrl: updatedProfile.avatar_url,
        bio: updatedProfile.bio,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تحديث الملف الشخصي' });
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/auth/account (Deactivate Account)
// ---------------------------------------------------------------------------
router.delete('/account', requireAuth, async (req, res) => {
  try {
    const userId = req.user!.id;

    // Soft delete / deactivate in public.profiles
    await supabaseAdmin
      .from('profiles')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', userId);

    res.clearCookie('session_token');
    return res.json({ message: 'تم تعطيل الحساب بنجاح. نأسف لمغادرتك عوالم حكاياتي.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'خطأ أثناء تعطيل الحساب' });
  }
});

export default router;
