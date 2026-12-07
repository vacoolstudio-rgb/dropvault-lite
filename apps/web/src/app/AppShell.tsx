import { type JSX, Suspense, useCallback } from 'react';
import { Outlet } from 'react-router';

import { useLogoutMutation, useMeQuery } from '../features/auth/auth.api.js';
import { toRequestFailure } from '../shared/api/api-error.js';
import { ErrorNotice } from '../shared/ui/ErrorNotice.js';
import { Layout } from '../shared/ui/Layout.js';

import { useAppSelector } from './hooks.js';

// Root route: resolves the session once so the header is right on every page, incl. the catalog.
export function AppShell(): JSX.Element {
  useMeQuery();
  const username = useAppSelector((state) => state.session.player?.username ?? null);
  const isAdmin = useAppSelector((state) => state.session.player?.role === 'admin');
  const [logout, logoutState] = useLogoutMutation();
  const onLogout = useCallback(() => {
    void logout();
  }, [logout]);
  return (
    <Layout username={username} isAdmin={isAdmin} onLogout={onLogout}>
      {logoutState.error !== undefined && (
        <ErrorNotice error={toRequestFailure(logoutState.error)} />
      )}
      <Suspense fallback={<p className="muted">Loading…</p>}>
        <Outlet />
      </Suspense>
    </Layout>
  );
}
