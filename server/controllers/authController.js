import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError } from '../middleware/errors.js';

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function authResponse(user) {
  return {
    token: jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: '1d',
    }),
    user: { id: user.id, name: user.name, email: user.email },
  };
}

export async function registerUser(req, res) {
  const { name, email, password } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = normalizeEmail(email);

  if (!cleanName || cleanName.length > 100) throw new HttpError(400, 'Enter a name up to 100 characters.');
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'Use at least 8 characters and at most 72 bytes for your password.');
  }

  try {
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: await bcrypt.hash(password, 12),
    });
    res.status(201).json(authResponse(user));
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'An account already uses this email.');
    throw error;
  }
}

export async function loginUser(req, res) {
  const { email, password } = req.body ?? {};
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'Enter your email and password.');
  }
  const user = await User.findOne({ email: cleanEmail }).select('+password');
  if (!user || !await bcrypt.compare(password, user.password)) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  res.json(authResponse(user));
}
