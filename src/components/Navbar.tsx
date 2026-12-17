import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { NavPage } from '../types/travel';

interface NavbarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
}

const NAV_LINKS: { id: NavPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'trips', label: 'My Trips' },
  { id: 'explore', label: 'Explore' },
  { id: 'groups', label: 'Travel Groups' },
  { id: 'profile', label: 'My Profile' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentPage, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DFD3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        >
          TRAVELMATE AI
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_LINKS.map((link) => {
            const active =
              currentPage === link.id ||
              (link.id === 'explore' && currentPage === 'photo-assistant');
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'text-[#1D4ED8] font-semibold'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {link.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#2563EB]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('plan')}
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              currentPage === 'plan' ||
              currentPage === 'hotels' ||
              currentPage === 'transport'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
            }`}
          >
            Plan a Trip
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#E6DFD3] bg-white text-[#0F172A] hover:bg-[#F4EFE6] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6DFD3] bg-[#FAF7F2] px-4 py-4 space-y-1">
          {[
            { id: 'home' as NavPage, label: 'Home' },
            { id: 'plan' as NavPage, label: 'Plan a Trip' },
            { id: 'hotels' as NavPage, label: 'Hotels' },
            { id: 'transport' as NavPage, label: 'Transport' },
            { id: 'trips' as NavPage, label: 'My Trips' },
            { id: 'explore' as NavPage, label: 'Explore' },
            { id: 'photo-assistant' as NavPage, label: 'AI Photo Assistant' },
            { id: 'groups' as NavPage, label: 'Travel Groups' },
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
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : active
                    ? 'bg-[#E0EEFF] text-[#1D4ED8] font-semibold'
                    : 'text-[#334155] hover:bg-[#F4EFE6]'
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
