import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bus,
  Car,
  Check,
  Clock,
  Info,
  Plane,
  SlidersHorizontal,
  Train,
} from 'lucide-react';
import type {
  NavPage,
  PlannerDraftState,
  SampleTransportOption,
} from '../types/travel';
import {
  buildSampleTransportForTrip,
  calculateDynamicTripBudget,
} from '../utils/budgetCalculator';
import { PlannerWorkspaceBar } from '../components/PlannerWorkspaceBar';

export type TransportTypeFilter = 'All' | 'Train' | 'Bus' | 'Car' | 'Flight';

export interface TransportViewState {
  budgetFilterOnly: boolean;
  typeFilter: TransportTypeFilter;
}

interface TransportSelectionPageProps {
  draft: PlannerDraftState;
  viewState: TransportViewState;
  onUpdateViewState: (patch: Partial<TransportViewState>) => void;
  onUpdateDraft: (updater: (prev: PlannerDraftState) => PlannerDraftState) => void;
  onNavigate: (page: NavPage) => void;
}

const TYPE_ICONS: Record<SampleTransportOption['transportType'], React.ReactNode> = {
  Train: <Train className="w-5 h-5" />,
  Bus: <Bus className="w-5 h-5" />,
  Car: <Car className="w-5 h-5" />,
  Flight: <Plane className="w-5 h-5" />,
};

