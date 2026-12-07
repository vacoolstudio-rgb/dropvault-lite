import type { JSX } from 'react';
import { Link } from 'react-router';

export function NotFoundPage(): JSX.Element {
  return (
    <div>
      <h2>Page not found</h2>
      <Link to="/offers">Back to drops</Link>
    </div>
  );
}
