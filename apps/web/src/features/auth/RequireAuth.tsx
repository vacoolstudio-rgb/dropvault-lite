import type { PlayerRole } from '@dropvault/contracts';
import { type JSX, useMemo } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAppSelector } from '../../app/hooks.js';

interface RequireAuthProps {
  readonly requiredRole?: PlayerRole;
}

// Gate for private routes: waits for /auth/me once, then redirects to /login (or refuses a role).
export function RequireAuth({ requiredRole }: RequireAuthProps): JSX.Element {
  const location = useLocation();
  const isResolved = useAppSelector((state) => state.session.resolved);
  const role = useAppSelector((state) => state.session.player?.role ?? null);
  const redirectState = useMemo(
    () => ({ from: `${location.pathname}${location.search}` }),
    [location.pathname, location.search],
  );
  if (!isResolved) return <p className="muted">Checking session…</p>;
  if (role === null) return <Navigate to="/login" replace state={redirectState} />;
  if (requiredRole !== undefined && role !== requiredRole) {
    return <p className="notice">This page requires the {requiredRole} role.</p>;
  }
  return <Outlet />;
}
