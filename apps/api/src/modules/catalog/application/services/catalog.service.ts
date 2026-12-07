import { randomUUID } from 'node:crypto';

import type { OfferDraft } from '@dropvault/contracts';

import type { Clock } from '../../../../shared/core/clock.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import {
  type CatalogError,
  type Game,
  gameNotFound,
  type Offer,
  type OfferListQuery,
  type OfferListReader,
  offerNotFound,
  type OfferPage,
  type OfferRepository,
  type GameRepository,
} from '../../domain/index.js';

export interface CatalogServiceDependencies {
  readonly clock: Clock;
  readonly offers: OfferRepository;
  readonly offerList: OfferListReader;
  readonly games: GameRepository;
}

export class CatalogService {
  constructor(private readonly deps: CatalogServiceDependencies) {}

  listGames(): Promise<readonly Game[]> {
    return this.deps.games.findAll();
  }

  listOffers(query: OfferListQuery): Promise<OfferPage> {
    return this.deps.offerList.findPage(query, this.deps.clock.now());
  }

  async getOffer(id: string): Promise<Result<Offer, CatalogError>> {
    const offer = await this.deps.offers.findById(id);
    return offer === null ? err(offerNotFound()) : ok(offer);
  }

  async createOffer(draft: OfferDraft): Promise<Result<Offer, CatalogError>> {
    const created = await this.deps.offers.create({
      id: randomUUID(),
      gameId: draft.gameId,
      name: draft.name,
      category: draft.category,
      priceMinor: draft.priceMinor,
      currency: draft.currency,
      opensAt: new Date(draft.opensAt),
      stockTotal: draft.stockTotal,
      perPlayerLimit: draft.perPlayerLimit ?? null,
      now: this.deps.clock.now(),
    });
    return created === null ? err(gameNotFound()) : ok(created);
  }
}
