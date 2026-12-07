// Positive control: presentation may import its own module's application.
import { applicationTarget } from '../../application/__probes__/application-imports-own-domain.allowed.probe.js';

export const control = `presentation -> ${applicationTarget}`;
