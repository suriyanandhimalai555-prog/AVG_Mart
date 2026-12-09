import { Router } from 'express';
import {
  createCategory,
  getAllCategories,
  getCategoryTree,
  getCategoryByPath,
  updateCategory,
  deleteCategory,
  seedStandardCategories,
} from '../controllers/categoryController.js';
import { uploadFiles } from '../middleware/upload.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { requireAdmin } from '../middleware/roles.js';

const router = Router();

// Public: the store and the product form read the category list
router.get('/', getAllCategories);                       // flat list (mains + subs)
router.get('/tree', getCategoryTree);                    // nested: main -> subCategories
router.get('/path/:main', getCategoryByPath);            // /api/categories/path/mens-fashion
router.get('/path/:main/:sub', getCategoryByPath);       // /api/categories/path/mens-fashion/shirts

// Admin only
router.post('/seed-standard', verifyToken, requireAdmin, seedStandardCategories); // keep BEFORE '/:id'
router.post('/', verifyToken, requireAdmin, uploadFiles.single('categoryImage'), createCategory);
router.put('/:id', verifyToken, requireAdmin, uploadFiles.single('categoryImage'), updateCategory);
router.delete('/:id', verifyToken, requireAdmin, deleteCategory);

export default router;