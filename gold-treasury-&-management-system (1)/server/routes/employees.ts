import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { AuthRequest, authenticateToken, requireRole, validateBranchAccess } from '../auth';
import { generateRefNumber, getDb, getTreasuryBalance, queryAll, queryOne, runQuery } from '../db';
import { logAudit } from '../utils/audit';

const router = Router();

// Helper to compute salary details for an employee
export function getEmployeeSalaryInfo(db: any, employeeId: number) {
  const user = queryOne(db, 'SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON u.branch_id = b.id WHERE u.id = ?', [employeeId]);
  if (!user) return null;

  const cfg = queryOne(db, 'SELECT * FROM salary_config WHERE employee_id = ?', [employeeId]);
  const monthlySalary = cfg ? Number(cfg.monthly_salary) : 0;
  const secondPaymentOpened = cfg ? cfg.second_payment_opened === 1 : false;

  const firstTierLimit = monthlySalary * 0.5;
  const secondTierLimit = monthlySalary * 0.5;

  // Withdrawals sum by payment tier
  const tier1Row = queryOne(
    db,
    'SELECT COALESCE(SUM(amount), 0) as total FROM salary_withdrawals WHERE employee_id = ? AND payment_tier = 1',
    [employeeId]
  );
  const tier2Row = queryOne(
    db,
    'SELECT COALESCE(SUM(amount), 0) as total FROM salary_withdrawals WHERE employee_id = ? AND payment_tier = 2',
    [employeeId]
  );

  const firstPaymentUsed = tier1Row ? Number(tier1Row.total) : 0;
  const secondPaymentUsed = tier2Row ? Number(tier2Row.total) : 0;

  const firstPaymentRemaining = Math.max(0, firstTierLimit - firstPaymentUsed);
  const secondPaymentRemaining = secondPaymentOpened ? Math.max(0, secondTierLimit - secondPaymentUsed) : 0;

  const availableToWithdraw = firstPaymentRemaining + secondPaymentRemaining;
  const totalWithdrawn = firstPaymentUsed + secondPaymentUsed;
  const totalRemaining = monthlySalary - totalWithdrawn;

  return {
    employee_id: user.id,
    employee_name: user.full_name,
    username: user.username,
    role: user.role,
    branch_id: user.branch_id,
    branch_name: user.branch_name,
    monthly_salary: monthlySalary,
    first_payment_limit: firstTierLimit,
    first_payment_used: firstPaymentUsed,
    first_payment_remaining: firstPaymentRemaining,
    second_payment_opened: secondPaymentOpened,
    second_payment_opened_at: cfg?.second_payment_opened_at || null,
    second_payment_amount: secondTierLimit,
    second_payment_used: secondPaymentUsed,
    second_payment_remaining: secondPaymentRemaining,
    available_to_withdraw: availableToWithdraw,
    total_withdrawn: totalWithdrawn,
    total_remaining: Math.max(0, totalRemaining),
  };
}

// GET /api/employees (List all employees / admins)
router.get('/', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const db = await getDb();
    const users = queryAll(
      db,
      `SELECT u.id, u.username, u.full_name, u.role, u.branch_id, u.phone, u.is_active, u.created_at, b.name as branch_name 
       FROM users u 
       LEFT JOIN branches b ON u.branch_id = b.id 
       ORDER BY u.role DESC, u.id ASC`
    );

    const employeesWithSalary = users.map((u) => {
      const salaryInfo = u.role === 'EMPLOYEE' ? getEmployeeSalaryInfo(db, u.id) : null;
      return {
        ...u,
        salaryInfo,
      };
    });

    res.json({ employees: employeesWithSalary });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء جلب قائمة الموظفين' });
  }
});

// GET /api/employees/:id/salary
router.get('/:id/salary', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const empId = Number(req.params.id);
    const user = req.user!;

    if (user.role === 'EMPLOYEE' && user.id !== empId) {
      return res.status(403).json({ error: 'لا يمكنك استعراض راتب موظف آخر' });
    }

    const db = await getDb();
    const salaryInfo = getEmployeeSalaryInfo(db, empId);

    if (!salaryInfo) {
      return res.status(404).json({ error: 'الموظف غير موجود' });
    }

    res.json({ salaryInfo });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء جلب بيانات الراتب' });
  }
});

