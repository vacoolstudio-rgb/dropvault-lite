import type { OfferDraft } from '@dropvault/contracts';
import { type JSX, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { toRequestFailure } from '../../shared/api/api-error.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';
import { useGamesQuery } from '../catalog/catalog.api.js';
import { MAX_PAGE } from '../catalog/offers-filter.js';
import { Pager } from '../catalog/Pager.js';

import { useAdminOrdersQuery, useCreateOfferMutation } from './admin.api.js';
import { DropForm } from './DropForm.js';
import { OrdersTable } from './OrdersTable.js';

const PAGE_SIZE = 20;
const NO_GAMES: never[] = [];
const NO_ORDERS: never[] = [];

const pageFrom = (params: URLSearchParams): number => {
  const page = Math.trunc(Number(params.get('page') ?? '1'));
  return Number.isSafeInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1;
};

export function AdminPage(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = useMemo(() => pageFrom(searchParams), [searchParams]);
  const games = useGamesQuery();
  const orders = useAdminOrdersQuery({ page, pageSize: PAGE_SIZE });
  const [createOffer, creation] = useCreateOfferMutation();

  const onCreate = useCallback(
    (draft: OfferDraft) => {
      void createOffer(draft);
    },
    [createOffer],
  );
  const onPage = useCallback(
    (next: number) => setSearchParams(next > 1 ? { page: String(next) } : {}),
    [setSearchParams],
  );
  const creationFailure = useMemo(
    () => (creation.error === undefined ? null : toRequestFailure(creation.error)),
    [creation.error],
  );
  const ordersFailure = orders.error === undefined ? null : toRequestFailure(orders.error);

  return (
    <div>
      <h2>Admin</h2>
      <DropForm
        key={creation.data?.id ?? 'new'}
        games={games.data?.items ?? NO_GAMES}
        isBusy={creation.isLoading}
        error={creationFailure}
        createdName={creation.data?.name ?? null}
        onCreate={onCreate}
      />
      <h3>Orders</h3>
      {ordersFailure !== null && <ErrorNotice error={ordersFailure} />}
      {orders.isLoading ? <p className="muted">Loading orders…</p> : null}
      <OrdersTable items={orders.data?.items ?? NO_ORDERS} />
      {orders.data !== undefined && (
        <Pager
          page={orders.data.page}
          pageSize={orders.data.pageSize}
          total={orders.data.total}
          onPage={onPage}
        />
      )}
    </div>
  );
}
