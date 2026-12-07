import type { SessionResponse } from '@dropvault/contracts';

import type { SessionPlayer } from '../../../../shared/http/session.js';

export const toSessionResponse = (player: SessionPlayer): SessionResponse => ({
  player: { id: player.id, username: player.username, role: player.role },
});
