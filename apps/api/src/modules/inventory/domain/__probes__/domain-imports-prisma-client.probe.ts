// Must be rejected: domain -> @prisma/client (external package).
import { PrismaClient } from '@prisma/client';

export const probe = [PrismaClient];
