import nodemailer from 'nodemailer';

const dateFormat = new Intl.DateTimeFormat('en-LK', {
  dateStyle: 'long',
  timeZone: 'Asia/Colombo',
});

export async function sendRentalEmail(user, order) {
  const { SMTP_HOST = 'smtp.gmail.com', SMTP_PORT = '587', SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) return 'not_configured';

  const port = Number(SMTP_PORT);
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: SMTP_HOST === 'smtp.gmail.com' && port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  const items = order.items.map(
    ({ title, format, quantity }) => '- ' + title + ' (' + format + ') × ' + quantity,
  );
  await transport.sendMail({
    from: { name: 'Library Rentals', address: SMTP_USER },
    to: user.email,
    subject: 'Library rental confirmation · ' + order.id,
    text: [
      'Hello ' + user.name + ',',
      '',
      'Your rental is confirmed.',
      'Order ID: ' + order.id,
      '',
      ...items,
      '',
      'Total rental fee: LKR ' + order.totalFee,
      'Rental date: ' + dateFormat.format(order.orderDate),
      'Due date: ' + dateFormat.format(order.dueDate),
    ].join('\n'),
  });
  return 'sent';
}
