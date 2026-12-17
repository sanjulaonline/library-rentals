import mongoose from 'mongoose';

export async function connectDatabase(uri = process.env.MONGO_URI) {
  if (!uri) throw new Error('Set MONGO_URI before starting the application.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export function coverBucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'covers',
  });
}
