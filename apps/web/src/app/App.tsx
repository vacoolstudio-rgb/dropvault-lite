import type { JSX } from 'react';

import { useGetHealthQuery } from './api';

function apiStatus(isLoading: boolean, isError: boolean, ok: boolean | undefined): string {
  if (isLoading) return 'checking…';
  if (isError || ok === undefined) return 'unreachable';
  return 'ok';
}

export function App(): JSX.Element {
  const { data, isLoading, isError } = useGetHealthQuery();

  return (
    <main>
      <h1>DropVault Lite</h1>
      <p>API: {apiStatus(isLoading, isError, data?.ok)}</p>
    </main>
  );
}
