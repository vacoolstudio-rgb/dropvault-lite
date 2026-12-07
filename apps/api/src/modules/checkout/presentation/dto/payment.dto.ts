import {
  idParamsSchema,
  paymentRequestSchema,
  paymentViewSchema,
  settleBodySchema,
  settleResultSchema,
  webhookEventSchema,
  webhookResultSchema,
} from '@dropvault/contracts';

import { zodDto } from '../../../../shared/http/zod-dto.js';

export class PaymentRequestDto extends zodDto(paymentRequestSchema) {}
export class PaymentIdParamsDto extends zodDto(idParamsSchema) {}
export class PaymentViewDto extends zodDto(paymentViewSchema) {}
export class WebhookEventDto extends zodDto(webhookEventSchema) {}
export class WebhookResultDto extends zodDto(webhookResultSchema) {}
export class SettleBodyDto extends zodDto(settleBodySchema) {}
export class SettleResultDto extends zodDto(settleResultSchema) {}
