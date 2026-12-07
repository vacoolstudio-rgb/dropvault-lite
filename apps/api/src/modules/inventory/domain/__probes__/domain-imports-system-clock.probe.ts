// Must be rejected: domain may see the Clock port, not an implementation.
import { SystemClock } from '../../../../shared/clock/system.clock.js';

export const probe = new SystemClock();
