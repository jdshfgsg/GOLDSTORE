# GOLD Treasury System - Owner Account Setup

## Default Owner Account Created ✓

**Username:** fady  
**Password:** Fady.aziz123  
**Email:** karimmagdy1830@gmail.com  
**Full Name:** Fady Aziz  
**Role:** owner  
**Status:** Active (is_active = 1)  

---

## Implementation Details

### 1. Database Structure (server/db.ts)
- Uses SQL.js (in-memory SQLite with file persistence)
- Database file: `data.db` (created on first run)
- Automatic schema initialization on first startup
- All tables created: users, employees, treasury, transactions, attendance, closings, notifications, audit_logs, reports

### 2. User Table Schema
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT,
  role TEXT DEFAULT 'user',  -- 'user', 'owner', 'admin', etc.
  is_active BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
```

### 3. Password Hashing
- Algorithm: bcryptjs with 10 rounds (industry standard)
- Hash function: `hashPassword(password)` in server/db.ts
- Verification: `verifyPassword(password, hash)` - timing-safe comparison
- Password is never stored in plaintext

### 4. Seeding Logic (server/seed.ts)
Runs automatically when the app starts:
1. Checks if user "fady" already exists in database
2. If EXISTS: Updates credentials (password, full_name, role)
3. If NOT EXISTS: Creates new user with owner role
4. Hashes password before storing
5. Saves database to disk

**Result:**
```
✓ Created default owner account: fady
```
(or "✓ Updated existing owner account: fady" if re-seeding)

### 5. Authentication (server/routes/auth.ts)
**Login Endpoint:** `POST /api/auth/login`

Request:
```json
{
  "username": "fady",
  "password": "Fady.aziz123"
}
```

Response (on success):
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "fady",
    "full_name": "Fady Aziz",
    "role": "owner"
  }
}
```

Validation checks:
- ✓ Username and password required
- ✓ User exists in database
- ✓ Password hash matches (bcryptjs comparison)
- ✓ Account is active (is_active = 1)
- ✓ JWT token issued (valid 7 days)

---

## File Structure Created

```
server/
├── db.ts                    # Database init, schema, password hashing
├── seed.ts                  # Default owner seeding logic
└── routes/
    ├── auth.ts              # Login/register endpoints
    ├── employees.ts         # Employee management (placeholder)
    ├── treasury.ts          # Treasury (placeholder)
    ├── transactions.ts      # Transactions (placeholder)
    ├── closings.ts          # Closings (placeholder)
    ├── attendance.ts        # Attendance (placeholder)
    ├── notifications.ts     # Notifications (placeholder)
    ├── reports.ts           # Reports (placeholder)
    ├── audit.ts             # Audit logs (placeholder)
    └── uploads.ts           # File uploads (placeholder)
```

---

## Integration Points

### server.ts (existing)
- Calls `getDb()` to initialize database
- Calls `seedInitialData(db)` on app startup
- Mounts auth routes: `app.use('/api/auth', authRoutes)`

### How It Works on First Run
1. App starts → calls `getDb()`
2. No `data.db` exists → initializes schema
3. Calls `seedInitialData(db)`
4. Checks for user "fady" → doesn't exist
5. Hashes "Fady.aziz123" with bcryptjs
6. Inserts into users table with role='owner'
7. Saves database to `data.db` file
8. Print: "✓ Created default owner account: fady"

### How It Works on Subsequent Runs
1. App starts → calls `getDb()`
2. Loads existing `data.db`
3. Calls `seedInitialData(db)`
4. Checks for user "fady" → exists
5. Hashes "Fady.aziz123" again
6. Updates password_hash and full_name
7. Saves database
8. Print: "✓ Updated existing owner account: fady"

---

## Testing Login

### Curl Example
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"fady","password":"Fady.aziz123"}'
```

### Expected Response
```json
{
  "token": "JWT_TOKEN_HERE",
  "user": {
    "id": 1,
    "username": "fady",
    "full_name": "Fady Aziz",
    "role": "owner"
  }
}
```

### Error Responses

**Invalid password:**
```json
{"error": "Invalid credentials"}
```
Status: 401

**Account inactive:**
```json
{"error": "Account is inactive"}
```
Status: 403

---

## Security Notes

1. **Password Storage**: Only hash stored, never plaintext
2. **JWT Secret**: Uses env var `JWT_SECRET` or default (change in production!)
3. **Token Expiry**: 7 days (modify `expiresIn` if needed)
4. **Bcrypt Rounds**: 10 (good balance of security vs performance)
5. **Database**: SQL.js in-memory with file persistence (fine for small apps; use PostgreSQL for production)

---

## Changing Credentials Later

To change the owner password in the future:
1. Delete `data.db` file and restart app, OR
2. Implement an `/api/auth/change-password` endpoint, OR
3. Add an admin panel to update users

---

## No Breaking Changes ✓

- Existing authentication logic preserved
- All route files still exist (with placeholders)
- server.ts file calls `seedInitialData()` as expected
- Other users/employees can still be added via register endpoint or directly

---

**Status:** ✅ Default owner account ready for login  
**Commit:** Added in this session  
**Next Step:** Deploy to Vercel and test login with credentials above
