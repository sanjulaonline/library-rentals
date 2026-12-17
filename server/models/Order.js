import mongoose from 'mongoose';
import { FORMATS } from '../config/library.js';

const itemSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  title: { type: String, required: true },
  format: { type: String, required: true, enum: FORMATS },
  quantity: { type: Number, required: true, min: 1 },
  rentalFee: { type: Number, required: true, min: 0 },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [itemSchema],
  totalFee: { type: Number, required: true, min: 0 },
  orderDate: { type: Date, required: true },
  dueDate: { type: Date, required: true },
});

orderSchema.index({ user: 1, orderDate: -1 });

export default mongoose.model('Order', orderSchema);
