import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'gold-secret-key-2026-secure-key';

export interface AuthUser {
  id: number;
  username: string;
  role: 'OWNER' | 'ADMIN' | 'EMPLOYEE';
  branch_id: number | null;
  full_name: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function generateToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      branch_id: user.branch_id,
      full_name: user.full_name,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.split(' ')[1];

  if (!token && req.headers.cookie) {
    const cookies = req.headers.cookie.split(';').reduce((acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      acc[key] = value;
      return acc;
    }, {} as Record<string, string>);
    token = cookies['auth_token'];
  }

  if (!token) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'جلسة التوثيق غير صالحة أو منتهية' });
  }
}

export function requireRole(allowedRoles: ('OWNER' | 'ADMIN' | 'EMPLOYEE')[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'غير مصرح' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'ليس لديك صلاحية لتنفيذ هذه العملية' });
    }
    next();
  };
}

export function validateBranchAccess(req: AuthRequest, res: Response, requestedBranchId: number): boolean {
  if (!req.user) return false;
  // Owner and Admin can access any branch
  if (req.user.role === 'OWNER' || req.user.role === 'ADMIN') {
    return true;
  }
  // Employee can access their assigned branch or fallback if unassigned
  if (req.user.role === 'EMPLOYEE') {
    if (!req.user.branch_id || req.user.branch_id === Number(requestedBranchId)) {
      return true;
    }
  }
  return false;
}

export function getEffectiveBranchId(req: AuthRequest, db?: any): number {
  const reqBranch = req.body?.branch_id || req.query?.branch_id;
  if (reqBranch !== undefined && reqBranch !== null && reqBranch !== '') {
    const parsed = Number(reqBranch);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed;
    }
  }

  if (req.user?.branch_id) {
    return Number(req.user.branch_id);
  }

  if (db && typeof db.exec === 'function') {
    try {
      const res = db.exec('SELECT id FROM branches ORDER BY id ASC LIMIT 1');
      if (res.length > 0 && res[0].values.length > 0) {
        return Number(res[0].values[0][0]);
      }
    } catch (e) {
      // ignore
    }
  }

  return 1;
}
