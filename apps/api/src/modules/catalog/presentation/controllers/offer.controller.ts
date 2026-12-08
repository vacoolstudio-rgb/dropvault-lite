import type { App, Controller } from '../../../../shared/http/app.types.js';
import type { QuietRoutes } from '../../../../shared/http/route-log-level.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { CatalogService } from '../../application/index.js';
import {
  GameListDto,
  OfferIdParamsDto,
  OfferListDto,
  OfferQueryDto,
  OfferViewDto,
} from '../dto/offer.dto.js';
import { toGameList, toOfferList, toOfferListQuery, toOfferView } from '../mappers/offer.mapper.js';

// Public reads: the offer list, filters and detail need no session (R1, R2).
export class OfferController implements Controller {
  constructor(
    private readonly catalog: CatalogService,
    private readonly routes: QuietRoutes,
  ) {}

  register(app: App): void {
    app.get(
      '/api/games',
      { logLevel: this.routes.quietLogLevel, schema: { response: { 200: GameListDto.schema } } },
      async () => toGameList(await this.catalog.listGames()),
    );

    app.get(
      '/api/offers',
      {
        logLevel: this.routes.quietLogLevel,
        schema: { querystring: OfferQueryDto.schema, response: { 200: OfferListDto.schema } },
      },
      async (request) => {
        const query = toOfferListQuery(request.query);
        return toOfferList(await this.catalog.listOffers(query), query);
      },
    );

    app.get(
      '/api/offers/:id',
      {
        logLevel: this.routes.quietLogLevel,
        schema: { params: OfferIdParamsDto.schema, response: { 200: OfferViewDto.schema } },
      },
      async (request) => toOfferView(unwrap(await this.catalog.getOffer(request.params.id))),
    );
  }
}
