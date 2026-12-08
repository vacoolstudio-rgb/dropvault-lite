import type { App, Controller } from '../../../../shared/http/app.types.js';
import type { QuietRoutes } from '../../../../shared/http/route-log-level.js';
import { currentPlayer, type SessionGuards } from '../../../../shared/http/session.js';
import type { PurchaseService } from '../../application/index.js';
import { PurchaseListDto } from '../dto/purchase.dto.js';
import { toPurchaseList } from '../mappers/purchase.mapper.js';

export class PurchaseController implements Controller {
  constructor(
    private readonly purchases: PurchaseService,
    private readonly guards: SessionGuards,
    private readonly routes: QuietRoutes,
  ) {}

  register(app: App): void {
    app.get(
      '/api/me/purchases',
      {
        logLevel: this.routes.quietLogLevel,
        preValidation: this.guards.requireSession,
        schema: { response: { 200: PurchaseListDto.schema } },
      },
      async (request) => toPurchaseList(await this.purchases.listMine(currentPlayer(request).id)),
    );
  }
}
