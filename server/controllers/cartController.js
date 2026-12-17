import mongoose from 'mongoose';
import { FORMATS, RENTAL_DAYS, RENTAL_FEE } from '../config/library.js';
import { HttpError } from '../middleware/errors.js';
import Book from '../models/Book.js';
import Cart from '../models/Cart.js';

function validateSelection(book, format) {
  if (!mongoose.isObjectIdOrHexString(book) || !FORMATS.includes(format)) {
    throw new HttpError(400, 'Enter a valid book ID and select a supported format.');
  }
}

function validateQuantity(book, format, quantity) {
  validateSelection(book, format);
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new HttpError(400, 'Quantity must be a positive integer.');
  }
}

function findItem(cart, bookId, format) {
  return cart.items.find((item) => item.book.equals(bookId) && item.format === format);
}

async function saveItem(cart, bookId, format, quantity, mode) {
  const item = findItem(cart, bookId, format);
  if (mode === 'update' && !item) throw new HttpError(404, 'Cart item not found.');

  const book = await Book.findById(bookId).lean();
  if (!book) throw new HttpError(404, 'Book not found.');
  const stock = book.formats.find((entry) => entry.format === format);
  if (!stock) throw new HttpError(400, 'This book is not offered in the selected format.');
  const requested = mode === 'add' ? (item?.quantity ?? 0) + quantity : quantity;
  if (requested > stock.availableCopies) {
    throw new HttpError(409, book.title + ' (' + format + ') has ' + stock.availableCopies + ' copies available.');
  }
  if (item) item.quantity = requested;
  else cart.items.push({ book: bookId, format, quantity: requested });
}

async function changeCart(user, change) {
  // Retry edits if another request saved the same cart version first.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const cart = await Cart.findOneAndUpdate({ user }, { $setOnInsert: { user } }, {
        upsert: true, returnDocument: 'after',
      });
      await change(cart);
      if (cart.isModified()) await cart.save();
      return;
    } catch (error) {
      if (!(error instanceof mongoose.Error.VersionError) && error.code !== 11000) throw error;
    }
  }
  throw new HttpError(409, 'Your cart changed. Please try again.');
}

async function cartResponse(user) {
  const cart = await Cart.findOne({ user }).populate({
    path: 'items.book',
    transform: (book, id) => book ?? { _id: id },
  });
  return { items: cart?.items ?? [], rentalFee: RENTAL_FEE, rentalDays: RENTAL_DAYS };
}

export async function getCart(req, res) {
  res.json(await cartResponse(req.user._id));
}

export async function addToCart(req, res) {
  const { book, format, quantity } = req.body ?? {};
  validateQuantity(book, format, quantity);
  await changeCart(req.user._id, (cart) => saveItem(cart, book, format, quantity, 'add'));
  res.status(201).json(await cartResponse(req.user._id));
}

export async function updateCartItem(req, res) {
  const { bookId } = req.params;
  const { format, quantity } = req.body ?? {};
  validateQuantity(bookId, format, quantity);
  await changeCart(req.user._id, (cart) => saveItem(cart, bookId, format, quantity, 'update'));
  res.json(await cartResponse(req.user._id));
}

export async function removeCartItem(req, res) {
  const { bookId } = req.params;
  const { format } = req.query;
  validateSelection(bookId, format);
  await changeCart(req.user._id, (cart) => {
    const item = findItem(cart, bookId, format);
    if (!item) throw new HttpError(404, 'Cart item not found.');
    cart.items.pull(item);
  });
  res.json(await cartResponse(req.user._id));
}

export async function mergeCart(req, res) {
  const { items, mergeId } = req.body ?? {};
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'Send up to 100 guest cart items.');
  if (mergeId !== undefined && (typeof mergeId !== 'string' || !/^[0-9a-f-]{36}$/i.test(mergeId))) {
    throw new HttpError(400, 'Enter a valid cart merge ID.');
  }
  for (const item of items) {
    const { book, format, quantity } = item ?? {};
    validateQuantity(book, format, quantity);
  }

  await changeCart(req.user._id, async (cart) => {
    if (mergeId && cart.mergedGuestIds.includes(mergeId)) return;
    for (const { book, format, quantity } of items) {
      await saveItem(cart, book, format, quantity, 'add');
    }
    if (mergeId && items.length) cart.mergedGuestIds.push(mergeId);
  });
  res.json(await cartResponse(req.user._id));
}