export const TransportSelectionPage: React.FC<TransportSelectionPageProps> = ({
  draft,
  viewState,
  onUpdateViewState,
  onUpdateDraft,
  onNavigate,
}) => {
  const { budgetFilterOnly, typeFilter } = viewState;

  const budgetSummary = useMemo(() => calculateDynamicTripBudget(draft), [draft]);
  const allOptions = useMemo(() => buildSampleTransportForTrip(draft), [draft]);

  const withinBudgetCount = allOptions.filter((o) => o.withinBudget).length;

  const displayedOptions = useMemo(() => {
    return allOptions
      .filter((opt) => {
        if (budgetFilterOnly && !opt.withinBudget) return false;
        if (typeFilter !== 'All' && opt.transportType !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => a.estimatedFarePerPerson - b.estimatedFarePerPerson);
  }, [allOptions, budgetFilterOnly, typeFilter]);

  const handleSelectOption = (opt: SampleTransportOption) => {
    onUpdateDraft((prev) => ({
      ...prev,
      transportation: opt.mode,
      selectedTransportTierId: opt.tierId,
      selectedTransportOptionId: opt.id,
      selectedTransportLabel: `${opt.transportType} · ${opt.carrierLabel.replace(' (Sample)', '')}`,
      selectedTransportFarePerPerson: opt.estimatedFarePerPerson,
      selectedTransportSchedule: `${opt.departureTime} → ${opt.arrivalTime} (${opt.durationLabel})`,
    }));
  };

  const originLabel = draft.startingLocation.trim() || 'Boston, MA';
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
          <p className="text-sm font-semibold text-[#2563EB]">Sample Prototype Transit</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Transportation Selection
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#475569] max-w-2xl">
            Compare sample return options for{' '}
            <strong className="text-[#0F172A]">
              {originLabel} → {destinationLabel}
            </strong>{' '}
            filtered to your budget. Selecting an option updates your total estimated trip cost live.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <span>Back to Trip Builder</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Workspace Tabs & Live Trip Cost Strip */}
      <PlannerWorkspaceBar
        activePage="transport"
        draft={draft}
        budgetSummary={budgetSummary}
        onNavigate={onNavigate}
      />

      {/* Prototype Sample Data Notice */}
      <div className="px-4 py-3 rounded-xl bg-[#F4EFE6] border border-[#E6DFD3] flex items-start sm:items-center gap-2.5 text-xs text-[#475569]">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-[#0F172A]">Sample Schedules & Estimated Fares Only:</strong> Departure times, durations, and return fares are realistic prototype estimates—not live carrier schedules, confirmed seat availability, or real ticket bookings.
        </span>
      </div>

      {/* Filters & Budget Control */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Quick Budget Slider */}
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
              aria-label="Adjust budget per person to filter transport options"
              className="w-full accent-[#2563EB] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#64748B]">
              <span>Hotel allocated: ${budgetSummary.hotelCostPerPerson}/person</span>
              <span>
                {withinBudgetCount} of {allOptions.length} sample options fit budget
              </span>
            </div>
          </div>

          {/* Budget Toggle & Transport Type Tabs */}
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
                All Options ({allOptions.length})
              </button>
            </div>

            <div
              role="group"
              aria-label="Filter by transport type"
              className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E6DFD3] rounded-xl"
            >
              {(['All', 'Train', 'Bus', 'Car', 'Flight'] as TransportTypeFilter[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => onUpdateViewState({ typeFilter: type })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    typeFilter === type
                      ? 'bg-white text-[#0F172A] border border-[#E6DFD3]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transport Option Cards or Empty State */}
      {displayedOptions.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center mx-auto">
            <Train className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-[#0F172A]">
            No transport options fit your current ${draft.budgetPerPerson.toLocaleString()}/person filter
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            Try viewing all transport options, switching transport filters, or increasing your budget slider above ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}/person.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                onUpdateViewState({
                  budgetFilterOnly: false,
                  typeFilter: 'All',
                });
              }}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Show All Sample Options
            </button>
            <button
              type="button"
              onClick={() => onNavigate('hotels')}
              className="px-5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-sm font-semibold text-[#0F172A] transition-colors cursor-pointer"
            >
              Switch to Budget Hotel
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOptions.map((opt) => {
            const matchingModeOptions = allOptions.filter(
              (candidate) => candidate.mode === draft.transportation
            );
            const fallbackModeMatch =
              matchingModeOptions.find(
                (candidate) =>
                  candidate.tierId === budgetSummary.selectedTransportChoice.id
              ) ||
              matchingModeOptions.reduce<SampleTransportOption | null>((best, curr) => {
                if (!best) return curr;
                return Math.abs(
                  curr.estimatedFarePerPerson -
                    budgetSummary.selectedTransportCostPerPerson
                ) <
                  Math.abs(
                    best.estimatedFarePerPerson -
                      budgetSummary.selectedTransportCostPerPerson
                  )
                  ? curr
                  : best;
              }, null);

            const isSelected =
              draft.selectedTransportOptionId === opt.id ||
              (!draft.selectedTransportOptionId && fallbackModeMatch?.id === opt.id);

            const totalNeededPerPerson =
              opt.estimatedFarePerPerson + budgetSummary.hotelCostPerPerson;
            const overByPerPerson = Math.max(
              totalNeededPerPerson - draft.budgetPerPerson,
              0
            );

            return (
              <article
                key={opt.id}
                className={`bg-white rounded-2xl p-5 sm:p-6 border transition-colors ${
                  isSelected
                    ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                    : 'border-[#E6DFD3]'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  {/* 1. Transport Type */}
                  <div className="lg:col-span-3 flex items-start gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]'
                      }`}
                    >
                      {TYPE_ICONS[opt.transportType]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#64748B] font-medium">
                        <span className="font-semibold text-[#1D4ED8]">
                          {opt.transportType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Return route</span>
                      </div>
                      <h2 className="mt-0.5 font-display text-base font-bold text-[#0F172A]">
                        {opt.carrierLabel}
                      </h2>
                      <p
                        className={`mt-1 text-xs font-semibold tabular-nums ${
                          opt.withinBudget ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {opt.withinBudget
                          ? 'Fits budget'
                          : `+$${overByPerPerson}/person over budget`}
                      </p>
                    </div>
                  </div>

                  {/* 2. Departure and Arrival Details */}
                  <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#EFE9DD]">
                    <div>
                      <p className="text-[11px] font-medium text-[#64748B]">Departure</p>
                      <p className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#0F172A]">
                        {opt.departureTime}
                      </p>
                      <p className="text-xs text-[#475569] truncate">
                        {opt.departureLocation}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium text-[#64748B]">Arrival</p>
                      <p className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#0F172A]">
                        {opt.arrivalTime}
                      </p>
                      <p className="text-xs text-[#475569] truncate">
                        {opt.arrivalLocation}
                      </p>
                    </div>
                  </div>

                  {/* 3. Travel Duration & 4. Estimated Fare */}
                  <div className="lg:col-span-2 flex sm:flex-row lg:flex-col justify-between gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#EFE9DD]">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#334155]">
                      <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span className="font-mono tabular-nums font-semibold">
                        {opt.durationLabel}
                      </span>
                      <span className="text-[#64748B]">each way</span>
                    </div>

                    <div>
                      <p className="text-[11px] text-[#64748B]">Est. return fare</p>
                      <p className="font-mono tabular-nums text-lg font-extrabold text-[#0F172A]">
                        ${opt.estimatedFarePerPerson}
                        <span className="text-xs font-sans font-normal text-[#64748B]">
                          /person
                        </span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        ${opt.estimatedFareTotal.toLocaleString()} total ({budgetSummary.travelers}x)
                      </p>
                    </div>
                  </div>

                  {/* 5. Select Option Button */}
                  <div className="lg:col-span-2 flex lg:justify-end">
                    <button
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4" />}
                      <span>{isSelected ? 'Selected' : 'Select Option'}</span>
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
