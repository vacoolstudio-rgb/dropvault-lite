import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';

import { RequireAuth } from '../features/auth/RequireAuth.js';

import { AppShell } from './AppShell.js';
import { NotFoundPage } from './NotFoundPage.js';
import { RouteError } from './RouteError.js';

// Pages load lazily; private ones sit under RequireAuth, admin ones under RequireAuth requiredRole=admin.
const lazyPage =
  <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  async () => {
    const module = await load();
    return { Component: module[name] };
  };

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/offers" replace /> },
      {
        path: 'login',
        lazy: lazyPage(() => import('../features/auth/LoginPage.js'), 'LoginPage'),
      },
      {
        path: 'offers',
        lazy: lazyPage(() => import('../features/catalog/CatalogPage.js'), 'CatalogPage'),
      },
      {
        element: <RequireAuth />,
        children: [],
      },
      {
        element: <RequireAuth requiredRole="admin" />,
        children: [],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