// POST /api/employees (Create Employee or Admin)
// Note: Only Owner can create Admins! Admin can create Employees.
router.post('/', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { username, password, full_name, role, branch_id, phone, monthly_salary } = req.body;

    if (!username || !password || !full_name || !role) {
      return res.status(400).json({ error: 'يرجى ملء جميع الحقول المطلوبة' });
    }

    if (role === 'ADMIN' && req.user!.role !== 'OWNER') {
      return res.status(403).json({ error: 'فقط المالك يمكنه إنشاء حسابات المدراء' });
    }

    if (role === 'EMPLOYEE' && !branch_id) {
      return res.status(400).json({ error: 'يجب تحديد الفرع التابع له الموظف' });
    }

    const db = await getDb();
    const existing = queryOne(db, 'SELECT id FROM users WHERE LOWER(username) = LOWER(?)', [username.trim()]);
    if (existing) {
      return res.status(400).json({ error: 'اسم المستخدم مستخدم بالفعل' });
    }

    const now = new Date().toISOString();
    const hash = await bcrypt.hash(password, 10);

    const userRes = runQuery(
      db,
      `INSERT INTO users (username, password_hash, full_name, role, branch_id, phone, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [username.trim(), hash, full_name.trim(), role, role === 'EMPLOYEE' ? branch_id : null, phone || null, now]
    );

    const newUserId = userRes.lastInsertRowid;

    if (role === 'EMPLOYEE') {
      const salary = Number(monthly_salary) || 0;
      runQuery(
        db,
        `INSERT INTO salary_config (employee_id, monthly_salary, second_payment_opened, updated_at)
         VALUES (?, ?, 0, ?)`,
        [newUserId, salary, now]
      );
    }

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'CREATE_USER',
      'user',
      newUserId,
      `إنشاء ${role === 'ADMIN' ? 'مدير' : 'موظف'} جديد: ${full_name} (${username})`,
      req.ip
    );

    res.json({ message: 'تم إضافة الحساب بنجاح', user_id: newUserId });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إضافة المستخدم' });
  }
});

// POST /api/employees/:id/open-second-payment ("فتح الدفعة الثانية")
router.post('/:id/open-second-payment', authenticateToken, requireRole(['OWNER', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const empId = Number(req.params.id);
    const db = await getDb();

    const emp = queryOne(db, 'SELECT * FROM users WHERE id = ? AND role = "EMPLOYEE"', [empId]);
    if (!emp) {
      return res.status(404).json({ error: 'الموظف غير موجود' });
    }

    const cfg = queryOne(db, 'SELECT * FROM salary_config WHERE employee_id = ?', [empId]);
    if (!cfg) {
      return res.status(404).json({ error: 'لم يتم ضبط الراتب لهذا الموظف' });
    }

    if (cfg.second_payment_opened === 1) {
      return res.status(400).json({ error: 'الدفعة الثانية مفتوحة بالفعل لهذا الموظف' });
    }

    const now = new Date().toISOString();
    runQuery(
      db,
      `UPDATE salary_config 
       SET second_payment_opened = 1, second_payment_opened_at = ?, second_payment_opened_by = ?, updated_at = ?
       WHERE employee_id = ?`,
      [now, req.user!.id, now, empId]
    );

    logAudit(
      db,
      req.user!.id,
      req.user!.username,
      'OPEN_SECOND_SALARY_PAYMENT',
      'employee',
      empId,
      `فتح الدفعة الثانية للموظف ${emp.full_name}`,
      req.ip
    );

    const updatedSalaryInfo = getEmployeeSalaryInfo(db, empId);

    res.json({
      message: `تم فتح الدفعة الثانية للموظف ${emp.full_name} بنجاح`,
      salaryInfo: updatedSalaryInfo,
    });
  } catch (err) {
    console.error('Error opening second payment:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء فتح الدفعة الثانية' });
  }
});

// POST /api/employees/withdraw-salary (Withdraw salary amount)
router.post('/withdraw-salary', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amount, note } = req.body;
    const numAmount = Number(amount);
    const user = req.user!;

    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ error: 'يرجى إدخال مبلغ سحب صحيح' });
    }

    const targetEmpId = user.role === 'EMPLOYEE' ? user.id : Number(req.body.employee_id || user.id);

    const db = await getDb();
    const emp = queryOne(db, 'SELECT u.*, b.name as branch_name FROM users u LEFT JOIN branches b ON u.branch_id = b.id WHERE u.id = ?', [
      targetEmpId,
    ]);

    if (!emp) {
      return res.status(400).json({ error: 'الموظف غير موجود' });
    }

    const branchId = emp.branch_id || 1;

    if (user.role === 'EMPLOYEE' && user.id !== targetEmpId) {
      return res.status(403).json({ error: 'لا يمكنك إجراء مسحوبات راتب لموظف آخر' });
    }

    // Validate Branch Access
    if (!validateBranchAccess(req, res, branchId)) {
      return res.status(403).json({ error: 'لا يمكنك الوصول لهذا الفرع' });
    }

    const salaryInfo = getEmployeeSalaryInfo(db, targetEmpId);
    if (!salaryInfo) {
      return res.status(400).json({ error: 'بيانات راتب الموظف غير متوفرة' });
    }

    if (numAmount > salaryInfo.available_to_withdraw) {
      return res.status(400).json({
        error: `المبلغ المطلوب (${numAmount} ج.م) يتجاوز الرصيد المتاح للسحب من الراتب (${salaryInfo.available_to_withdraw} ج.م)`,
      });
    }

    // Check Branch Treasury Balance
    const branchTreasury = queryOne(db, 'SELECT * FROM treasuries WHERE branch_id = ? AND type = "BRANCH"', [branchId]);
    if (!branchTreasury) {
      return res.status(404).json({ error: 'خزينة الفرع غير موجودة' });
    }

    const branchBalance = getTreasuryBalance(db, branchTreasury.id);
    if (branchBalance < numAmount && user.role !== 'OWNER') {
      return res.status(400).json({
        error: `رصيد خزينة الفرع غير كافٍ لصرف الراتب. المتاح في الخزينة: ${branchBalance} ج.م`,
      });
    }

    // Determine how much comes from Tier 1 vs Tier 2
    let remainingToWithdraw = numAmount;
    let tier1Deduction = 0;
    let tier2Deduction = 0;

    if (salaryInfo.first_payment_remaining > 0) {
      tier1Deduction = Math.min(remainingToWithdraw, salaryInfo.first_payment_remaining);
      remainingToWithdraw -= tier1Deduction;
    }

    if (remainingToWithdraw > 0 && salaryInfo.second_payment_remaining > 0) {
      tier2Deduction = Math.min(remainingToWithdraw, salaryInfo.second_payment_remaining);
      remainingToWithdraw -= tier2Deduction;
    }

    const now = new Date().toISOString();
    const refNum = generateRefNumber('SW');

    // Create salary withdrawal records
    if (tier1Deduction > 0) {
      runQuery(
        db,
        `INSERT INTO salary_withdrawals (reference_number, employee_id, branch_id, amount, payment_tier, note, created_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`,
        [refNum, targetEmpId, emp.branch_id, tier1Deduction, note || 'سحب مسحوبات راتب - الدفعة الأولى', now]
      );
    }

    if (tier2Deduction > 0) {
      const refNum2 = generateRefNumber('SW');
      runQuery(
        db,
        `INSERT INTO salary_withdrawals (reference_number, employee_id, branch_id, amount, payment_tier, note, created_at)
         VALUES (?, ?, ?, ?, 2, ?, ?)`,
        [refNum2, targetEmpId, emp.branch_id, tier2Deduction, note || 'سحب مسحوبات راتب - الدفعة الثانية', now]
      );
    }

    // Create Transaction Record
    const trxRes = runQuery(
      db,
      `INSERT INTO transactions (
        reference_number, type, amount, branch_id, source_treasury_id, employee_id,
        status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'SALARY_WITHDRAWAL', ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?, ?)`,
      [
        refNum,
        numAmount,
        emp.branch_id,
        branchTreasury.id,
        targetEmpId,
        note || `مسحوبات راتب الموظف ${emp.full_name}`,
        now,
        user.id,
        now,
        user.id,
      ]
    );

    // Ledger Entry CREDIT (-numAmount from Branch Treasury)
    runQuery(
      db,
      `INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
       VALUES (?, ?, 'CREDIT', ?, ?)`,
      [trxRes.lastInsertRowid, branchTreasury.id, numAmount, now]
    );

    logAudit(
      db,
      user.id,
      user.username,
      'SALARY_WITHDRAWAL',
      'employee',
      targetEmpId,
      `سحب راتب للموظف ${emp.full_name} بمبلغ ${numAmount} ج.م من خزينة فرع ${emp.branch_name}. الرقم المرجعي: ${refNum}`,
      req.ip
    );

    const updatedSalaryInfo = getEmployeeSalaryInfo(db, targetEmpId);

    res.json({
      message: 'تم سحب المبلغ من الراتب وخزينة الفرع بنجاح',
      reference_number: refNum,
      salaryInfo: updatedSalaryInfo,
      branch_balance: getTreasuryBalance(db, branchTreasury.id),
    });
  } catch (err) {
    console.error('Error withdrawing salary:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء تنفيذ عملية سحب الراتب' });
  }
});

export default router;
