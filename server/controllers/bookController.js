import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { coverBucket } from '../config/database.js';
import { CATEGORIES, FORMATS, RENTAL_DAYS, RENTAL_FEE } from '../config/library.js';
import { HttpError } from '../middleware/errors.js';
import Book from '../models/Book.js';

function pageNumber(value, fallback, maximum, name) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > maximum) {
    throw new HttpError(400, name + ' must be an integer from 1 to ' + maximum + '.');
  }
  return Number(value);
}

export async function getBooks(req, res) {
  const { search, category, format, availability = 'all' } = req.query;
  const page = pageNumber(req.query.page, 1, 100000, 'Page');
  const limit = pageNumber(req.query.limit, 10, 50, 'Limit');
  const filter = {};

  if (category !== undefined) {
    if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Choose a supported category.');
    filter.category = category;
  }
  if (format !== undefined && !FORMATS.includes(format)) {
    throw new HttpError(400, 'Choose a supported format.');
  }
  if (!['all', 'available'].includes(availability)) {
    throw new HttpError(400, 'Availability must be all or available.');
  }

  const formatFilter = {};
  if (format) formatFilter.format = format;
  if (availability === 'available') formatFilter.availableCopies = { $gt: 0 };
  if (Object.keys(formatFilter).length) filter.formats = { $elemMatch: formatFilter };

  if (search !== undefined) {
    if (typeof search !== 'string' || search.length > 100) {
      throw new HttpError(400, 'Search must be text up to 100 characters.');
    }
    const phrase = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (phrase) filter.$or = ['title', 'author', 'description'].map((field) => ({
      [field]: { $regex: phrase, $options: 'i' },
    }));
  }

  const [books, total] = await Promise.all([
    Book.find(filter).sort({ title: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Book.countDocuments(filter),
  ]);
  res.json({ books, total, page, limit, totalPages: Math.ceil(total / limit), rentalFee: RENTAL_FEE });
}

async function findBook(id) {
  const book = mongoose.isObjectIdOrHexString(id) && await Book.findById(id).lean();
  if (!book) throw new HttpError(404, 'Book not found.');
  return book;
}

export async function getBook(req, res) {
  const book = await findBook(req.params.id);
  res.json({ book, rentalFee: RENTAL_FEE, rentalDays: RENTAL_DAYS });
}

export async function getBookCover(req, res) {
  const book = await findBook(req.params.id);
  if (!book.coverImageId) throw new HttpError(404, 'This book has no cover image.');

  const bucket = coverBucket();
  const [file] = await bucket.find({ _id: book.coverImageId }).toArray();
  if (!file) throw new HttpError(404, 'Cover image not found.');
  res.set({
    'Content-Type': file.metadata.contentType,
    'Content-Length': file.length.toString(),
    'X-Content-Type-Options': 'nosniff',
  });
  await pipeline(bucket.openDownloadStream(file._id), res);
}

export async function replaceBookCover(req, res) {
  const book = await findBook(req.params.id);
  const buffer = req.file?.buffer;
  if (!buffer) throw new HttpError(400, 'Select a cover image to upload.');

  let contentType;
  let extension;
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    contentType = 'image/png';
    extension = 'png';
  } else if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) {
    contentType = 'image/jpeg';
    extension = 'jpg';
  } else if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    contentType = 'image/webp';
    extension = 'webp';
  } else {
    throw new HttpError(415, 'Choose a PNG, JPEG, or WebP cover image.');
  }

  const bucket = coverBucket();
  const upload = bucket.openUploadStream(book._id + '.' + extension, { metadata: { contentType } });
  try {
    await pipeline(Readable.from(buffer), upload);
    const result = await Book.updateOne(
      { _id: book._id, coverImageId: book.coverImageId ?? null },
      { $set: { coverImageId: upload.id } },
    );
    if (!result.matchedCount) throw new HttpError(409, 'The cover changed. Please upload it again.');
  } catch (error) {
    await bucket.delete(upload.id).catch((cleanupError) => console.error(cleanupError.message));
    throw error;
  }

  if (book.coverImageId) {
    await bucket.delete(book.coverImageId).catch((error) => console.error(error.message));
  }
  res.json({ coverImageId: upload.id });
}
