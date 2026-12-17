import { Router } from 'express';
import { checkout, getOrder, getOrders } from '../controllers/orderController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.post('/checkout', checkout);
router.get('/', getOrders);
router.get('/:id', getOrder);

export default router;
