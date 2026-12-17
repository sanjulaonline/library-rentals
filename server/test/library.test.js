import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';
import { SMTPServer } from 'smtp-server';
import app from '../app.js';
import { coverBucket } from '../config/database.js';
import Book from '../models/Book.js';
import User from '../models/User.js';
import { seedDatabase } from '../seed/seed.js';

const dbName = 'library_test_' + randomUUID().replaceAll('-', '');
const mongoUri = process.env.TEST_MONGO_URI || process.env.MONGO_URI;
const received = [];
let server;
let smtp;
let rejectEmail = false;
let api;

before(async () => {
  assert.ok(mongoUri, 'Set TEST_MONGO_URI or MONGO_URI to a MongoDB replica set.');
  process.env.JWT_SECRET = randomUUID();
  process.env.DEMO_ADMIN_EMAIL = 'admin@example.test';
  process.env.DEMO_ADMIN_PASSWORD = randomUUID();
  await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await seedDatabase();

  smtp = new SMTPServer({
    disabledCommands: ['STARTTLS'],
    allowInsecureAuth: true,
    onAuth(auth, session, callback) {
      callback(null, { user: auth.username });
    },
    onData(stream, session, callback) {
      let message = '';
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => { message += chunk; });
      stream.on('end', () => {
        if (rejectEmail) return callback(Object.assign(new Error('Test SMTP rejection'), { responseCode: 550 }));
        received.push({ message, to: session.envelope.rcptTo[0].address });
        callback();
      });
    },
  });
  await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  Object.assign(process.env, {
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(smtp.server.address().port),
    SMTP_USER: 'library@example.test',
    SMTP_PASS: randomUUID(),
  });

  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  api = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (smtp) await new Promise((resolve) => smtp.close(resolve));
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  return fetch(api + path, { method, headers, body });
}

async function register(name) {
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  const response = await request('/auth/register', { method: 'POST', body: { name, email, password } });
  assert.equal(response.status, 201);
  return { ...await response.json(), password };
}

async function addItem(token, book, format, quantity) {
  return request('/cart/items', { method: 'POST', token, body: { book: book.id, format, quantity } });
}

test('registration, login, duplicate email, and protected routes', async () => {
  const { user, password } = await register('Test Reader');
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'name']);
  const stored = await User.findById(user.id).select('+password');
  assert.notEqual(stored.password, password);
  assert.equal((await request('/auth/register', {
    method: 'POST', body: { ...user, email: user.email.toUpperCase(), password },
  })).status, 409);
  assert.equal((await request('/auth/login', {
    method: 'POST', body: { email: user.email, password: 'incorrect' },
  })).status, 401);
  const login = await request('/auth/login', { method: 'POST', body: { email: user.email, password } });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, user.id);
  assert.equal((await request('/cart')).status, 401);
  assert.equal((await request('/orders', { token: 'invalid-token' })).status, 401);
});

test('catalog filters, pagination, repeat seeding, and protected GridFS upload', async () => {
  await seedDatabase();
  assert.equal(await Book.countDocuments(), 20);
  assert.equal((await coverBucket().find().toArray()).length, 20);

  const first = await (await request('/books?limit=8')).json();
  const second = await (await request('/books?limit=8&page=2')).json();
  assert.equal(first.totalPages, 3);
  assert.equal(first.books.length, 8);
  assert.ok(second.books.every((book) => !first.books.some(({ _id }) => book._id === _id)));
  assert.equal((await request('/books?page=0')).status, 400);
  assert.equal((await (await request('/books?search=%2E%2A')).json()).total, 0);
  assert.equal((await (await request('/books?search=Priya')).json()).total, 1);
  assert.equal((await (await request('/books?search=collections')).json()).total, 1);

  const filtered = await (await request('/books?search=Java&category=Academic&format=Paperback&availability=available')).json();
  assert.deepEqual(filtered.books.map(({ title }) => title), ['Java in Practice']);
  const coverPath = '/books/' + filtered.books[0]._id + '/cover';
  assert.equal((await request(coverPath)).headers.get('content-type'), 'image/png');
  const bytes = await readFile(new URL('../seed/covers/the-quiet-orchard.png', import.meta.url));
  const form = new FormData();
  form.set('cover', new Blob([bytes], { type: 'image/png' }), 'cover.png');
  const { token } = await register('Reader');
  assert.equal((await request(coverPath, { method: 'POST', token, body: form })).status, 403);
  const admin = await (await request('/auth/login', {
    method: 'POST', body: { email: process.env.DEMO_ADMIN_EMAIL, password: process.env.DEMO_ADMIN_PASSWORD },
  })).json();
  assert.equal((await request(coverPath, { method: 'POST', token: admin.token, body: form })).status, 200);
  assert.deepEqual(Buffer.from(await (await request(coverPath)).arrayBuffer()), bytes);
  assert.equal((await coverBucket().find().toArray()).length, 20);
});

