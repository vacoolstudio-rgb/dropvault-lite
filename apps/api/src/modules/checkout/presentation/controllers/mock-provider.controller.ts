import type { App, Controller } from '../../../../shared/http/app.types.js';
import { currentPlayer, type SessionGuards } from '../../../../shared/http/session.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { SettlementService } from '../../application/index.js';
import { SettleBodyDto, SettleResultDto } from '../dto/payment.dto.js';

// The fake pay page posts here; the payment owner picks succeed or fail (docs/PLAN.md §5).
export class MockProviderController implements Controller {
  constructor(
    private readonly settlement: SettlementService,
    private readonly guards: SessionGuards,
  ) {}

  register(app: App): void {
    app.post(
      '/api/mock-provider/settle',
      {
        preValidation: this.guards.requireSession,
        schema: { body: SettleBodyDto.schema, response: { 200: SettleResultDto.schema } },
      },
      async (request) => {
        const player = currentPlayer(request);
        return unwrap(
          await this.settlement.settle(player.id, request.body.paymentId, request.body.outcome),
        );
      },
    );
  }
}
