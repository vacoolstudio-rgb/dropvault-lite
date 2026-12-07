import { type JSX, useCallback, useMemo } from 'react';
import { Navigate, useLocation } from 'react-router';

import { useAppSelector } from '../../app/hooks.js';
import { toApiError } from '../../shared/api/api-error.js';

import { useLoginMutation } from './auth.api.js';
import { LoginForm } from './LoginForm.js';

const fromPath = (state: unknown): string =>
  typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string'
    ? state.from
    : '/offers';

export function LoginPage(): JSX.Element {
  const location = useLocation();
  const player = useAppSelector((state) => state.session.player);
  const [login, { isLoading, error }] = useLoginMutation();
  const apiError = useMemo(() => (error === undefined ? null : toApiError(error)), [error]);
  const onSubmit = useCallback(
    (username: string, password: string) => {
      void login({ username, password });
    },
    [login],
  );
  return player === null ? (
    <LoginForm busy={isLoading} error={apiError} onSubmit={onSubmit} />
  ) : (
    <Navigate to={fromPath(location.state)} replace />
  );
}
