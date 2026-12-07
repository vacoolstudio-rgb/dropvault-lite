import { type GameView, offerCategorySchema } from '@dropvault/contracts';
import { memo, useCallback, useEffect, useRef, useState } from 'react';

import type { OfferFilters as Filters } from './offers-filter.js';

interface OfferFiltersProps {
  readonly q: string;
  readonly gameId: string;
  readonly category: Filters['category'];
  readonly opensFrom: string;
  readonly opensTo: string;
  readonly live: boolean;
  readonly games: readonly GameView[];
  // typing: replaces the history entry; other changes push one
  readonly onSearch: (q: string) => void;
  readonly onChange: (patch: Partial<Filters>) => void;
}

const SEARCH_DEBOUNCE_MS = 300;

const parseCategory = (value: string): Filters['category'] => {
  const parsed = offerCategorySchema.safeParse(value);
  return parsed.success ? parsed.data : '';
};

function OfferFiltersView({
  q,
  gameId,
  category,
  opensFrom,
  opensTo,
  live,
  games,
  onSearch,
  onChange,
}: OfferFiltersProps) {
  // Local draft of the search box only; the URL (and the query) follow 300 ms after the last keystroke.
  const [draft, setDraft] = useState(q);
  // Back / forward or the "Drops" link change q from outside: the box follows the URL.
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setDraft(q);
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onDraft = useCallback(
    (value: string) => {
      setDraft(value);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => onSearch(value), SEARCH_DEBOUNCE_MS);
    },
    [onSearch],
  );
  return (
    <section className="filters" aria-label="Filters">
      <label>
        Search
        <input
          type="search"
          value={draft}
          placeholder="Offer name"
          onChange={(event) => onDraft(event.target.value)}
        />
      </label>
      <label>
        Game
        <select
          value={gameId}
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
          value={category}
          onChange={(event) => onChange({ category: parseCategory(event.target.value), page: 1 })}
        >
          <option value="">All categories</option>
          <option value="currency_pack">Currency pack</option>
          <option value="skin">Skin</option>
          <option value="bundle">Bundle</option>
        </select>
      </label>
      <label>
        Opens from (UTC day)
        <input
          type="date"
          value={opensFrom}
          onChange={(event) => onChange({ opensFrom: event.target.value, page: 1 })}
        />
      </label>
      <label>
        Opens to (UTC day)
        <input
          type="date"
          value={opensTo}
          onChange={(event) => onChange({ opensTo: event.target.value, page: 1 })}
        />
      </label>
      <label>
        Live only
        <input
          type="checkbox"
          checked={live}
          onChange={(event) => onChange({ live: event.target.checked, page: 1 })}
        />
      </label>
    </section>
  );
}

export const OfferFilters = memo(OfferFiltersView);
