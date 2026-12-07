import { err, ok, type Result } from '../../../../shared/core/result.js';
import type { SessionPlayer } from '../../../../shared/http/session.js';
import { isPasswordMatch } from '../../../../shared/security/password-hash.js';
import {
  type IdentityError,
  invalidCredentials,
  type Player,
  type PlayerRepository,
} from '../../domain/index.js';

const toSession = (player: Player): SessionPlayer => ({
  id: player.id,
  username: player.username,
  role: player.role,
});

export class AuthService {
  constructor(private readonly players: PlayerRepository) {}

  async login(username: string, password: string): Promise<Result<SessionPlayer, IdentityError>> {
    const player = await this.players.findByUsername(username);
    if (player === null) return err(invalidCredentials());
    const isMatch = await isPasswordMatch(password, player.passwordHash);
    return isMatch ? ok(toSession(player)) : err(invalidCredentials());
  }

  // Cookie value -> player; null means the session is stale or forged.
  async resolveSession(playerId: string): Promise<SessionPlayer | null> {
    const player = await this.players.findById(playerId);
    return player === null ? null : toSession(player);
  }
}
