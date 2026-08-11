import express, { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.json({ message: 'Reports endpoint' });
});

export default router;
