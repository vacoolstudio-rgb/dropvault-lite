import type { JSX } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

// errorElement: 404s from the router and render-time failures end here, never on a blank screen.
export function RouteError(): JSX.Element {
  const error = useRouteError();
  const title = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : 'Something went wrong';
  return (
    <div>
      <h2>{title}</h2>
      <p className="muted">The page could not be rendered. The rest of the app keeps working.</p>
      <Link to="/offers">Back to drops</Link>
    </div>
  );
}
