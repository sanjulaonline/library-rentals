import { useState } from 'react';
import { API_URL } from '../services/api';

export default function BookCover({ book }) {
  const [failedCover, setFailedCover] = useState();
  if (!book.coverImageId || failedCover === book.coverImageId) {
    return <div className="cover-placeholder">Cover unavailable</div>;
  }

  return (
    <img
      className="book-cover"
      src={API_URL + '/books/' + book._id + '/cover?v=' + book.coverImageId}
      alt={'Cover of ' + book.title}
      onError={() => setFailedCover(book.coverImageId)}
    />
  );
}
