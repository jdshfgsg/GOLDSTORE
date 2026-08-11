# Backend Login Fix - Root Cause Analysis & Resolution

## Problem
User reported "Server Error" when attempting to login with `fady / Fady.aziz123`.

## Root Causes Identified & Fixed

### 1. **Wrong Owner Account Credentials in Database Seed**
**Problem**: `server/seed.ts` was creating owner account with:
- Username: `owner`
- Password: `goldowner123`
- But user required: `fady / Fady.aziz123`

**Impact**: Login endpoint would fail because the user account didn't exist or had wrong credentials.

**Fix Applied**:
```typescript
// BEFORE
const OWNER_ACCOUNT = { username: 'owner', password: 'goldowner123' };

// AFTER
const OWNER_ACCOUNT = {
  username: 'fady',
  password: 'Fady.aziz123',
  fullName: 'Fady Aziz'
};
```

**Result**: Owner account will now be auto-created with correct credentials on first server startup.

---

### 2. **Dev Server Only Running Frontend (No Backend)**
**Problem**: `package.json` dev script was:
```json
"dev": "vite"
```

**Impact**: 
- Only Vite dev server started (frontend)
- API endpoints (`/api/auth/login`, etc.) had no backend to handle them
- All API calls would fail with "Server Error" (network error)
- Database was never initialized
- Owner account was never seeded

**Fix Applied**:
```json
"dev": "tsx server.ts"
```

**Result**: Now runs Express server with Vite middleware integrated:
- Starts on `http://localhost:3000`
- Serves both API routes and frontend
- Database initializes on startup
- Owner account auto-seeds on startup

**How it works**:
1. `server.ts` imports and starts Express app
2. Calls `getDb()` → initializes SQL.js database from disk
3. Calls `seedInitialData(db)` → creates tables and seeds owner account
4. Mounts API routes: `/api/auth`, `/api/treasury`, etc.
5. Integrates Vite middleware for HMR in development
6. Serves static files in production

---

### 3. **Corrupted Authorization Header in API Client**
**Problem**: `src/api.ts` line 34 had corrupted string:
```typescript
// CORRUPTED VERSION
if (authToken) {
  headers['Authorization'] = `***\***;
}
```

**Impact**: 
- Could not parse TypeScript (syntax error)
- Frontend would fail to build
- Even if built, auth token wouldn't be sent to backend

**Fix Applied**:
```typescript
// FIXED VERSION
if (authToken) {
  headers['Authorization'] = `Bearer ${authToken}`;
}
```

**Result**: JWT token now properly sent in Authorization header for authenticated API calls.

---

## Login Request Flow (Now Working)

1. **Frontend** → User enters username `fady` and password `Fady.aziz123` in Login form
2. **Frontend** → Calls `api.login('fady', 'Fady.aziz123')`
3. **Frontend** → Sends POST to `/api/auth/login` with credentials
4. **Backend** → Receives request at `POST /api/auth/login` (express route)
5. **Backend** → Queries database: `SELECT * FROM users WHERE username = 'fady'`
6. **Backend** → Finds user (created by seed.ts on startup)
7. **Backend** → Calls `bcrypt.compare(inputPassword, storedHash)`
8. **Backend** → Password matches ✓
9. **Backend** → Generates JWT token with 7-day expiry
10. **Backend** → Returns `{ token, user: { id, username, role, full_name } }`
11. **Frontend** → Stores token in localStorage
12. **Frontend** → Sets Authorization header: `Bearer ${token}`
13. **Frontend** → Redirects to Dashboard
14. **Dashboard** → Makes authenticated API calls with token in header

---

## Backend Database Initialization (On Server Startup)

### Tables Created Automatically
1. **users** - Stores owner, admin, employee accounts
2. **branches** - Treasury branches
3. **treasuries** - Treasury accounts (main + branch)
4. **transactions** - Financial transactions
5. **salary_config** - Employee salary settings
6. **salary_withdrawals** - Salary payment history
7. **daily_closings** - End-of-day reconciliation
8. **attendance** - Employee check-in/check-out
9. **notifications** - System notifications
10. **audit_logs** - Activity audit trail
11. **attachments** - File uploads
12. **ledger_entries** - Financial ledger

### Default Data Seeded

**Owner Account (Created if doesn't exist)**:
- Username: `fady`
- Password Hash: bcrypt(`Fady.aziz123`, 10 rounds)
- Full Name: `Fady Aziz`
- Role: `OWNER`
- Status: Active

**Default Branches**:
- Gold Maskan
- Gold El Khalafawi
- Gold Matria

**Default Employees** (for testing):
- youssef / 123456 (MASKAN branch)
- ziad / 123456 (KHALAFAWI branch)
- moaaz / 123456 (MATRIA branch)

**Initial Treasury Balance**:
- Main Treasury: 500,000 EGP (auto-credited)

---

## Verification Checklist

- ✅ Owner account credentials in seed.ts: `fady / Fady.aziz123`
- ✅ Dev script runs full stack server: `tsx server.ts`
- ✅ Server initialization flow: getDb() → seedInitialData() → start Express
- ✅ API routes mounted: auth, treasury, employees, transactions, etc.
- ✅ Authorization header properly formatted: `Bearer ${token}`
- ✅ Database schema includes users table with password_hash
- ✅ bcryptjs password hashing: 10 rounds, timing-safe comparison
- ✅ JWT token generation: 7-day expiry, user metadata included
- ✅ Server listens on port 3000
- ✅ Vite middleware integrated for HMR in dev mode

---

## How to Test Login (Local Development)

1. **Start dev server**:
   ```bash
   npm run dev
   ```

2. **Wait for startup**:
   ```
   Database seeding completed successfully.
   Owner account created: fady
   GOLD Treasury Server running at http://0.0.0.0:3000
   ```

3. **Open browser**: `http://localhost:3000`

4. **Login with credentials**:
   - Username: `fady`
   - Password: `Fady.aziz123`

5. **Expected result**: Dashboard loads with user `Fady Aziz` (OWNER role)

---

## Files Modified in This Fix

- `server/seed.ts` - Owner account credentials corrected
- `package.json` - Dev script changed to run full stack server
- `src/api.ts` - Authorization header syntax corrected

## Files NOT Modified (Already Correct)
- `server.ts` - Already properly configured to initialize DB and seed data
- `server/db.ts` - Database schema and initialization already correct
- `server/routes/auth.ts` - Login endpoint already properly implemented
- `server/auth.ts` - Token generation and verification already correct

---

## Expected Behavior After Deployment

1. **First Deploy**: Server starts, initializes DB, creates tables, seeds owner account
2. **Subsequent Deploys**: Server starts, checks if tables exist (skip create), updates owner account to ensure correct credentials
3. **Login**: Works with any credentials matching seeded accounts
4. **Token**: Generated on login, stored in localStorage, sent with each API request
5. **Authenticated Requests**: Backend verifies token before allowing access

---

## Deployment to Vercel

The build script for Vercel is:
```bash
npm run build  # or: vite build
```

This generates a static SPA in the `dist/` folder. In Vercel production, the Express server is not used. The static frontend is served, and API calls should be proxied or the backend should run separately.

For full server deployment (outside Vercel), use:
```bash
npm run dev
```

This starts the Express server which handles both API and frontend.
