import type { App, Controller } from '../../../../shared/http/app.types.js';
import { currentPlayer, type SessionGuards } from '../../../../shared/http/session.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { CatalogService } from '../../application/index.js';
import { OfferDraftDto, OfferViewDto } from '../dto/offer.dto.js';
import { toNewOffer, toOfferView } from '../mappers/offer.mapper.js';

// R23: role comes from the session; a plain player gets 403.
export class AdminOfferController implements Controller {
  constructor(
    private readonly catalog: CatalogService,
    private readonly guards: SessionGuards,
  ) {}

  register(app: App): void {
    app.post(
      '/api/admin/offers',
      {
        preValidation: this.guards.requireRole('admin'),
        schema: { body: OfferDraftDto.schema, response: { 201: OfferViewDto.schema } },
      },
      async (request, reply) => {
        const offer = unwrap(
          await this.catalog.createOffer(toNewOffer(request.body), currentPlayer(request).id),
        );
        void reply.status(201);
        return toOfferView(offer);
      },
    );
  }
}
