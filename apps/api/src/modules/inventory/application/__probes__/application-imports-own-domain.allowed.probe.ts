// Positive control: application may import its own module's domain.
import { domainTarget } from '../../domain/__probes__/domain-target.allowed.probe.js';

export const applicationTarget = `application -> ${domainTarget}`;
