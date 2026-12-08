import type { PlayerRole } from '@dropvault/contracts';
import { type JSX, useCallback, useMemo } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAppDispatch, useAppSelector } from '../../app/hooks.js';
import { Button } from '../../shared/ui/Button.js';

import { authApi } from './auth.api.js';

interface RequireAuthProps {
  readonly requiredRole?: PlayerRole;
}

// Gate for private routes: waits for /auth/me once, then redirects to /login (or refuses a role).
// A network failure is not an answer: the deep link stays and the visitor can retry.
export function RequireAuth({ requiredRole }: RequireAuthProps): JSX.Element {
  const location = useLocation();
  const dispatch = useAppDispatch();
  const isResolved = useAppSelector((state) => state.session.resolved);
  const hasFailed = useAppSelector((state) => state.session.failed);
  const role = useAppSelector((state) => state.session.player?.role ?? null);
  const redirectState = useMemo(
    () => ({ from: `${location.pathname}${location.search}` }),
    [location.pathname, location.search],
  );
  const onRetry = useCallback(() => {
    void dispatch(authApi.endpoints.me.initiate(undefined, { forceRefetch: true }));
  }, [dispatch]);
  if (!isResolved) {
    return hasFailed ? (
      <div className="notice" role="alert">
        Could not check your session.{' '}
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      </div>
    ) : (
      <p className="muted">Checking session…</p>
    );
  }
  if (role === null) return <Navigate to="/login" replace state={redirectState} />;
  if (requiredRole !== undefined && role !== requiredRole) {
    return <p className="notice">This page requires the {requiredRole} role.</p>;
  }
  return <Outlet />;
}
