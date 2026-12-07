import type { PlayerView } from '@dropvault/contracts';
import { memo, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import { Button } from './Button.js';

interface LayoutProps {
  readonly player: PlayerView | null;
  readonly onLogout: () => void;
  readonly children: ReactNode;
}

export const Layout = memo(function Layout({ player, onLogout, children }: LayoutProps) {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/offers" className="brand">
          DropVault Lite
        </Link>
        <nav aria-label="Main">
          <NavLink to="/offers">Drops</NavLink>
          {player !== null && <NavLink to="/me/purchases">My purchases</NavLink>}
          {player?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        {player === null ? (
          <Link to="/login">Log in</Link>
        ) : (
          <span className="row">
            <span className="who">{player.username}</span>
            <Button variant="secondary" onClick={onLogout}>
              Log out
            </Button>
          </span>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
});
