import React, { useState } from 'react';
import { Compass, LogOut, Menu, X } from 'lucide-react';
import type { NavPage } from '../types/travel';

interface NavbarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  userName?: string;
  userEmail?: string;
  pendingInviteCount?: number;
  onSignOut?: () => void;
}

const NAV_LINKS: { id: NavPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'trips', label: 'My Trips' },
  { id: 'explore', label: 'Explore' },
  { id: 'groups', label: 'Travel Groups' },
  { id: 'profile', label: 'My Profile' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  userName,
  userEmail,
  pendingInviteCount = 0,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const initials = (userName || userEmail || 'TM')
    .split(/\s+|@/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-40 bg-[#FBF6EE]/95 backdrop-blur-md border-b border-[#E7D9C6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Clean Brand Lockup */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-[#1F1815] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B84A27]"
        >
          <span className="w-8 h-8 rounded-xl bg-[#FCE5D2] border border-[#F3C5A2] text-[#B84A27] flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </span>
          <span>TRAVELMATE AI</span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium"
        >
          {NAV_LINKS.map((link) => {
            const active =
              currentPage === link.id ||
              (link.id === 'explore' && currentPage === 'photo-assistant');
            const showInviteBadge = link.id === 'groups' && pendingInviteCount > 0;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative py-1 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B84A27] ${
                  active
                    ? 'text-[#B84A27] font-semibold'
                    : 'text-[#4A3F39] hover:text-[#1F1815]'
                }`}
              >
                <span>{link.label}</span>
                {showInviteBadge && (
                  <span
                    aria-label={`${pendingInviteCount} pending invitations`}
                    className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#B84A27] text-white text-[11px] font-bold tabular-nums"
                  >
                    {pendingInviteCount}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2.5px] rounded-full bg-[#B84A27]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + User session controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('plan')}
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B84A27] ${
              currentPage === 'plan' ||
              currentPage === 'hotels' ||
              currentPage === 'transport'
                ? 'bg-[#94371A] text-white'
                : 'bg-[#B84A27] text-white hover:bg-[#94371A]'
            }`}
          >
            Plan a Trip
          </button>

          {userName && (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              title={userEmail ? `${userName} (${userEmail})` : userName}
              className="hidden lg:inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-xl border border-[#E7D9C6] bg-white hover:bg-[#F4EADC] text-xs font-semibold text-[#1F1815] transition-colors cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] font-display text-xs font-bold flex items-center justify-center">
                {initials}
              </span>
              <span className="max-w-[96px] truncate">{userName.split(' ')[0]}</span>
            </button>
          )}

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E7D9C6] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[#4A3F39] hover:text-[#991B1B] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#E7D9C6] bg-white text-[#1F1815] hover:bg-[#F4EADC] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7D9C6] bg-[#FBF6EE] px-4 py-4 space-y-1">
          {userName && (
            <div className="px-4 py-2.5 mb-2 rounded-xl bg-white border border-[#E7D9C6] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1F1815] truncate">{userName}</p>
                {userEmail && (
                  <p className="text-[11px] text-[#73645B] truncate">{userEmail}</p>
                )}
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B] shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          )}

          {[
            { id: 'home' as NavPage, label: 'Home' },
            { id: 'plan' as NavPage, label: 'Plan a Trip' },
            { id: 'hotels' as NavPage, label: 'Hotels' },
            { id: 'transport' as NavPage, label: 'Transport' },
            { id: 'trips' as NavPage, label: 'My Trips' },
            { id: 'explore' as NavPage, label: 'Explore' },
            { id: 'photo-assistant' as NavPage, label: 'AI Photo Assistant' },
            {
              id: 'groups' as NavPage,
              label:
                pendingInviteCount > 0
                  ? `Travel Groups (${pendingInviteCount} invite${pendingInviteCount > 1 ? 's' : ''})`
                  : 'Travel Groups',
            },
            { id: 'profile' as NavPage, label: 'My Profile' },
          ].map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  item.id === 'plan'
                    ? 'bg-[#B84A27] text-white font-semibold'
                    : active
                    ? 'bg-[#FCE5D2] text-[#94371A] font-semibold'
                    : 'text-[#4A3F39] hover:bg-[#F4EADC]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
