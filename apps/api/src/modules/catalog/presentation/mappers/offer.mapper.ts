import type { GameList, OfferList, OfferQuery, OfferView } from '@dropvault/contracts';

import {
  availableUnits,
  type Game,
  type Offer,
  type OfferListQuery,
  type OfferPage,
} from '../../domain/index.js';

export const toOfferView = (offer: Offer): OfferView => ({
  id: offer.id,
  gameId: offer.gameId,
  gameName: offer.gameName,
  name: offer.name,
  category: offer.category,
  priceMinor: offer.priceMinor,
  currency: offer.currency,
  opensAt: offer.opensAt.toISOString(),
  stockTotal: offer.stockTotal,
  stockReserved: offer.stockReserved,
  available: availableUnits(offer),
  perPlayerLimit: offer.perPlayerLimit,
});

export const toOfferList = (page: OfferPage, query: OfferListQuery): OfferList => ({
  items: page.items.map((offer) => toOfferView(offer)),
  page: query.page,
  pageSize: query.pageSize,
  total: page.total,
});

export const toGameList = (games: readonly Game[]): GameList => ({
  items: games.map((game) => ({ id: game.id, name: game.name })),
});

// Request query -> domain query (dates parsed once, here).
export const toOfferListQuery = (query: OfferQuery): OfferListQuery => ({
  ...(query.q !== undefined && { q: query.q }),
  ...(query.gameId !== undefined && { gameId: query.gameId }),
  ...(query.category !== undefined && { category: query.category }),
  ...(query.opensFrom !== undefined && { opensFrom: new Date(query.opensFrom) }),
  ...(query.opensTo !== undefined && { opensTo: new Date(query.opensTo) }),
  ...(query.live !== undefined && { live: query.live }),
  page: query.page,
  pageSize: query.pageSize,
});
