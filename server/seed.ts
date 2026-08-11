import bcrypt from 'bcryptjs';
import { Database } from 'sql.js';
import { generateRefNumber, queryOne, runQuery, saveDb } from './db';

export async function seedInitialData(db: Database) {
  const now = new Date().toISOString();

  // 1. Ensure Central Main Treasury exists
  let mainTreasury = queryOne(db, "SELECT * FROM treasuries WHERE type = 'MAIN'");
  if (!mainTreasury) {
    const res = runQuery(db, `
      INSERT INTO treasuries (name, type, branch_id, created_at)
      VALUES (?, 'MAIN', NULL, ?)
    `, ['GOLD Central Main Treasury', now]);
    mainTreasury = { id: res.lastInsertRowid };

    // Initial capital transaction for Main Treasury
    const initTrxRef = generateRefNumber('TRX');
    const trxRes = runQuery(db, `
      INSERT INTO transactions (
        reference_number, type, amount, destination_treasury_id, status, notes, created_at, created_by, approved_at, approved_by
      ) VALUES (?, 'MAIN_MANUAL_ADD', 500000, ?, 'APPROVED', 'رأس مال الخزينة الرئيسية الابتدائي', ?, 1, ?, 1)
    `, [initTrxRef, mainTreasury.id, now, now]);

    // Ledger entry (+500,000 EGP to Main Treasury)
    runQuery(db, `
      INSERT INTO ledger_entries (transaction_id, treasury_id, entry_type, amount, created_at)
      VALUES (?, ?, 'DEBIT', 500000, ?)
    `, [trxRes.lastInsertRowid, mainTreasury.id, now]);
  }

  // 2. Ensure Branches exist
  const branchDefs = [
    { name: 'Gold Maskan', code: 'MASKAN' },
    { name: 'Gold El Khalafawi', code: 'KHALAFAWI' },
    { name: 'Gold Matria', code: 'MATRIA' }
  ];

  const branchIds: Record<string, number> = {};

  for (const b of branchDefs) {
    let branch = queryOne(db, "SELECT * FROM branches WHERE code = ?", [b.code]);
    if (!branch) {
      const res = runQuery(db, "INSERT INTO branches (name, code, created_at) VALUES (?, ?, ?)", [b.name, b.code, now]);
      branch = { id: res.lastInsertRowid, name: b.name, code: b.code };
    }
    branchIds[b.code] = branch.id;

    // Ensure branch treasury exists
    let bTreasury = queryOne(db, "SELECT * FROM treasuries WHERE branch_id = ?", [branch.id]);
    if (!bTreasury) {
      runQuery(db, "INSERT INTO treasuries (name, type, branch_id, created_at) VALUES (?, 'BRANCH', ?, ?)", [
        `خزينة ${b.name}`, branch.id, now
      ]);
    }
  }

  // 3. Ensure Owner user exists with correct credentials
  const OWNER_ACCOUNT = {
    username: 'fady',
    password: 'Fady.aziz123',
    fullName: 'Fady Aziz'
  };
  
  let owner = queryOne(db, "SELECT * FROM users WHERE username = ?", [OWNER_ACCOUNT.username]);
  if (!owner) {
    const hash = await bcrypt.hash(OWNER_ACCOUNT.password, 10);
    runQuery(db, `
      INSERT INTO users (username, password_hash, full_name, role, branch_id, is_active, created_at)
      VALUES (?, ?, ?, 'OWNER', NULL, 1, ?)
    `, [OWNER_ACCOUNT.username, hash, OWNER_ACCOUNT.fullName, now]);
    console.log(`✓ Owner account created: ${OWNER_ACCOUNT.username}`);
  } else {
    // Update existing owner account to ensure password is correct
    const hash = await bcrypt.hash(OWNER_ACCOUNT.password, 10);
    runQuery(db, `
      UPDATE users SET password_hash = ?, full_name = ? WHERE username = ?
    `, [hash, OWNER_ACCOUNT.fullName, OWNER_ACCOUNT.username]);
    console.log(`✓ Owner account updated: ${OWNER_ACCOUNT.username}`);
  }

  // 4. Ensure Employees exist
  const defaultEmployees = [
    { username: 'youssef', name: 'يوسف', branchCode: 'MASKAN', salary: 6000 },
    { username: 'ziad', name: 'زياد', branchCode: 'KHALAFAWI', salary: 6000 },
    { username: 'moaaz', name: 'معاذ', branchCode: 'MATRIA', salary: 6000 }
  ];

  for (const emp of defaultEmployees) {
    let user = queryOne(db, "SELECT * FROM users WHERE username = ?", [emp.username]);
    if (!user) {
      const hash = await bcrypt.hash('123456', 10);
      const bId = branchIds[emp.branchCode];
      const res = runQuery(db, `
        INSERT INTO users (username, password_hash, full_name, role, branch_id, is_active, created_at)
        VALUES (?, ?, ?, 'EMPLOYEE', ?, 1, ?)
      `, [emp.username, hash, emp.name, bId, now]);

      const empId = res.lastInsertRowid;

      // Salary config
      runQuery(db, `
        INSERT INTO salary_config (employee_id, monthly_salary, second_payment_opened, updated_at)
        VALUES (?, ?, 0, ?)
      `, [empId, emp.salary, now]);
    }
  }

  saveDb();
  console.log('Database seeding completed successfully.');
}
