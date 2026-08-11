import initSqlJs, { Database } from 'sql.js';
import { hashPassword, getUserByUsername, saveDb } from './db';

export async function seedInitialData(db: Database) {
  // Check if owner already exists
  const existingOwner = getUserByUsername(db, 'fady');

  const hashedPassword = hashPassword('Fady.aziz123');

  if (existingOwner) {
    // Update existing owner with new credentials
    db.run(
      `UPDATE users SET password_hash = ?, full_name = ?, email = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE username = ?`,
      [hashedPassword, 'Fady Aziz', 'karimmagdy1830@gmail.com', 'fady']
    );
    console.log('✓ Updated existing owner account: fady (karimmagdy1830@gmail.com)');
  } else {
    // Create new owner account
    db.run(
      `INSERT INTO users (username, email, password_hash, full_name, role, is_active) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['fady', 'karimmagdy1830@gmail.com', hashedPassword, 'Fady Aziz', 'owner', 1]
    );
    console.log('✓ Created default owner account: fady (karimmagdy1830@gmail.com)');
  }

  saveDb(db);
}
