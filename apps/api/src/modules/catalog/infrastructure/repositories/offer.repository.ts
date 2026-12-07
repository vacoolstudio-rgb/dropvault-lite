import { PG_FOREIGN_KEY_VIOLATION, pgErrorCode } from '../../../../shared/db/pg-error.js';
import type { Db } from '../../../../shared/db/prisma.client.js';
import type { Offer, OfferDraftCommand, OfferRepository } from '../../domain/index.js';

const OFFER_INCLUDE = { game: { select: { name: true } }, inventory: true } as const;

interface OfferRowShape {
  id: string;
  gameId: string;
  name: string;
  category: Offer['category'];
  priceMinor: number;
  currency: string;
  opensAt: Date;
  game: { name: string };
  inventory: {
    stockTotal: number;
    stockReserved: number;
    stockSold: number;
    perPlayerLimit: number | null;
  } | null;
}

export const toOffer = (row: OfferRowShape): Offer => ({
  id: row.id,
  gameId: row.gameId,
  gameName: row.game.name,
  name: row.name,
  category: row.category,
  priceMinor: row.priceMinor,
  currency: row.currency,
  opensAt: row.opensAt,
  stockTotal: row.inventory?.stockTotal ?? 0,
  stockReserved: row.inventory?.stockReserved ?? 0,
  stockSold: row.inventory?.stockSold ?? 0,
  perPlayerLimit: row.inventory?.perPlayerLimit ?? null,
});

export class PrismaOfferRepository implements OfferRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Offer | null> {
    const row = await this.db.offer.findUnique({ where: { id }, include: OFFER_INCLUDE });
    return row === null ? null : toOffer(row);
  }

  async create(command: OfferDraftCommand): Promise<Offer | null> {
    try {
      const row = await this.db.offer.create({
        data: {
          id: command.id,
          gameId: command.gameId,
          name: command.name,
          category: command.category,
          priceMinor: command.priceMinor,
          currency: command.currency,
          opensAt: command.opensAt,
          createdAt: command.now,
          inventory: {
            create: { stockTotal: command.stockTotal, perPlayerLimit: command.perPlayerLimit },
          },
        },
        include: OFFER_INCLUDE,
      });
      return toOffer(row);
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) return null;
      throw error;
    }
  }
}
