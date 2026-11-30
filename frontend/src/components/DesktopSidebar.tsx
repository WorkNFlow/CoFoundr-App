import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Compass, LogOut, MessageCircle, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getDiceBearAvatar } from '../utils/avatar';
import { BrandLogo } from './BrandLogo';

interface DesktopSidebarProps {
  matchesCount?: number;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({ matchesCount = 0 }) => {
  const navigate = useNavigate();
  const { user, logout } = useApp();

  const avatarSrc =
    user?.avatar_url || getDiceBearAvatar(user?.email || user?.name || 'cofoundr-me');

  const handleLogout = () => {
    logout();
    navigate('/auth', { replace: true });
  };

  return (
    <aside className="hidden lg:flex w-60 shrink-0 min-h-[100dvh] sticky top-0 h-[100dvh] bg-surface border-r border-outline p-5 flex-col justify-between">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-background">CoFoundr</span>
          </div>
          <span className="font-mono text-mono-sm text-muted-foreground">v2.4</span>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Основная навигация">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${
                isActive
                  ? 'bg-surface-elevated border border-outline text-on-surface'
                  : 'border border-transparent text-muted-foreground hover:bg-surface-elevated hover:text-on-surface'
              }`
            }
          >
            {({ isActive }) => (
              <span className="flex items-center gap-2">
                <Compass
                  className={`w-[18px] h-[18px] ${isActive ? 'text-primary' : ''}`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg">Поиск</span>
              </span>
            )}
          </NavLink>

          <NavLink
            to="/matches"
            className={({ isActive }) =>
              `rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${
                isActive || window.location.pathname.startsWith('/chat')
                  ? 'bg-surface-elevated border border-outline text-on-surface'
                  : 'border border-transparent text-muted-foreground hover:bg-surface-elevated hover:text-on-surface'
              }`
            }
          >
            {({ isActive }) => {
              const active = isActive || window.location.pathname.startsWith('/chat');
              return (
                <>
                  <span className="flex items-center gap-2">
                    <MessageCircle
                      className={`w-[18px] h-[18px] ${active ? 'text-primary' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="font-label text-label-lg">Мэтчи и чат</span>
                  </span>
                  {matchesCount > 0 && (
                    <span className="min-w-5 h-5 px-1 rounded-full bg-primary text-on-primary font-mono text-mono-sm flex items-center justify-center tabular-nums">
                      {matchesCount}
                    </span>
                  )}
                </>
              );
            }}
          </NavLink>

          <NavLink
            to="/onboarding"
            className={({ isActive }) =>
              `rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${
                isActive
                  ? 'bg-surface-elevated border border-outline text-on-surface'
                  : 'border border-transparent text-muted-foreground hover:bg-surface-elevated hover:text-on-surface'
              }`
            }
          >
            {({ isActive }) => (
              <span className="flex items-center gap-2">
                <UserRound
                  className={`w-[18px] h-[18px] ${isActive ? 'text-primary' : ''}`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg">Профиль</span>
              </span>
            )}
          </NavLink>
        </nav>
      </div>

      <div className="rounded-xl bg-background border border-outline p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={avatarSrc}
            alt={user?.name || 'Профиль'}
            className="w-9 h-9 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-lg text-on-surface truncate">
              {user?.name || 'Фаундер'}
            </span>
            <span className="font-mono text-mono-sm text-muted-foreground truncate">
              {user?.role || 'Founder'}
              {user?.interests?.[0] ? ` · ${user.interests[0]}` : ''}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Выйти из аккаунта"
          className="w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-surface flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
