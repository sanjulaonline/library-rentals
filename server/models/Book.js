import mongoose from 'mongoose';
import { CATEGORIES, FORMATS } from '../config/library.js';

const formatSchema = new mongoose.Schema({
  format: { type: String, required: true, enum: FORMATS },
  availableCopies: { type: Number, required: true, min: 0, validate: Number.isInteger },
}, { _id: false });

const bookSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  author: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  category: { type: String, required: true, enum: CATEGORIES },
  coverImageId: { type: mongoose.Schema.Types.ObjectId },
  formats: {
    type: [formatSchema],
    validate: (formats) =>
      formats.length > 0 && new Set(formats.map(({ format }) => format)).size === formats.length,
  },
}, { timestamps: { updatedAt: false } });

export default mongoose.model('Book', bookSchema);
