import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db/db';
import { config } from '../config';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const result = await query(
      `SELECT u.id, u.username, u.password_hash, u.full_name, u.phone, u.role_id, r.name as role_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE LOWER(u.username) = LOWER($1)`,
      [username.trim()]
    );

    if (result.rowCount === 0) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    // Role check: If client selected a specific role, enforce exact match
    if (role && role.toLowerCase() !== user.role_name.toLowerCase()) {
      res.status(403).json({
        error: `Role mismatch: This account has '${user.role_name}' permissions, but '${role}' was selected.`
      });
      return;
    }

    const payload = {
      id: user.id,
      username: user.username,
      role: user.role_name,
      role_id: user.role_id
    };

    const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        phone: user.phone,
        role: user.role_name,
        roleId: user.role_id
      }
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error during login.' });
  }
});

// Profile / Current User
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT u.id, u.username, u.full_name, u.phone, r.name as role_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = $1`,
      [req.user!.id]
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const u = result.rows[0];
    res.json({
      user: {
        id: u.id,
        username: u.username,
        fullName: u.full_name,
        phone: u.phone,
        role: u.role_name
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
});

export default router;
