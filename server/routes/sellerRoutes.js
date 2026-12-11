import express from 'express';
import multer from 'multer';
import {
  registerSeller,
  loginSeller,
  forgotPassword,
  verifySellerOtp,
  resetPasswordWithOtp,
  getSellerDashboardData,
  getSellerProfile,
  getAllSellers,
  getSellerReferralTree,
  updateSellerPayoutStatus,
  getSellerMyPayouts,
  deleteSellerAccount
} from '../controllers/sellerController.js';
import {
  submitProfileChange,
  getMyProfileRequest,
  cancelMyProfileRequest,
  listProfileRequests,
  getPendingProfileRequestCount,
  approveProfileRequest,
  rejectProfileRequest
} from '../controllers/sellerProfileRequestController.js';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Configure multer to store uploaded files in memory buffer for S3 upload
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

// Public routes
router.post('/register', upload.single('gst_document'), registerSeller);
router.post('/login', loginSeller);
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifySellerOtp);
router.post('/reset-password', resetPasswordWithOtp);

// Dashboard & Profile
router.get('/dashboard-stats', verifyToken, getSellerDashboardData);
router.get('/profile', verifyToken, getSellerProfile);
// Optional GST certificate (PDF/JPG/PNG, max 5 MB). Plain JSON edits keep working as before.
const gstDocUpload = (req, res, next) =>
  upload.single('gst_document')(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'The file is too large (max 5 MB).' : err.message || 'File upload failed.';
    return res.status(400).json({ success: false, message });
  });
router.put('/profile', verifyToken, gstDocUpload, submitProfileChange); // seller edit -> goes to admin for approval
router.get('/profile/request', verifyToken, getMyProfileRequest);
router.delete('/profile/request', verifyToken, cancelMyProfileRequest);
router.delete('/profile', verifyToken, deleteSellerAccount);

// Get all sellers (Admin directory & Payout management)
router.get('/all', verifyToken, getAllSellers);
router.get('/', verifyToken, getAllSellers);

// Admin Payout Status Update Route
router.post('/payout-status', verifyToken, updateSellerPayoutStatus);

// Seller My Daily Payouts Route (For logged-in sellers to view their daily earnings & status)
router.get('/my-payouts', verifyToken, getSellerMyPayouts);

router.get('/referral-tree', verifyToken, getSellerReferralTree);

// Admin: review seller profile change requests
router.get('/profile-requests/pending-count', verifyToken, isAdmin, getPendingProfileRequestCount);
router.get('/profile-requests', verifyToken, isAdmin, listProfileRequests);
router.post('/profile-requests/:id/approve', verifyToken, isAdmin, approveProfileRequest);
router.post('/profile-requests/:id/reject', verifyToken, isAdmin, rejectProfileRequest);

export default router;
