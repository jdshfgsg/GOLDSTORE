import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { AuthRequest, authenticateToken, generateToken } from '../auth';
import { getDb, queryOne, runQuery } from '../db';
import { logAudit } from '../utils/audit';

const router = Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });
    }

    const db = await getDb();
    const user = queryOne(
      db,
      `SELECT u.*, b.name as branch_name 
       FROM users u 
       LEFT JOIN branches b ON u.branch_id = b.id 
       WHERE LOWER(u.username) = LOWER(?)`,
      [username.trim()]
    );

    if (!user || user.is_active !== 1) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة أو الحساب معطل' });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    const authUser = {
      id: user.id,
      username: user.username,
      role: user.role,
      branch_id: user.branch_id,
      full_name: user.full_name,
      branch_name: user.branch_name,
    };

    const token = generateToken(authUser);

    logAudit(db, user.id, user.username, 'LOGIN', 'user', user.id, 'تسجيل دخول ناجح', req.ip);

    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      token,
      user: authUser,
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'حدث خطأ في الخادم أثناء تسجيل الدخول' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const user = queryOne(
      db,
      `SELECT u.id, u.username, u.full_name, u.role, u.branch_id, u.phone, u.is_active, b.name as branch_name 
       FROM users u 
       LEFT JOIN branches b ON u.branch_id = b.id 
       WHERE u.id = ?`,
      [req.user!.id]
    );

    if (!user || user.is_active !== 1) {
      return res.status(401).json({ error: 'المستخدم غير موجود أو غير نشط' });
    }

    res.json({ user });
  } catch (err: any) {
    res.status(500).json({ error: 'خطأ أثناء جلب بيانات المستخدم' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password || new_password.length < 6) {
      return res.status(400).json({ error: 'يرجى تقديم كلمة المرور الحالية وكلمة مرور جديدة لا تقل عن 6 احرف' });
    }

    const db = await getDb();
    const user = queryOne(db, 'SELECT * FROM users WHERE id = ?', [req.user!.id]);

    if (!user) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }

    const isValid = await bcrypt.compare(current_password, user.password_hash);
    if (!isValid) {
      return res.status(400).json({ error: 'كلمة المرور الحالية غير صحيحة' });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    runQuery(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user!.id]);

    logAudit(db, req.user!.id, req.user!.username, 'CHANGE_PASSWORD', 'user', req.user!.id, 'تغيير كلمة المرور', req.ip);

    res.json({ message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء تغيير كلمة المرور' });
  }
});

export default router;
