// Positive control: domain may import shared/core.
import { ok } from '../../../../shared/core/result.js';

export const control = ok('domain -> shared/result is allowed');
