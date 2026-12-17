import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bus,
  Camera,
  Car,
  Check,
  Compass,
  Loader2,
  Lock,
  Mountain,
  Plane,
  RotateCcw,
  ShoppingBag,
  Sun,
  Train,
  Trees,
  Utensils,
} from 'lucide-react';
import type {
  NavPage,
  PlannerDraftState,
  TransportMode,
  TravelPace,
  TravelPlanResult,
} from '../types/travel';
import { SAMPLE_LOCATIONS } from '../data/sampleTravelData';
import { calculateDynamicTripBudget } from '../utils/budgetCalculator';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import { PlannerWorkspaceBar } from '../components/PlannerWorkspaceBar';
import { TripPlanView } from '../components/TripPlanView';

interface PlanTripPageProps {
  draft: PlannerDraftState;
  defaultPace: TravelPace;
  generatedPlan: TravelPlanResult | null;
  isSaved: boolean;
  onUpdateDraft: (updater: (prev: PlannerDraftState) => PlannerDraftState) => void;
  onResetDraft: () => void;
  onSetGeneratedPlan: (plan: TravelPlanResult | null, saved?: boolean) => void;
  onSaveTrip: (plan: TravelPlanResult) => void;
  onCreateGroupFromPlan: (plan: TravelPlanResult) => void;
  onOpenPhotoAssistant?: (destination: string) => void;
  onRemoveSavedPose?: (poseId: string) => void;
  onNavigate: (page: NavPage) => void;
}

const STEPS = [
  { number: 1, label: 'Location' },
  { number: 2, label: 'Travel Details' },
  { number: 3, label: 'Transportation' },
  { number: 4, label: 'Budget' },
  { number: 5, label: 'Preferences' },
];

const TRANSPORT_CARDS: {
  mode: TransportMode;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    mode: 'High-Speed Train',
    title: 'Train',
    subtitle: 'City-center arrivals, scenic routes, and relaxed luggage allowance.',
    icon: <Train className="w-5 h-5" />,
  },
  {
    mode: 'Bus & Coach',
    title: 'Bus',
    subtitle: 'Most budget-friendly regional transit with direct town-to-town stops.',
    icon: <Bus className="w-5 h-5" />,
  },
  {
    mode: 'Road Trip',
    title: 'Car',
    subtitle: 'Full route flexibility for coastal overlooks, villages, and scenic detours.',
    icon: <Car className="w-5 h-5" />,
  },
  {
    mode: 'Flight',
    title: 'Flight',
    subtitle: 'Fastest option for long distances and international multi-day escapes.',
    icon: <Plane className="w-5 h-5" />,
  },
];

const DEPARTURE_TIME_OPTIONS = [
  'Early Morning (05:00 – 08:30)',
  'Mid-Morning (08:30 – 12:00)',
  'Afternoon (12:00 – 17:00)',
  'Evening / Overnight (17:00 – 23:00)',
];

const PREFERENCE_OPTIONS: {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'Nature',
    label: 'Nature',
    hint: 'Parks, trails & coastal viewpoints',
    icon: <Trees className="w-4 h-4" />,
  },
  {
    id: 'Adventure',
    label: 'Adventure',
    hint: 'Outdoor excursions & active routes',
    icon: <Mountain className="w-4 h-4" />,
  },
  {
    id: 'Sightseeing',
    label: 'Sightseeing',
    hint: 'Landmarks, districts & architecture',
    icon: <Compass className="w-4 h-4" />,
  },
  {
    id: 'Photography',
    label: 'Photography',
    hint: 'Golden-hour overlooks & streetscapes',
    icon: <Camera className="w-4 h-4" />,
  },
  {
    id: 'Relaxation',
    label: 'Relaxation',
    hint: 'Slow mornings, cafés & waterfronts',
    icon: <Sun className="w-4 h-4" />,
  },
  {
    id: 'Shopping',
    label: 'Shopping',
    hint: 'Artisan markets & local boutiques',
    icon: <ShoppingBag className="w-4 h-4" />,
  },
  {
    id: 'Food and culture',
    label: 'Food and culture',
    hint: 'Local dining, markets & heritage',
    icon: <Utensils className="w-4 h-4" />,
  },
];

function addDaysToIsoDate(isoDate: string, daysToAdd: number): string {
  const base = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setDate(base.getDate() + Math.max(daysToAdd, 1));
  return base.toISOString().slice(0, 10);
}

function diffDaysBetweenIso(startIso: string, endIso: string): number {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 4;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.min(Math.max(diff, 1), 14);
}

