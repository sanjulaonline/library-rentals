import mongoose from 'mongoose';
import { FORMATS } from '../config/library.js';

const itemSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  format: { type: String, required: true, enum: FORMATS },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
}, { _id: false });

const cartSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: [itemSchema],
  mergedGuestIds: { type: [String], default: [] },
}, { optimisticConcurrency: true });

export default mongoose.model('Cart', cartSchema);
