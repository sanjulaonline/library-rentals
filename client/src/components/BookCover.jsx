import { useState } from 'react';
import { API_URL } from '../services/api';

export default function BookCover({ book, lookup = false, loading = 'lazy' }) {
  const [failedCover, setFailedCover] = useState();
  const cover = book.coverImageId ?? (lookup ? book._id : null);
  if (!cover || failedCover === cover) {
    return <div className="cover-placeholder">Cover unavailable</div>;
  }

  return (
    <img
      className="book-cover"
      src={API_URL + '/books/' + book._id + '/cover?v=' + cover}
      alt={'Cover of ' + book.title}
      loading={loading}
      onError={() => setFailedCover(cover)}
    />
  );
}
