import { Database } from 'sql.js';
import { runQuery } from '../db';

export function logAudit(
  db: Database,
  userId: number | null,
  username: string | null,
  action: string,
  entity: string,
  entityId?: string | number,
  details?: string,
  ipAddress?: string
) {
  const now = new Date().toISOString();
  try {
    runQuery(
      db,
      `INSERT INTO audit_logs (user_id, username, action, entity, entity_id, details, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, username, action, entity, entityId ? String(entityId) : null, details || null, ipAddress || null, now]
    );
  } catch (err) {
    console.error('Failed to insert audit log:', err);
  }
}

export function notifyAdmins(
  db: Database,
  title: string,
  message: string,
  type: string,
  relatedEntityType?: string,
  relatedEntityId?: number
) {
  const now = new Date().toISOString();
  try {
    runQuery(
      db,
      `INSERT INTO notifications (user_id, title, message, type, related_entity_type, related_entity_id, is_read, created_at)
       VALUES (NULL, ?, ?, ?, ?, ?, 0, ?)`,
      [title, message, type, relatedEntityType || null, relatedEntityId || null, now]
    );
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
}

export function notifyUser(
  db: Database,
  userId: number,
  title: string,
  message: string,
  type: string,
  relatedEntityType?: string,
  relatedEntityId?: number
) {
  const now = new Date().toISOString();
  try {
    runQuery(
      db,
      `INSERT INTO notifications (user_id, title, message, type, related_entity_type, related_entity_id, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [userId, title, message, type, relatedEntityType || null, relatedEntityId || null, now]
    );
  } catch (err) {
    console.error('Failed to create user notification:', err);
  }
}
