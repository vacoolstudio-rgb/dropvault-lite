import type { Game } from '../entities/game.entity.js';

export interface GameRepository {
  findAll(): Promise<readonly Game[]>;
}
