import { type GameView, offerCategorySchema } from '@dropvault/contracts';
import { memo } from 'react';

import type { OfferFilters as Filters } from './filters-codec.js';

interface OfferFiltersProps {
  readonly filters: Filters;
  readonly games: readonly GameView[];
  readonly onChange: (patch: Partial<Filters>) => void;
}

const parseCategory = (value: string): Filters['category'] => {
  const parsed = offerCategorySchema.safeParse(value);
  return parsed.success ? parsed.data : '';
};

export const OfferFilters = memo(function OfferFilters({
  filters,
  games,
  onChange,
}: OfferFiltersProps) {
  return (
    <section className="filters" aria-label="Filters">
      <label>
        Search
        <input
          type="search"
          value={filters.q}
          placeholder="Offer name"
          onChange={(event) => onChange({ q: event.target.value, page: 1 })}
        />
      </label>
      <label>
        Game
        <select
          value={filters.gameId}
          onChange={(event) => onChange({ gameId: event.target.value, page: 1 })}
        >
          <option value="">All games</option>
          {games.map((game) => (
            <option key={game.id} value={game.id}>
              {game.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Category
        <select
          value={filters.category}
          onChange={(event) => onChange({ category: parseCategory(event.target.value), page: 1 })}
        >
          <option value="">All categories</option>
          <option value="currency_pack">Currency pack</option>
          <option value="skin">Skin</option>
          <option value="bundle">Bundle</option>
        </select>
      </label>
      <label>
        Opens from
        <input
          type="date"
          value={filters.opensFrom}
          onChange={(event) => onChange({ opensFrom: event.target.value, page: 1 })}
        />
      </label>
      <label>
        Opens to
        <input
          type="date"
          value={filters.opensTo}
          onChange={(event) => onChange({ opensTo: event.target.value, page: 1 })}
        />
      </label>
      <label>
        Live only
        <input
          type="checkbox"
          checked={filters.live}
          onChange={(event) => onChange({ live: event.target.checked, page: 1 })}
        />
      </label>
    </section>
  );
});
