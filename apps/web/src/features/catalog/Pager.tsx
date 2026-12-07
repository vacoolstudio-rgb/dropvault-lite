import { memo, useCallback } from 'react';

import { Button } from '../../shared/ui/Button.js';

interface PagerProps {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly onPage: (page: number) => void;
}

function PagerView({ page, pageSize, total, onPage }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const previous = useCallback(() => onPage(page - 1), [onPage, page]);
  const next = useCallback(() => onPage(page + 1), [onPage, page]);
  return (
    <nav className="pager" aria-label="Pagination">
      <Button variant="secondary" disabled={page <= 1} onClick={previous}>
        Previous
      </Button>
      <span className="muted">
        Page {page} of {pages} · {total} offers
      </span>
      <Button variant="secondary" disabled={page >= pages} onClick={next}>
        Next
      </Button>
    </nav>
  );
}

export const Pager = memo(PagerView);
