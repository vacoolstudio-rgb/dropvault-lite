import type { Logger } from '../../../../shared/core/logger.interface.js';
import { err, ok, type Result } from '../../../../shared/core/result.js';
import type { TtlCache } from '../../../../shared/core/ttl-cache.interface.js';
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
  constructor(
    private readonly players: PlayerRepository,
    // resolved sessions are cached briefly: one lookup per player per TTL, not per request
    private readonly sessions: TtlCache<string, SessionPlayer>,
    private readonly logger: Logger,
  ) {}

  async login(username: string, password: string): Promise<Result<SessionPlayer, IdentityError>> {
    const player = await this.players.findByUsername(username);
    const isMatch = player !== null && (await isPasswordMatch(password, player.passwordHash));
    if (player === null || !isMatch) {
      this.logger.warn('auth.login_failed', { username });
      return err(invalidCredentials());
    }
    this.logger.info('auth.login', { playerId: player.id });
    return ok(toSession(player));
  }

  // Cookie value -> player; null means the session is stale or forged. A player deleted or
  // demoted after login is still accepted until the cache entry expires (known limitation).
  async resolveSession(playerId: string): Promise<SessionPlayer | null> {
    const cached = this.sessions.get(playerId);
    if (cached !== undefined) return cached;
    const player = await this.players.findById(playerId);
    if (player === null) return null;
    const session = toSession(player);
    this.sessions.set(playerId, session);
    return session;
  }

  forget(playerId: string): void {
    this.sessions.delete(playerId);
  }
}
