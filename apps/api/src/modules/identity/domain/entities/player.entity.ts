import type { PlayerRole } from '@dropvault/contracts';

export interface Player {
  readonly id: string;
  readonly username: string;
  readonly passwordHash: string;
  readonly role: PlayerRole;
  readonly createdAt: Date;
}
