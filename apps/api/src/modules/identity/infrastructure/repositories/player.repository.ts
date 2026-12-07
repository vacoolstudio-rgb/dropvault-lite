import type { Db } from '../../../../shared/db/prisma.client.js';
import type { Player, PlayerRepository } from '../../domain/index.js';

export class PrismaPlayerRepository implements PlayerRepository {
  constructor(private readonly db: Db) {}

  findByUsername(username: string): Promise<Player | null> {
    return this.db.player.findUnique({ where: { username } });
  }

  findById(id: string): Promise<Player | null> {
    return this.db.player.findUnique({ where: { id } });
  }
}
