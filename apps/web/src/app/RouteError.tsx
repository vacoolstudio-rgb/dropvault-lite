import type { JSX } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

const detailOf = (error: unknown): string => {
  if (isRouteErrorResponse(error)) return '';
  return error instanceof Error ? error.message : '';
};

// errorElement: 404s from the router and render-time failures end here, never on a blank screen.
export function RouteError(): JSX.Element {
  const error = useRouteError();
  const title = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : 'Something went wrong';
  const detail = detailOf(error);
  return (
    <div className="shell">
      <h2>{title}</h2>
      {detail !== '' && <p className="muted">{detail}</p>}
      <Link to="/offers">Back to drops</Link>
    </div>
  );
}
