import { type DomainError, domainError } from '../../../shared/core/domain-error.js';

export type CheckoutError = DomainError<
  | 'RESERVATION_NOT_FOUND'
  | 'WEBHOOK_EVENT_MISMATCH'
  | 'RESERVATION_NOT_ACTIVE'
  | 'PAYMENT_NOT_FOUND'
  | 'PAYMENT_NOT_PENDING'
  | 'INVALID_SIGNATURE'
  | 'PROVIDER_DELIVERY_FAILED'
>;

export const reservationNotFound = (): CheckoutError =>
  domainError('RESERVATION_NOT_FOUND', 'Reservation not found');
export const webhookEventMismatch = (): CheckoutError =>
  domainError('WEBHOOK_EVENT_MISMATCH', 'This event id was already delivered for another payment');
export const reservationNotActive = (): CheckoutError =>
  domainError('RESERVATION_NOT_ACTIVE', 'The reservation is no longer active');
export const paymentNotFound = (): CheckoutError =>
  domainError('PAYMENT_NOT_FOUND', 'Payment not found');
export const paymentNotPending = (status: string): CheckoutError =>
  domainError('PAYMENT_NOT_PENDING', `Payment is already ${status}`);
export const invalidSignature = (): CheckoutError =>
  domainError('INVALID_SIGNATURE', 'Webhook signature does not match');
export const providerDeliveryFailed = (reason: string): CheckoutError =>
  domainError('PROVIDER_DELIVERY_FAILED', `The provider could not deliver the webhook: ${reason}`);
