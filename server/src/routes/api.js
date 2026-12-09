import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { login } from '../controllers/authController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import {
  createRecord, deleteRecord, getRecord, listInventory, listRecords, updateRecord,
} from '../controllers/crudController.js';
import { createSale, getSale, listSales } from '../controllers/salesController.js';
import { getReports } from '../controllers/reportsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
  next();
};

router.post('/auth/login', [
  body('email').isEmail().withMessage('Enter a valid email address.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  validate,
], login);
router.use(requireAuth);
router.get('/auth/me', (req, res) => res.json({ user: req.user }));
router.get('/dashboard', getDashboard);
router.get('/inventory', listInventory);
router.get('/reports', getReports);
router.get('/sales', listSales);
router.get('/sales/:id', getSale);
router.post('/sales', createSale);

router.get('/:resource', listRecords);
router.get('/:resource/:id', getRecord);
router.post('/:resource', createRecord);
router.put('/:resource/:id', updateRecord);
router.delete('/:resource/:id', deleteRecord);

export default router;
