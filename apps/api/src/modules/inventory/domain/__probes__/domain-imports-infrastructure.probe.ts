// Must be rejected: domain -> infrastructure.
import { infrastructureTarget } from '../../infrastructure/__probes__/infrastructure-target.allowed.probe.js';

export const probe = [infrastructureTarget];
