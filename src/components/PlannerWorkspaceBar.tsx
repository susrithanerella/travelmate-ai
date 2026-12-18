import React from 'react';
import { BedDouble, Compass, Train } from 'lucide-react';
import type {
  BudgetCalculationSummary,
  NavPage,
  PlannerDraftState,
} from '../types/travel';
import { formatINR, formatSignedINR } from '../utils/currency';

interface PlannerWorkspaceBarProps {
  activePage: 'plan' | 'hotels' | 'transport';
  draft: PlannerDraftState;
  budgetSummary: BudgetCalculationSummary;
  onNavigate: (page: NavPage) => void;
}

export const PlannerWorkspaceBar: React.FC<PlannerWorkspaceBarProps> = ({
  activePage,
  draft,
  budgetSummary,
  onNavigate,
}) => {
  const origin = draft.startingLocation.trim() || 'Guntur, India';
  const destination = draft.destination.trim() || 'Kerala, India';

  return (
    <div className="space-y-4">
      {/* Workspace Mode Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 tm-card rounded-2xl p-2">
        <div
          role="tablist"
          aria-label="Trip planning workspace sections"
          className="flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePage === 'plan'}
            onClick={() => onNavigate('plan')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'plan'
                ? 'bg-[#B84A27] text-white'
                : 'text-[#4A3F39] hover:text-[#1F1815] hover:bg-[#FBF6EE]'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Trip Builder</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePage === 'hotels'}
            onClick={() => onNavigate('hotels')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'hotels'
                ? 'bg-[#B84A27] text-white'
                : 'text-[#4A3F39] hover:text-[#1F1815] hover:bg-[#FBF6EE]'
            }`}
          >
            <BedDouble className="w-4 h-4" />
            <span>Hotel Selection</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePage === 'transport'}
            onClick={() => onNavigate('transport')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activePage === 'transport'
                ? 'bg-[#B84A27] text-white'
                : 'text-[#4A3F39] hover:text-[#1F1815] hover:bg-[#FBF6EE]'
            }`}
          >
            <Train className="w-4 h-4" />
            <span>Transportation Selection</span>
          </button>
        </div>

        <div className="px-3 py-1 text-xs text-[#73645B] flex flex-wrap items-center gap-2">
          <span className="font-medium text-[#1F1815]">
            {origin} → {destination}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {budgetSummary.numberOfNights} night{budgetSummary.numberOfNights > 1 ? 's' : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {budgetSummary.travelers} traveler{budgetSummary.travelers > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Live Deterministic Total Estimated Trip Cost Strip */}
      <div className="tm-card rounded-2xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-5 gap-4 items-center">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#73645B]">Selected Stay (Sample)</p>
          <p className="mt-0.5 text-sm font-bold text-[#1F1815] truncate">
            {budgetSummary.selectedHotelLabelDisplay}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#4A3F39]">
            {formatINR(budgetSummary.selectedHotelNightlyRate)}/nt · {formatINR(budgetSummary.hotelCostTotal)} total
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#73645B]">Selected Transport (Sample)</p>
          <p className="mt-0.5 text-sm font-bold text-[#1F1815] truncate">
            {budgetSummary.selectedTransportLabelDisplay}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#4A3F39]">
            {formatINR(budgetSummary.selectedTransportCostPerPerson)}/person · {formatINR(budgetSummary.transportationCostTotal)} total
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#73645B]">Addl. Est. Expenses</p>
          <p className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#1F1815]">
            {formatINR(budgetSummary.additionalExpensesTotal)}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#73645B]">
            {formatINR(budgetSummary.additionalExpensesPerPerson)}/person
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#94371A]">Total Estimated Trip Cost</p>
          <p className="mt-0.5 font-mono tabular-nums text-xl font-extrabold text-[#B84A27]">
            {formatINR(budgetSummary.totalEstimatedTripCost)}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#73645B]">
            Budget cap: {formatINR(budgetSummary.totalUserBudget)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#73645B]">
            {budgetSummary.remainingBudget >= 0 ? 'Remaining Budget' : 'Budget Shortfall'}
          </p>
          <p
            className={`mt-0.5 font-mono tabular-nums text-xl font-extrabold ${
              budgetSummary.remainingBudget >= 0 ? 'text-[#2F6E51]' : 'text-[#B45309]'
            }`}
          >
            {formatSignedINR(budgetSummary.remainingBudget)}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#73645B]">
            {formatINR(budgetSummary.totalUserBudget > 0 ? Math.abs(budgetSummary.remainingBudgetPerPerson) : 0)}/person{' '}
            {budgetSummary.remainingBudget >= 0 ? 'left' : 'over'}
          </p>
        </div>
      </div>
    </div>
  );
};
