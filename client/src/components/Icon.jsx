const paths = {
  book: 'M12 6c-2.4-2-5.8-2.5-9-1v14c3.2-1.5 6.6-1 9 1 2.4-2 5.8-2.5 9-1V5c-3.2-1.5-6.6-1-9 1Zm0 0v14',
  browse: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z',
  cart: 'M3 4h2l2.5 11h11l2-8H6m3 12h.01m8 0h.01',
  rentals: 'M5 12a7 7 0 1 1 2 5m-2-11v6h6m1-4v4l3 2',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1',
  logout: 'M11 5H5v14h6m4-12 5 5-5 5m5-5H9',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.8 4.2L20 20',
  arrow: 'M6 18 18 6M8 6h10v10',
};

export default function Icon({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
