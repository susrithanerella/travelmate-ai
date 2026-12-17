import React from 'react';
import { BedDouble, Compass, Train } from 'lucide-react';
import type {
  BudgetCalculationSummary,
  NavPage,
  PlannerDraftState,
} from '../types/travel';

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
  const origin = draft.startingLocation.trim() || 'Boston, MA';
  const destination = draft.destination.trim() || 'Lisbon, Portugal';

  return (
    <div className="space-y-4">
      {/* Workspace Mode Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-[#E6DFD3] rounded-2xl p-2">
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
                ? 'bg-[#2563EB] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#FAF7F2]'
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
                ? 'bg-[#2563EB] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#FAF7F2]'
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
                ? 'bg-[#2563EB] text-white'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#FAF7F2]'
            }`}
          >
            <Train className="w-4 h-4" />
            <span>Transportation Selection</span>
          </button>
        </div>

        <div className="px-3 py-1 text-xs text-[#64748B] flex flex-wrap items-center gap-2">
          <span className="font-medium text-[#0F172A]">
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
      <div className="bg-white border border-[#E6DFD3] rounded-2xl p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-5 gap-4 items-center">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#64748B]">Selected Stay (Sample)</p>
          <p className="mt-0.5 text-sm font-bold text-[#0F172A] truncate">
            {budgetSummary.selectedHotelLabelDisplay}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#475569]">
            ${budgetSummary.selectedHotelNightlyRate}/nt · ${budgetSummary.hotelCostTotal.toLocaleString()} total
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#64748B]">Selected Transport (Sample)</p>
          <p className="mt-0.5 text-sm font-bold text-[#0F172A] truncate">
            {budgetSummary.selectedTransportLabelDisplay}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#475569]">
            ${budgetSummary.selectedTransportCostPerPerson}/person · ${budgetSummary.transportationCostTotal.toLocaleString()} total
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#64748B]">Addl. Est. Expenses</p>
          <p className="mt-0.5 font-mono tabular-nums text-base font-bold text-[#0F172A]">
            ${budgetSummary.additionalExpensesTotal.toLocaleString()}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#64748B]">
            ${budgetSummary.additionalExpensesPerPerson}/person
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#1E40AF]">Total Estimated Trip Cost</p>
          <p className="mt-0.5 font-mono tabular-nums text-xl font-extrabold text-[#1D4ED8]">
            ${budgetSummary.totalEstimatedTripCost.toLocaleString()}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#64748B]">
            Budget cap: ${budgetSummary.totalUserBudget.toLocaleString()}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#64748B]">
            {budgetSummary.remainingBudget >= 0 ? 'Remaining Budget' : 'Budget Shortfall'}
          </p>
          <p
            className={`mt-0.5 font-mono tabular-nums text-xl font-extrabold ${
              budgetSummary.remainingBudget >= 0 ? 'text-[#15803D]' : 'text-[#B45309]'
            }`}
          >
            {budgetSummary.remainingBudget >= 0 ? '+' : '-'}$
            {Math.abs(budgetSummary.remainingBudget).toLocaleString()}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#64748B]">
            ${budgetSummary.totalUserBudget > 0 ? Math.abs(budgetSummary.remainingBudgetPerPerson).toLocaleString() : 0}/person{' '}
            {budgetSummary.remainingBudget >= 0 ? 'left' : 'over'}
          </p>
        </div>
      </div>
    </div>
  );
};
