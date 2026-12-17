import mongoose from 'mongoose';
import { RENTAL_DAYS, RENTAL_FEE } from '../config/library.js';
import { HttpError } from '../middleware/errors.js';
import Book from '../models/Book.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import { sendRentalEmail } from '../utils/email.js';

export async function checkout(req, res) {
  const order = await mongoose.connection.transaction(async (session) => {
    const cart = await Cart.findOne({ user: req.user._id }).session(session);
    if (!cart?.items.length) throw new HttpError(400, 'Your cart is empty.');

    const items = [];
    for (const item of cart.items) {
      const { book, format, quantity } = item;
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        throw new HttpError(400, 'One of your cart quantities is invalid.');
      }

      const rented = await Book.findOneAndUpdate(
        { _id: book, formats: { $elemMatch: { format, availableCopies: { $gte: quantity } } } },
        { $inc: { 'formats.$.availableCopies': -quantity } },
        { session },
      );
      if (!rented) {
        const current = await Book.findById(book).session(session).lean();
        const title = current?.title ?? 'A book in your cart';
        throw new HttpError(409, title + ' (' + format + ') no longer has enough copies.');
      }
      items.push({ book, title: rented.title, format, quantity, rentalFee: RENTAL_FEE });
    }

    const orderDate = new Date();
    const dueDate = new Date(orderDate.getTime() + RENTAL_DAYS * 24 * 60 * 60 * 1000);
    const [created] = await Order.create([{
      user: req.user._id,
      items,
      totalFee: items.reduce((total, item) => total + item.quantity * item.rentalFee, 0),
      orderDate,
      dueDate,
    }], { session });

    cart.items = [];
    await cart.save({ session });
    return created;
  });

  let emailStatus;
  try {
    emailStatus = await sendRentalEmail(req.user, order);
  } catch (error) {
    console.error('Rental email failed for order ' + order.id + ': ' + (error.code || error.message));
    emailStatus = 'failed';
  }
  res.status(201).json({ order, emailStatus });
}

export async function getOrders(req, res) {
  const orders = await Order.find({ user: req.user._id }).sort({ orderDate: -1, _id: -1 }).lean();
  res.json({ orders });
}

export async function getOrder(req, res) {
  const { id } = req.params;
  const order = mongoose.isObjectIdOrHexString(id)
    && await Order.findOne({ _id: id, user: req.user._id }).lean();
  if (!order) throw new HttpError(404, 'Rental order not found.');
  res.json({ order });
}
