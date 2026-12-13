import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render?: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: number | string;
  hidden?: boolean;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  empty?: ReactNode;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
}

export function DataTable<T>({ columns, rows, rowKey, loading, onRowClick, selectedKey, empty, page, pageSize, total, onPageChange }: Props<T>) {
  const { t } = useTranslation();
  const cols = columns.filter((c) => !c.hidden);
  const pages = total && pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  return (
    <div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key} className={c.align ? `align-${c.align}` : undefined} style={{ width: c.width }}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && !rows.length
              ? Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    {cols.map((c) => (
                      <td key={c.key}>
                        <Skeleton height={14} />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => {
                  const key = rowKey(row);
                  return (
                    <tr
                      key={key}
                      className={`${onRowClick ? 'clickable' : ''} ${selectedKey === key ? 'selected' : ''}`}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                    >
                      {cols.map((c) => (
                        <td key={c.key} className={c.align ? `align-${c.align}` : undefined}>
                          {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '')}
                        </td>
                      ))}
                    </tr>
                  );
                })}
          </tbody>
        </table>
        {!loading && !rows.length && (empty ?? <EmptyState title={t('common.noResults')} text={t('common.noResultsHint')} />)}
      </div>
      {onPageChange && total !== undefined && total > 0 && (
        <div className="table-footer">
          <span>{t('common.shown', { count: total })}</span>
          <div className="row" style={{ gap: 8 }}>
            <span>{t('common.page', { page, pages })}</span>
            <button className="btn btn-secondary btn-icon btn-sm" disabled={!page || page <= 1} onClick={() => onPageChange((page ?? 1) - 1)} aria-label={t('common.prev')}>
              <ChevronLeft size={16} />
            </button>
            <button className="btn btn-secondary btn-icon btn-sm" disabled={!page || page >= pages} onClick={() => onPageChange((page ?? 1) + 1)} aria-label={t('common.nextPage')}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
