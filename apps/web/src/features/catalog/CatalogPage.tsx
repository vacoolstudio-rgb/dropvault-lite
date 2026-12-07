import { type JSX, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { toApiError } from '../../shared/api/api-error.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

import { useGamesQuery, useOffersQuery } from './catalog.api.js';
import {
  type OfferFilters as Filters,
  parseOfferFilters,
  serializeOfferFilters,
  toOfferQueryArgs,
} from './filters-codec.js';
import { OfferCard } from './OfferCard.js';
import { OfferFilters } from './OfferFilters.js';
import { Pager } from './Pager.js';

const PAGE_SIZE = 12;
const NO_GAMES: never[] = [];

export function CatalogPage(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseOfferFilters(searchParams), [searchParams]);
  const queryArgs = useMemo(() => toOfferQueryArgs(filters, PAGE_SIZE), [filters]);
  const games = useGamesQuery();
  const offers = useOffersQuery(queryArgs);

  const onChange = useCallback(
    (patch: Partial<Filters>) => {
      setSearchParams(serializeOfferFilters({ ...filters, ...patch }), { replace: true });
    },
    [filters, setSearchParams],
  );
  const onPage = useCallback((page: number) => onChange({ page }), [onChange]);

  return (
    <div>
      <h2>Drops</h2>
      <OfferFilters filters={filters} games={games.data?.items ?? NO_GAMES} onChange={onChange} />
      {offers.error !== undefined && <ErrorNotice error={toApiError(offers.error)} />}
      {offers.isLoading && <p className="muted">Loading drops…</p>}
      {offers.data?.items.length === 0 && <p className="muted">No drops match these filters.</p>}
      {offers.data !== undefined && (
        <>
          <div className="grid" aria-busy={offers.isFetching}>
            {offers.data.items.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
          <Pager
            page={offers.data.page}
            pageSize={offers.data.pageSize}
            total={offers.data.total}
            onPage={onPage}
          />
        </>
      )}
    </div>
  );
}
