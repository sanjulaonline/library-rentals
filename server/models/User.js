import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  isAdmin: { type: Boolean, default: false },
}, { timestamps: { updatedAt: false } });

export default mongoose.model('User', userSchema);
