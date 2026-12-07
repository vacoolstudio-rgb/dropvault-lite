import type { Clock } from '../../../../shared/core/clock.interface.js';
import type { IdGenerator } from '../../../../shared/core/id-generator.interface.js';
import type { Logger } from '../../../../shared/core/logger.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import type { TtlCache } from '../../../../shared/core/ttl-cache.interface.js';
import {
  type CatalogError,
  type Game,
  gameNotFound,
  type NewOffer,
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
  readonly ids: IdGenerator;
  readonly offers: OfferRepository;
  readonly offerList: OfferListReader;
  readonly games: GameRepository;
  readonly gamesCache: TtlCache<'all', readonly Game[]>;
  readonly logger: Logger;
}

export class CatalogService {
  constructor(private readonly deps: CatalogServiceDependencies) {}

  // the games list changes only when an admin adds one: served from a short cache
  async listGames(): Promise<readonly Game[]> {
    const cached = this.deps.gamesCache.get('all');
    if (cached !== undefined) return cached;
    const games = await this.deps.games.findAll();
    this.deps.gamesCache.set('all', games);
    return games;
  }

  listOffers(query: OfferListQuery): Promise<OfferPage> {
    return this.deps.offerList.findPage(query, this.deps.clock.now());
  }

  async getOffer(id: string): Promise<Result<Offer, CatalogError>> {
    const offer = await this.deps.offers.findById(id);
    return offer === null ? err(offerNotFound()) : ok(offer);
  }

  async createOffer(newOffer: NewOffer, actorId: string): Promise<Result<Offer, CatalogError>> {
    const created = await this.deps.offers.create({
      ...newOffer,
      id: this.deps.ids.next(),
      now: this.deps.clock.now(),
    });
    if (created === null) return err(gameNotFound());
    this.deps.logger.info('admin.offer_created', { offerId: created.id, playerId: actorId });
    return ok(created);
  }
}
