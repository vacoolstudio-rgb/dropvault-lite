import { type OfferCategory, offerCategorySchema, uuidSchema } from '@dropvault/contracts';

// Filters and the page live in the URL (CLAUDE.md §7); this is the only place that reads/writes them.
export interface OfferFilters {
  readonly q: string;
  readonly gameId: string;
  readonly category: OfferCategory | '';
  readonly opensFrom: string; // yyyy-mm-dd or ''
  readonly opensTo: string;
  readonly live: boolean;
  readonly page: number;
}

export const DEFAULT_FILTERS: OfferFilters = {
  q: '',
  gameId: '',
  category: '',
  opensFrom: '',
  opensTo: '',
  live: false,
  page: 1,
};

export const MAX_PAGE = 100;
const MAX_QUERY_LENGTH = 100;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const dateOnly = (value: string | null): string =>
  value !== null && DATE_ONLY.test(value) ? value : '';

export function parseOfferFilters(params: URLSearchParams): OfferFilters {
  const category = offerCategorySchema.safeParse(params.get('category'));
  const page = Math.trunc(Number(params.get('page') ?? '1'));
  const gameId = params.get('gameId') ?? '';
  // Out-of-contract values are normalised silently, never turned into a 400 banner.
  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    gameId: uuidSchema.safeParse(gameId).success ? gameId : '',
    category: category.success ? category.data : '',
    opensFrom: dateOnly(params.get('opensFrom')),
    opensTo: dateOnly(params.get('opensTo')),
    live: params.get('live') === 'true',
    page: Number.isSafeInteger(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

// Only non-default values are written, so a clean URL stays clean.
export function serializeOfferFilters(filters: OfferFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q !== '') params.set('q', filters.q);
  if (filters.gameId !== '') params.set('gameId', filters.gameId);
  if (filters.category !== '') params.set('category', filters.category);
  if (filters.opensFrom !== '') params.set('opensFrom', filters.opensFrom);
  if (filters.opensTo !== '') params.set('opensTo', filters.opensTo);
  if (filters.live) params.set('live', 'true');
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

export interface OfferQueryArgs {
  readonly q?: string;
  readonly gameId?: string;
  readonly category?: OfferCategory;
  readonly opensFrom?: string;
  readonly opensTo?: string;
  readonly live?: boolean;
  readonly page: number;
  readonly pageSize: number;
}

// URL filters -> API query (dates widen to whole UTC days; the API wants ISO date-times).
export function toOfferQueryArgs(filters: OfferFilters, pageSize: number): OfferQueryArgs {
  return {
    ...(filters.q.trim() !== '' && { q: filters.q.trim() }),
    ...(filters.gameId !== '' && { gameId: filters.gameId }),
    ...(filters.category !== '' && { category: filters.category }),
    ...(filters.opensFrom !== '' && { opensFrom: `${filters.opensFrom}T00:00:00.000Z` }),
    ...(filters.opensTo !== '' && { opensTo: `${filters.opensTo}T23:59:59.999Z` }),
    ...(filters.live && { live: true }),
    page: filters.page,
    pageSize,
  };
}