export const PlanTripPage: React.FC<PlanTripPageProps> = ({
  draft,
  defaultPace,
  generatedPlan,
  isSaved,
  onUpdateDraft,
  onResetDraft,
  onSetGeneratedPlan,
  onSaveTrip,
  onCreateGroupFromPlan,
  onOpenPhotoAssistant,
  onRemoveSavedPose,
  onNavigate,
}) => {
  const [stepError, setStepError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [activeActionLabel, setActiveActionLabel] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [budgetInputText, setBudgetInputText] = useState(String(draft.budgetPerPerson));
  const planResultRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setBudgetInputText(String(draft.budgetPerPerson));
  }, [draft.budgetPerPerson]);

  const budgetSummary = useMemo(() => calculateDynamicTripBudget(draft), [draft]);

  const currentStep = draft.step;
  const sliderMin = Math.max(40, Math.floor(budgetSummary.minimumBudgetPerPerson * 0.4));
  const sliderMax = Math.max(
    3000,
    Math.ceil(budgetSummary.minimumBudgetPerPerson * 3.8),
    draft.budgetPerPerson
  );

  const goToStep = (targetStep: number) => {
    setStepError(null);
    onUpdateDraft((prev) => ({
      ...prev,
      step: Math.min(Math.max(targetStep, 1), 5),
    }));
  };

  const handleNext = () => {
    setStepError(null);

    if (currentStep === 1) {
      if (!draft.startingLocation.trim()) {
        setStepError('Please enter your starting location to continue.');
        return;
      }
      if (!draft.destination.trim()) {
        setStepError('Please enter your destination to continue.');
        return;
      }
    }

    if (currentStep === 2) {
      if (!draft.startDate) {
        setStepError('Please choose a departure date.');
        return;
      }
      if (draft.durationDays < 1) {
        setStepError('Trip duration must be at least 1 day.');
        return;
      }
    }

    if (currentStep === 4) {
      if (!draft.budgetPerPerson || draft.budgetPerPerson < 20) {
        setStepError('Please enter a budget per person of at least $20.');
        return;
      }
    }

    goToStep(currentStep + 1);
  };

  const handleBack = () => {
    setStepError(null);
    if (currentStep > 1) {
      goToStep(currentStep - 1);
    }
  };

  const handleStartDateChange = (newStart: string) => {
    onUpdateDraft((prev) => ({
      ...prev,
      startDate: newStart,
      returnDate: addDaysToIsoDate(newStart, prev.durationDays),
    }));
  };

  const handleDurationDaysChange = (days: number) => {
    const clamped = Math.min(Math.max(days, 1), 14);
    onUpdateDraft((prev) => ({
      ...prev,
      durationDays: clamped,
      returnDate: addDaysToIsoDate(prev.startDate, clamped),
    }));
  };

  const handleReturnDateChange = (newReturn: string) => {
    onUpdateDraft((prev) => {
      const days = diffDaysBetweenIso(prev.startDate, newReturn);
      return {
        ...prev,
        returnDate: newReturn,
        durationDays: days,
      };
    });
  };

  const handleTravelersChange = (nextTravelers: number) => {
    const clamped = Math.min(Math.max(nextTravelers, 1), 12);
    onUpdateDraft((prev) => ({
      ...prev,
      travelers: clamped,
      rooms: Math.ceil(clamped / 2),
    }));
  };

  const togglePreference = (prefId: string) => {
    onUpdateDraft((prev) => {
      const exists = prev.preferences.includes(prefId);
      return {
        ...prev,
        preferences: exists
          ? prev.preferences.filter((item) => item !== prefId)
          : [...prev.preferences, prefId],
      };
    });
  };

  const handleGenerateTrip = async () => {
    setStepError(null);
    setApiError(null);

    if (!draft.startingLocation.trim() || !draft.destination.trim()) {
      setStepError('Starting location and destination are required.');
      goToStep(1);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/trips/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startingLocation: draft.startingLocation.trim(),
          destination: draft.destination.trim(),
          durationDays: draft.durationDays,
          startDate: draft.startDate,
          returnDate: draft.returnDate,
          departureTime: draft.departureTime,
          transportation: draft.transportation,
          budget: budgetSummary.totalUserBudget,
          budgetPerPerson: draft.budgetPerPerson,
          travelers: draft.travelers,
          rooms: budgetSummary.numberOfRooms,
          pace: defaultPace || 'Balanced',
          interests: draft.preferences,
          calculatedBudget: {
            minimumBudgetPerPerson: budgetSummary.minimumBudgetPerPerson,
            transportationCostTotal: budgetSummary.transportationCostTotal,
            hotelCostTotal: budgetSummary.hotelCostTotal,
            additionalExpensesTotal: budgetSummary.additionalExpensesTotal,
            totalEstimatedTripCost: budgetSummary.totalEstimatedTripCost,
            selectedHotelNightlyRate: budgetSummary.selectedHotelNightlyRate,
            selectedHotelLabel: budgetSummary.selectedHotelChoice.label,
            selectedTransportLabel: budgetSummary.selectedTransportChoice.label,
            numberOfRooms: budgetSummary.numberOfRooms,
            verifiedDistanceKm: budgetSummary.isEstimatedCustomRoute
              ? null
              : budgetSummary.distanceKm,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate your travel plan.');
      }

      onSetGeneratedPlan(data as TravelPlanResult, false);
      setTimeout(() => {
        planResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      setApiError(msg);
    } finally {
      setLoading(false);
    }
  };

  const runRefinement = async (
    instruction: string,
    actionType: 'regenerate' | 'cheaper' | 'activities' | 'prompt',
    overrideDraft?: PlannerDraftState
  ) => {
    if (!generatedPlan) return;
    setApiError(null);
    setIsRefining(true);
    setActiveActionLabel(actionType);

    const effectiveDraft = overrideDraft ?? draft;
    const summaryForRefine = overrideDraft
      ? calculateDynamicTripBudget(overrideDraft)
      : budgetSummary;

    try {
      const response = await fetch('/api/trips/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPlan: generatedPlan,
          instruction,
          actionType,
          transportation: effectiveDraft.transportation,
          budget: summaryForRefine.totalUserBudget,
          calculatedBudget: {
            minimumBudgetPerPerson: summaryForRefine.minimumBudgetPerPerson,
            transportationCostTotal: summaryForRefine.transportationCostTotal,
            hotelCostTotal: summaryForRefine.hotelCostTotal,
            additionalExpensesTotal: summaryForRefine.additionalExpensesTotal,
            totalEstimatedTripCost: summaryForRefine.totalEstimatedTripCost,
            selectedHotelNightlyRate: summaryForRefine.selectedHotelNightlyRate,
            selectedHotelLabel: summaryForRefine.selectedHotelChoice.label,
            selectedTransportLabel: summaryForRefine.selectedTransportChoice.label,
            numberOfRooms: summaryForRefine.numberOfRooms,
            verifiedDistanceKm: summaryForRefine.isEstimatedCustomRoute
              ? null
              : summaryForRefine.distanceKm,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to update your travel plan.');
      }

      onSetGeneratedPlan(
        {
          ...(data as TravelPlanResult),
          savedPoses: generatedPlan.savedPoses,
        },
        false
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      setApiError(msg);
    } finally {
      setIsRefining(false);
      setActiveActionLabel(null);
    }
  };

  const handleMakeCheaper = async () => {
    const nextDraft: PlannerDraftState = {
      ...draft,
      selectedHotelTierId: 'budget',
      selectedTransportTierId: 'saver',
      selectedHotelId: null,
      selectedHotelName: null,
      selectedHotelNightlyRate: null,
      selectedHotelRoomType: null,
      selectedTransportOptionId: null,
      selectedTransportLabel: null,
      selectedTransportFarePerPerson: null,
      selectedTransportSchedule: null,
      transportation:
        draft.transportation === 'Flight' && budgetSummary.distanceKm < 1200
          ? 'High-Speed Train'
          : draft.transportation,
    };
    onUpdateDraft(() => nextDraft);
    await runRefinement(
      'Make this trip noticeably more affordable by swapping paid attractions for free viewpoints, public parks, street food markets, and walking routes while keeping it memorable.',
      'cheaper',
      nextDraft
    );
  };

  const handleRegenerate = async () => {
    await runRefinement(
      'Create a fresh alternative itinerary with different neighborhoods, dining spots, photography spots, and activity pacing while keeping the same route and budget.',
      'regenerate'
    );
  };

  const handleChangeActivities = async () => {
    await runRefinement(
      'Keep the destination and budget the same, but swap out the main daily activities for fresh local experiences, interactive workshops, scenic walks, and different photography viewpoints.',
      'activities'
    );
  };

  const progressPercent = Math.round((currentStep / STEPS.length) * 100);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
      {/* Page Intro */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#2563EB]">Guided Trip Builder</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Plan Your Trip Step by Step
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
            Route-specific costs adjust dynamically based on your destination, nights, rooms, and transport choice.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onResetDraft();
            onSetGeneratedPlan(null, false);
            setStepError(null);
            setApiError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] whitespace-nowrap cursor-pointer w-fit"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Start Over</span>
        </button>
      </div>

      {/* Workspace Navigation & Live Total Estimated Trip Cost */}
      <PlannerWorkspaceBar
        activePage="plan"
        draft={draft}
        budgetSummary={budgetSummary}
        onNavigate={onNavigate}
      />

      {/* Progress Indicator at Top */}
      <nav
        aria-label="Trip creation progress"
        className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-[#475569] mb-3">
          <span>
            Step {currentStep} of {STEPS.length} · {STEPS[currentStep - 1].label}
          </span>
          <span className="font-mono tabular-nums text-[#2563EB]">{progressPercent}%</span>
        </div>

        <div className="h-2 w-full rounded-full bg-[#F4EFE6] overflow-hidden">
          <div
            className="h-full bg-[#2563EB] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <ol className="mt-5 grid grid-cols-5 gap-2">
          {STEPS.map((step) => {
            const isCompleted = step.number < currentStep;
            const isCurrent = step.number === currentStep;
            return (
              <li key={step.number}>
                <button
                  type="button"
                  onClick={() => goToStep(step.number)}
                  className="w-full flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 text-center sm:text-left group cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 transition-colors ${
                      isCurrent
                        ? 'bg-[#2563EB] text-white'
                        : isCompleted
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#93C5FD]'
                        : 'bg-[#FAF7F2] text-[#64748B] border border-[#E6DFD3]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.number}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-semibold truncate max-w-full ${
                      isCurrent
                        ? 'text-[#0F172A]'
                        : isCompleted
                        ? 'text-[#1D4ED8]'
                        : 'text-[#64748B] group-hover:text-[#0F172A]'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Main Step Card */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8">
        {/* STEP 1: LOCATION */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#2563EB]">Step 1 · Location</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                Where are you starting from and heading to?
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Each route calculates its own sample travel and nightly hotel minimum.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <LocationAutocomplete
                id="wizard-start-location"
                label="Starting Location"
                value={draft.startingLocation}
                placeholder="Type a city (e.g. Guntur, India or Boston, MA)"
                locations={SAMPLE_LOCATIONS}
                quickSuggestions={['Guntur, India', 'Boston, MA', 'New York, NY', 'London, UK']}
                onChange={(val) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    startingLocation: val,
                    selectedTransportOptionId: null,
                    selectedTransportLabel: null,
                    selectedTransportFarePerPerson: null,
                    selectedTransportSchedule: null,
                  }))
                }
              />

              <LocationAutocomplete
                id="wizard-destination"
                label="Destination"
                value={draft.destination}
                placeholder="Where would you like to go?"
                locations={SAMPLE_LOCATIONS}
                quickSuggestions={[
                  'Kerala, India',
                  'Hyderabad, India',
                  'Goa, India',
                  'Lisbon, Portugal',
                  'Kyoto, Japan',
                ]}
                onChange={(val) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    destination: val,
                    selectedHotelId: null,
                    selectedHotelName: null,
                    selectedHotelNightlyRate: null,
                    selectedHotelRoomType: null,
                    selectedTransportOptionId: null,
                    selectedTransportLabel: null,
                    selectedTransportFarePerPerson: null,
                    selectedTransportSchedule: null,
                  }))
                }
              />
            </div>

            {draft.startingLocation.trim() && draft.destination.trim() && (
              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <span className="text-[#475569]">
                  Sample route estimate for{' '}
                  <strong className="text-[#0F172A]">
                    {draft.startingLocation} → {draft.destination}
                  </strong>{' '}
                  ({budgetSummary.distanceKm.toLocaleString()} km)
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                  Est. minimum from ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}/person
                </span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: TRAVEL DETAILS */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#2563EB]">Step 2 · Travel Details</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                When are you traveling and with how many people?
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Nights, rooms, and traveller count directly determine your hotel cost per person.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Departure Date */}
              <div>
                <label
                  htmlFor="wizard-start-date"
                  className="block text-sm font-semibold text-[#0F172A] mb-2"
                >
                  Departure Date
                </label>
                <input
                  id="wizard-start-date"
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              {/* Return Date OR Number of Days */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor={
                      draft.durationInputMode === 'returnDate'
                        ? 'wizard-return-date'
                        : 'wizard-days'
                    }
                    className="text-sm font-semibold text-[#0F172A]"
                  >
                    {draft.durationInputMode === 'returnDate'
                      ? 'Return Date'
                      : 'Number of Nights / Days'}
                  </label>
                  <div className="inline-flex items-center p-0.5 bg-[#FAF7F2] border border-[#E6DFD3] rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          durationInputMode: 'days',
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                        draft.durationInputMode === 'days'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#475569]'
                      }`}
                    >
                      By Days
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          durationInputMode: 'returnDate',
                        }))
                      }
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                        draft.durationInputMode === 'returnDate'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#475569]'
                      }`}
                    >
                      Return Date
                    </button>
                  </div>
                </div>

                {draft.durationInputMode === 'returnDate' ? (
                  <div>
                    <input
                      id="wizard-return-date"
                      type="date"
                      min={draft.startDate}
                      value={draft.returnDate}
                      onChange={(e) => handleReturnDateChange(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                    />
                    <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                      Trip length: {draft.durationDays} night{draft.durationDays > 1 ? 's' : ''}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleDurationDaysChange(draft.durationDays - 1)}
                      className="w-11 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Decrease nights"
                    >
                      -
                    </button>
                    <input
                      id="wizard-days"
                      type="number"
                      min={1}
                      max={14}
                      value={draft.durationDays}
                      onChange={(e) =>
                        handleDurationDaysChange(Number(e.target.value) || 1)
                      }
                      className="w-24 text-center py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-base font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => handleDurationDaysChange(draft.durationDays + 1)}
                      className="w-11 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Increase nights"
                    >
                      +
                    </button>
                    <span className="text-xs text-[#64748B] font-mono tabular-nums">
                      Returns {draft.returnDate}
                    </span>
                  </div>
                )}
              </div>

              {/* Departure Time */}
              <div>
                <label
                  htmlFor="wizard-departure-time"
                  className="block text-sm font-semibold text-[#0F172A] mb-2"
                >
                  Departure Time
                </label>
                <select
                  id="wizard-departure-time"
                  value={draft.departureTime}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      departureTime: e.target.value,
                    }))
                  }
                  className="w-full px-4 py-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                >
                  {DEPARTURE_TIME_OPTIONS.map((windowLabel) => (
                    <option key={windowLabel} value={windowLabel}>
                      {windowLabel}
                    </option>
                  ))}
                </select>
              </div>

              {/* Number of Travellers & Rooms */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="wizard-travelers"
                    className="block text-sm font-semibold text-[#0F172A] mb-2"
                  >
                    Travellers
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTravelersChange(draft.travelers - 1)}
                      className="w-10 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Decrease travellers"
                    >
                      -
                    </button>
                    <input
                      id="wizard-travelers"
                      type="number"
                      min={1}
                      max={12}
                      value={draft.travelers}
                      onChange={(e) =>
                        handleTravelersChange(Number(e.target.value) || 1)
                      }
                      className="w-16 text-center py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-base font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() => handleTravelersChange(draft.travelers + 1)}
                      className="w-10 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Increase travellers"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wizard-rooms"
                    className="block text-sm font-semibold text-[#0F172A] mb-2"
                  >
                    Hotel Rooms
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          rooms: Math.max(1, prev.rooms - 1),
                        }))
                      }
                      className="w-10 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Decrease rooms"
                    >
                      -
                    </button>
                    <input
                      id="wizard-rooms"
                      type="number"
                      min={1}
                      max={12}
                      value={draft.rooms}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          rooms: Math.min(Math.max(Number(e.target.value) || 1, 1), 12),
                        }))
                      }
                      className="w-16 text-center py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-base font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          rooms: Math.min(12, prev.rooms + 1),
                        }))
                      }
                      className="w-10 h-11 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-base font-bold cursor-pointer"
                      aria-label="Increase rooms"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: TRANSPORTATION */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#2563EB]">Step 3 · Transportation</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                How do you prefer to travel?
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Sample return fares below are estimated specifically for{' '}
                <strong className="text-[#0F172A]">
                  {draft.startingLocation || 'Origin'} → {draft.destination || 'Destination'}
                </strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {TRANSPORT_CARDS.map((card) => {
                const selected = draft.transportation === card.mode;
                const estFare = budgetSummary.modeMinimumFares[card.mode];
                return (
                  <button
                    key={card.mode}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        transportation: card.mode,
                        selectedTransportTierId: 'saver',
                        selectedTransportOptionId: null,
                        selectedTransportLabel: null,
                        selectedTransportFarePerPerson: null,
                        selectedTransportSchedule: null,
                      }))
                    }
                    className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-4 ${
                      selected
                        ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                        : 'bg-[#FAF7F2] border-[#E6DFD3] hover:bg-[#F4EFE6]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white border border-[#E6DFD3] text-[#1D4ED8]'
                      }`}
                    >
                      {card.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-[#0F172A]">
                          {card.title}
                        </h3>
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#1D4ED8]">
                          From ${estFare}/person return
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#475569] leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigate('transport')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <span>Compare detailed schedules & fares on Transportation Selection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: BUDGET */}
        {currentStep === 4 && (
          <div className="space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#2563EB]">Step 4 · Dynamic Budget</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                  Budget Per Person & Live Cost Breakdown
                </h2>
                <p className="mt-1 text-sm text-[#475569]">
                  Sample estimate for {draft.startingLocation} → {draft.destination} ({budgetSummary.numberOfNights} nights, {budgetSummary.numberOfRooms} room{budgetSummary.numberOfRooms > 1 ? 's' : ''}, {budgetSummary.travelers} traveller{budgetSummary.travelers > 1 ? 's' : ''}).
                </p>
              </div>
              <span className="text-xs text-[#64748B] font-medium">
                Sample prototype rates (USD)
              </span>
            </div>

            {/* Slider + Input */}
            <div className="p-6 rounded-2xl bg-[#FAF7F2] border border-[#E6DFD3] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#475569]">
                    Your Selected Budget Per Person
                  </span>
                  <p className="font-mono tabular-nums text-3xl font-extrabold text-[#1D4ED8] mt-1">
                    ${draft.budgetPerPerson.toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label
                    htmlFor="wizard-budget-input"
                    className="text-xs font-semibold text-[#334155]"
                  >
                    Enter budget/person:
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[#64748B]">
                      $
                    </span>
                    <input
                      id="wizard-budget-input"
                      type="number"
                      min={20}
                      max={50000}
                      step={10}
                      value={budgetInputText}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setBudgetInputText(raw);
                        const parsed = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 20) {
                          onUpdateDraft((prev) => ({
                            ...prev,
                            budgetPerPerson: Math.round(parsed),
                          }));
                        }
                      }}
                      onBlur={() => {
                        const parsed = Number(budgetInputText);
                        const clamped = Number.isFinite(parsed)
                          ? Math.min(Math.max(Math.round(parsed), 20), 50000)
                          : draft.budgetPerPerson;
                        setBudgetInputText(String(clamped));
                        if (clamped !== draft.budgetPerPerson) {
                          onUpdateDraft((prev) => ({
                            ...prev,
                            budgetPerPerson: clamped,
                          }));
                        }
                      }}
                      className="w-32 pl-7 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-white text-sm font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              <div>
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
                  aria-label="Adjustable budget per person slider"
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-[#64748B] font-mono tabular-nums">
                  <span>${sliderMin.toLocaleString()}</span>
                  <span className="text-[#1D4ED8] font-semibold">
                    Min: ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}
                  </span>
                  <span>${sliderMax.toLocaleString()}+</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6DFD3] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">Route presets:</span>
                  {[
                    {
                      label: 'Minimum',
                      amount: budgetSummary.minimumBudgetPerPerson,
                    },
                    {
                      label: 'Balanced',
                      amount: Math.round(
                        (budgetSummary.minimumBudgetPerPerson +
                          budgetSummary.additionalExpensesPerPerson) *
                          1.15
                      ),
                    },
                    {
                      label: 'Upgraded',
                      amount: Math.round(
                        (budgetSummary.minimumBudgetPerPerson +
                          budgetSummary.additionalExpensesPerPerson) *
                          1.65
                      ),
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          budgetPerPerson: preset.amount,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        draft.budgetPerPerson === preset.amount
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-white text-[#334155] border-[#E6DFD3] hover:bg-[#F4EFE6]'
                      }`}
                    >
                      {preset.label} (${preset.amount.toLocaleString()})
                    </button>
                  ))}
                </div>

                <span className="text-xs text-[#334155] font-medium">
                  Total Group Budget ({budgetSummary.travelers}x):{' '}
                  <strong className="font-mono tabular-nums text-[#0F172A]">
                    ${budgetSummary.totalUserBudget.toLocaleString()}
                  </strong>
                </span>
              </div>
            </div>

            {/* Friendly Warning & Affordable Alternatives when Budget < Minimum */}
            {budgetSummary.isBelowMinimum && (
              <div
                role="alert"
                className="p-5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#92400E]">
                      Selected budget is ${budgetSummary.shortfallPerPerson.toLocaleString()}/person below the route minimum
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#78350F]">
                      The minimum estimated budget for {draft.startingLocation} → {draft.destination} is{' '}
                      <strong className="font-mono tabular-nums">
                        ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}/person
                      </strong>{' '}
                      (${budgetSummary.minReturnTransportPerPerson} return transport + ${budgetSummary.minHotelCostPerPerson} hotel). Try one of these affordable alternatives or raise your slider:
                    </p>
                  </div>
                </div>

                {budgetSummary.alternatives.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {budgetSummary.alternatives.map((alt) => (
                      <div
                        key={alt.id}
                        className="p-3.5 rounded-xl bg-white border border-[#FDE68A] flex flex-col justify-between gap-3"
                      >
                        <div>
                          <p className="font-display text-xs font-bold text-[#0F172A]">
                            {alt.title}
                          </p>
                          <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                            {alt.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              ...alt.patch,
                            }))
                          }
                          className="w-full py-2 px-3 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {alt.actionLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Required 6-Part Deterministic Breakdown */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Calculated Trip Cost Breakdown
                </h3>
                <span className="text-xs text-[#64748B] font-mono tabular-nums">
                  Hotel formula: ${budgetSummary.minNightlyHotelRate}/nt × {budgetSummary.numberOfNights} nights × {budgetSummary.numberOfRooms} room(s) ÷ {budgetSummary.travelers} = ${budgetSummary.minHotelCostPerPerson}/person
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                  <p className="text-xs text-[#64748B]">1. Minimum Budget / Person</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1D4ED8]">
                    ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                    ${budgetSummary.minReturnTransportPerPerson} transport + ${budgetSummary.minHotelCostPerPerson} hotel
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                  <p className="text-xs text-[#64748B]">2. Transportation Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F172A]">
                    ${budgetSummary.transportationCostTotal.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                    ${budgetSummary.selectedTransportCostPerPerson}/person · {budgetSummary.selectedTransportChoice.label}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                  <p className="text-xs text-[#64748B]">3. Hotel Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F172A]">
                    ${budgetSummary.hotelCostTotal.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                    ${budgetSummary.selectedHotelNightlyRate}/nt × {budgetSummary.numberOfNights}n × {budgetSummary.numberOfRooms}r
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                  <p className="text-xs text-[#64748B]">4. Additional Est. Expenses</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F172A]">
                    ${budgetSummary.additionalExpensesTotal.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                    ${budgetSummary.additionalExpensesPerPerson}/person (food, transit, entry)
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                  <p className="text-xs text-[#1E40AF] font-medium">5. Total Estimated Trip Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1D4ED8]">
                    ${budgetSummary.totalEstimatedTripCost.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#1E40AF] tabular-nums">
                    ${Math.round(budgetSummary.totalEstimatedTripCost / budgetSummary.travelers).toLocaleString()}/person all-in
                  </p>
                </div>

                <div
                  className={`p-4 rounded-xl border ${
                    budgetSummary.remainingBudget >= 0
                      ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                      : 'bg-[#FFFBEB] border-[#FDE68A]'
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#166534]' : 'text-[#92400E]'
                    }`}
                  >
                    6. Remaining Budget
                  </p>
                  <p
                    className={`mt-1 font-mono tabular-nums text-xl font-bold ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#15803D]' : 'text-[#B45309]'
                    }`}
                  >
                    {budgetSummary.remainingBudget >= 0 ? '+' : '-'}$
                    {Math.abs(budgetSummary.remainingBudget).toLocaleString()}
                  </p>
                  <p
                    className={`mt-1 text-[11px] tabular-nums ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#166534]' : 'text-[#92400E]'
                    }`}
                  >
                    {budgetSummary.remainingBudget >= 0
                      ? `$${budgetSummary.remainingBudgetPerPerson.toLocaleString()}/person buffer`
                      : 'Increase budget or switch tier'}
                  </p>
                </div>
              </div>
            </div>

            {/* Dynamic Budget-Unlocked Hotel & Transport Choices */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              {/* Hotel Choices */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-[#2563EB]" />
                    <span>Available Hotel Choices</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('hotels')}
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    Browse Hotel Cards →
                  </button>
                </div>
                {draft.selectedHotelId && draft.selectedHotelName && (
                  <p className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-3.5 py-2">
                    Selected from Hotel Cards: <strong>{draft.selectedHotelName}</strong> (${draft.selectedHotelNightlyRate}/nt). Click any tier below to switch.
                  </p>
                )}
                <div className="space-y-2.5">
                  {budgetSummary.hotelChoices.map((choice) => {
                    const isSelected =
                      !draft.selectedHotelId &&
                      budgetSummary.selectedHotelChoice.id === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={!choice.unlocked}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            selectedHotelTierId: choice.id,
                            selectedHotelId: null,
                            selectedHotelName: null,
                            selectedHotelNightlyRate: null,
                            selectedHotelRoomType: null,
                          }))
                        }
                        className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                          !choice.unlocked
                            ? 'bg-[#FAF7F2] border-[#EFE9DD] opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#EFF6FF] border-[#2563EB] cursor-pointer'
                            : 'bg-white border-[#E6DFD3] hover:bg-[#FAF7F2] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#0F172A]">
                              {choice.label}
                            </span>
                            {!choice.unlocked && (
                              <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] truncate">{choice.description}</p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-xs font-bold text-[#0F172A]">
                            ${choice.nightlyRate}/nt
                          </p>
                          <p className="text-[11px] text-[#1D4ED8]">
                            ${choice.hotelCostPerPerson}/person
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Transport Choices */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Train className="w-4 h-4 text-[#2563EB]" />
                    <span>Available {draft.transportation} Tiers</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('transport')}
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    Compare Transport →
                  </button>
                </div>
                {draft.selectedTransportOptionId && draft.selectedTransportLabel && (
                  <p className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-3.5 py-2">
                    Selected from Transport Cards: <strong>{draft.selectedTransportLabel}</strong> (${draft.selectedTransportFarePerPerson}/person). Click any tier below to switch.
                  </p>
                )}
                <div className="space-y-2.5">
                  {budgetSummary.transportChoices.map((choice) => {
                    const isSelected =
                      !draft.selectedTransportOptionId &&
                      budgetSummary.selectedTransportChoice.id === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={!choice.unlocked}
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            selectedTransportTierId: choice.id,
                            selectedTransportOptionId: null,
                            selectedTransportLabel: null,
                            selectedTransportFarePerPerson: null,
                            selectedTransportSchedule: null,
                          }))
                        }
                        className={`w-full p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                          !choice.unlocked
                            ? 'bg-[#FAF7F2] border-[#EFE9DD] opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#EFF6FF] border-[#2563EB] cursor-pointer'
                            : 'bg-white border-[#E6DFD3] hover:bg-[#FAF7F2] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#0F172A]">
                              {choice.label}
                            </span>
                            {!choice.unlocked && (
                              <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] truncate">{choice.description}</p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-xs font-bold text-[#0F172A]">
                            ${choice.returnFarePerPerson}/person
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            ${choice.transportCostTotal} total
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: PREFERENCES */}
        {currentStep === 5 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#2563EB]">Step 5 · Preferences</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
                What experiences matter most on this trip?
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Preferences adjust estimated local activity spend and guide the daily itinerary.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
              {PREFERENCE_OPTIONS.map((pref) => {
                const selected = draft.preferences.includes(pref.id);
                return (
                  <button
                    key={pref.id}
                    type="button"
                    onClick={() => togglePreference(pref.id)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                      selected
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#0F172A]'
                        : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#334155] hover:bg-[#F4EFE6]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white border border-[#E6DFD3] text-[#2563EB]'
                      }`}
                    >
                      {pref.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">{pref.label}</span>
                        {selected && <Check className="w-4 h-4 text-[#2563EB] shrink-0" />}
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">{pref.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Deterministic Financial Review Strip */}
            <div className="mt-6 p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
              <div>
                <p className="text-[#64748B]">Min / Person</p>
                <p className="mt-0.5 font-mono tabular-nums font-bold text-[#1D4ED8]">
                  ${budgetSummary.minimumBudgetPerPerson.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Transport</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#0F172A]">
                  ${budgetSummary.transportationCostTotal.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Hotel</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#0F172A]">
                  ${budgetSummary.hotelCostTotal.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Addl. Expenses</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#0F172A]">
                  ${budgetSummary.additionalExpensesTotal.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Total Est. Cost</p>
                <p className="mt-0.5 font-mono tabular-nums font-bold text-[#0F172A]">
                  ${budgetSummary.totalEstimatedTripCost.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">Remaining</p>
                <p
                  className={`mt-0.5 font-mono tabular-nums font-bold ${
                    budgetSummary.remainingBudget >= 0 ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                >
                  {budgetSummary.remainingBudget >= 0 ? '+' : '-'}$
                  {Math.abs(budgetSummary.remainingBudget).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Inline Validation Feedback */}
        {stepError && (
          <div
            role="alert"
            className="mt-6 px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{stepError}</span>
          </div>
        )}

        {/* Step Navigation Footer: Back / Next / Generate My Trip */}
        <div className="mt-8 pt-6 border-t border-[#EFE9DD] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1 || loading}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
              currentStep === 1 || loading
                ? 'border-[#EFE9DD] text-[#CBD5E1] bg-[#FAF7F2] cursor-not-allowed'
                : 'border-[#E6DFD3] bg-white text-[#0F172A] hover:bg-[#FAF7F2] cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {currentStep < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateTrip}
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#93C5FD] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating My Trip...</span>
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4" />
                  <span>Generate My Trip</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* API Error Alert */}
      {apiError && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl p-5 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">Could not generate itinerary</p>
            <p className="text-sm mt-0.5">{apiError}</p>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-8 space-y-6 animate-pulse">
          <div className="h-7 w-2/3 bg-[#F4EFE6] rounded-lg" />
          <div className="h-4 w-full bg-[#F4EFE6] rounded-lg" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-16 bg-[#FAF7F2] rounded-xl border border-[#E6DFD3]" />
            ))}
          </div>
          <div className="h-48 bg-[#FAF7F2] rounded-xl border border-[#E6DFD3]" />
        </div>
      )}

      {/* Generated Itinerary Result */}
      {!loading && generatedPlan && (
        <div ref={planResultRef} className="scroll-mt-20">
          <TripPlanView
            plan={generatedPlan}
            onSaveTrip={onSaveTrip}
            isSaved={isSaved}
            onCreateGroupFromPlan={onCreateGroupFromPlan}
            onRegenerate={handleRegenerate}
            onMakeCheaper={handleMakeCheaper}
            onChangeActivities={handleChangeActivities}
            onRefineWithPrompt={(instruction) => runRefinement(instruction, 'prompt')}
            onOpenHotels={() => onNavigate('hotels')}
            onOpenTransport={() => onNavigate('transport')}
            onOpenPhotoAssistant={onOpenPhotoAssistant}
            onRemoveSavedPose={onRemoveSavedPose}
            isRefining={isRefining}
            activeActionLabel={activeActionLabel}
          />
        </div>
      )}
    </div>
  );
};
