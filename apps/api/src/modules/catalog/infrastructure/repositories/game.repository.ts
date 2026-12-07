import type { Db } from '../../../../shared/db/prisma.client.js';
import type { Game, GameRepository } from '../../domain/index.js';

export class PrismaGameRepository implements GameRepository {
  constructor(private readonly db: Db) {}

  findAll(): Promise<readonly Game[]> {
    return this.db.game.findMany({
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
}
