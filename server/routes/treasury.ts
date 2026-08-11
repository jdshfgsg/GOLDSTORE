import { Router } from 'express';
import { AuthRequest, authenticateToken, requireRole, validateBranchAccess } from '../auth';
import { generateRefNumber, getDb, getTreasuryBalance, queryAll, queryOne, runQuery } from '../db';
import { logAudit } from '../utils/audit';

const router = Router();

// GET /api/treasury/balances
// Owner & Admin see Main Treasury + All Branch Treasuries.
// Employees see ONLY their own assigned branch treasury balance.
router.get('/balances', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const user = req.user!;

    if (user.role === 'OWNER' || user.role === 'ADMIN') {
      const mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
      const mainBalance = mainTreasury ? getTreasuryBalance(db, mainTreasury.id) : 0;

      const branchTreasuries = queryAll(
        db,
        `SELECT t.*, b.name as branch_name, b.code as branch_code 
         FROM treasuries t 
         JOIN branches b ON t.branch_id = b.id 
         WHERE t.type = 'BRANCH' 
         ORDER BY b.id ASC`
      );

      const branchBalances = branchTreasuries.map((t) => ({
        id: t.id,
        name: t.name,
        branch_id: t.branch_id,
        branch_name: t.branch_name,
        branch_code: t.branch_code,
        balance: getTreasuryBalance(db, t.id),
      }));

      const totalBranchBalance = branchBalances.reduce((sum, b) => sum + b.balance, 0);

      return res.json({
        mainTreasury: mainTreasury
          ? {
              id: mainTreasury.id,
              name: mainTreasury.name,
              balance: mainBalance,
            }
          : null,
        branchTreasuries: branchBalances,
        totalBranchBalance,
        grandTotal: mainBalance + totalBranchBalance,
      });
    } else {
      // Employee: strictly assigned branch treasury balance ONLY
      if (!user.branch_id) {
        return res.status(400).json({ error: 'الموظف غير مرتبط بأي فرع' });
      }

      const branchTreasury = queryOne(
        db,
        `SELECT t.*, b.name as branch_name 
         FROM treasuries t 
         JOIN branches b ON t.branch_id = b.id 
         WHERE t.branch_id = ? AND t.type = 'BRANCH'`,
        [user.branch_id]
      );

      if (!branchTreasury) {
        return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
      }

      const balance = getTreasuryBalance(db, branchTreasury.id);

      return res.json({
        myBranchTreasury: {
          id: branchTreasury.id,
          name: branchTreasury.name,
          branch_id: branchTreasury.branch_id,
          branch_name: branchTreasury.branch_name,
          balance,
        },
      });
    }
  } catch (err) {
    console.error('Error fetching treasury balances:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء جلب أرصدة الخزائن' });
  }
});

