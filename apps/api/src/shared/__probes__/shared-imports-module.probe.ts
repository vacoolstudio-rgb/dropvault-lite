// Must be rejected: shared -> any module.
import { domainTarget } from '../../modules/inventory/domain/__probes__/domain-target.allowed.probe.js';

export const probe = [domainTarget];
