import { RESERVATION_MAX_QTY } from '@dropvault/contracts';
import { type JSX, useCallback, useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { useAppDispatch, useAppSelector } from '../../app/hooks.js';
import { toRequestFailure } from '../../shared/api/api-error.js';
import { api } from '../../shared/api/api.js';
import { useOfferStatus, useReservationStatus } from '../../shared/time/status.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';
import { useOfferQuery } from '../catalog/catalog.api.js';
import { useCreatePaymentMutation } from '../checkout/checkout.api.js';

import { OfferDetails } from './OfferDetails.js';
import { ReservationPanel } from './ReservationPanel.js';
import { useMyReservationsQuery, useReserveMutation } from './reservations.api.js';
import { ReserveForm } from './ReserveForm.js';

const OFFER_POLL_MS = 2000;
const RESERVATIONS_POLL_MS = 5000;
const FAR_PAST = '2000-01-01T00:00:00.000Z';

export function OfferPage(): JSX.Element {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const isSignedIn = useAppSelector((state) => state.session.player !== null);
  const signInState = useMemo(() => ({ from: `/offers/${id}` }), [id]);
  const offer = useOfferQuery(id, { pollingInterval: OFFER_POLL_MS, skipPollingIfUnfocused: true });
  // The player's reservation for this offer, straight from the cache (status still server-side).
  const mine = useMyReservationsQuery(undefined, {
    skip: !isSignedIn,
    pollingInterval: RESERVATIONS_POLL_MS,
    skipPollingIfUnfocused: true,
    // primitives only, and no isFetching: a poll every 5 s must not re-render the page
    selectFromResult: ({ data }) => {
      const row = data?.items.find(
        (reservation) => reservation.offerId === id && reservation.status === 'active',
      );
      return {
        reservationId: row?.id ?? null,
        qty: row?.qty ?? 0,
        expiresAt: row?.expiresAt ?? FAR_PAST,
      };
    },
  });
  const [reserve, reserveState] = useReserveMutation();
  const [createPayment, paymentState] = useCreatePaymentMutation();

  const offerStatus = useOfferStatus(offer.data?.opensAt ?? FAR_PAST, offer.data?.available ?? 0);
  const reservationStatus = useReservationStatus(
    mine.reservationId === null ? 'expired' : 'active',
    mine.expiresAt,
  );
  const hasLiveReservation = mine.reservationId !== null && reservationStatus === 'active';

  // The second the window ends the server is asked again; it is the judge of what was released.
  useEffect(() => {
    if (reservationStatus === 'expired' && mine.reservationId !== null) {
      dispatch(api.util.invalidateTags(['Reservation', { type: 'Offer', id }]));
    }
  }, [dispatch, id, mine.reservationId, reservationStatus]);

  const onReserve = useCallback(
    (qty: number) => {
      void reserve({ offerId: id, qty });
    },
    [reserve, id],
  );
  const onPay = useCallback(() => {
    const reservationId = mine.reservationId;
    if (reservationId === null) return;
    void (async () => {
      try {
        const payment = await createPayment({ reservationId }).unwrap();
        await navigate(`/pay/${payment.id}`);
      } catch {
        // the failure is already in paymentState.error and rendered by ErrorNotice
      }
    })();
  }, [createPayment, mine.reservationId, navigate]);

  const reserveFailure = useMemo(
    () => (reserveState.error === undefined ? null : toRequestFailure(reserveState.error)),
    [reserveState.error],
  );
  const paymentFailure = useMemo(
    () => (paymentState.error === undefined ? null : toRequestFailure(paymentState.error)),
    [paymentState.error],
  );

  if (offer.isLoading) return <p className="muted">Loading offer…</p>;
  if (offer.error !== undefined && offer.data === undefined)
    return <ErrorNotice error={toRequestFailure(offer.error)} />;
  const data = offer.data;
  if (data === undefined) return <p className="muted">Offer not found.</p>;

  const maxQty = Math.min(
    RESERVATION_MAX_QTY,
    data.perPlayerLimit ?? RESERVATION_MAX_QTY,
    Math.max(data.available, 0),
  );
  return (
    <div>
      <p>
        <Link to="/offers">← All drops</Link>
      </p>
      {offer.error !== undefined && <ErrorNotice error={toRequestFailure(offer.error)} />}
      <OfferDetails
        name={data.name}
        gameName={data.gameName}
        category={data.category}
        priceMinor={data.priceMinor}
        currency={data.currency}
        opensAt={data.opensAt}
        stockTotal={data.stockTotal}
        stockReserved={data.stockReserved}
        available={data.available}
        perPlayerLimit={data.perPlayerLimit}
      />
      <h3>Reserve</h3>
      {!isSignedIn && (
        <p>
          <Link to="/login" state={signInState} className="btn">
            Sign in to reserve
          </Link>
        </p>
      )}
      {isSignedIn && hasLiveReservation ? (
        <ReservationPanel
          qty={mine.qty}
          expiresAt={mine.expiresAt}
          isBusy={paymentState.isLoading}
          error={paymentFailure}
          onPay={onPay}
        />
      ) : null}
      {isSignedIn && !hasLiveReservation ? (
        <ReserveForm
          status={offerStatus}
          maxQty={maxQty}
          isBusy={reserveState.isLoading}
          error={reserveFailure}
          onReserve={onReserve}
        />
      ) : null}
    </div>
  );
}
