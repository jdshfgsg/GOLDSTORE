import { Router } from 'express';
import { AuthRequest, authenticateToken, getEffectiveBranchId, requireRole, validateBranchAccess } from '../auth';
import { generateRefNumber, getDb, getTreasuryBalance, queryAll, queryOne, runQuery } from '../db';
import { logAudit, notifyAdmins, notifyUser } from '../utils/audit';

const router = Router();

// 1. POST /api/transactions/customer-transfer (تحويل عميل)
router.post('/customer-transfer', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amount, proof_attachment_id, notes } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ تحويل صحيح' });
    }

    if (!proof_attachment_id) {
      return res.status(400).json({ error: 'يجب رفع صورة إثبات التحويل الإلكتروني' });
    }

    const branch = queryOne(db, 'SELECT name FROM branches WHERE id = ?', [branchId]);
    const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);

    if (!branchTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const result = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, destination_treasury_id, employee_id,
        status, notes, proof_attachment_id, created_at, created_by
      ) VALUES (?, 'CUSTOMER_TRANSFER', ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?)`,
      [refNum, numAmount, branchId, branchTreasury.id, user.id, notes || null, proof_attachment_id, now, user.id]
    );

    const trxId = result.lastInsertRowid;

    // Notify Admins & Owner
    notifyAdmins(
      db,
      'تحويل عميل جديد يحتاج مراجعة',
      `قام الموظف ${user.full_name} في فرع ${branch?.name || ''} بتحويل عميل بقيمة ${numAmount} ج.م (مرجع: ${refNum})`,
      'PENDING_APPROVAL',
      'transaction',
      trxId
    );

    logAudit(
      db,
      user.id,
      user.username,
      'SUBMIT_CUSTOMER_TRANSFER',
      'transaction',
      trxId,
      `تقديم تحويل عميل بقيمة ${numAmount} ج.م في فرع ${branch?.name}. مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم تقديم التحويل الإلكتروني بنجاح وهو قيد المراجعة من الإدارة',
      reference_number: refNum,
      transaction_id: trxId,
      status: 'PENDING',
    });
  } catch (err) {
    console.error('Error submitting customer transfer:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تقديم التحويل الإلكتروني' });
  }
});

// 2. POST /api/transactions/expense (مصروف)
router.post('/expense', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amount, category, description, proof_attachment_id } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ مصروف صحيح' });
    }

    if (!category || !category.trim()) {
      return res.status(400).json({ error: 'يرجى اختيار تصنيف المصروف' });
    }

    if (!proof_attachment_id) {
      return res.status(400).json({ error: 'يجب رفع صورة إثبات المصروف' });
    }

    const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);
    if (!branchTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    const branchBalance = getTreasuryBalance(db, branchTreasury.id);
    if (branchBalance < numAmount && user.role !== 'OWNER') {
      return res.status(400).json({ error: `رصيد خزينة الفرع غير كافٍ. المتاح: ${branchBalance} ج.م` });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const result = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, employee_id,
        expense_category, notes, proof_attachment_id, status, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'EXPENSE', ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)`,
      [
        refNum,
        numAmount,
        branchId,
        branchTreasury.id,
        user.id,
        category.trim(),
        description || null,
        proof_attachment_id,
        now,
        user.id,
        now,
        user.id,
      ]
    );

    const trxId = result.lastInsertRowid;

    // Deduct immediately from Branch Treasury (CREDIT)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'CREDIT', ?, ?)`,
      [trxId, branchTreasury.id, numAmount, now]
    );

    logAudit(
      db,
      user.id,
      user.username,
      'CREATE_EXPENSE',
      'transaction',
      trxId,
      `إضافة مصروف بقيمة ${numAmount} ج.م تصنيف ${category}. مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم إضافة المصروف وخصمه من خزينة الفرع بنجاح',
      reference_number: refNum,
      branch_balance: getTreasuryBalance(db, branchTreasury.id),
    });
  } catch (err) {
    console.error('Error submitting expense:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تسجيل المصروف' });
  }
});

// 3. POST /api/transactions/supplier-payment (دفع مورد)
router.post('/supplier-payment', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { supplier_name, amount, notes, proof_attachment_id } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    if (!supplier_name || !supplier_name.trim()) {
      return res.status(400).json({ error: 'يرجى إدخال اسم المورد' });
    }

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح' });
    }

    if (!proof_attachment_id) {
      return res.status(400).json({ error: 'يجب رفع صورة إثبات دفعة المورد' });
    }

    const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);
    if (!branchTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const result = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, employee_id,
        supplier_name, notes, proof_attachment_id, status, created_at, created_by
      ) VALUES (?, 'SUPPLIER_PAYMENT', ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      [refNum, numAmount, branchId, branchTreasury.id, user.id, supplier_name.trim(), notes || null, proof_attachment_id, now, user.id]
    );

    const trxId = result.lastInsertRowid;

    notifyAdmins(
      db,
      'دفعة مورد جديدة تحتاج مراجعة',
      `تقديم دفعة للمورد (${supplier_name}) بقيمة ${numAmount} ج.م بواسطة ${user.full_name}`,
      'PENDING_APPROVAL',
      'transaction',
      trxId
    );

    logAudit(
      db,
      user.id,
      user.username,
      'SUBMIT_SUPPLIER_PAYMENT',
      'transaction',
      trxId,
      `تقديم دفعة مورد (${supplier_name}) بمبلغ ${numAmount} ج.م. مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم إرسال طلب دفعة المورد للإدارة للمراجعة والموافقة',
      reference_number: refNum,
      status: 'PENDING',
    });
  } catch (err) {
    console.error('Error submitting supplier payment:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تقديم دفعة المورد' });
  }
});

