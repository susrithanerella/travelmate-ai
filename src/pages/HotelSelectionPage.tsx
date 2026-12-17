import React, { useMemo } from 'react';
import {
  ArrowRight,
  BedDouble,
  Check,
  Info,
  MapPin,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import type {
  NavPage,
  PlannerDraftState,
  SampleHotelOption,
} from '../types/travel';
import {
  buildSampleHotelsForTrip,
  calculateDynamicTripBudget,
} from '../utils/budgetCalculator';
import { SafeImage } from '../components/SafeImage';
import { PlannerWorkspaceBar } from '../components/PlannerWorkspaceBar';

export type HotelTierFilter = 'all' | 'budget' | 'comfort' | 'boutique' | 'luxury';
export type HotelSortMode = 'price-asc' | 'rating-desc';

export interface HotelViewState {
  budgetFilterOnly: boolean;
  tierFilter: HotelTierFilter;
  sortBy: HotelSortMode;
}

interface HotelSelectionPageProps {
  draft: PlannerDraftState;
  viewState: HotelViewState;
  onUpdateViewState: (patch: Partial<HotelViewState>) => void;
  onUpdateDraft: (updater: (prev: PlannerDraftState) => PlannerDraftState) => void;
  onNavigate: (page: NavPage) => void;
}

export const HotelSelectionPage: React.FC<HotelSelectionPageProps> = ({
  draft,
  viewState,
  onUpdateViewState,
  onUpdateDraft,
  onNavigate,
}) => {
  const { budgetFilterOnly, tierFilter, sortBy } = viewState;

  const budgetSummary = useMemo(() => calculateDynamicTripBudget(draft), [draft]);
  const allHotels = useMemo(() => buildSampleHotelsForTrip(draft), [draft]);

  const withinBudgetCount = allHotels.filter((h) => h.withinBudget).length;

  const displayedHotels = useMemo(() => {
    const filtered = allHotels.filter((hotel) => {
      if (budgetFilterOnly && !hotel.withinBudget) return false;
      if (tierFilter !== 'all' && hotel.tierId !== tierFilter) return false;
      return true;
    });

    return [...filtered].sort((a, b) =>
      sortBy === 'price-asc'
        ? a.pricePerNight - b.pricePerNight
        : b.rating - a.rating
    );
  }, [allHotels, budgetFilterOnly, tierFilter, sortBy]);

  const handleSelectHotel = (hotel: SampleHotelOption) => {
    onUpdateDraft((prev) => ({
      ...prev,
      selectedHotelTierId: hotel.tierId,
      selectedHotelId: hotel.id,
      selectedHotelName: hotel.name,
      selectedHotelNightlyRate: hotel.pricePerNight,
      selectedHotelRoomType: hotel.roomType,
    }));
  };

  const destinationLabel = draft.destination.trim() || 'Lisbon, Portugal';
  const sliderMin = Math.max(40, Math.floor(budgetSummary.minimumBudgetPerPerson * 0.5));
  const sliderMax = Math.max(
    3000,
    Math.ceil(budgetSummary.minimumBudgetPerPerson * 3.8),
    draft.budgetPerPerson
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#2563EB]">Sample Prototype Stays</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Hotel Selection for {destinationLabel}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#475569] max-w-2xl">
            Compare sample accommodation styles filtered by your per-person budget. Selecting a hotel immediately recalculates your total estimated trip cost.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('transport')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <span>Continue to Transport</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Workspace Tabs & Live Trip Cost Strip */}
      <PlannerWorkspaceBar
        activePage="hotels"
        draft={draft}
        budgetSummary={budgetSummary}
        onNavigate={onNavigate}
      />

      {/* Prototype Sample Data Notice */}
      <div className="px-4 py-3 rounded-xl bg-[#F4EFE6] border border-[#E6DFD3] flex items-start sm:items-center gap-2.5 text-xs text-[#475569]">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-[#0F172A]">Sample Prototype Data Only:</strong> Hotel names, nightly rates, room categories, and guest ratings are illustrative samples for budget estimation. No live room inventory or actual bookings are performed.
        </span>
      </div>

      {/* Budget Filter & Sorting Bar */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Live Budget Slider to Filter Options */}
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#334155] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Filter Budget / Person</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-sm text-[#1D4ED8]">
                ${draft.budgetPerPerson.toLocaleString()}/person
              </span>
            </div>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={10}
              value={Math.min(Math.max(draft.budgetPerPerson, sliderMin), sliderMax)}
              onChange={(e) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  budgetPerPerson: Number(e.target.value),
                }))
              }
              aria-label="Adjust budget per person to filter hotels"
              className="w-full accent-[#2563EB] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#64748B]">
              <span>Min route est: ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}</span>
              <span>
                {withinBudgetCount} of {allHotels.length} sample stays fit budget
              </span>
            </div>
          </div>

          {/* Budget Mode Toggle & Tier Filter */}
          <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E6DFD3] rounded-xl">
              <button
                type="button"
                onClick={() => onUpdateViewState({ budgetFilterOnly: true })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  budgetFilterOnly
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Within My Budget ({withinBudgetCount})
              </button>
              <button
                type="button"
                onClick={() => onUpdateViewState({ budgetFilterOnly: false })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  !budgetFilterOnly
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                All Sample Stays ({allHotels.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="hotel-tier-select" className="sr-only">
                Filter by stay style
              </label>
              <select
                id="hotel-tier-select"
                value={tierFilter}
                onChange={(e) =>
                  onUpdateViewState({ tierFilter: e.target.value as HotelTierFilter })
                }
                className="px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="all">All Stay Tiers</option>
                <option value="budget">Budget & Guesthouse</option>
                <option value="comfort">3-Star Comfort</option>
                <option value="boutique">4-Star Boutique</option>
                <option value="luxury">Luxury & Resort</option>
              </select>

              <label htmlFor="hotel-sort-select" className="sr-only">
                Sort hotels
              </label>
              <select
                id="hotel-sort-select"
                value={sortBy}
                onChange={(e) =>
                  onUpdateViewState({ sortBy: e.target.value as HotelSortMode })
                }
                className="px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="price-asc">Price: Low to High</option>
                <option value="rating-desc">Sample Rating: Highest</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Hotel Cards Grid or Empty State */}
      {displayedHotels.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center mx-auto">
            <BedDouble className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-[#0F172A]">
            No sample hotels match your current ${draft.budgetPerPerson.toLocaleString()}/person filter
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            With {budgetSummary.numberOfNights} nights, {budgetSummary.numberOfRooms} room(s), and ${budgetSummary.selectedTransportCostPerPerson}/person transport, try raising your budget slider or viewing all sample stays.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                onUpdateViewState({
                  budgetFilterOnly: false,
                  tierFilter: 'all',
                });
              }}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Show All Sample Stays
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  budgetPerPerson: Math.max(
                    budgetSummary.minimumBudgetPerPerson + 80,
                    prev.budgetPerPerson
                  ),
                }))
              }
              className="px-5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-sm font-semibold text-[#0F172A] transition-colors cursor-pointer"
            >
              Match Minimum Stay Budget (${(budgetSummary.minimumBudgetPerPerson + 80).toLocaleString()})
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedHotels.map((hotel) => {
            const isSelected =
              draft.selectedHotelId === hotel.id ||
              (!draft.selectedHotelId &&
                budgetSummary.selectedHotelChoice.id === hotel.tierId &&
                hotel.pricePerNight === budgetSummary.selectedHotelNightlyRate);

            const totalNeededPerPerson =
              hotel.hotelCostPerPerson + budgetSummary.selectedTransportCostPerPerson;
            const overByPerPerson = Math.max(
              totalNeededPerPerson - draft.budgetPerPerson,
              0
            );

            return (
              <article
                key={hotel.id}
                className={`bg-white rounded-2xl overflow-hidden flex flex-col border transition-colors ${
                  isSelected
                    ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                    : 'border-[#E6DFD3]'
                }`}
              >
                {/* 1. Hotel Image */}
                <div className="aspect-[4/3] bg-[#F4EFE6] overflow-hidden">
                  <SafeImage
                    src={hotel.image}
                    alt={`${hotel.name} sample room`}
                    fallbackLabel={hotel.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    {/* Sample Rating & Budget Fit Metadata (Zero-Pill Unboxed Text) */}
                    <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A] tabular-nums">
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                        <span>{hotel.rating.toFixed(1)}</span>
                        <span className="font-normal text-[#64748B]">
                          ({hotel.reviewCount} sample reviews)
                        </span>
                      </span>

                      <span
                        className={`font-semibold tabular-nums ${
                          hotel.withinBudget ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {hotel.withinBudget
                          ? 'Within budget'
                          : `+$${overByPerPerson}/person over`}
                      </span>
                    </div>

                    {/* 2. Hotel Name */}
                    <h2 className="mt-2 font-display text-lg font-bold text-[#0F172A] leading-snug">
                      {hotel.name}
                    </h2>

                    {/* 3. Location */}
                    <p className="mt-1 text-xs text-[#475569] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      <span>{hotel.location}</span>
                    </p>

                    {/* 6. Room Type */}
                    <p className="mt-2 text-xs text-[#334155] font-medium">
                      Room type: <span className="text-[#0F172A] font-semibold">{hotel.roomType}</span>
                    </p>

                    <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
                      {hotel.summary}
                    </p>
                  </div>

                  {/* 4. Price Per Night & 7. Select Hotel Button */}
                  <div className="pt-4 border-t border-[#EFE9DD] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Sample rate</p>
                      <p className="font-mono tabular-nums text-lg font-extrabold text-[#0F172A]">
                        ${hotel.pricePerNight}
                        <span className="text-xs font-sans font-normal text-[#64748B]">
                          {' '}
                          / night
                        </span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#475569]">
                        ${hotel.hotelCostTotal.toLocaleString()} for {budgetSummary.numberOfNights}n · ${hotel.hotelCostPerPerson}/person
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectHotel(hotel)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4" />}
                      <span>{isSelected ? 'Selected' : 'Select Hotel'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
