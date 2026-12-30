import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

function issueToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });
}

export async function getProfile(req, res, next) {
  try {
    const table = req.user.role === 'customer' ? 'Customers' : 'Users';
    const [rows] = await pool.execute(
      `SELECT id, name, email${table === 'Users' ? ', role' : ''} FROM ${table} WHERE id = ? LIMIT 1`,
      [req.user.id],
    );
    if (!rows[0]) return res.status(404).json({ message: 'Profile not found.' });
    res.json({ user: { ...rows[0], role: rows[0].role || 'customer' } });
  } catch (error) {
    next(error);
  }
}

// One sign-in for everyone: staff accounts live in Users, shoppers in Customers (portal password set by the store).
export async function login(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const [staffRows] = await pool.execute(
      'SELECT id, name, email, password_hash, role FROM Users WHERE email = ? LIMIT 1', [email],
    );
    const staff = staffRows[0];
    if (staff && await bcrypt.compare(password, staff.password_hash)) {
      const user = { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
      return res.json({ token: issueToken(user), user });
    }

    export async function updateProfile(req, res, next) {
      try {
        const { name, email, currentPassword, newPassword } = req.body;
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
          return res.status(400).json({ message: 'Enter a name between 1 and 120 characters.' });
        }
        if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          return res.status(400).json({ message: 'Enter a valid email address.' });
        }
        if ((currentPassword || newPassword) && (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || newPassword.length < 8)) {
          return res.status(400).json({ message: 'Enter your current password and a new password of at least 8 characters.' });
        }

        const customer = req.user.role === 'customer';
        const table = customer ? 'Customers' : 'Users';
        const [rows] = await pool.execute(
          `SELECT id, password_hash FROM ${table} WHERE id = ? LIMIT 1`,
          [req.user.id],
        );
        const profile = rows[0];
        if (!profile) return res.status(404).json({ message: 'Profile not found.' });
        if (newPassword && !await bcrypt.compare(currentPassword, profile.password_hash)) {
          return res.status(400).json({ message: 'Your current password is incorrect.' });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const [matchingEmails] = await pool.execute(
          `SELECT id FROM ${table} WHERE email = ? AND id <> ? LIMIT 1`,
          [normalizedEmail, req.user.id],
        );
        if (matchingEmails.length) return res.status(409).json({ message: 'That email address is already in use.' });

        const values = [name.trim(), normalizedEmail];
        let update = 'UPDATE ?? SET name = ?, email = ?';
        const parameters = [table, ...values];
        if (newPassword) {
          update += ', password_hash = ?';
          parameters.push(await bcrypt.hash(newPassword, 12));
        }
        update += ' WHERE id = ?';
        parameters.push(req.user.id);
        await pool.query(update, parameters);
        const user = { id: req.user.id, name: name.trim(), email: normalizedEmail, role: req.user.role };
        res.json({ user, message: 'Profile updated successfully.' });
      } catch (error) {
        next(error);
      }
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
