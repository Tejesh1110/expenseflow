import { Router } from 'express';
import {
  changePassword,
  deleteAccount,
  getProfile,
  updateProfile,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/profile', getProfile);
router.patch('/profile', updateProfile);
router.patch('/password', changePassword);
router.delete('/account', deleteAccount);

export default router;