// 4. POST /api/transactions/incoming-money (استلام أموال)
router.post('/incoming-money', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { source_name, amount, notes, proof_attachment_id } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    if (!source_name || !source_name.trim()) {
      return res.status(400).json({ error: 'يرجى إدخال الجهة/الشخص المورد للمبلغ' });
    }

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ استلام صحيح' });
    }

    const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);
    if (!branchTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const result = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, destination_treasury_id, employee_id,
        source_name, notes, proof_attachment_id, status, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'INCOMING_MONEY', ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)`,
      [
        refNum,
        numAmount,
        branchId,
        branchTreasury.id,
        user.id,
        source_name.trim(),
        notes || null,
        proof_attachment_id || null,
        now,
        user.id,
        now,
        user.id,
      ]
    );

    const trxId = result.lastInsertRowid;

    // Ledger Entry DEBIT (+numAmount into Branch Treasury)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'DEBIT', ?, ?)`,
      [trxId, branchTreasury.id, numAmount, now]
    );

    logAudit(
      db,
      user.id,
      user.username,
      'CREATE_INCOMING_MONEY',
      'transaction',
      trxId,
      `استلام أموال بقيمة ${numAmount} ج.م من (${source_name}). مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم إضافة المبلغ المستلم إلى خزينة الفرع بنجاح',
      reference_number: refNum,
      branch_balance: getTreasuryBalance(db, branchTreasury.id),
    });
  } catch (err) {
    console.error('Error recording incoming money:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تسجيل استلام الأموال' });
  }
});

// 5. POST /api/transactions/main-deposit (توريد للخزينة الرئيسية)
router.post('/main-deposit', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amount, notes, proof_attachment_id } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    const db = await getDb();
    const branchId = getEffectiveBranchId(req, db);

    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ التوريد الصحيح' });
    }

    if (!proof_attachment_id) {
      return res.status(400).json({ error: 'يجب رفع صورة إثبات التوريد للخزينة الرئيسية' });
    }

    const branchTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);
    const mainTreasury = queryOne(db, 'SELECT id FROM treasuries WHERE type = "MAIN"');

    if (!branchTreasury || !mainTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع أو الخزينة الرئيسية غير موجودة' });
    }

    const branchBalance = getTreasuryBalance(db, branchTreasury.id);
    if (branchBalance < numAmount && user.role !== 'OWNER') {
      return res.status(400).json({ error: `رصيد خزينة الفرع المتاح (${branchBalance} ج.م) غير كافٍ للتوريد المطلوب` });
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('TRX');

    const result = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, destination_treasury_id, employee_id,
        notes, proof_attachment_id, status, created_at, created_by
      ) VALUES (?, 'MAIN_DEPOSIT', ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
      [refNum, numAmount, branchId, branchTreasury.id, mainTreasury.id, user.id, notes || null, proof_attachment_id, now, user.id]
    );

    const trxId = result.lastInsertRowid;

    notifyAdmins(
      db,
      'طلب توريد للخزينة الرئيسية يحتاج مراجعة',
      `طلب توريد للخزينة الرئيسية بقيمة ${numAmount} ج.م من الموظف ${user.full_name}`,
      'PENDING_APPROVAL',
      'transaction',
      trxId
    );

    logAudit(
      db,
      user.id,
      user.username,
      'SUBMIT_MAIN_DEPOSIT',
      'transaction',
      trxId,
      `طلب توريد للخزينة الرئيسية بمبلغ ${numAmount} ج.م. مرجع: ${refNum}`,
      req.ip
    );

    res.json({
      message: 'تم إرسال طلب التوريد للخزينة الرئيسية للإدارة للمراجعة',
      reference_number: refNum,
      status: 'PENDING',
    });
  } catch (err) {
    console.error('Error submitting main deposit:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تقديم طلب التوريد' });
  }
});

// 6. GET /api/transactions/pending (Pending Approval Center)
router.get('/pending', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const pendingList = queryAll(
      db,
      `SELECT t.*, b.name as branch_name, u.full_name as employee_name, a.filename as proof_filename, a.original_name as proof_original_name
       FROM transactions t
       LEFT JOIN branches b ON t.branch_id = b.id
       LEFT JOIN users u ON t.employee_id = u.id
       LEFT JOIN attachments a ON t.proof_attachment_id = a.id
       WHERE t.status = 'PENDING'
       ORDER BY t.id DESC`
    );

    const formattedList = pendingList.map((t) => ({
      ...t,
      proof_url: t.proof_filename ? `/api/uploads/${t.proof_filename}` : null,
    }));

    res.json({ pendingTransactions: formattedList, count: formattedList.length });
  } catch (err) {
    console.error('Error fetching pending transactions:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء جلب المعاملات المعلقة' });
  }
});

// 7. POST /api/transactions/:id/approve (Owner / Admin Approve)
router.post('/:id/approve', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const trxId = Number(req.params.id);
    const db = await getDb();

    const trx = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [trxId]);
    if (!trx) {
      return res.status(404).json({ error: 'المعاملة غير موجودة' });
    }

    if (trx.status !== 'PENDING') {
      return res.status(400).json({ error: 'هذه العملية تمت مراجعتها أو معالجتها بالفعل' });
    }

    const now = new Date().toISOString();

    // Perform exact ledger updates based on transaction type
    if (trx.type === 'CUSTOMER_TRANSFER') {
      // +Amount to Branch Treasury
      runQuery(
        db,
        `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
         VALUES (?, ?, 'DEBIT', ?, ?)`,
        [trxId, trx.destination_treasury_id, trx.amount, now]
      );
    } else if (trx.type === 'SUPPLIER_PAYMENT') {
      // Check branch balance before deduction
      const branchBalance = getTreasuryBalance(db, trx.source_treasury_id);
      if (branchBalance < trx.amount && req.user!.role !== 'OWNER') {
        return res.status(400).json({ error: `رصيد خزينة الفرعغير كافٍ للموافقة على دفعة المورد. المتاح: ${branchBalance} ج.م` });
      }
      // -Amount from Branch Treasury
      runQuery(
        db,
        `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
         VALUES (?, ?, 'CREDIT', ?, ?)`,
        [trxId, trx.source_treasury_id, trx.amount, now]
      );
    } else if (trx.type === 'MAIN_DEPOSIT') {
      // Check branch balance before deposit
      const branchBalance = getTreasuryBalance(db, trx.source_treasury_id);
      if (branchBalance < trx.amount && req.user!.role !== 'OWNER') {
        return res.status(400).json({ error: `رصيد خزينة الفرع غير كافٍ لإتمام التوريد. المتاح: ${branchBalance} ج.م` });
      }
      // Branch Treasury CREDIT (-Amount)
      runQuery(
        db,
        `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
         VALUES (?, ?, 'CREDIT', ?, ?)`,
        [trxId, trx.source_treasury_id, trx.amount, now]
      );
      // Main Treasury DEBIT (+Amount)
      runQuery(
        db,
        `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
         VALUES (?, ?, 'DEBIT', ?, ?)`,
        [trxId, trx.destination_treasury_id, trx.amount, now]
      );
    }

    // Mark status APPROVED atomically
    runQuery(
      db,
      `UPDATE transactions 
       SET status = 'APPROVED', approved_at = ?, approved_by = ? 
       WHERE id = ? AND status = 'PENDING'`,
      [now, req.user!.id, trxId]
    );

    // Notify employee who submitted
    if (trx.employee_id) {
      notifyUser(
        db,
        trx.employee_id,
        'تمت الموافقة على معاملتك',
        `تمت الموافقة على العملية (${trx.reference_number}) بقيمة ${trx.amount} ج.م`,
        'APPROVED',
        'transaction',
        trxId
      );
    }

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'APPROVE_TRANSACTION',
      'transaction',
      trxId,
      `الموافقة على المعاملة ${trx.reference_number} بقيمة ${trx.amount} ج.م`,
      req.ip
    );

    res.json({ message: 'تمت الموافقة على المعاملة تحديث الأرصدة والسجلات بنجاح' });
  } catch (err) {
    console.error('Error approving transaction:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء الموافقة على المعاملة' });
  }
});

// 8. POST /api/transactions/:id/reject (Owner / Admin Reject with reason requirement)
router.post('/:id/reject', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const trxId = Number(req.params.id);
    const { rejection_reason } = req.body;

    if (!rejection_reason || !rejection_reason.trim()) {
      return res.status(400).json({ error: 'يرجى كتابة سبب الرفض' });
    }

    const db = await getDb();
    const trx = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [trxId]);
    if (!trx) {
      return res.status(404).json({ error: 'المعاملة غير موجودة' });
    }

    if (trx.status !== 'PENDING') {
      return res.status(400).json({ error: 'هذه العملية تمت مراجعتها بالفعل' });
    }

    const now = new Date().toISOString();

    runQuery(
      db,
      `UPDATE transactions 
       SET status = 'REJECTED', rejection_reason = ?, rejected_at = ?, rejected_by = ? 
       WHERE id = ? AND status = 'PENDING'`,
      [rejection_reason.trim(), now, req.user!.id, trxId]
    );

    if (trx.employee_id) {
      notifyUser(
        db,
        trx.employee_id,
        'تم رفض المعاملة',
        `تم رفض العملية (${trx.reference_number}). السبب: ${rejection_reason.trim()}`,
        'REJECTED',
        'transaction',
        trxId
      );
    }

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'REJECT_TRANSACTION',
      'transaction',
      trxId,
      `رفض المعاملة ${trx.reference_number}. السبب: ${rejection_reason.trim()}`,
      req.ip
    );

    res.json({ message: 'تم رفض المعاملة وحفظ سبب الرفض بنجاح' });
  } catch (err) {
    console.error('Error rejecting transaction:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء رفض المعاملة' });
  }
});

// 9. GET /api/transactions/history (Full filterable history)
router.get('/history', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const { branch_id, type, status, start_date, end_date, search, page = 1, limit = 50 } = req.query;

    const db = await getDb();

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    // Branch authorization check
    if (user.role === 'EMPLOYEE') {
      whereClause += ' AND t.branch_id = ?';
      params.push(user.branch_id);
    } else if (branch_id) {
      whereClause += ' AND t.branch_id = ?';
      params.push(Number(branch_id));
    }

    if (type) {
      whereClause += ' AND t.type = ?';
      params.push(type);
    }

    if (status) {
      whereClause += ' AND t.status = ?';
      params.push(status);
    }

    if (start_date) {
      whereClause += ' AND t.created_at >= ?';
      params.push(`${start_date}T00:00:00.000Z`);
    }

    if (end_date) {
      whereClause += ' AND t.created_at <= ?';
      params.push(`${end_date}T23:59:59.999Z`);
    }

    if (search && String(search).trim()) {
      const q = `%${String(search).trim().toLowerCase()}%`;
      whereClause += ` AND (LOWER(t.reference_number) LIKE ? OR LOWER(t.notes) LIKE ? OR LOWER(t.supplier_name) LIKE ? OR LOWER(t.expense_category) LIKE ? OR LOWER(t.source_name) LIKE ? OR LOWER(u.full_name) LIKE ?)`;
      params.push(q, q, q, q, q, q);
    }

    const countRow = queryOne(
      db,
      `SELECT COUNT(*) as total 
       FROM transactions t 
       LEFT JOIN users u ON t.employee_id = u.id 
       ${whereClause}`,
      params
    );
    const totalRecords = countRow ? Number(countRow.total) : 0;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const sql = `
      SELECT t.*, b.name as branch_name, u.full_name as employee_name, app.full_name as approver_name, rej.full_name as rejector_name, a.filename as proof_filename
      FROM transactions t
      LEFT JOIN branches b ON t.branch_id = b.id
      LEFT JOIN users u ON t.employee_id = u.id
      LEFT JOIN users app ON t.approved_by = app.id
      LEFT JOIN users rej ON t.rejected_by = rej.id
      LEFT JOIN attachments a ON t.proof_attachment_id = a.id
      ${whereClause}
      ORDER BY t.id DESC
      LIMIT ${limitNum} OFFSET ${offset}
    `;

    const rows = queryAll(db, sql, params);

    const formattedRows = rows.map((r) => ({
      ...r,
      proof_url: r.proof_filename ? `/api/uploads/${r.proof_filename}` : null,
    }));

    res.json({
      transactions: formattedRows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        total_pages: Math.ceil(totalRecords / limitNum),
      },
    });
  } catch (err) {
    console.error('Error fetching transaction history:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء جلب سجل المعاملات' });
  }
});

// 10. POST /api/transactions/:id/reverse (Controlled Correction/Reversal)
router.post('/:id/reverse', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const trxId = Number(req.params.id);
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'يرجى كتابة سبب تصحيح العملية' });
    }

    const db = await getDb();
    const origTrx = queryOne(db, 'SELECT * FROM transactions WHERE id = ?', [trxId]);

    if (!origTrx) {
      return res.status(404).json({ error: 'المعاملة غير موجودة' });
    }

    if (origTrx.status !== 'APPROVED') {
      return res.status(400).json({ error: 'يمكن إلغاء/تصحيح المعاملات المقبولة فقط' });
    }

    const now = new Date().toISOString();
    const revRef = generateRefNumber('REV');

    // Fetch existing ledger entries for this transaction to reverse them
    const origEntries = queryAll(db, 'SELECT * FROM ledger_entries WHERE transaction_id = ?', [trxId]);

    // Create Correction Transaction
    const revRes = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, destination_treasury_id,
        status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'CORRECTION', ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?, ?)`,
      [
        revRef,
        origTrx.amount,
        origTrx.branch_id,
        origTrx.destination_treasury_id,
        origTrx.source_treasury_id,
        `تصحيح/إلغاء المعاملة الأصلي رقم ${origTrx.reference_number}. السبب: ${reason.trim()}`,
        now,
        req.user!.id,
        now,
        req.user!.id,
      ]
    );

    const revTrxId = revRes.lastInsertRowid;

    // Create opposite ledger entries
    for (const entry of origEntries) {
      const oppositeType = entry.entry_type === 'DEBIT' ? 'CREDIT' : 'DEBIT';
      runQuery(
        db,
        `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [revTrxId, entry.treasury_id, oppositeType, entry.amount, now]
      );
    }

    // Mark original transaction CANCELLED
    runQuery(
      db,
      `UPDATE transactions SET status = 'CANCELLED', notes = notes || ' [تمت معالجة القيد العكسي / التصحيح]' WHERE id = ?`,
      [trxId]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'CORRECTION_REVERSAL',
      'transaction',
      trxId,
      `تصحيح المعاملة ${origTrx.reference_number} وإنشاء القيد العكسي ${revRef}. السبب: ${reason.trim()}`,
      req.ip
    );

    res.json({
      message: 'تم إجراء القيد العكسي وتصحيح المعاملة بنجاح مع الاحتفاظ بالسجل التاريخي الأصلي',
      reversal_reference: revRef,
    });
  } catch (err) {
    console.error('Error reversing transaction:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إجراء القيد العكسي' });
  }
});

export default router;
