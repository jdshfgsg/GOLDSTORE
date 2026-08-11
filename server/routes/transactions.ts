import express, { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.json({ message: 'Transactions endpoint' });
});

export default router;
