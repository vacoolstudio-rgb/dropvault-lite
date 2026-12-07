import { runSeed } from './seed/run-seed.js';
import { SystemClock } from './shared/clock/system.clock.js';
import { ConfigService } from './shared/config/config.service.js';
import { createPrismaClient } from './shared/db/prisma.client.js';

const configResult = ConfigService.load(process.env);
if (configResult.ok) {
  const prisma = createPrismaClient(configResult.value);
  try {
    const summary = await runSeed(prisma, new SystemClock());
    process.stdout.write(
      summary.skipped
        ? 'seed: games already present, nothing to do\n'
        : `seed: ${summary.players} players, ${summary.games} games, ${summary.offers} offers\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
} else {
  process.stderr.write(`seed: invalid environment ${JSON.stringify(configResult.error.issues)}\n`);
  process.exitCode = 1;
}
