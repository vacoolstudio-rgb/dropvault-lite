// Must be rejected: inventory/application -> checkout/domain (cross-module).
import { checkoutDomainTarget } from '../../../checkout/domain/__probes__/checkout-domain-target.allowed.probe.js';

export const probe = [checkoutDomainTarget];
