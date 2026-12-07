import { memo, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import { Button } from './Button.js';

interface LayoutProps {
  readonly username: string | null;
  readonly isAdmin: boolean;
  readonly onLogout: () => void;
  readonly children: ReactNode;
}

function LayoutView({ username, isAdmin, onLogout, children }: LayoutProps) {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/offers" className="brand">
          DropVault Lite
        </Link>
        <nav aria-label="Main">
          <NavLink to="/offers">Drops</NavLink>
          {username !== null && <NavLink to="/me/purchases">My purchases</NavLink>}
          {isAdmin ? <NavLink to="/admin">Admin</NavLink> : null}
        </nav>
        {username === null ? (
          <Link to="/login">Sign in</Link>
        ) : (
          <span className="row">
            <span className="who">{username}</span>
            <Button variant="secondary" onClick={onLogout}>
              Sign out
            </Button>
          </span>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
}

export const Layout = memo(LayoutView);
