import {
  adminOrderListSchema,
  adminOrderQuerySchema,
  purchaseListSchema,
} from '@dropvault/contracts';

import { zodDto } from '../../../../shared/http/zod-dto.js';

export class PurchaseListDto extends zodDto(purchaseListSchema) {}
export class AdminOrderQueryDto extends zodDto(adminOrderQuerySchema) {}
export class AdminOrderListDto extends zodDto(adminOrderListSchema) {}
