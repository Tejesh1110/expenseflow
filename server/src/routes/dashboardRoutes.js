import { Router } from 'express';
import {
  getCategoryStats,
  getDashboardSummary,
  getMonthlyStats,
} from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/summary', getDashboardSummary);
router.get('/monthly', getMonthlyStats);
router.get('/categories', getCategoryStats);

export default router;
