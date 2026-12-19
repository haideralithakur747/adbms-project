import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

function issueToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
}

// One sign-in for everyone: staff accounts live in Users, shoppers in Customers (portal password set by the store).
export async function login(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const [staffRows] = await pool.execute(
      'SELECT id, name, email, password_hash FROM Users WHERE email = ? LIMIT 1', [email],
    );
    const staff = staffRows[0];
    if (staff && await bcrypt.compare(password, staff.password_hash)) {
      const user = { id: staff.id, name: staff.name, email: staff.email, role: 'staff' };
      return res.json({ token: issueToken(user), user });
    }

    const [customerRows] = await pool.execute(
      'SELECT id, name, email, password_hash FROM Customers WHERE email = ? AND password_hash IS NOT NULL LIMIT 1', [email],
    );
    const customer = customerRows[0];
    if (customer && await bcrypt.compare(password, customer.password_hash)) {
      const user = { id: customer.id, name: customer.name, email: customer.email, role: 'customer' };
      return res.json({ token: issueToken(user), user });
    }

    return res.status(401).json({ message: 'Email or password is incorrect.' });
  } catch (error) {
    next(error);
  }
}
