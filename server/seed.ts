import initSqlJs, { Database } from 'sql.js';
import { hashPassword, getUserByUsername, saveDb } from './db';

export async function seedInitialData(db: Database) {
  // Check if owner already exists
  const existingOwner = getUserByUsername(db, 'fady');

  const hashedPassword = hashPassword('Fady.aziz123');

  if (existingOwner) {
    // Update existing owner with new credentials
    db.run(
      `UPDATE users SET password_hash = ?, full_name = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE username = ?`,
      [hashedPassword, 'Fady Aziz', 'fady']
    );
    console.log('✓ Updated existing owner account: fady');
  } else {
    // Create new owner account
    db.run(
      `INSERT INTO users (username, password_hash, full_name, role, is_active) 
       VALUES (?, ?, ?, ?, ?)`,
      ['fady', hashedPassword, 'Fady Aziz', 'owner', 1]
    );
    console.log('✓ Created default owner account: fady');
  }

  saveDb(db);
}
