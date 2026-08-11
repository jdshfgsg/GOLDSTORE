import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db';
import { seedInitialData } from './server/seed';

import attendanceRoutes from './server/routes/attendance';
import auditRoutes from './server/routes/audit';
import authRoutes from './server/routes/auth';
import closingsRoutes from './server/routes/closings';
import employeesRoutes from './server/routes/employees';
import notificationsRoutes from './server/routes/notifications';
import reportsRoutes from './server/routes/reports';
import transactionsRoutes from './server/routes/transactions';
import treasuryRoutes from './server/routes/treasury';
import uploadsRoutes from './server/routes/uploads';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize DB and Seed default accounts
  const db = await getDb();
  await seedInitialData(db);

  // Body parsers
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/treasury', treasuryRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/transactions', transactionsRoutes);
  app.use('/api/closings', closingsRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/audit-logs', auditRoutes);
  app.use('/api/uploads', uploadsRoutes);

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', server: 'GOLD Treasury Server 2026', timestamp: new Date().toISOString() });
  });

  // Vite development middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GOLD Treasury Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
