import type { OfferCategory } from '@dropvault/contracts';

import type { Offer } from '../entities/offer.entity.js';

// What the admin asked for, already parsed: the application adds id and time.
export interface NewOffer {
  readonly gameId: string;
  readonly name: string;
  readonly category: OfferCategory;
  readonly priceMinor: number;
  readonly currency: string;
  readonly opensAt: Date;
  readonly stockTotal: number;
  readonly perPlayerLimit: number | null;
}

export interface OfferDraftCommand {
  readonly id: string;
  readonly gameId: string;
  readonly name: string;
  readonly category: OfferCategory;
  readonly priceMinor: number;
  readonly currency: string;
  readonly opensAt: Date;
  readonly stockTotal: number;
  readonly perPlayerLimit: number | null;
  readonly now: Date;
}

export interface OfferRepository {
  findById(id: string): Promise<Offer | null>;
  // Returns null when the game does not exist.
  create(command: OfferDraftCommand): Promise<Offer | null>;
}
