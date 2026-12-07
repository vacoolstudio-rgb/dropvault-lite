import {
  reserveBodySchema,
  idParamsSchema,
  reservationListSchema,
  reservationViewSchema,
} from '@dropvault/contracts';

import { zodDto } from '../../../../shared/http/zod-dto.js';

export class CreateReservationDto extends zodDto(reserveBodySchema) {}
export class ReservationIdParamsDto extends zodDto(idParamsSchema) {}
export class ReservationViewDto extends zodDto(reservationViewSchema) {}
export class ReservationListDto extends zodDto(reservationListSchema) {}
