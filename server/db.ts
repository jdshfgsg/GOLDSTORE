import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gold.db');

let dbInstance: Database | null = null;

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  initSchema(dbInstance);
  saveDb();
  return dbInstance;
}

export function saveDb() {
  if (!dbInstance) return;
  try {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_FILE, buffer);
  } catch (err) {
    console.error('Failed to save database to disk:', err);
  }
}

function initSchema(db: Database) {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('OWNER', 'ADMIN', 'EMPLOYEE')),
      branch_id INTEGER,
      phone TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      code TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS treasuries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('MAIN', 'BRANCH')),
      branch_id INTEGER UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS salary_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER UNIQUE NOT NULL,
      monthly_salary REAL NOT NULL DEFAULT 0,
      second_payment_opened INTEGER DEFAULT 0,
      second_payment_opened_at TEXT,
      second_payment_opened_by INTEGER,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS salary_withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_number TEXT UNIQUE NOT NULL,
      employee_id INTEGER NOT NULL,
      branch_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_tier INTEGER NOT NULL CHECK(payment_tier IN (1, 2)),
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      uploaded_by INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_number TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      branch_id INTEGER,
      source_treasury_id INTEGER,
      destination_treasury_id INTEGER,
      employee_id INTEGER,
      supplier_name TEXT,
      expense_category TEXT,
      source_name TEXT,
      status TEXT NOT NULL CHECK(status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
      notes TEXT,
      proof_attachment_id INTEGER,
      rejection_reason TEXT,
      created_at TEXT NOT NULL,
      created_by INTEGER NOT NULL,
      approved_at TEXT,
      approved_by INTEGER,
      rejected_at TEXT,
      rejected_by INTEGER
    );

    CREATE TABLE IF NOT EXISTS ledger_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      treasury_id INTEGER NOT NULL,
      entry_type TEXT NOT NULL CHECK(entry_type IN ('DEBIT', 'CREDIT')),
      amount REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_closings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_number TEXT UNIQUE NOT NULL,
      branch_id INTEGER NOT NULL,
      employee_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      opening_balance REAL NOT NULL,
      cash_drawer_total REAL NOT NULL,
      electronic_transfers_total REAL NOT NULL,
      expenses_total REAL NOT NULL,
      supplier_payments_total REAL NOT NULL,
      salary_withdrawals_total REAL NOT NULL,
      deposits_total REAL NOT NULL,
      money_in_total REAL NOT NULL,
      money_out_total REAL NOT NULL,
      expected_balance REAL NOT NULL,
      actual_closing_amount REAL NOT NULL,
      difference REAL NOT NULL,
      difference_type TEXT NOT NULL CHECK(difference_type IN ('BALANCED', 'SHORTAGE', 'SURPLUS')),
      note TEXT,
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      review_note TEXT,
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      branch_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      check_in_time TEXT NOT NULL,
      check_out_time TEXT,
      check_in_lat REAL,
      check_in_lng REAL,
      check_in_location_name TEXT,
      check_out_lat REAL,
      check_out_lng REAL,
      check_out_location_name TEXT,
      notes TEXT,
      corrected_by INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      related_entity_type TEXT,
      related_entity_id INTEGER,
      is_read INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

// SQL Query Helpers for sql.js
export function queryAll<T = any>(db: Database, sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return results;
}

export function queryOne<T = any>(db: Database, sql: string, params: any[] = []): T | null {
  const rows = queryAll<T>(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function runQuery(db: Database, sql: string, params: any[] = []): { lastInsertRowid: number; changes: number } {
  db.run(sql, params);
  const idRes = db.exec("SELECT last_insert_rowid() as id, changes() as cnt;");
  let lastInsertRowid = 0;
  let changes = 0;
  if (idRes.length > 0 && idRes[0].values.length > 0) {
    lastInsertRowid = Number(idRes[0].values[0][0]);
    changes = Number(idRes[0].values[0][1]);
  }
  saveDb();
  return { lastInsertRowid, changes };
}

// Reference Number Generator
let refCounter = Date.now() % 100000;
export function generateRefNumber(prefix: string): string {
  refCounter = (refCounter + 1) % 900000 + 100000;
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${refCounter}`;
}

// Treasury Balance Helper derived from Ledger
export function getTreasuryBalance(db: Database, treasuryId: number): number {
  const row = queryOne<{ balance: number }>(
    db,
    `SELECT COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN amount ELSE -amount END), 0) as balance 
     FROM ledger_entries WHERE treasury_id = ?`,
    [treasuryId]
  );
  return row ? Math.round(row.balance * 100) / 100 : 0;
}
