import { Router } from 'express';
import { AuthRequest, authenticateToken, getEffectiveBranchId, requireRole, validateBranchAccess } from '../auth';
import { generateRefNumber, getDb, getTreasuryBalance, queryAll, queryOne, runQuery } from '../db';
import { logAudit, notifyAdmins } from '../utils/audit';

const router = Router();

// Helper to compute summary of today's approved movements for a branch
export function computeBranchDaySummary(db: any, branchId: number, dateStr: string) {
  const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);

  if (!branchTreasury) {
    return null;
  }

  const startIso = `${dateStr}T00:00:00.000Z`;
  const endIso = `${dateStr}T23:59:59.999Z`;

  // Fetch previous closing for opening balance or calculate from ledger before startIso
  const lastClosing = queryOne(
    db,
    'SELECT actual_closing_amount FROM daily_closings WHERE branch_id = ? AND date < ? ORDER BY date DESC, id DESC LIMIT 1',
    [branchId, dateStr]
  );

  let openingBalance = 0;
  if (lastClosing) {
    openingBalance = Number(lastClosing.actual_closing_amount);
  } else {
    // Balance before start of today
    const preRow = queryOne(
      db,
      `SELECT COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE -amount END), 0) as bal 
       FROM ledger_entries 
       WHERE treasury_id = ? AND created_at < ?`,
      [branchTreasury.id, startIso]
    );
    openingBalance = preRow ? Number(preRow.bal) : 0;
  }

  // Approved Customer Electronic Transfers
  const custRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'CUSTOMER_TRANSFER' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Approved Expenses
  const expRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'EXPENSE' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Approved Supplier Payments
  const supRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'SUPPLIER_PAYMENT' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Salary Withdrawals
  const salRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'SALARY_WITHDRAWAL' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Approved Deposits to Main
  const depRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'MAIN_DEPOSIT' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Approved Incoming Money
  const incRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'INCOMING_MONEY' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Funds received from Main Treasury
  const mainFundRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'MAIN_FUND_BRANCH' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  // Funds withdrawn by Main Treasury
  const mainWithRow = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) as total FROM transactions 
     WHERE branch_id = ? AND type = 'BRANCH_WITHDRAW_MAIN' AND status = 'APPROVED' AND created_at >= ? AND created_at <= ?`,
    [branchId, startIso, endIso]
  );

  const electronicTransfers = custRow ? Number(custRow.total) : 0;
  const expenses = expRow ? Number(expRow.total) : 0;
  const supplierPayments = supRow ? Number(supRow.total) : 0;
  const salaryWithdrawals = salRow ? Number(salRow.total) : 0;
  const depositsToMain = depRow ? Number(depRow.total) : 0;
  const incomingMoney = incRow ? Number(incRow.total) : 0;
  const mainFunded = mainFundRow ? Number(mainFundRow.total) : 0;
  const mainWithdrawn = mainWithRow ? Number(mainWithRow.total) : 0;

  const currentBranchTreasuryBalance = getTreasuryBalance(db, branchTreasury.id);

  return {
    branch_id: branchId,
    date: dateStr,
    opening_balance: openingBalance,
    electronic_transfers_total: electronicTransfers,
    expenses_total: expenses,
    supplier_payments_total: supplierPayments,
    salary_withdrawals_total: salaryWithdrawals,
    deposits_total: depositsToMain,
    incoming_money_total: incomingMoney,
    main_funded_total: mainFunded,
    main_withdrawn_total: mainWithdrawn,
    current_treasury_balance: currentBranchTreasuryBalance,
  };
}

// GET /api/closings/calculate-preview (Preview closing figures before submit)
router.get('/calculate-preview', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    const summary = computeBranchDaySummary(db, branchId, dateStr);

    if (!summary) {
      return res.status(404).json({ error: 'لم يتم العثور على بيانات الفرع' });
    }

    res.json({ preview: summary });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء احتساب معانية التقفيل' });
  }
});

// POST /api/closings (Submit Daily/Shift Closing)
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { cash_drawer_total, note } = req.body;
    const numCash = Number(cash_drawer_total);
    const user = req.user!;

    if (isNaN(numCash) || numCash < 0) {
      return res.status(400).json({ error: 'يرجى إدخال إجمالي درج الكاش بشكل صحيح' });
    }

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    const dateStr = (req.body.date as string) || new Date().toISOString().split('T')[0];

    // Compute metrics
    const summary = computeBranchDaySummary(db, branchId, dateStr);
    if (!summary) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    // Expected cash in drawer = Opening cash balance + Cash sales/non-electronic additions - Expenses - Supplier payments - Salary withdrawals - Deposits to main
    // Non-cash electronic transfers are tracked separately in electronic_transfers_total
    const expectedCashDrawer =
      summary.opening_balance +
      summary.incoming_money_total +
      summary.main_funded_total -
      summary.expenses_total -
      summary.supplier_payments_total -
      summary.salary_withdrawals_total -
      summary.deposits_total -
      summary.main_withdrawn_total;

    const diff = numCash - expectedCashDrawer;
    let diffType: 'BALANCED' | 'SHORTAGE' | 'SURPLUS' = 'BALANCED';
    if (diff < -0.01) diffType = 'SHORTAGE';
    if (diff > 0.01) diffType = 'SURPLUS';

    const totalMoneyIn = numCash + summary.electronic_transfers_total + summary.incoming_money_total + summary.main_funded_total;
    const totalMoneyOut = summary.expenses_total + summary.supplier_payments_total + summary.salary_withdrawals_total + summary.deposits_total + summary.main_withdrawn_total;

    const actualClosingAmount = numCash + summary.electronic_transfers_total;

    const now = new Date().toISOString();
    const refNum = generateRefNumber('CLS');

    const result = runQuery(
      db,
      `INSERT INTO daily_closings (
        reference_number, branch_id, employee_id, date, opening_balance, cash_drawer_total,
        electronic_transfers_total, expenses_total, supplier_payments_total, salary_withdrawals_total,
        deposits_total, money_in_total, money_out_total, expected_balance, actual_closing_amount,
        difference, difference_type, note, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?)`,
      [
        refNum,
        branchId,
        user.id,
        dateStr,
        summary.opening_balance,
        numCash,
        summary.electronic_transfers_total,
        summary.expenses_total,
        summary.supplier_payments_total,
        summary.salary_withdrawals_total,
        summary.deposits_total,
        totalMoneyIn,
        totalMoneyOut,
        expectedCashDrawer,
        actualClosingAmount,
        diff,
        diffType,
        note || null,
        now,
      ]
    );

    const closingId = result.lastInsertRowid;

    notifyAdmins(
      db,
      'تم إرسال تقفيلة يومية جديدة للمراجعة',
      `تم إرسال تقفيلة يومية لفرع (${summary.branch_id}) بتاريخ ${dateStr} بواسطة ${user.full_name}`,
      'CLOSING',
      'daily_closing',
      closingId
    );

    logAudit(
      db,
      user.id,
      user.username,
      'SUBMIT_DAILY_CLOSING',
      'daily_closing',
      closingId,
      `إرسال التقفيلة اليومية. مرجع: ${refNum}. الفرق: ${diff} ج.م (${diffType})`,
      req.ip
    );

    res.json({
      message: 'تم حفظ وتقفيل اليوم بنجاح وإرسال التقرير للمراجعة',
      reference_number: refNum,
      closing: {
        id: closingId,
        reference_number: refNum,
        date: dateStr,
        opening_balance: summary.opening_balance,
        cash_drawer_total: numCash,
        electronic_transfers_total: summary.electronic_transfers_total,
        expenses_total: summary.expenses_total,
        supplier_payments_total: summary.supplier_payments_total,
        salary_withdrawals_total: summary.salary_withdrawals_total,
        deposits_total: summary.deposits_total,
        difference: diff,
        difference_type: diffType,
        status: 'SUBMITTED',
      },
    });
  } catch (err) {
    console.error('Error submitting daily closing:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إجراء التقفيلة اليومية' });
  }
});

// GET /api/closings (List Closings)
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const { branch_id, start_date, end_date } = req.query;

    const db = await getDb();
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (user.role === 'EMPLOYEE') {
      whereClause += ' AND c.branch_id = ?';
      params.push(user.branch_id);
    } else if (branch_id) {
      whereClause += ' AND c.branch_id = ?';
      params.push(Number(branch_id));
    }

    if (start_date) {
      whereClause += ' AND c.date >= ?';
      params.push(String(start_date));
    }

    if (end_date) {
      whereClause += ' AND c.date <= ?';
      params.push(String(end_date));
    }

    const sql = `
      SELECT c.*, b.name as branch_name, u.full_name as employee_name, rev.full_name as reviewer_name
      FROM daily_closings c
      LEFT JOIN branches b ON c.branch_id = b.id
      LEFT JOIN users u ON c.employee_id = u.id
      LEFT JOIN users rev ON c.reviewed_by = rev.id
      ${whereClause}
      ORDER BY c.date DESC, c.id DESC
    `;

    const closings = queryAll(db, sql, params);

    res.json({ closings });
  } catch (err) {
    console.error('Error listing closings:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء جلب سجل التقفيلات' });
  }
});

// POST /api/closings/:id/review (Owner / Admin Review Closing)
router.post('/:id/review', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const closingId = Number(req.params.id);
    const { review_note } = req.body;

    const db = await getDb();
    const closing = queryOne(db, 'SELECT * FROM daily_closings WHERE id = ?', [closingId]);

    if (!closing) {
      return res.status(404).json({ error: 'التقفيلة غير موجودة' });
    }

    const now = new Date().toISOString();

    runQuery(
      db,
      `UPDATE daily_closings 
       SET status = 'REVIEWED', review_note = ?, reviewed_by = ?, reviewed_at = ?
       WHERE id = ?`,
      [review_note || 'تمت المراجعة والاعتماد بواسطة الإدارة', req.user!.id, now, closingId]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'REVIEW_DAILY_CLOSING',
      'daily_closing',
      closingId,
      `مراجعة تقفيلة الفرع رقم ${closing.reference_number}`,
      req.ip
    );

    res.json({ message: 'تمت مراجعة واعتماد التقفيلة اليومية بنجاح' });
  } catch (err) {
    console.error('Error reviewing closing:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء اعتماد التقفيلة اليومية' });
  }
});

export default router;
