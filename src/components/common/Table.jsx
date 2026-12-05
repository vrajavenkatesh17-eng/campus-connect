import React from 'react';
import Spinner from './Spinner';
import EmptyState from './EmptyState';

export default function Table({
  columns = [],
  data = [],
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There is currently no data in this table.',
  keyField = 'id',
}) {
  if (isLoading) {
    return (
      <div className="w-full bg-surface border border-line rounded-[20px] overflow-hidden p-12 flex flex-col items-center justify-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm text-muted font-medium">Loading data from database...</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="w-full min-w-0">
      {/* Mobile Card List (< 768px) */}
      <div className="md:hidden space-y-3">
        {data.map((row, rowIdx) => (
          <div
            key={row[keyField] || rowIdx}
            className="w-full min-w-0 rounded-[16px] border border-line bg-surface p-4 space-y-2.5 shadow-xs dark:shadow-none"
          >
            {columns.map((col, colIdx) => {
              const cellContent = col.render ? col.render(row, rowIdx) : row[col.key];
              return (
                <div
                  key={col.key || colIdx}
                  className="flex flex-col xs:flex-row xs:items-start xs:justify-between gap-1 border-b border-line/40 last:border-b-0 pb-2 last:pb-0 min-w-0"
                >
                  {col.header ? (
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted shrink-0">
                      {col.header}
                    </span>
                  ) : null}
                  <div className="text-sm text-ink min-w-0 break-words">
                    {cellContent}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Tablet & Desktop Table (>= 768px) with visible scroll shadow */}
      <div
        data-scroll-container="true"
        className="hidden md:block w-full overflow-x-auto scroll-shadow-x rounded-[20px] border border-line bg-surface shadow-sm dark:shadow-none"
      >
        <table className="min-w-full divide-y divide-line text-left text-sm">
          <thead className="bg-surface-2/70">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  scope="col"
                  className={`px-6 py-3.5 font-semibold text-muted text-xs uppercase tracking-wider ${
                    col.className || ''
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {data.map((row, rowIdx) => (
              <tr
                key={row[keyField] || rowIdx}
                className="hover:bg-surface-2/50 transition-colors"
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={col.key || colIdx}
                    className={`px-6 py-4 text-ink ${
                      col.cellClassName || ''
                    }`}
                  >
                    {col.render ? col.render(row, rowIdx) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
