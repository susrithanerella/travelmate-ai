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
import { formatINR, INR_PRICING_DISCLOSURE } from '../utils/currency';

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

  const destinationLabel = draft.destination.trim() || 'Kerala, India';
  const sliderMin = Math.max(2000, Math.floor(budgetSummary.minimumBudgetPerPerson * 0.5));
  const sliderMax = Math.max(
    250000,
    Math.ceil(budgetSummary.minimumBudgetPerPerson * 3.8),
    draft.budgetPerPerson
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8 tm-fade-up">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#B84A27]">Sample Prototype Stays</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#1F1815] tracking-tight">
            Hotel Selection for {destinationLabel}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39] max-w-2xl">
            Compare sample accommodation styles filtered by your per-person budget. Selecting a hotel immediately recalculates your total estimated trip cost.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('transport')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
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
      <div className="px-4 py-3 rounded-xl bg-[#F4EADC] border border-[#E7D9C6] flex items-start sm:items-center gap-2.5 text-xs text-[#4A3F39]">
        <Info className="w-4 h-4 text-[#B84A27] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-[#1F1815]">Sample Prototype Data Only:</strong> Hotel names, nightly INR rates, room categories, and guest ratings are illustrative samples. {INR_PRICING_DISCLOSURE}
        </span>
      </div>

      {/* Budget Filter & Sorting Bar */}
      <section className="tm-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Live Budget Slider to Filter Options */}
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#4A3F39] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#B84A27]" />
                <span>Filter Budget / Person</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-sm text-[#B84A27]">
                {formatINR(draft.budgetPerPerson)}/person
              </span>
            </div>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={500}
              value={Math.min(Math.max(draft.budgetPerPerson, sliderMin), sliderMax)}
              onChange={(e) =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  budgetPerPerson: Number(e.target.value),
                }))
              }
              aria-label="Adjust budget per person to filter hotels"
              className="w-full accent-[#B84A27] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#73645B]">
              <span>Min route est: {formatINR(budgetSummary.minimumBudgetPerPerson)}</span>
              <span>
                {withinBudgetCount} of {allHotels.length} sample stays fit budget
              </span>
            </div>
          </div>

          {/* Budget Mode Toggle & Tier Filter */}
          <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FBF6EE] border border-[#E7D9C6] rounded-xl">
              <button
                type="button"
                onClick={() => onUpdateViewState({ budgetFilterOnly: true })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  budgetFilterOnly
                    ? 'bg-[#B84A27] text-white'
                    : 'text-[#4A3F39] hover:text-[#1F1815]'
                }`}
              >
                Within My Budget ({withinBudgetCount})
              </button>
              <button
                type="button"
                onClick={() => onUpdateViewState({ budgetFilterOnly: false })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  !budgetFilterOnly
                    ? 'bg-[#B84A27] text-white'
                    : 'text-[#4A3F39] hover:text-[#1F1815]'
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
                className="px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs font-semibold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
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
                className="px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs font-semibold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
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
        <div className="tm-card rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] flex items-center justify-center mx-auto">
            <BedDouble className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-[#1F1815]">
            No sample hotels match your current {formatINR(draft.budgetPerPerson)}/person filter
          </h2>
          <p className="mt-2 text-sm text-[#4A3F39]">
            With {budgetSummary.numberOfNights} nights, {budgetSummary.numberOfRooms} room(s), and {formatINR(budgetSummary.selectedTransportCostPerPerson)}/person transport, try raising your budget slider or viewing all sample stays.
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
              className="px-5 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Show All Sample Stays
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateDraft((prev) => ({
                  ...prev,
                  budgetPerPerson: Math.max(
                    budgetSummary.minimumBudgetPerPerson + 5000,
                    prev.budgetPerPerson
                  ),
                }))
              }
              className="px-5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-sm font-semibold text-[#1F1815] transition-colors cursor-pointer"
            >
              Match Minimum Stay Budget ({formatINR(budgetSummary.minimumBudgetPerPerson + 5000)})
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
                className={`tm-card tm-card-interactive rounded-2xl overflow-hidden flex flex-col ${
                  isSelected
                    ? '!border-[#B84A27] ring-1 ring-[#B84A27]'
                    : ''
                }`}
              >
                <div className="aspect-[4/3] bg-[#F4EADC] overflow-hidden">
                  <SafeImage
                    src={hotel.image}
                    alt={`${hotel.name} sample room`}
                    fallbackLabel={hotel.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#4A3F39]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1F1815] tabular-nums">
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                        <span>{hotel.rating.toFixed(1)}</span>
                        <span className="font-normal text-[#73645B]">
                          ({hotel.reviewCount} sample reviews)
                        </span>
                      </span>

                      <span
                        className={`font-semibold tabular-nums ${
                          hotel.withinBudget ? 'text-[#2F6E51]' : 'text-[#B45309]'
                        }`}
                      >
                        {hotel.withinBudget
                          ? 'Within budget'
                          : `+${formatINR(overByPerPerson)}/person over`}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-lg font-bold text-[#1F1815] leading-snug">
                      {hotel.name}
                    </h2>

                    <p className="mt-1 text-xs text-[#4A3F39] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#B84A27] shrink-0" />
                      <span>{hotel.location}</span>
                    </p>

                    <p className="mt-2 text-xs text-[#4A3F39] font-medium">
                      Room type: <span className="text-[#1F1815] font-semibold">{hotel.roomType}</span>
                    </p>

                    <p className="mt-2 text-xs text-[#73645B] leading-relaxed">
                      {hotel.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#EFE3D2] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-[#73645B]">Sample rate</p>
                      <p className="font-mono tabular-nums text-lg font-extrabold text-[#1F1815]">
                        {formatINR(hotel.pricePerNight)}
                        <span className="text-xs font-sans font-normal text-[#73645B]">
                          {' '}
                          / night
                        </span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#4A3F39]">
                        {formatINR(hotel.hotelCostTotal)} for {budgetSummary.numberOfNights}n · {formatINR(hotel.hotelCostPerPerson)}/person
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectHotel(hotel)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EDF6F0] text-[#2F6E51] border border-[#BBD8C7]'
                          : 'bg-[#B84A27] hover:bg-[#94371A] text-white'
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
