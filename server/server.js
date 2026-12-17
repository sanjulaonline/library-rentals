import mongoose from 'mongoose';
import app from './app.js';
import { connectDatabase } from './config/database.js';

try {
  if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET before starting the application.');
  await connectDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log('Library API listening on port ' + port));
} catch (error) {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
