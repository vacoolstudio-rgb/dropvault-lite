import type { Player } from '../entities/player.entity.js';

export interface PlayerRepository {
  findByUsername(username: string): Promise<Player | null>;
  findById(id: string): Promise<Player | null>;
}
