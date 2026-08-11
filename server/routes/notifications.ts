import { Router } from 'express';
import { AuthRequest, authenticateToken } from '../auth';
import { getDb, queryAll, queryOne, runQuery } from '../db';

const router = Router();

// GET /api/notifications
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const db = await getDb();

    let sql = '';
    let params: any[] = [];

    if (user.role === 'OWNER' || user.role === 'ADMIN') {
      sql = `SELECT * FROM notifications WHERE user_id IS NULL OR user_id = ? ORDER BY id DESC LIMIT 50`;
      params = [user.id];
    } else {
      sql = `SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50`;
      params = [user.id];
    }

    const notifications = queryAll(db, sql, params);

    // Pending counts for Owner/Admin
    let pendingCounts = {
      customerTransfers: 0,
      supplierPayments: 0,
      mainDeposits: 0,
      totalPending: 0,
    };

    if (user.role === 'OWNER' || user.role === 'ADMIN') {
      const custRow = queryOne(db, "SELECT COUNT(*) as cnt FROM transactions WHERE status = 'PENDING' AND type = 'CUSTOMER_TRANSFER'");
      const supRow = queryOne(db, "SELECT COUNT(*) as cnt FROM transactions WHERE status = 'PENDING' AND type = 'SUPPLIER_PAYMENT'");
      const depRow = queryOne(db, "SELECT COUNT(*) as cnt FROM transactions WHERE status = 'PENDING' AND type = 'MAIN_DEPOSIT'");

      const cCnt = custRow ? Number(custRow.cnt) : 0;
      const sCnt = supRow ? Number(supRow.cnt) : 0;
      const dCnt = depRow ? Number(depRow.cnt) : 0;

      pendingCounts = {
        customerTransfers: cCnt,
        supplierPayments: sCnt,
        mainDeposits: dCnt,
        totalPending: cCnt + sCnt + dCnt,
      };
    }

    const unreadCount = notifications.filter((n) => n.is_read === 0).length;

    res.json({
      notifications,
      unreadCount,
      pendingCounts,
    });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء جلب الإشعارات' });
  }
});

// POST /api/notifications/mark-read
router.post('/mark-read', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { id } = req.body;
    const user = req.user!;
    const db = await getDb();

    if (id) {
      runQuery(db, 'UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
    } else {
      if (user.role === 'OWNER' || user.role === 'ADMIN') {
        runQuery(db, 'UPDATE notifications SET is_read = 1 WHERE user_id IS NULL OR user_id = ?', [user.id]);
      } else {
        runQuery(db, 'UPDATE notifications SET is_read = 1 WHERE user_id = ?', [user.id]);
      }
    }

    res.json({ message: 'تم تحديث حالة الإشعار إلى مقروء' });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء تحديث الإشعارات' });
  }
});

export default router;
