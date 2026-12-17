import BookCover from './BookCover';

const dateFormat = new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeZone: 'Asia/Colombo' });

export default function OrderDetails({ order }) {
  return (
    <>
      <dl className="order-dates">
        <div><dt>Rental date</dt><dd>{dateFormat.format(new Date(order.orderDate))}</dd></div>
        <div><dt>Due date</dt><dd>{dateFormat.format(new Date(order.dueDate))}</dd></div>
      </dl>
      <ul className="receipt-list">
        {order.items.map(({ book, title, format, quantity, rentalFee }) => (
          <li key={book + format}>
            <div className="receipt-book">
              <div className="receipt-cover"><BookCover book={{ _id: book, title }} lookup /></div>
              <div><strong>{title}</strong><p className="muted">{format} · Qty {quantity}</p></div>
            </div>
            <strong>LKR {quantity * rentalFee}</strong>
          </li>
        ))}
      </ul>
      <p className="summary-total"><span>Total rental fee</span><strong>LKR {order.totalFee}</strong></p>
    </>
  );
}
