import { type Db, Prisma } from '../../../../shared/db/prisma.client.js';
import type { Offer, OfferListQuery, OfferListReader, OfferPage } from '../../domain/index.js';

interface OfferListRow {
  id: string;
  game_id: string;
  game_name: string;
  name: string;
  category: Offer['category'];
  price_minor: number;
  currency: string;
  opens_at: Date;
  stock_total: number;
  stock_reserved: number;
  stock_sold: number;
  per_player_limit: number | null;
  total: number;
}

// LIKE wildcards in the search text are literal characters, not patterns.
const likePattern = (text: string): string => {
  const escaped = text.replaceAll(/[\\%_]/g, String.raw`\$&`);
  return `%${escaped}%`;
};

// One query: filters, stable order (opens_at, id) and the total via a window function.
export class OfferListReadModel implements OfferListReader {
  constructor(private readonly db: Db) {}

  // A page past the end carries no window total; count the filtered set separately.
  private async count(conditions: Prisma.Sql[]): Promise<number> {
    const rows = await this.db.$queryRaw<{ total: number }[]>`
      SELECT COUNT(*)::int AS total
      FROM offers o
      JOIN games g ON g.id = o.game_id
      JOIN offer_inventory i ON i.offer_id = o.id
      WHERE ${Prisma.join(conditions, ' AND ')}`;
    return rows[0]?.total ?? 0;
  }

  async findPage(query: OfferListQuery, now: Date): Promise<OfferPage> {
    const conditions: Prisma.Sql[] = [Prisma.sql`TRUE`];
    if (query.q !== undefined) conditions.push(Prisma.sql`o.name ILIKE ${likePattern(query.q)}`);
    if (query.gameId !== undefined) conditions.push(Prisma.sql`o.game_id = ${query.gameId}::uuid`);
    if (query.category !== undefined) {
      conditions.push(Prisma.sql`o.category = ${query.category}::"OfferCategory"`);
    }
    if (query.opensFrom !== undefined)
      conditions.push(Prisma.sql`o.opens_at >= ${query.opensFrom}::timestamptz`);
    if (query.opensTo !== undefined)
      conditions.push(Prisma.sql`o.opens_at <= ${query.opensTo}::timestamptz`);
    if (query.live === true) {
      conditions.push(
        Prisma.sql`o.opens_at <= ${now}::timestamptz AND i.stock_total - i.stock_reserved - i.stock_sold > 0`,
      );
    }
    const offset = (query.page - 1) * query.pageSize;
    const rows = await this.db.$queryRaw<OfferListRow[]>`
      SELECT o.id, o.game_id, g.name AS game_name, o.name, o.category, o.price_minor, o.currency, o.opens_at,
             i.stock_total, i.stock_reserved, i.stock_sold, i.per_player_limit, COUNT(*) OVER()::int AS total
      FROM offers o
      JOIN games g ON g.id = o.game_id
      JOIN offer_inventory i ON i.offer_id = o.id
      WHERE ${Prisma.join(conditions, ' AND ')}
      ORDER BY o.opens_at ASC, o.id ASC
      LIMIT ${query.pageSize} OFFSET ${offset}`;
    return {
      items: rows.map((row) => ({
        id: row.id,
        gameId: row.game_id,
        gameName: row.game_name,
        name: row.name,
        category: row.category,
        priceMinor: row.price_minor,
        currency: row.currency,
        opensAt: row.opens_at,
        stockTotal: row.stock_total,
        stockReserved: row.stock_reserved,
        stockSold: row.stock_sold,
        perPlayerLimit: row.per_player_limit,
      })),
      total: rows[0]?.total ?? (await this.count(conditions)),
    };
  }
}
