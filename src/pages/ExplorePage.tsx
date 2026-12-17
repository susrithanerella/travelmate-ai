import React from 'react';
import { Camera, Search } from 'lucide-react';
import type { DestinationItem, ExperienceItem } from '../types/travel';
import { DestinationCard } from '../components/DestinationCard';
import { ExperienceCard } from '../components/ExperienceCard';

export interface ExploreViewState {
  regionFilter: 'All' | 'Europe' | 'Asia';
  budgetTier: 'all' | 'value' | 'mid' | 'premium';
  query: string;
}

interface ExplorePageProps {
  destinations: DestinationItem[];
  experiences: ExperienceItem[];
  savedDestinationIds: string[];
  viewState: ExploreViewState;
  onUpdateViewState: (patch: Partial<ExploreViewState>) => void;
  onToggleSaveDestination: (id: string) => void;
  onPlanDestination: (destination: DestinationItem) => void;
  onPlanExperience: (experience: ExperienceItem) => void;
  onOpenPhotoAssistant: (location?: string) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  destinations,
  experiences,
  savedDestinationIds,
  viewState,
  onUpdateViewState,
  onToggleSaveDestination,
  onPlanDestination,
  onPlanExperience,
  onOpenPhotoAssistant,
}) => {
  const { regionFilter, budgetTier, query } = viewState;

  const filteredDestinations = destinations.filter((dest) => {
    const matchesRegion = regionFilter === 'All' || dest.region === regionFilter;
    const matchesBudget =
      budgetTier === 'all' ||
      (budgetTier === 'value' && dest.avgDailyBudget <= 150) ||
      (budgetTier === 'mid' && dest.avgDailyBudget > 150 && dest.avgDailyBudget <= 210) ||
      (budgetTier === 'premium' && dest.avgDailyBudget > 210);
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      dest.name.toLowerCase().includes(q) ||
      dest.country.toLowerCase().includes(q) ||
      dest.tagline.toLowerCase().includes(q);
    return matchesRegion && matchesBudget && matchesSearch;
  });

  const filteredExperiences = experiences.filter((exp) => {
    const matchesRegion = regionFilter === 'All' || exp.region === regionFilter;
    const q = query.trim().toLowerCase();
    const matchesSearch =
      !q ||
      exp.title.toLowerCase().includes(q) ||
      exp.location.toLowerCase().includes(q) ||
      exp.category.toLowerCase().includes(q);
    return matchesRegion && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-14">
      {/* Page Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#2563EB]">Destination Directory</p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Explore Destinations & Experiences
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#475569]">
            Compare transparent daily budgets, peak travel windows, and transit connections before generating your custom route.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => onUpdateViewState({ query: e.target.value })}
            placeholder="Search city, country, or activity..."
            aria-label="Search destinations"
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* AI Photography Assistant Banner */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-[#2563EB]">AI Photography Assistant</p>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Get Solo, Group, Candid & Scenic Pose Ideas for Any Destination
          </h2>
          <p className="text-sm text-[#475569]">
            Pick any tourist landmark to receive camera angles, lighting windows, and pose directions you can save straight to your trip.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenPhotoAssistant(query.trim() || undefined)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <Camera className="w-4 h-4" />
          <span>Open Photography Assistant</span>
        </button>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD3]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B] mr-1">Region:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6DFD3] rounded-xl">
            {(['All', 'Europe', 'Asia'] as const).map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => onUpdateViewState({ regionFilter: region })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  regionFilter === region
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {region}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B] mr-1">Daily Budget:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6DFD3] rounded-xl">
            {[
              { id: 'all', label: 'Any' },
              { id: 'value', label: 'Under $150' },
              { id: 'mid', label: '$150–$210' },
              { id: 'premium', label: '$210+' },
            ].map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() =>
                  onUpdateViewState({ budgetTier: tier.id as ExploreViewState['budgetTier'] })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  budgetTier === tier.id
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Destinations Grid */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Destinations ({filteredDestinations.length})
          </h2>
        </div>

        {filteredDestinations.length === 0 ? (
          <div className="bg-white border border-[#E6DFD3] rounded-2xl p-8 text-center">
            <p className="font-display text-base font-bold text-[#0F172A]">
              No destinations match those filters
            </p>
            <button
              type="button"
              onClick={() => {
                onUpdateViewState({
                  regionFilter: 'All',
                  budgetTier: 'all',
                  query: '',
                });
              }}
              className="mt-3 text-sm font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDestinations.map((dest) => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                isSaved={savedDestinationIds.includes(dest.id)}
                onToggleSave={onToggleSaveDestination}
                onPlanDestination={onPlanDestination}
              />
            ))}
          </div>
        )}
      </section>

      {/* Experiences Section */}
      <section>
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-[#0F172A]">
            Guided & Self-Guided Experiences ({filteredExperiences.length})
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Add any experience directly to a new budget itinerary.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredExperiences.map((exp) => (
            <ExperienceCard
              key={exp.id}
              experience={exp}
              onSelectExperience={onPlanExperience}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
