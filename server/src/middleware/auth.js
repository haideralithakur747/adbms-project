import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }
  try {
    req.user = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
  // Tokens issued before roles existed have no role: ask the user to sign in again.
  if (!['admin', 'staff', 'customer'].includes(req.user.role)) {
    return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
  next();
}

const requireRole = (role) => (req, res, next) => (req.user?.role === role
  ? next()
  : res.status(403).json({ message: 'You do not have access to this area.' }));

export const requireStaff = (req, res, next) => (
  req.user?.role === 'admin' || req.user?.role === 'staff'
    ? next()
    : res.status(403).json({ message: 'You do not have access to this area.' })
);
export const requireAdmin = requireRole('admin');
export const requireCustomer = requireRole('customer');
