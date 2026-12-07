import type { App, Controller } from '../../../../shared/http/app.types.js';
import type { SessionGuards } from '../../../../shared/http/session.js';
import type { PurchaseService } from '../../application/index.js';
import { AdminOrderListDto, AdminOrderQueryDto } from '../dto/purchase.dto.js';
import { toAdminOrderList } from '../mappers/purchase.mapper.js';

export class AdminOrderController implements Controller {
  constructor(
    private readonly purchases: PurchaseService,
    private readonly guards: SessionGuards,
  ) {}

  register(app: App): void {
    app.get(
      '/api/admin/orders',
      {
        preValidation: this.guards.requireRole('admin'),
        schema: {
          querystring: AdminOrderQueryDto.schema,
          response: { 200: AdminOrderListDto.schema },
        },
      },
      async (request) => {
        const { page, pageSize } = request.query;
        return toAdminOrderList(await this.purchases.listOrders(page, pageSize), page, pageSize);
      },
    );
  }
}
