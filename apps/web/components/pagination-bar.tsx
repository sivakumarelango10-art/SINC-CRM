"use client";

export function PaginationBar({
  page,
  totalPages,
  total,
  loading,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  if (total === 0) return null;
  return (
    <div className="pagination-bar">
      <span>
        Page {page} of {totalPages} · {total.toLocaleString("en-IN")} total
      </span>
      {totalPages > 1 && (
        <div className="pagination-actions">
          <button
            type="button"
            className="button-secondary"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
