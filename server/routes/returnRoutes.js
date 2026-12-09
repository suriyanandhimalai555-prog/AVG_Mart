// server/routes/returnRoutes.js
// Mounted in server.js at /api/auth, so the final URLs are:
//
//  CUSTOMER
//   GET   /api/auth/orders/:orderId/eligibility
//   POST  /api/auth/orders/:orderId/return
//   POST  /api/auth/shipping/estimate
//   GET   /api/auth/returns
//   POST  /api/auth/returns/:returnId/cancel
//   (cancel itself stays at POST /api/auth/orders/cancel/:orderId in authRoutes.js)
//
//  SELLER
//   GET   /api/auth/seller/returns
//   POST  /api/auth/seller/returns/:returnId/received
//
//  ADMIN
//   GET   /api/auth/admin/returns
//   PATCH /api/auth/admin/returns/:returnId
//   POST  /api/auth/admin/refunds/:refundId/retry
//   POST  /api/auth/admin/orders/:orderId/retry-shipments
//   GET   /api/auth/admin/orders/:orderId/shipments
//   GET   /api/auth/admin/orders/:orderId/shipping-quote
//   GET   /api/auth/admin/returns/:returnId/shipping-quote
//   POST  /api/auth/admin/shipping/check
//   PUT   /api/auth/admin/sellers/:id/shypfy-alias
import express from "express";
import jwt from "jsonwebtoken";
import {
  getOrderEligibility,
  requestReturn,
  cancelMyReturn,
  getMyReturns,
  listReturnsAdmin,
  updateReturnStatus,
  retryRefundAdmin,
  requireAdmin,
  requireSeller,
  getSellerReturns,
  sellerConfirmReceived,
} from "../controllers/returnController.js";
import { retryOrderShipments, getOrderShipments } from "../controllers/orderController.js";
import { estimateCartShipping, adminOrderShippingQuote, adminReturnShippingQuote, adminCheckShipping } from "../controllers/shippingController.js";
import { updateSellerShypfyAlias } from "../controllers/sellerController.js";

const router = express.Router();

// Same token format your controllers already read (req.user.id / req.user.role).
// If you have your own middleware (e.g. middleware/authMiddleware.js), import it
// and use it here instead of this function.
const authenticate = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please log in." });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || "secret");
    next();
  } catch {
    return res.status(401).json({ message: "Session expired. Please log in again." });
  }
};

// ---------- customer ----------
router.get("/orders/:orderId/eligibility", authenticate, getOrderEligibility);
router.post("/orders/:orderId/return", authenticate, requestReturn);
router.post("/shipping/estimate", authenticate, estimateCartShipping);
router.get("/returns", authenticate, getMyReturns);
router.post("/returns/:returnId/cancel", authenticate, cancelMyReturn);

// ---------- seller (returns coming back to the seller) ----------
router.get("/seller/returns", authenticate, requireSeller, getSellerReturns);
router.post("/seller/returns/:returnId/received", authenticate, requireSeller, sellerConfirmReceived);

// ---------- admin ----------
router.get("/admin/returns", authenticate, requireAdmin, listReturnsAdmin);
router.patch("/admin/returns/:returnId", authenticate, requireAdmin, updateReturnStatus);
router.post("/admin/refunds/:refundId/retry", authenticate, requireAdmin, retryRefundAdmin);
router.post("/admin/orders/:orderId/retry-shipments", authenticate, requireAdmin, retryOrderShipments);
router.get("/admin/orders/:orderId/shipments", authenticate, requireAdmin, getOrderShipments);
router.get("/admin/orders/:orderId/shipping-quote", authenticate, requireAdmin, adminOrderShippingQuote);
router.get("/admin/returns/:returnId/shipping-quote", authenticate, requireAdmin, adminReturnShippingQuote);
router.post("/admin/shipping/check", authenticate, requireAdmin, adminCheckShipping);
router.put("/admin/sellers/:id/shypfy-alias", authenticate, requireAdmin, updateSellerShypfyAlias);

export default router;