test('cart quantities, format-specific removal, and retryable guest merge', async () => {
  const { token } = await register('Cart Reader');
  const book = await Book.findOne({ title: 'Java in Practice' });
  assert.equal((await addItem(token, book, 'Paperback', 0)).status, 400);
  assert.equal((await addItem(token, book, 'Paperback', 100)).status, 409);
  assert.equal((await addItem(token, book, 'Paperback', 1)).status, 201);
  assert.equal((await addItem(token, book, 'Hardcover', 1)).status, 201);

  const merge = { mergeId: randomUUID(), items: [{ book: book.id, format: 'Paperback', quantity: 2 }] };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    assert.equal((await request('/cart/merge', { method: 'POST', token, body: merge })).status, 200);
  }
  assert.equal((await (await request('/cart', { token })).json()).items[0].quantity, 3);
  const rejected = { items: [...merge.items, { book: book.id, format: 'E-Book', quantity: 100 }] };
  assert.equal((await request('/cart/merge', { method: 'POST', token, body: rejected })).status, 409);
  assert.equal((await (await request('/cart', { token })).json()).items[0].quantity, 3);

  assert.equal((await request('/cart/items/' + book.id, {
    method: 'PUT', token, body: { format: 'Paperback', quantity: 4 },
  })).status, 200);
  assert.equal((await request('/cart/items/' + book.id + '?format=Hardcover', { method: 'DELETE', token })).status, 200);
  const { items } = await (await request('/cart', { token })).json();
  assert.deepEqual(items.map(({ format, quantity }) => [format, quantity]), [['Paperback', 4]]);
  assert.equal((await Book.findById(book.id)).formats[1].availableCopies, 7);
});

test('concurrent checkout saves one order, rolls back the losing cart, and sends SMTP', async () => {
  const first = await register('First Reader');
  const second = await register('Second Reader');
  const scarce = await Book.findOne({ title: 'Principles of Ecology' });
  const other = await Book.findOne({ title: 'The Quiet Orchard' });
  for (const { token } of [first, second]) {
    assert.equal((await addItem(token, other, 'Paperback', 2)).status, 201);
    assert.equal((await addItem(token, scarce, 'Hardcover', 1)).status, 201);
  }

  const responses = await Promise.all([first, second].map(({ token }) =>
    request('/orders/checkout', { method: 'POST', token, body: { totalFee: 1, user: 'untrusted' } }),
  ));
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  const winnerIndex = responses.findIndex(({ status }) => status === 201);
  const [winner, loser] = winnerIndex === 0 ? [first, second] : [second, first];
  const { order, emailStatus } = await responses[winnerIndex].json();
  assert.equal(emailStatus, 'sent');
  assert.equal(order.user, winner.user.id);
  assert.equal(order.totalFee, 300);
  assert.equal(Date.parse(order.dueDate) - Date.parse(order.orderDate), 14 * 86400000);
  assert.equal((await Book.findById(scarce.id)).formats[0].availableCopies, 0);
  assert.equal((await Book.findById(other.id)).formats[1].availableCopies, 1);
  assert.equal((await (await request('/cart', { token: winner.token })).json()).items.length, 0);
  assert.equal((await (await request('/cart', { token: loser.token })).json()).items.length, 2);
  assert.equal((await request('/orders/' + order._id, { token: loser.token })).status, 404);
  assert.equal((await request('/orders/' + order._id, { token: winner.token })).status, 200);
  assert.equal((await (await request('/orders', { token: winner.token })).json()).orders.length, 1);
  assert.equal(received.length, 1);
  assert.equal(received[0].to, winner.user.email);
  for (const value of [winner.user.name, order._id, scarce.title, other.title, 'Hardcover', 'Paperback', 'LKR 300', 'Rental date', 'Due date']) {
    assert.ok(received[0].message.includes(value), 'Expected message to include ' + value);
  }
});

test('SMTP rejection preserves the order and repeat checkout cannot duplicate it', async () => {
  rejectEmail = true;
  const { token } = await register('SMTP Failure Reader');
  const book = await Book.findOne({ title: 'Cloud Kitchen' });
  assert.equal((await addItem(token, book, 'Paperback', 1)).status, 201);
  const responses = await Promise.all([1, 2].map(() =>
    request('/orders/checkout', { method: 'POST', token }),
  ));
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 400]);
  const result = await responses.find(({ status }) => status === 201).json();
  assert.equal(result.emailStatus, 'failed');
  assert.equal((await Book.findById(book.id)).formats[0].availableCopies, 2);
  const { orders } = await (await request('/orders', { token })).json();
  assert.deepEqual(orders.map(({ _id }) => _id), [result.order._id]);
  assert.equal(received.length, 1);
});
