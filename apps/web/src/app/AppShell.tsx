import { type JSX, useCallback } from 'react';
import { Outlet } from 'react-router';

import { useLogoutMutation, useMeQuery } from '../features/auth/auth.api.js';
import { Layout } from '../shared/ui/Layout.js';

import { useAppSelector } from './hooks.js';

// Root route element: resolves the session once and renders the dumb Layout around the pages.
export function AppShell(): JSX.Element {
  useMeQuery();
  const player = useAppSelector((state) => state.session.player);
  const [logout] = useLogoutMutation();
  const onLogout = useCallback(() => {
    void logout();
  }, [logout]);
  return (
    <Layout player={player} onLogout={onLogout}>
      <Outlet />
    </Layout>
  );
}
