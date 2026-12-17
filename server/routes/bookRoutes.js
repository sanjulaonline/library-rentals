import { Router } from 'express';
import { getBook, getBookCover, getBooks, replaceBookCover } from '../controllers/bookController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadCover } from '../middleware/upload.js';

const router = Router();

router.get('/', getBooks);
router.get('/:id', getBook);
router.get('/:id/cover', getBookCover);
router.post('/:id/cover', requireAuth, requireAdmin, uploadCover, replaceBookCover);

export default router;
