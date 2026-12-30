import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { getProfile, login, updateProfile } from '../controllers/authController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import {
  createRecord, deleteRecord, getRecord, listInventory, listRecords, updateRecord,
} from '../controllers/crudController.js';
import { createSale, deleteSale, getSale, listSales, updateSale } from '../controllers/salesController.js';
import { getReports } from '../controllers/reportsController.js';
import { getOrder, getOverview } from '../controllers/portalController.js';
import { requireAdmin, requireAuth, requireCustomer, requireStaff } from '../middleware/auth.js';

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
router.get('/auth/me', getProfile);
router.put('/auth/profile', requireObjectBody, updateProfile);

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
router.put('/sales/:id', requireObjectBody, updateSale);
router.delete('/sales/:id', deleteSale);

router.get('/:resource', listRecords);
router.get('/:resource/:id', getRecord);
router.post('/:resource', requireObjectBody, createRecord);
router.put('/:resource/:id', requireObjectBody, updateRecord);
router.delete('/:resource/:id', requireAdmin, deleteRecord);

export default router;
