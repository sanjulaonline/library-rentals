import { createContext, useContext, useEffect, useState } from 'react';
import { api, bearer, errorMessage } from '../services/api';

const CartContext = createContext(null);
const guestKey = 'library-guest-cart';

function readGuest() {
  try {
    const cart = JSON.parse(localStorage.getItem(guestKey));
    return cart?.id && Array.isArray(cart.items) ? cart : null;
  } catch {
    return null;
  }
}

function sameItem(item, bookId, format) {
  return item.book._id === bookId && item.format === format;
}

export function CartProvider({ token, children }) {
  const [guest, setGuest] = useState(readGuest);
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [working, setWorking] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [mergeError, setMergeError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const options = { ...bearer(token), signal: controller.signal };

    async function loadCart() {
      setLoading(true);
      setLoadError('');
      setMergeError(null);
      const pending = readGuest();
      try {
        if (pending?.items.length) {
          try {
            const { data } = await api.post('/cart/merge', {
              mergeId: pending.id,
              items: pending.items.map(({ book, format, quantity }) => ({ book: book._id, format, quantity })),
            }, options);
            if (controller.signal.aborted) return;
            if (readGuest()?.id === pending.id) localStorage.removeItem(guestKey);
            setGuest(readGuest());
            setCart(data);
            return;
          } catch (error) {
            if (controller.signal.aborted) return;
            const status = error.response?.status;
            setMergeError({
              message: errorMessage(error),
              canEdit: [400, 404, 409, 413].includes(status),
            });
          }
        }
        const { data } = await api.get('/cart', options);
        if (!controller.signal.aborted) setCart(data);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(errorMessage(error));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    loadCart();
    return () => controller.abort();
  }, [token, attempt]);

  function saveGuest(items, rentalFee = readGuest()?.rentalFee) {
    const next = items.length ? { id: crypto.randomUUID(), items, rentalFee } : null;
    if (next) localStorage.setItem(guestKey, JSON.stringify(next));
    else localStorage.removeItem(guestKey);
    setGuest(next);
    if (!next) setMergeError(null);
  }

  function writeGuestItem(book, format, quantity, rentalFee, add = false) {
    const items = readGuest()?.items ?? [];
    const index = items.findIndex((item) => sameItem(item, book._id, format));
    const requested = add ? (items[index]?.quantity ?? 0) + quantity : quantity;
    const stock = book.formats.find((entry) => entry.format === format)?.availableCopies ?? 0;
    if (!Number.isSafeInteger(requested) || requested < 1) throw new Error('Quantity must be a positive integer.');
    if (requested > stock) throw new Error(book.title + ' has ' + stock + ' copies available in ' + format + '.');
    const item = { book, format, quantity: requested };
    if (index === -1) items.push(item);
    else items[index] = item;
    saveGuest(items, rentalFee);
  }

  async function updateServerCart(method, path, data, params) {
    setWorking(true);
    try {
      const response = await api.request({ method, url: path, data, params, ...bearer(token) });
      setCart(response.data);
    } finally {
      setWorking(false);
    }
  }

  async function addItem(book, format, quantity, rentalFee) {
    if (token) {
      await updateServerCart('POST', '/cart/items', { book: book._id, format, quantity });
    } else {
      writeGuestItem(book, format, quantity, rentalFee, true);
    }
  }

  async function updateItem(book, format, quantity, guestItem = false) {
    if (token && !guestItem) {
      await updateServerCart('PUT', '/cart/items/' + book._id, { format, quantity });
    } else {
      setWorking(true);
      try {
        const { data } = await api.get('/books/' + book._id);
        writeGuestItem(data.book, format, quantity, data.rentalFee);
      } finally {
        setWorking(false);
      }
    }
  }

  async function removeItem(book, format, guestItem = false) {
    if (token && !guestItem) {
      await updateServerCart('DELETE', '/cart/items/' + book._id, undefined, { format });
    } else {
      saveGuest((readGuest()?.items ?? []).filter((item) => !sameItem(item, book._id, format)));
    }
  }

  async function checkout() {
    setWorking(true);
    try {
      const { data } = await api.post('/orders/checkout', undefined, bearer(token));
      setCart((current) => ({ ...current, items: [] }));
      return data;
    } finally {
      setWorking(false);
    }
  }

  const activeCart = token ? cart : guest;
  const value = {
    items: activeCart?.items ?? [],
    pendingGuestItems: token ? guest?.items ?? [] : [],
    rentalFee: activeCart?.rentalFee,
    rentalDays: cart?.rentalDays,
    loading,
    working,
    loadError,
    mergeError,
    retry: () => setAttempt((previous) => previous + 1),
    addItem,
    updateItem,
    removeItem,
    checkout,
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
