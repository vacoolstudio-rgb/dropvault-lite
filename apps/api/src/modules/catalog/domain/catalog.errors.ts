import { type DomainError, domainError } from '../../../shared/core/domain-error.js';

export type CatalogError = DomainError<'OFFER_NOT_FOUND' | 'GAME_NOT_FOUND'>;

export const offerNotFound = (): CatalogError => domainError('OFFER_NOT_FOUND', 'Offer not found');
export const gameNotFound = (): CatalogError => domainError('GAME_NOT_FOUND', 'Game not found');
