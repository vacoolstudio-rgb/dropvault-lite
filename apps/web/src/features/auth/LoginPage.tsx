import { type JSX, useCallback, useMemo } from 'react';
import { Navigate, useLocation } from 'react-router';

import { useAppSelector } from '../../app/hooks.js';
import { toRequestFailure } from '../../shared/api/api-error.js';

import { useLoginMutation } from './auth.api.js';
import { LoginForm } from './LoginForm.js';

const fromPath = (state: unknown): string =>
  typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string'
    ? state.from
    : '/offers';

export function LoginPage(): JSX.Element {
  const location = useLocation();
  const isSignedIn = useAppSelector((state) => state.session.player !== null);
  const [login, { isLoading, error }] = useLoginMutation();
  const failure = useMemo(() => (error === undefined ? null : toRequestFailure(error)), [error]);
  const onSubmit = useCallback(
    (username: string, password: string) => {
      void login({ username, password });
    },
    [login],
  );
  return isSignedIn ? (
    <Navigate to={fromPath(location.state)} replace />
  ) : (
    <LoginForm isBusy={isLoading} error={failure} onSubmit={onSubmit} />
  );
}
