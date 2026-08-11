import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { AuthRequest, authenticateToken } from '../auth';
import { getDb, queryOne, runQuery } from '../db';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `proof_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('يجب أن يكون الملف المرفق صورة أو مستند PDF'));
    }
  },
});

const router = Router();

// POST /api/uploads/proof (Upload proof image)
router.post('/proof', authenticateToken, upload.single('proof'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'لم يتم رفع أي صورة إثبات' });
    }

    const db = await getDb();
    const now = new Date().toISOString();

    const result = runQuery(
      db,
      `INSERT INTO attachments (filename, original_name, mime_type, size_bytes, file_path, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, req.file.filename, req.user!.id, now]
    );

    res.json({
      message: 'تم رفع صورة الإثبات بنجاح',
      attachment_id: result.lastInsertRowid,
      filename: req.file.filename,
      original_name: req.file.originalname,
      url: `/api/uploads/${req.file.filename}`,
    });
  } catch (err: any) {
    console.error('File upload error:', err);
    res.status(500).json({ error: err.message || 'حدث خطأ أثناء رفع ملف الإثبات' });
  }
});

// GET /api/uploads/:filename (Serve attachment securely)
router.get('/:filename', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(UPLOADS_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'الملف المرفق غير موجود' });
    }

    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: 'خطأ أثناء تقديم الملف' });
  }
});

export default router;
