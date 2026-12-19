import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { login } from '../controllers/authController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import {
  createRecord, deleteRecord, getRecord, listInventory, listRecords, updateRecord,
} from '../controllers/crudController.js';
import { createSale, getSale, listSales } from '../controllers/salesController.js';
import { getReports } from '../controllers/reportsController.js';
import { getOrder, getOverview } from '../controllers/portalController.js';
import { requireAuth, requireCustomer, requireStaff } from '../middleware/auth.js';

const router = Router();
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
  next();
};
const requireObjectBody = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ message: 'Request body must be a JSON object.' });
  }
  next();
};

router.post('/auth/login', [requireObjectBody,
  body('email').isEmail().withMessage('Enter a valid email address.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  validate,
], login);
router.use(requireAuth);
router.get('/auth/me', (req, res) => {
  const { id, name, email, role } = req.user;
  res.json({ user: { id, name, email, role } });
});

// Customer portal: customers can only reach these two read-only routes.
router.get('/portal/overview', requireCustomer, getOverview);
router.get('/portal/orders/:id', requireCustomer, getOrder);

// Everything below is store-staff only.
router.use(requireStaff);
router.get('/dashboard', getDashboard);
router.get('/inventory', listInventory);
router.get('/reports', getReports);
router.get('/sales', listSales);
router.get('/sales/:id', getSale);
router.post('/sales', requireObjectBody, createSale);

router.get('/:resource', listRecords);
router.get('/:resource/:id', getRecord);
router.post('/:resource', requireObjectBody, createRecord);
router.put('/:resource/:id', requireObjectBody, updateRecord);
router.delete('/:resource/:id', deleteRecord);

export default router;
