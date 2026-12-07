import { memo, useCallback, useState } from 'react';

import type { RequestFailure } from '../../shared/api/api-error.js';
import { Button } from '../../shared/ui/Button.js';
import { ErrorNotice } from '../../shared/ui/ErrorNotice.js';

interface LoginFormProps {
  readonly isBusy: boolean;
  readonly error: RequestFailure | null;
  readonly onSubmit: (username: string, password: string) => void;
}

function LoginFormView({ isBusy, error, onSubmit }: LoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const submit = useCallback(
    (event: { preventDefault: () => void }) => {
      event.preventDefault();
      onSubmit(username, password);
    },
    [onSubmit, username, password],
  );
  return (
    <form className="form" onSubmit={submit}>
      <h2>Sign in</h2>
      <p className="muted">Seeded players: alice / dropvault (admin), bob / dropvault.</p>
      <label>
        Username
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          required
        />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      {error !== null && <ErrorNotice error={error} />}
      <Button type="submit" disabled={isBusy}>
        {isBusy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}

export const LoginForm = memo(LoginFormView);
