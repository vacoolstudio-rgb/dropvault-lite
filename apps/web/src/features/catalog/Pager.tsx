import { memo, useCallback } from 'react';

import { Button } from '../../shared/ui/Button.js';

import { MAX_PAGE } from './offers-filter.js';

interface PagerProps {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly onPage: (page: number) => void;
}

function PagerView({ page, pageSize, total, onPage }: PagerProps) {
  // the contract caps page at 100; the pager never offers a page the API would refuse
  const pages = Math.min(MAX_PAGE, Math.max(1, Math.ceil(total / pageSize)));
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
