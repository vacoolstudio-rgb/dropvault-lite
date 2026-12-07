// Must be rejected: application -> shared/db (only infrastructure and wiring touch the database).
import { TransactionRunner } from '../../../../shared/db/transaction-runner.js';

export const probe = [TransactionRunner];
