import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { HttpError } from './errors.js';

export async function requireAuth(req, res, next) {
  const token = req.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new HttpError(401, 'Log in to continue.');

  let userId;
  try {
    userId = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
  } catch {
    throw new HttpError(401, 'Your session is invalid or has expired.');
  }

  const user = mongoose.isObjectIdOrHexString(userId) && await User.findById(userId);
  if (!user) throw new HttpError(401, 'Your session is invalid or has expired.');
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user.isAdmin) throw new HttpError(403, 'Only an administrator can upload covers.');
  next();
}
