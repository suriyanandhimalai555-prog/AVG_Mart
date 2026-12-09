import { Router } from 'express';
import { createProduct, getAllProducts, getProductById, getFilteredProducts, updateProduct, deleteProduct, approveProduct, getApprovedProducts } from '../controllers/productController.js';
import { addProductReview, getProductReviews } from "../controllers/reviewController.js";
import { verifyToken } from "../middleware/authMiddleware.js";
import { requireAdmin } from '../middleware/roles.js';
import { uploadFiles } from '../middleware/upload.js';

const router = Router();

// Fixed paths first, so Express never reads "filter" / "public" as a product id
router.get('/filter', getFilteredProducts);
router.get('/public/approved', getApprovedProducts);

// Standard Product Catalogs
router.get('/', getAllProducts);
router.get('/:id', getProductById);

// verifyToken puts req.user on the request; ownership / admin rules live in the controller
router.post('/', verifyToken, uploadFiles.array('productImages', 15), createProduct);
router.put('/:id', verifyToken, uploadFiles.array('productImages', 15), updateProduct);
router.delete('/:id', verifyToken, deleteProduct);

// Only an admin may approve a seller's product
router.put('/:id/approve', verifyToken, requireAdmin, approveProduct);

// Review Management
router.get('/:productId/reviews', getProductReviews);
router.post('/reviews', verifyToken, uploadFiles.array('reviewImages', 15), addProductReview);

export default router;