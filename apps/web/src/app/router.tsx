import { type ComponentType, lazy, type LazyExoticComponent } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';

import { RequireAuth } from '../features/auth/RequireAuth.js';

import { AppShell } from './AppShell.js';
import { NotFoundPage } from './NotFoundPage.js';
import { RouteError } from './RouteError.js';

// Every page is a lazy chunk rendered inside the shell's Suspense; named exports become `default`.
const lazyPage = <K extends string>(
  load: () => Promise<Record<K, ComponentType>>,
  name: K,
): LazyExoticComponent<ComponentType> =>
  lazy(() =>
    // eslint-disable-next-line unicorn/prefer-await -- React.lazy takes the { default } promise shape; this is the agreed form (CLAUDE.md §7)
    load().then((module) => {
      const page: ComponentType = module[name];
      return { default: page };
    }),
  );

const LoginPage = lazyPage(() => import('../features/auth/LoginPage.js'), 'LoginPage');
const CatalogPage = lazyPage(() => import('../features/catalog/CatalogPage.js'), 'CatalogPage');
const OfferPage = lazyPage(() => import('../features/reservations/OfferPage.js'), 'OfferPage');
const PayPage = lazyPage(() => import('../features/checkout/PayPage.js'), 'PayPage');
const PaymentPage = lazyPage(() => import('../features/checkout/PaymentPage.js'), 'PaymentPage');
const PurchasesPage = lazyPage(
  () => import('../features/orders/PurchasesPage.js'),
  'PurchasesPage',
);
const AdminPage = lazyPage(() => import('../features/admin/AdminPage.js'), 'AdminPage');

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      // errorElement here as well: a page failure keeps the shell (header) on screen
      { index: true, element: <Navigate to="/offers" replace />, errorElement: <RouteError /> },
      { path: 'login', element: <LoginPage />, errorElement: <RouteError /> },
      // The storefront is public; RequireAuth guards reservations, payments, purchases and admin.
      { path: 'offers', element: <CatalogPage />, errorElement: <RouteError /> },
      { path: 'offers/:id', element: <OfferPage />, errorElement: <RouteError /> },
      {
        element: <RequireAuth />,
        errorElement: <RouteError />,
        children: [
          { path: 'pay/:paymentId', element: <PayPage /> },
          { path: 'payments/:id', element: <PaymentPage /> },
          { path: 'me/purchases', element: <PurchasesPage /> },
        ],
      },
      {
        element: <RequireAuth requiredRole="admin" />,
        errorElement: <RouteError />,
        children: [{ path: 'admin', element: <AdminPage /> }],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
