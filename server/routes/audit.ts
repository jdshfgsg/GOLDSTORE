import { Router } from 'express';
import { AuthRequest, authenticateToken, requireRole } from '../auth';
import { getDb, queryAll, queryOne } from '../db';

const router = Router();

// GET /api/audit-logs
router.get('/', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { action, entity, user_id, search, limit = 100 } = req.query;
    const db = await getDb();

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (action) {
      whereClause += ' AND action = ?';
      params.push(String(action));
    }

    if (entity) {
      whereClause += ' AND entity = ?';
      params.push(String(entity));
    }

    if (user_id) {
      whereClause += ' AND user_id = ?';
      params.push(Number(user_id));
    }

    if (search && String(search).trim()) {
      const q = `%${String(search).trim().toLowerCase()}%`;
      whereClause += ' AND (LOWER(action) LIKE ? OR LOWER(username) LIKE ? OR LOWER(details) LIKE ? OR LOWER(entity) LIKE ?)';
      params.push(q, q, q, q);
    }

    const limitNum = Math.min(200, Math.max(1, Number(limit)));

    const sql = `
      SELECT * FROM audit_logs 
      ${whereClause} 
      ORDER BY id DESC 
      LIMIT ${limitNum}
    `;

    const logs = queryAll(db, sql, params);

    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء جلب سجلات التدقيق' });
  }
});

export default router;
