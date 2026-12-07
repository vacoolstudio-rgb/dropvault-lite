import type { PlayerRole } from '@dropvault/contracts';
import type { JSX } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { useAppSelector } from '../../app/hooks.js';

interface RequireAuthProps {
  readonly requiredRole?: PlayerRole;
}

// Gate for private routes: waits for /auth/me once, then redirects to /login (or 403 for a role).
export function RequireAuth({ requiredRole }: RequireAuthProps): JSX.Element {
  const location = useLocation();
  const session = useAppSelector((state) => state.session);
  if (!session.resolved) return <p className="muted">Checking session…</p>;
  if (session.player === null)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (requiredRole !== undefined && session.player.role !== requiredRole) {
    return <p className="notice">This page requires the {requiredRole} role.</p>;
  }
  return <Outlet />;
}
