import { type JSX, useCallback, useDeferredValue, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { toRequestFailure } from '../../shared/api/api-error.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

import { useGamesQuery, useOffersQuery } from './catalog.api.js';
import { OfferCard } from './OfferCard.js';
import { OfferFilters } from './OfferFilters.js';
import {
  type OfferFilters as Filters,
  parseOfferFilters,
  serializeOfferFilters,
  toOfferQueryArgs,
} from './offers-filter.js';
import { Pager } from './Pager.js';

const PAGE_SIZE = 12;
const LIST_POLL_MS = 5000;
const NO_GAMES: never[] = [];

export function CatalogPage(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseOfferFilters(searchParams), [searchParams]);
  // Typing never blocks the current list: the query follows the deferred value of the filters.
  const deferredFilters = useDeferredValue(filters);
  const queryArgs = useMemo(() => toOfferQueryArgs(deferredFilters, PAGE_SIZE), [deferredFilters]);
  const games = useGamesQuery();
  const offers = useOffersQuery(queryArgs, {
    pollingInterval: LIST_POLL_MS,
    skipPollingIfUnfocused: true,
  });

  const onSearch = useCallback(
    (q: string) =>
      setSearchParams(serializeOfferFilters({ ...filters, q, page: 1 }), { replace: true }),
    [filters, setSearchParams],
  );
  const onChange = useCallback(
    (patch: Partial<Filters>) => setSearchParams(serializeOfferFilters({ ...filters, ...patch })),
    [filters, setSearchParams],
  );
  const onPage = useCallback((page: number) => onChange({ page }), [onChange]);

  const failure = offers.error === undefined ? null : toRequestFailure(offers.error);
  const data = offers.data;
  return (
    <div>
      <h2>Drops</h2>
      <OfferFilters
        q={filters.q}
        gameId={filters.gameId}
        category={filters.category}
        opensFrom={filters.opensFrom}
        opensTo={filters.opensTo}
        live={filters.live}
        games={games.data?.items ?? NO_GAMES}
        onSearch={onSearch}
        onChange={onChange}
      />
      {failure !== null && <ErrorNotice error={failure} />}
      {offers.isLoading ? <p className="muted">Loading drops…</p> : null}
      {data?.items.length === 0 && <p className="muted">No drops match these filters.</p>}
      {data !== undefined && (
        <>
          <div className="grid" aria-busy={offers.isFetching}>
            {data.items.map((offer) => (
              <OfferCard
                key={offer.id}
                id={offer.id}
                name={offer.name}
                gameName={offer.gameName}
                category={offer.category}
                priceMinor={offer.priceMinor}
                currency={offer.currency}
                opensAt={offer.opensAt}
                stockTotal={offer.stockTotal}
                stockReserved={offer.stockReserved}
                available={offer.available}
                perPlayerLimit={offer.perPlayerLimit}
              />
            ))}
          </div>
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={onPage} />
        </>
      )}
    </div>
  );
}
