import { type DomainError, domainError } from '../../../shared/core/domain-error.js';

export type InventoryError = DomainError<
  | 'OFFER_NOT_FOUND'
  | 'OFFER_NOT_OPEN'
  | 'SOLD_OUT'
  | 'ALREADY_RESERVED'
  | 'PLAYER_LIMIT_EXCEEDED'
  | 'RESERVATION_NOT_FOUND'
>;

export const offerNotFound = (): InventoryError =>
  domainError('OFFER_NOT_FOUND', 'Offer not found');
export const offerNotOpen = (): InventoryError =>
  domainError('OFFER_NOT_OPEN', 'The drop has not opened yet');
export const soldOut = (): InventoryError => domainError('SOLD_OUT', 'Not enough units left');
export const alreadyReserved = (): InventoryError =>
  domainError('ALREADY_RESERVED', 'You already hold an active reservation for this offer');
export const playerLimitExceeded = (limit: number): InventoryError =>
  domainError('PLAYER_LIMIT_EXCEEDED', `This offer allows at most ${limit} units per player`);
export const reservationNotFound = (): InventoryError =>
  domainError('RESERVATION_NOT_FOUND', 'Reservation not found');
