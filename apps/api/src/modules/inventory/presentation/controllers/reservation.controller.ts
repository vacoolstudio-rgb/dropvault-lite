import type { App, Controller } from '../../../../shared/http/app.types.js';
import type { QuietRoutes } from '../../../../shared/http/route-log-level.js';
import { currentPlayer, type SessionGuards } from '../../../../shared/http/session.js';
import { unwrap } from '../../../../shared/http/unwrap.js';
import type { ReservationService } from '../../application/index.js';
import {
  CreateReservationDto,
  ReservationIdParamsDto,
  ReservationListDto,
  ReservationViewDto,
} from '../dto/reservation.dto.js';
import { toReservationList, toReservationView } from '../mappers/reservation.mapper.js';

export class ReservationController implements Controller {
  constructor(
    private readonly reservations: ReservationService,
    private readonly guards: SessionGuards,
    private readonly routes: QuietRoutes,
  ) {}

  register(app: App): void {
    app.post(
      '/api/reservations',
      {
        preValidation: this.guards.requireSession,
        schema: { body: CreateReservationDto.schema, response: { 201: ReservationViewDto.schema } },
      },
      async (request, reply) => {
        const player = currentPlayer(request);
        const reservation = unwrap(
          await this.reservations.reserve(player.id, request.body.offerId, request.body.qty),
        );
        void reply.status(201);
        return toReservationView(reservation);
      },
    );

    app.get(
      '/api/reservations/:id',
      {
        preValidation: this.guards.requireSession,
        schema: {
          params: ReservationIdParamsDto.schema,
          response: { 200: ReservationViewDto.schema },
        },
      },
      async (request) => {
        const player = currentPlayer(request);
        const reservation = unwrap(await this.reservations.getOwned(player.id, request.params.id));
        return toReservationView(reservation);
      },
    );

    app.get(
      '/api/me/reservations',
      {
        logLevel: this.routes.quietLogLevel,
        preValidation: this.guards.requireSession,
        schema: { response: { 200: ReservationListDto.schema } },
      },
      async (request) =>
        toReservationList(await this.reservations.listLive(currentPlayer(request).id)),
    );
  }
}
