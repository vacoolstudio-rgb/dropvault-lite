import type { App, Controller } from '../../../../shared/http/app.types.js';
import type { QuietRoutes } from '../../../../shared/http/route-log-level.js';
import { currentPlayer, type SessionGuards } from '../../../../shared/http/session.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { PaymentService } from '../../application/index.js';
import { PaymentIdParamsDto, PaymentRequestDto, PaymentViewDto } from '../dto/payment.dto.js';
import { toPaymentView } from '../mappers/payment.mapper.js';

export class PaymentController implements Controller {
  constructor(
    private readonly payments: PaymentService,
    private readonly guards: SessionGuards,
    private readonly routes: QuietRoutes,
  ) {}

  register(app: App): void {
    app.post(
      '/api/payments',
      {
        preValidation: this.guards.requireSession,
        schema: {
          body: PaymentRequestDto.schema,
          response: { 200: PaymentViewDto.schema, 201: PaymentViewDto.schema },
        },
      },
      async (request, reply) => {
        const player = currentPlayer(request);
        const { payment, created } = unwrap(
          await this.payments.create(player.id, request.body.reservationId),
        );
        // 201 for the payment just created, 200 for the idempotent repeat
        void reply.status(created ? 201 : 200);
        return toPaymentView(payment, null);
      },
    );

    app.get(
      '/api/payments/:id',
      {
        logLevel: this.routes.quietLogLevel,
        preValidation: this.guards.requireSession,
        schema: { params: PaymentIdParamsDto.schema, response: { 200: PaymentViewDto.schema } },
      },
      async (request) => {
        const player = currentPlayer(request);
        const { payment, order } = unwrap(
          await this.payments.getOwned(player.id, request.params.id),
        );
        return toPaymentView(payment, order);
      },
    );
  }
}
