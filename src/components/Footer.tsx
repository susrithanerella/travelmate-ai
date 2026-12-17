import React from 'react';
import type { NavPage } from '../types/travel';

interface FooterProps {
  onNavigate: (page: NavPage) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-[#E6DFD3] bg-[#F4EFE6] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight text-[#0F172A]">
              TRAVELMATE AI
            </p>
            <p className="mt-1 text-sm text-[#475569] max-w-md">
              Intelligent budget-based trip planning. Explore more, spend smarter, and travel together.
            </p>
          </div>

          <nav
            aria-label="Footer Navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-[#475569]"
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('plan')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Plan a Trip
            </button>
            <button
              type="button"
              onClick={() => onNavigate('hotels')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Hotels
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transport')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Transport
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trips')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              My Trips
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => onNavigate('photo-assistant')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              AI Photo Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Travel Groups
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              My Profile
            </button>
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E6DFD3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} TRAVELMATE AI. All rights reserved.</span>
          <span>Budget-aware itineraries · Group expense planning · Transit schedules</span>
        </div>
      </div>
    </footer>
  );
};
