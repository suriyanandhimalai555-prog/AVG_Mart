// server/middleware/roles.js  (use AFTER your verifyToken, which sets req.user)
const list = (v, d) => (v || d).split(",").map((s) => s.trim()).filter(Boolean);

export const isAdminUser = (user) =>
  !!user && list(process.env.ADMIN_ROLES, "admin,super_admin").includes(user.role);

export const requireAdmin = (req, res, next) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, message: "Admin access required." });
  }
  next();
};
