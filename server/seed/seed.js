import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDatabase, coverBucket } from '../config/database.js';
import Book from '../models/Book.js';
import User from '../models/User.js';
import { demoBooks } from './books.js';

function seedId(kind, title) {
  return new mongoose.Types.ObjectId(
    createHash('sha256').update('library-demo:' + kind + ':' + title).digest('hex').slice(0, 24),
  );
}

export async function seedDatabase() {
  const email = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.DEMO_ADMIN_PASSWORD;
  if (email || password) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password
      || password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new Error('Set a valid DEMO_ADMIN_EMAIL and a DEMO_ADMIN_PASSWORD of 8 characters to 72 bytes.');
    }
    await User.init();
    const admin = await User.findOne({ email });
    if (admin && !admin.isAdmin) throw new Error('The demo administrator email belongs to an existing reader.');
    if (!admin) {
      await User.create({ name: 'Demo Administrator', email, password: await bcrypt.hash(password, 12), isAdmin: true });
    }
  }

  const bucket = coverBucket();
  for (const demo of demoBooks) {
    const bookId = seedId('book', demo.title);
    if (await Book.exists({ _id: bookId })) continue;

    const coverId = seedId('cover', demo.title);
    if (!(await bucket.find({ _id: coverId }).hasNext())) {
      // An interrupted upload can leave chunks before GridFS creates the file record.
      await mongoose.connection.db.collection('covers.chunks').deleteMany({ files_id: coverId });
      const filename = demo.title.toLowerCase().replaceAll(' ', '-') + '.png';
      const source = createReadStream(new URL('./covers/' + filename, import.meta.url));
      await pipeline(source, bucket.openUploadStreamWithId(coverId, filename, {
        metadata: { contentType: 'image/png' },
      }));
    }

    await Book.updateOne({ _id: bookId }, { $setOnInsert: { ...demo, coverImageId: coverId } }, { upsert: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await connectDatabase();
    await seedDatabase();
    console.log('Seed complete. ' + demoBooks.length + ' demo books are available in the catalog.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
