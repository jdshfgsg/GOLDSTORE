import { Router } from 'express';
import { AuthRequest, authenticateToken } from '../auth';
import { getDb, getTreasuryBalance, queryAll, queryOne } from '../db';

const router = Router();

// GET /api/reports/summary
router.get('/summary', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const { branch_id, start_date, end_date } = req.query;

    const db = await getDb();

    // Check branch permissions
    let filterBranchId = user.role === 'EMPLOYEE' ? user.branch_id : branch_id ? Number(branch_id) : null;

    let dateFilter = '';
    const params: any[] = [];

    if (start_date) {
      dateFilter += ' AND t.created_at >= ?';
      params.push(`${start_date}T00:00:00.000Z`);
    }

    if (end_date) {
      dateFilter += ' AND t.created_at <= ?';
      params.push(`${end_date}T23:59:59.999Z`);
    }

    let branchFilter = filterBranchId ? ' AND t.branch_id = ' + filterBranchId : '';

    // Overall Balances
    const mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
    const mainBalance = mainTreasury ? getTreasuryBalance(db, mainTreasury.id) : 0;

    const branchTreasuries = queryAll(
      db,
      `SELECT t.id, t.branch_id, b.name as branch_name 
       FROM treasuries t 
       JOIN branches b ON t.branch_id = b.id 
       WHERE t.type = 'BRANCH' ${filterBranchId ? 'AND t.branch_id = ' + filterBranchId : ''}`
    );

    const branchesSummary = branchTreasuries.map((t) => ({
      branch_id: t.branch_id,
      branch_name: t.branch_name,
      balance: getTreasuryBalance(db, t.id),
    }));

    // Transaction Breakdown by Type
    const typeBreakdownSql = `
      SELECT t.type, t.status, COUNT(*) as count, COALESCE(SUM(t.amount), 0) as total_amount
      FROM transactions t
      WHERE 1=1 ${branchFilter} ${dateFilter}
      GROUP BY t.type, t.status
    `;

    const typeBreakdown = queryAll(db, typeBreakdownSql, params);

    // Expense Categories Breakdown
    const expenseCategorySql = `
      SELECT t.expense_category, COUNT(*) as count, COALESCE(SUM(t.amount), 0) as total_amount
      FROM transactions t
      WHERE t.type = 'EXPENSE' AND t.status = 'APPROVED' ${branchFilter} ${dateFilter}
      GROUP BY t.expense_category
    `;

    const expenseCategories = queryAll(db, expenseCategorySql, params);

    // Supplier Payment Breakdown
    const supplierSql = `
      SELECT t.supplier_name, COUNT(*) as count, COALESCE(SUM(t.amount), 0) as total_amount
      FROM transactions t
      WHERE t.type = 'SUPPLIER_PAYMENT' AND t.status = 'APPROVED' ${branchFilter} ${dateFilter}
      GROUP BY t.supplier_name
    `;

    const supplierPayments = queryAll(db, supplierSql, params);

    // Employee Salary Withdrawals Breakdown
    const salaryWithdrawalSql = `
      SELECT u.full_name as employee_name, b.name as branch_name, COUNT(*) as count, COALESCE(SUM(t.amount), 0) as total_amount
      FROM transactions t
      JOIN users u ON t.employee_id = u.id
      LEFT JOIN branches b ON t.branch_id = b.id
      WHERE t.type = 'SALARY_WITHDRAWAL' AND t.status = 'APPROVED' ${branchFilter} ${dateFilter}
      GROUP BY t.employee_id
    `;

    const salaryWithdrawals = queryAll(db, salaryWithdrawalSql, params);

    res.json({
      mainTreasuryBalance: user.role === 'EMPLOYEE' ? null : mainBalance,
      branchesSummary,
      typeBreakdown,
      expenseCategories,
      supplierPayments,
      salaryWithdrawals,
    });
  } catch (err) {
    console.error('Error generating report summary:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إعداد تقرير الميزانية' });
  }
});

export default router;