// POST /api/treasury/main/manual (Owner / Admin: Add or Withdraw money to/from Main Treasury)
router.post('/main/manual', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { action_type, amount, reason } = req.body; // action_type: 'ADD' | 'WITHDRAW'
    const numAmount = Number(amount);

    if (!numAmount || numAmount <= 0 || !reason || !reason.trim()) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح وسبب العملية' });
    }

    if (action_type !== 'ADD' && action_type !== 'WITHDRAW') {
      return res.status(400).json({ error: 'نوع العملية غير صحيح (إضافة أو سحب)' });
    }

    const db = await getDb();
    const mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
    if (!mainTreasury) {
      return res.status(404).json({ error: 'الخزينة الرئيسية غير موجودة' });
    }

    const currentBalance = getTreasuryBalance(db, mainTreasury.id);
    if (action_type === 'WITHDRAW' && currentBalance < numAmount && req.user!.role !== 'OWNER') {
      // Allow Owner always, check balance for Admin
      return res.status(400).json({ error: `الرصيد غير كافٍ بالخزينة الرئيسية. الرصيد الحالي: ${currentBalance} ج.م` });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');
    const trxType = action_type === 'ADD' ? 'MAIN_MANUAL_ADD' : 'MAIN_MANUAL_WITHDRAW';

    // Insert transaction
    const trxRes = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, destination_treasury_id, source_treasury_id, 
        status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?, ?)`,
      [
        refNum,
        trxType,
        numAmount,
        action_type === 'ADD' ? mainTreasury.id : null,
        action_type === 'WITHDRAW' ? mainTreasury.id : null,
        reason.trim(),
        now,
        req.user!.id,
        now,
        req.user!.id,
      ]
    );

    // Ledger entry: DEBIT increases balance (+), CREDIT decreases balance (-)
    const entryType = action_type === 'ADD' ? 'DEBIT' : 'CREDIT';
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [trxRes.lastInsertRowid, mainTreasury.id, entryType, numAmount, now]
    );

    const newBalance = getTreasuryBalance(db, mainTreasury.id);

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      trxType,
      'treasury',
      mainTreasury.id,
      `${action_type === 'ADD' ? 'إضافة' : 'سحب'} مبلغ ${numAmount} ج.م. السبب: ${reason}`,
      req.ip
    );

    res.json({
      message: `تمت ${action_type === 'ADD' ? 'إضافة' : 'سحب'} المبلغ بنجاح`,
      reference_number: refNum,
      new_balance: newBalance,
    });
  } catch (err) {
    console.error('Error in main treasury manual operation:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إجراء عملية الخزينة الرئيسية' });
  }
});

// POST /api/treasury/branch/fund (Owner / Admin: Main Treasury -> Branch Treasury)
router.post('/branch/fund', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { branch_id, amount, note } = req.body;
    const numAmount = Number(amount);

    if (!branch_id || !numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى اختيار الفرع وإدخال مبلغ صحيح' });
    }

    const db = await getDb();
    const mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
    const branchTreasury = queryOne(db, 'SELECT * FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branch_id]);

    if (!mainTreasury || !branchTreasury) {
      return res.status(404).json({ error: 'الخزينة الرئيسية أو خزينة الفرع غير موجودة' });
    }

    const mainBalance = getTreasuryBalance(db, mainTreasury.id);
    if (mainBalance < numAmount && req.user!.role !== 'OWNER') {
      return res.status(400).json({ error: `رصيد الخزينة الرئيسية غير كافٍ. المتاح: ${mainBalance} ج.م` });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    // Atomic double-entry transaction
    const trxRes = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, destination_treasury_id,
        status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'MAIN_FUND_BRANCH', ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?, ?)`,
      [refNum, numAmount, branch_id, mainTreasury.id, branchTreasury.id, note || 'تمويل فرع من الخزينة الرئيسية', now, req.user!.id, now, req.user!.id]
    );

    // Ledger Entries:
    // 1) Main Treasury CREDIT (decreases main balance -numAmount)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'CREDIT', ?, ?)`,
      [trxRes.lastInsertRowid, mainTreasury.id, numAmount, now]
    );

    // 2) Branch Treasury DEBIT (increases branch balance +numAmount)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'DEBIT', ?, ?)`,
      [trxRes.lastInsertRowid, branchTreasury.id, numAmount, now]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'MAIN_FUND_BRANCH',
      'branch',
      branch_id,
      `تمويل فرع بمبلغ ${numAmount} ج.م من الخزينة الرئيسية. الرقم المرجعي: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم تمويل الفرع من الخزينة الرئيسية بنجاح',
      reference_number: refNum,
      main_balance: getTreasuryBalance(db, mainTreasury.id),
      branch_balance: getTreasuryBalance(db, branchTreasury.id),
    });
  } catch (err) {
    console.error('Error funding branch:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تمويل الفرع' });
  }
});

// POST /api/treasury/branch/withdraw (Owner / Admin: Branch Treasury -> Main Treasury)
router.post('/branch/withdraw', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { branch_id, amount, note } = req.body;
    const numAmount = Number(amount);

    if (!branch_id || !numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى اختيار الفرع وإدخال مبلغ صحيح' });
    }

    const db = await getDb();
    const mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
    const branchTreasury = queryOne(db, 'SELECT * FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branch_id]);

    if (!mainTreasury || !branchTreasury) {
      return res.status(404).json({ error: 'الخزينة غير موجودة' });
    }

    const branchBalance = getTreasuryBalance(db, branchTreasury.id);
    if (branchBalance < numAmount && req.user!.role !== 'OWNER') {
      return res.status(400).json({ error: `رصيد خزينة الفرع غير كافٍ. المتاح: ${branchBalance} ج.م` });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const trxRes = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, destination_treasury_id,
        status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'BRANCH_WITHDRAW_MAIN', ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?, ?)`,
      [refNum, numAmount, branch_id, branchTreasury.id, mainTreasury.id, note || 'سحب من الفرع إلى الخزينة الرئيسية', now, req.user!.id, now, req.user!.id]
    );

    // Branch Treasury CREDIT (-numAmount)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'CREDIT', ?, ?)`,
      [trxRes.lastInsertRowid, branchTreasury.id, numAmount, now]
    );

    // Main Treasury DEBIT (+numAmount)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'DEBIT', ?, ?)`,
      [trxRes.lastInsertRowid, mainTreasury.id, numAmount, now]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'BRANCH_WITHDRAW_MAIN',
      'branch',
      branch_id,
      `سحب مبلغ ${numAmount} ج.م من الفرع إلى الخزينة الرئيسية. مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم سحب المبلغ من الفرع إلى الخزينة الرئيسية بنجاح',
      reference_number: refNum,
      main_balance: getTreasuryBalance(db, mainTreasury.id),
      branch_balance: getTreasuryBalance(db, branchTreasury.id),
    });
  } catch (err) {
    console.error('Error withdrawing from branch:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء سحب الأموال من الفرع' });
  }
});

export default router;
