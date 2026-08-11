import { Router } from 'express';
import { AuthRequest, authenticateToken, getEffectiveBranchId, requireRole, validateBranchAccess } from '../auth';
import { getDb, queryAll, queryOne, runQuery } from '../db';
import { logAudit } from '../utils/audit';

const router = Router();

// POST /api/attendance/check-in
router.post('/check-in', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { lat, lng, location_name, notes } = req.body;
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    const dateStr = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();

    // Check if already checked in today without checking out
    const existing = queryOne(
      db,
      'SELECT * FROM attendance WHERE employee_id = ? AND date = ? AND check_out_time IS NULL',
      [user.id, dateStr]
    );

    if (existing) {
      return res.status(400).json({ error: 'لقد قمت بتسجيل الحضور بالفعل لهذا اليوم' });
    }

    const hasCoords = lat !== undefined && lat !== null && lng !== undefined && lng !== null;
    const locationStr = hasCoords ? (location_name || `${lat}, ${lng}`) : 'Location unavailable';

    const result = runQuery(
      db,
      `INSERT INTO attendance (
        employee_id, branch_id, date, check_in_time, check_in_lat, check_in_lng,
        check_in_location_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        branchId,
        dateStr,
        nowIso,
        hasCoords ? Number(lat) : null,
        hasCoords ? Number(lng) : null,
        locationStr,
        notes || null,
        nowIso,
      ]
    );

    logAudit(
      db,
      user.id,
      user.username,
      'CHECK_IN',
      'attendance',
      result.lastInsertRowid,
      `تسجيل حضور الموظف ${user.full_name}. الموقع: ${locationStr}`,
      req.ip
    );

    res.json({
      message: 'تم تسجيل الحضور بنجاح',
      check_in_time: nowIso,
      location: locationStr,
    });
  } catch (err) {
    console.error('Error in check-in:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تسجيل الحضور' });
  }
});

// POST /api/attendance/check-out
router.post('/check-out', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { lat, lng, location_name, notes } = req.body;
    const user = req.user!;

    const dateStr = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();

    const db = await getDb();

    // Find active attendance record
    const activeRec = queryOne(
      db,
      'SELECT * FROM attendance WHERE employee_id = ? AND date = ? AND check_out_time IS NULL ORDER BY id DESC LIMIT 1',
      [user.id, dateStr]
    );

    if (!activeRec) {
      return res.status(400).json({ error: 'لم تقم بتسجيل الحضور أولاً أو قمت بتسجيل الانصراف بالفعل' });
    }

    const hasCoords = lat !== undefined && lat !== null && lng !== undefined && lng !== null;
    const locationStr = hasCoords ? (location_name || `${lat}, ${lng}`) : 'Location unavailable';

    runQuery(
      db,
      `UPDATE attendance 
       SET check_out_time = ?, check_out_lat = ?, check_out_lng = ?, check_out_location_name = ?,
           notes = COALESCE(notes, '') || ?
       WHERE id = ?`,
      [
        nowIso,
        hasCoords ? Number(lat) : null,
        hasCoords ? Number(lng) : null,
        locationStr,
        notes ? ` | الانصراف: ${notes}` : '',
        activeRec.id,
      ]
    );

    logAudit(
      db,
      user.id,
      user.username,
      'CHECK_OUT',
      'attendance',
      activeRec.id,
      `تسجيل انصراف الموظف ${user.full_name}. الموقع: ${locationStr}`,
      req.ip
    );

    res.json({
      message: 'تم تسجيل الانصراف بنجاح',
      check_out_time: nowIso,
      location: locationStr,
    });
  } catch (err) {
    console.error('Error in check-out:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تسجيل الانصراف' });
  }
});

// GET /api/attendance (List attendance logs)
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const { branch_id, employee_id, start_date, end_date } = req.query;

    const db = await getDb();
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (user.role === 'EMPLOYEE') {
      whereClause += ' AND a.employee_id = ?';
      params.push(user.id);
    } else {
      if (employee_id) {
        whereClause += ' AND a.employee_id = ?';
        params.push(Number(employee_id));
      }
      if (branch_id) {
        whereClause += ' AND a.branch_id = ?';
        params.push(Number(branch_id));
      }
    }

    if (start_date) {
      whereClause += ' AND a.date >= ?';
      params.push(String(start_date));
    }

    if (end_date) {
      whereClause += ' AND a.date <= ?';
      params.push(String(end_date));
    }

    const sql = `
      SELECT a.*, u.full_name as employee_name, u.username, b.name as branch_name, corr.full_name as corrector_name
      FROM attendance a
      LEFT JOIN users u ON a.employee_id = u.id
      LEFT JOIN branches b ON a.branch_id = b.id
      LEFT JOIN users corr ON a.corrected_by = corr.id
      ${whereClause}
      ORDER BY a.date DESC, a.id DESC
    `;

    const records = queryAll(db, sql, params);

    res.json({ attendance: records });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء جلب سجلات الحضور' });
  }
});

// POST /api/attendance/correct (Admin correction)
router.post('/correct', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { attendance_id, check_in_time, check_out_time, reason } = req.body;

    if (!attendance_id || !reason) {
      return res.status(400).json({ error: 'يرجى تقديم سجل الحضور وسبب التعديل' });
    }

    const db = await getDb();
    const rec = queryOne(db, 'SELECT * FROM attendance WHERE id = ?', [attendance_id]);

    if (!rec) {
      return res.status(404).json({ error: 'سجل الحضور غير موجود' });
    }

    runQuery(
      db,
      `UPDATE attendance 
       SET check_in_time = ?, check_out_time = ?, notes = COALESCE(notes, '') || ?, corrected_by = ?
       WHERE id = ?`,
      [
        check_in_time || rec.check_in_time,
        check_out_time || rec.check_out_time,
        ` | تعديل إداري: ${reason}`,
        req.user!.id,
        attendance_id,
      ]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'CORRECT_ATTENDANCE',
      'attendance',
      attendance_id,
      `تعديل سجل حضور الموظف رقم ${rec.employee_id}. السبب: ${reason}`,
      req.ip
    );

    res.json({ message: 'تم تعديل سجل الحضور بنجاح' });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء تعديل سجل الحضور' });
  }
});

export default router;
