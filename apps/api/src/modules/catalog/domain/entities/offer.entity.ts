import type { OfferCategory } from '@dropvault/contracts';

export interface Offer {
  readonly id: string;
  readonly gameId: string;
  readonly gameName: string;
  readonly name: string;
  readonly category: OfferCategory;
  readonly priceMinor: number;
  readonly currency: string;
  readonly opensAt: Date;
  readonly stockTotal: number;
  readonly stockReserved: number;
  readonly stockSold: number;
  readonly perPlayerLimit: number | null;
}

// What the list and the detail page show; never below zero by invariant 2.
export const availableUnits = (offer: Offer): number =>
  offer.stockTotal - offer.stockReserved - offer.stockSold;
