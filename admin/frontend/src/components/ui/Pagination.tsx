'use client';

interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({ page, pageSize, totalItems, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const firstItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const lastItem = Math.min(safePage * pageSize, totalItems);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    number => number === 1 || number === totalPages || Math.abs(number - safePage) <= 1,
  );

  return (
    <nav className="data-pagination" aria-label="Paginacja tabeli">
      <span className="data-pagination__summary">
        {firstItem}–{lastItem} z {totalItems}
      </span>
      <div className="data-pagination__controls">
        <button
          type="button"
          className="btn data-pagination__button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage === 1}
        >
          ← Poprzednia
        </button>
        <div className="data-pagination__pages">
          {pageNumbers.map((number, index) => {
            const previous = pageNumbers[index - 1];
            return (
              <span key={number} style={{ display: 'contents' }}>
                {previous && number - previous > 1 && <span className="data-pagination__ellipsis">…</span>}
                <button
                  type="button"
                  className={`data-pagination__page ${number === safePage ? 'is-active' : ''}`}
                  aria-current={number === safePage ? 'page' : undefined}
                  aria-label={`Strona ${number}`}
                  onClick={() => onPageChange(number)}
                >
                  {number}
                </button>
              </span>
            );
          })}
        </div>
        <button
          type="button"
          className="btn data-pagination__button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage === totalPages}
        >
          Następna →
        </button>
      </div>
    </nav>
  );
}
