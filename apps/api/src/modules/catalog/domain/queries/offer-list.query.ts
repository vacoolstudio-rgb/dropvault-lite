import type { OfferCategory } from '@dropvault/contracts';

import type { Offer } from '../entities/offer.entity.js';

export interface OfferListQuery {
  readonly q?: string;
  readonly gameId?: string;
  readonly category?: OfferCategory;
  readonly opensFrom?: Date;
  readonly opensTo?: Date;
  // live = already open and with units available at `now`
  readonly live?: boolean;
  readonly page: number;
  readonly pageSize: number;
}

export interface OfferPage {
  readonly items: readonly Offer[];
  readonly total: number;
}

export interface OfferListReader {
  findPage(query: OfferListQuery, now: Date): Promise<OfferPage>;
}
