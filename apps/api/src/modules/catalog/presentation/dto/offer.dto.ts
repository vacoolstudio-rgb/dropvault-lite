import {
  gameListSchema,
  idParamsSchema,
  offerDraftSchema,
  offerListSchema,
  offerQuerySchema,
  offerViewSchema,
} from '@dropvault/contracts';

import { zodDto } from '../../../../shared/http/zod-dto.js';

export class OfferQueryDto extends zodDto(offerQuerySchema) {}
export class OfferIdParamsDto extends zodDto(idParamsSchema) {}
export class OfferViewDto extends zodDto(offerViewSchema) {}
export class OfferListDto extends zodDto(offerListSchema) {}
export class GameListDto extends zodDto(gameListSchema) {}
export class OfferDraftDto extends zodDto(offerDraftSchema) {}
