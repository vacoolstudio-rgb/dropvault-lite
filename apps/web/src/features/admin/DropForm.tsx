import { type GameView, type OfferDraft, offerDraftSchema } from '@dropvault/contracts';
import { memo, useCallback, useState } from 'react';

import type { RequestFailure } from '../../shared/api/api-error.js';
import { Button } from '../../shared/ui/Button.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

interface DropFormProps {
  readonly games: readonly GameView[];
  readonly isBusy: boolean;
  readonly error: RequestFailure | null;
  readonly createdName: string | null;
  readonly onCreate: (draft: OfferDraft) => void;
}

interface DraftFields {
  readonly gameId: string;
  readonly name: string;
  readonly category: string;
  readonly priceMinor: string;
  readonly opensAt: string; // datetime-local
  readonly stockTotal: string;
  readonly perPlayerLimit: string;
}

const EMPTY: DraftFields = {
  gameId: '',
  name: '',
  category: 'skin',
  priceMinor: '999',
  opensAt: '',
  stockTotal: '10',
  perPlayerLimit: '',
};

// The same contract schema the API validates with; field errors come from zod, not from the form.
// An empty numeric field is "missing", never 0: the number is parsed only when something was typed.
const numberOrMissing = (value: string): number | undefined =>
  value.trim() === '' ? undefined : Number(value);

const parseDraft = (
  fields: DraftFields,
): { draft?: OfferDraft; issues: Record<string, string> } => {
  const opensAtMs = Date.parse(fields.opensAt);
  const result = offerDraftSchema.safeParse({
    gameId: fields.gameId,
    name: fields.name,
    category: fields.category,
    priceMinor: numberOrMissing(fields.priceMinor),
    currency: 'USD',
    opensAt: Number.isNaN(opensAtMs) ? '' : new Date(opensAtMs).toISOString(),
    stockTotal: numberOrMissing(fields.stockTotal),
    ...(fields.perPlayerLimit.trim() !== '' && { perPlayerLimit: Number(fields.perPlayerLimit) }),
  });
  if (result.success) return { draft: result.data, issues: {} };
  const issues: Record<string, string> = {};
  for (const issue of result.error.issues) issues[String(issue.path[0] ?? 'form')] = issue.message;
  return { issues };
};

function DropFormView({ games, isBusy, error, createdName, onCreate }: DropFormProps) {
  const [fields, setFields] = useState<DraftFields>(EMPTY);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const update = useCallback(
    (patch: Partial<DraftFields>) => setFields((current) => ({ ...current, ...patch })),
    [],
  );
  const submit = useCallback(
    (event: { preventDefault: () => void }) => {
      event.preventDefault();
      const parsed = parseDraft(fields);
      setIssues(parsed.issues);
      if (parsed.draft !== undefined) onCreate(parsed.draft);
    },
    [fields, onCreate],
  );
  const issue = (name: string): string | undefined => issues[name];
  return (
    <form className="form" onSubmit={submit} aria-label="Create a drop">
      <h3>Create a drop</h3>
      <label>
        Game
        <select value={fields.gameId} onChange={(event) => update({ gameId: event.target.value })}>
          <option value="">Choose a game</option>
          {games.map((game) => (
            <option key={game.id} value={game.id}>
              {game.name}
            </option>
          ))}
        </select>
        {issue('gameId') !== undefined && <span className="notice">{issue('gameId')}</span>}
      </label>
      <label>
        Name
        <input value={fields.name} onChange={(event) => update({ name: event.target.value })} />
        {issue('name') !== undefined && <span className="notice">{issue('name')}</span>}
      </label>
      <label>
        Category
        <select
          value={fields.category}
          onChange={(event) => update({ category: event.target.value })}
        >
          <option value="currency_pack">Currency pack</option>
          <option value="skin">Skin</option>
          <option value="bundle">Bundle</option>
        </select>
      </label>
      <label>
        Price (minor units, USD)
        <input
          type="number"
          min="0"
          required
          value={fields.priceMinor}
          onChange={(event) => update({ priceMinor: event.target.value })}
        />
        {issue('priceMinor') !== undefined && <span className="notice">{issue('priceMinor')}</span>}
      </label>
      <label>
        Opens at (your local time)
        <input
          type="datetime-local"
          value={fields.opensAt}
          onChange={(event) => update({ opensAt: event.target.value })}
        />
        {issue('opensAt') !== undefined && <span className="notice">{issue('opensAt')}</span>}
      </label>
      <label>
        Stock
        <input
          type="number"
          min="1"
          required
          value={fields.stockTotal}
          onChange={(event) => update({ stockTotal: event.target.value })}
        />
        {issue('stockTotal') !== undefined && <span className="notice">{issue('stockTotal')}</span>}
      </label>
      <label>
        Per-player limit (optional, 1–3)
        <input
          type="number"
          min="1"
          max="3"
          value={fields.perPlayerLimit}
          onChange={(event) => update({ perPlayerLimit: event.target.value })}
        />
        {issue('perPlayerLimit') !== undefined && (
          <span className="notice">{issue('perPlayerLimit')}</span>
        )}
      </label>
      {issue('form') !== undefined && (
        <div className="notice" role="alert">
          {issue('form')}
        </div>
      )}
      {error !== null && <ErrorNotice error={error} />}
      {createdName !== null && <p className="notice info">Drop “{createdName}” created.</p>}
      <Button type="submit" disabled={isBusy}>
        {isBusy ? 'Creating…' : 'Create drop'}
      </Button>
    </form>
  );
}

export const DropForm = memo(DropFormView);
