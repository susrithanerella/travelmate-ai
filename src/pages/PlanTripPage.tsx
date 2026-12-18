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
import { formatINR, formatSignedINR, INR_PRICING_DISCLOSURE } from '../utils/currency';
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
  const [loadingElapsedSec, setLoadingElapsedSec] = useState(0);
  const [isRefining, setIsRefining] = useState(false);
  const [activeActionLabel, setActiveActionLabel] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [budgetInputText, setBudgetInputText] = useState(String(draft.budgetPerPerson));
  const planResultRef = React.useRef<HTMLDivElement>(null);
  const loadingSectionRef = React.useRef<HTMLDivElement>(null);
  const isGeneratingRef = React.useRef(false);
  const isRefiningRef = React.useRef(false);
  const generateAbortRef = React.useRef<AbortController | null>(null);
  const refineAbortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    setBudgetInputText(String(draft.budgetPerPerson));
  }, [draft.budgetPerPerson]);

  React.useEffect(() => {
    if (!loading) {
      setLoadingElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading]);

  React.useEffect(() => {
    return () => {
      generateAbortRef.current?.abort();
      refineAbortRef.current?.abort();
    };
  }, []);

  const budgetSummary = useMemo(() => calculateDynamicTripBudget(draft), [draft]);

  const currentStep = draft.step;
  const sliderMin = Math.max(2000, Math.floor(budgetSummary.minimumBudgetPerPerson * 0.4));
  const sliderMax = Math.max(
    250000,
    Math.ceil(budgetSummary.minimumBudgetPerPerson * 3.8),
    draft.budgetPerPerson
  );

  const goToStep = (targetStep: number) => {
    if (isGeneratingRef.current || loading) return;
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
      if (!draft.budgetPerPerson || draft.budgetPerPerson < 1000) {
        setStepError('Please enter a budget per person of at least ₹1,000.');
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

  const handleCancelGeneration = () => {
    generateAbortRef.current?.abort();
    generateAbortRef.current = null;
    isGeneratingRef.current = false;
    setLoading(false);
  };

  const handleGenerateTrip = async () => {
    if (isGeneratingRef.current || loading) return;

    setStepError(null);
    setApiError(null);

    if (!draft.startingLocation.trim() || !draft.destination.trim()) {
      setStepError('Starting location and destination are required.');
      goToStep(1);
      return;
    }

    isGeneratingRef.current = true;
    setLoading(true);
    setLoadingElapsedSec(0);

    const controller = new AbortController();
    generateAbortRef.current = controller;
    let didTimeout = false;
    const timeoutId = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, 48000);

    window.setTimeout(() => {
      loadingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);

    try {
      const response = await fetch('/api/trips/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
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

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Unable to generate your travel plan right now. Please try again.'
        );
      }

      onSetGeneratedPlan(data as TravelPlanResult, false);
      window.setTimeout(() => {
        planResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (didTimeout) {
          setApiError(
            'Creating your trip took longer than expected and timed out. Your details are saved—please click Try Again.'
          );
        }
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'Something went wrong while building your itinerary. Please try again.';
        setApiError(msg);
      }
    } finally {
      window.clearTimeout(timeoutId);
      generateAbortRef.current = null;
      isGeneratingRef.current = false;
      setLoading(false);
    }
  };

  const runRefinement = async (
    instruction: string,
    actionType: 'regenerate' | 'cheaper' | 'activities' | 'prompt',
    overrideDraft?: PlannerDraftState
  ) => {
    if (!generatedPlan || isRefiningRef.current || isGeneratingRef.current) return;

    isRefiningRef.current = true;
    setApiError(null);
    setIsRefining(true);
    setActiveActionLabel(actionType);

    const effectiveDraft = overrideDraft ?? draft;
    const summaryForRefine = overrideDraft
      ? calculateDynamicTripBudget(overrideDraft)
      : budgetSummary;

    const controller = new AbortController();
    refineAbortRef.current = controller;
    let didTimeout = false;
    const timeoutId = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, 48000);

    try {
      const response = await fetch('/api/trips/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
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

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string' && data.error
            ? data.error
            : 'Unable to update your travel plan. Please try again.'
        );
      }

      onSetGeneratedPlan(
        {
          ...(data as TravelPlanResult),
          savedPoses: generatedPlan.savedPoses,
        },
        false
      );
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (didTimeout) {
          setApiError('Updating your itinerary timed out. Please try again.');
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        setApiError(msg);
      }
    } finally {
      window.clearTimeout(timeoutId);
      refineAbortRef.current = null;
      isRefiningRef.current = false;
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8 tm-fade-up">
      {/* Page Intro */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#B84A27]">Guided Trip Builder</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#1F1815] tracking-tight">
            Plan Your Trip Step by Step
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39]">
            Route-specific costs adjust dynamically based on your destination, nights, rooms, and transport choice.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            onResetDraft();
            onSetGeneratedPlan(null, false);
            setStepError(null);
            setApiError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#73645B] hover:text-[#1F1815] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer w-fit"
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
        className="tm-card rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-[#4A3F39] mb-3">
          <span>
            Step {currentStep} of {STEPS.length} · {STEPS[currentStep - 1].label}
          </span>
          <span className="font-mono tabular-nums text-[#B84A27]">{progressPercent}%</span>
        </div>

        <div className="h-2 w-full rounded-full bg-[#F4EADC] overflow-hidden">
          <div
            className="h-full bg-[#B84A27] rounded-full transition-all duration-300"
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
                        ? 'bg-[#B84A27] text-white'
                        : isCompleted
                        ? 'bg-[#FFF5EB] text-[#94371A] border border-[#FAD4B8]'
                        : 'bg-[#FBF6EE] text-[#73645B] border border-[#E7D9C6]'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.number}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-semibold truncate max-w-full ${
                      isCurrent
                        ? 'text-[#1F1815]'
                        : isCompleted
                        ? 'text-[#94371A]'
                        : 'text-[#73645B] group-hover:text-[#1F1815]'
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
      <section className="tm-card rounded-2xl p-6 sm:p-8">
        {/* STEP 1: LOCATION */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#B84A27]">Step 1 · Location</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                Where are you starting from and heading to?
              </h2>
              <p className="mt-1 text-sm text-[#4A3F39]">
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
              <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <span className="text-[#4A3F39]">
                  Sample route estimate for{' '}
                  <strong className="text-[#1F1815]">
                    {draft.startingLocation} → {draft.destination}
                  </strong>{' '}
                  ({budgetSummary.distanceKm.toLocaleString()} km)
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#94371A]">
                  Est. minimum from {formatINR(budgetSummary.minimumBudgetPerPerson)}/person
                </span>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: TRAVEL DETAILS */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#B84A27]">Step 2 · Travel Details</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                When are you traveling and with how many people?
              </h2>
              <p className="mt-1 text-sm text-[#4A3F39]">
                Nights, rooms, and traveller count directly determine your hotel cost per person.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Departure Date */}
              <div>
                <label
                  htmlFor="wizard-start-date"
                  className="block text-sm font-semibold text-[#1F1815] mb-2"
                >
                  Departure Date
                </label>
                <input
                  id="wizard-start-date"
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm font-mono text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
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
                    className="text-sm font-semibold text-[#1F1815]"
                  >
                    {draft.durationInputMode === 'returnDate'
                      ? 'Return Date'
                      : 'Number of Nights / Days'}
                  </label>
                  <div className="inline-flex items-center p-0.5 bg-[#FBF6EE] border border-[#E7D9C6] rounded-lg text-xs">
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
                          ? 'bg-[#B84A27] text-white'
                          : 'text-[#4A3F39]'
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
                          ? 'bg-[#B84A27] text-white'
                          : 'text-[#4A3F39]'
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
                      className="w-full px-4 py-3 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm font-mono text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                    />
                    <p className="mt-1.5 text-xs text-[#73645B] tabular-nums">
                      Trip length: {draft.durationDays} night{draft.durationDays > 1 ? 's' : ''}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleDurationDaysChange(draft.durationDays - 1)}
                      className="w-11 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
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
                      className="w-24 text-center py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-base font-mono tabular-nums font-bold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                    />
                    <button
                      type="button"
                      onClick={() => handleDurationDaysChange(draft.durationDays + 1)}
                      className="w-11 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
                      aria-label="Increase nights"
                    >
                      +
                    </button>
                    <span className="text-xs text-[#73645B] font-mono tabular-nums">
                      Returns {draft.returnDate}
                    </span>
                  </div>
                )}
              </div>

              {/* Departure Time */}
              <div>
                <label
                  htmlFor="wizard-departure-time"
                  className="block text-sm font-semibold text-[#1F1815] mb-2"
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
                  className="w-full px-4 py-3 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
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
                    className="block text-sm font-semibold text-[#1F1815] mb-2"
                  >
                    Travellers
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTravelersChange(draft.travelers - 1)}
                      className="w-10 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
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
                      className="w-16 text-center py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-base font-mono tabular-nums font-bold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                    />
                    <button
                      type="button"
                      onClick={() => handleTravelersChange(draft.travelers + 1)}
                      className="w-10 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
                      aria-label="Increase travellers"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="wizard-rooms"
                    className="block text-sm font-semibold text-[#1F1815] mb-2"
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
                      className="w-10 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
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
                      className="w-16 text-center py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-base font-mono tabular-nums font-bold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          rooms: Math.min(12, prev.rooms + 1),
                        }))
                      }
                      className="w-10 h-11 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-base font-bold cursor-pointer"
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
              <p className="text-xs font-semibold text-[#B84A27]">Step 3 · Transportation</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                How do you prefer to travel?
              </h2>
              <p className="mt-1 text-sm text-[#4A3F39]">
                Sample return fares below are estimated specifically for{' '}
                <strong className="text-[#1F1815]">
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
                        ? 'bg-[#FFF5EB] border-[#B84A27] ring-1 ring-[#B84A27]'
                        : 'bg-[#FBF6EE] border-[#E7D9C6] hover:bg-[#F4EADC]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#B84A27] text-white'
                          : 'bg-white tm-card tm-card-interactive border border-[#E7D9C6] text-[#94371A]'
                      }`}
                    >
                      {card.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-[#1F1815]">
                          {card.title}
                        </h3>
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#94371A]">
                          From {formatINR(estFare)}/person return
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#4A3F39] leading-relaxed">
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
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer"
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
                <p className="text-xs font-semibold text-[#B84A27]">Step 4 · Dynamic Budget</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                  Budget Per Person & Live Cost Breakdown
                </h2>
                <p className="mt-1 text-sm text-[#4A3F39]">
                  Sample estimate for {draft.startingLocation} → {draft.destination} ({budgetSummary.numberOfNights} nights, {budgetSummary.numberOfRooms} room{budgetSummary.numberOfRooms > 1 ? 's' : ''}, {budgetSummary.travelers} traveller{budgetSummary.travelers > 1 ? 's' : ''}).
                </p>
              </div>
              <span className="text-xs text-[#73645B] font-medium">
                Sample prototype rates (INR ₹)
              </span>
            </div>

            <p className="text-xs text-[#73645B] bg-[#FBF6EE] border border-[#E7D9C6] rounded-xl px-4 py-2.5 leading-relaxed">
              {INR_PRICING_DISCLOSURE}
            </p>

            {/* Slider + Input */}
            <div className="p-6 rounded-2xl bg-[#FBF6EE] border border-[#E7D9C6] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#4A3F39]">
                    Your Selected Budget Per Person
                  </span>
                  <p className="font-mono tabular-nums text-3xl font-extrabold text-[#94371A] mt-1">
                    {formatINR(draft.budgetPerPerson)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label
                    htmlFor="wizard-budget-input"
                    className="text-xs font-semibold text-[#4A3F39]"
                  >
                    Enter budget/person:
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[#73645B]">
                      ₹
                    </span>
                    <input
                      id="wizard-budget-input"
                      type="number"
                      min={1000}
                      max={5000000}
                      step={500}
                      value={budgetInputText}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setBudgetInputText(raw);
                        const parsed = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 1000) {
                          onUpdateDraft((prev) => ({
                            ...prev,
                            budgetPerPerson: Math.round(parsed),
                          }));
                        }
                      }}
                      onBlur={() => {
                        const parsed = Number(budgetInputText);
                        const clamped = Number.isFinite(parsed)
                          ? Math.min(Math.max(Math.round(parsed), 1000), 5000000)
                          : draft.budgetPerPerson;
                        setBudgetInputText(String(clamped));
                        if (clamped !== draft.budgetPerPerson) {
                          onUpdateDraft((prev) => ({
                            ...prev,
                            budgetPerPerson: clamped,
                          }));
                        }
                      }}
                      className="w-36 pl-7 pr-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-white text-sm font-mono tabular-nums font-bold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                    />
                  </div>
                </div>
              </div>

              <div>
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
                  aria-label="Adjustable budget per person slider"
                  className="w-full accent-[#B84A27] cursor-pointer"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-[#73645B] font-mono tabular-nums">
                  <span>{formatINR(sliderMin)}</span>
                  <span className="text-[#94371A] font-semibold">
                    Min: {formatINR(budgetSummary.minimumBudgetPerPerson)}
                  </span>
                  <span>{formatINR(sliderMax)}+</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E7D9C6] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#73645B]">Route presets:</span>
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
                          ? 'bg-[#B84A27] text-white border-[#B84A27]'
                          : 'bg-white text-[#4A3F39] border-[#E7D9C6] hover:bg-[#F4EADC]'
                      }`}
                    >
                      {preset.label} ({formatINR(preset.amount)})
                    </button>
                  ))}
                </div>

                <span className="text-xs text-[#4A3F39] font-medium">
                  Total Group Budget ({budgetSummary.travelers}x):{' '}
                  <strong className="font-mono tabular-nums text-[#1F1815]">
                    {formatINR(budgetSummary.totalUserBudget)}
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
                      Selected budget is {formatINR(budgetSummary.shortfallPerPerson)}/person below the route minimum
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#78350F]">
                      The minimum estimated budget for {draft.startingLocation} → {draft.destination} is{' '}
                      <strong className="font-mono tabular-nums">
                        {formatINR(budgetSummary.minimumBudgetPerPerson)}/person
                      </strong>{' '}
                      ({formatINR(budgetSummary.minReturnTransportPerPerson)} return transport + {formatINR(budgetSummary.minHotelCostPerPerson)} hotel). Try one of these affordable alternatives or raise your slider:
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
                          <p className="font-display text-xs font-bold text-[#1F1815]">
                            {alt.title}
                          </p>
                          <p className="mt-1 text-xs text-[#4A3F39] leading-relaxed">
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
                <h3 className="font-display text-base font-bold text-[#1F1815]">
                  Calculated Trip Cost Breakdown
                </h3>
                <span className="text-xs text-[#73645B] font-mono tabular-nums">
                  Hotel formula: {formatINR(budgetSummary.minNightlyHotelRate)}/nt × {budgetSummary.numberOfNights} nights × {budgetSummary.numberOfRooms} room(s) ÷ {budgetSummary.travelers} = {formatINR(budgetSummary.minHotelCostPerPerson)}/person
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6]">
                  <p className="text-xs text-[#73645B]">1. Minimum Budget / Person</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#94371A]">
                    {formatINR(budgetSummary.minimumBudgetPerPerson)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#73645B] tabular-nums">
                    {formatINR(budgetSummary.minReturnTransportPerPerson)} transport + {formatINR(budgetSummary.minHotelCostPerPerson)} hotel
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6]">
                  <p className="text-xs text-[#73645B]">2. Transportation Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1F1815]">
                    {formatINR(budgetSummary.transportationCostTotal)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#73645B] tabular-nums">
                    {formatINR(budgetSummary.selectedTransportCostPerPerson)}/person · {budgetSummary.selectedTransportChoice.label}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6]">
                  <p className="text-xs text-[#73645B]">3. Hotel Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1F1815]">
                    {formatINR(budgetSummary.hotelCostTotal)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#73645B] tabular-nums">
                    {formatINR(budgetSummary.selectedHotelNightlyRate)}/nt × {budgetSummary.numberOfNights}n × {budgetSummary.numberOfRooms}r
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6]">
                  <p className="text-xs text-[#73645B]">4. Additional Est. Expenses</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1F1815]">
                    {formatINR(budgetSummary.additionalExpensesTotal)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#73645B] tabular-nums">
                    {formatINR(budgetSummary.additionalExpensesPerPerson)}/person (food, transit, entry)
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8]">
                  <p className="text-xs text-[#94371A] font-medium">5. Total Estimated Trip Cost</p>
                  <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#94371A]">
                    {formatINR(budgetSummary.totalEstimatedTripCost)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#94371A] tabular-nums">
                    {formatINR(Math.round(budgetSummary.totalEstimatedTripCost / budgetSummary.travelers))}/person all-in
                  </p>
                </div>

                <div
                  className={`p-4 rounded-xl border ${
                    budgetSummary.remainingBudget >= 0
                      ? 'bg-[#EDF6F0] border-[#BBD8C7]'
                      : 'bg-[#FFFBEB] border-[#FDE68A]'
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#24553F]' : 'text-[#92400E]'
                    }`}
                  >
                    6. Remaining Budget
                  </p>
                  <p
                    className={`mt-1 font-mono tabular-nums text-xl font-bold ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#2F6E51]' : 'text-[#B45309]'
                    }`}
                  >
                    {formatSignedINR(budgetSummary.remainingBudget)}
                  </p>
                  <p
                    className={`mt-1 text-[11px] tabular-nums ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#24553F]' : 'text-[#92400E]'
                    }`}
                  >
                    {budgetSummary.remainingBudget >= 0
                      ? `${formatINR(budgetSummary.remainingBudgetPerPerson)}/person buffer`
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
                  <h3 className="font-display text-sm font-bold text-[#1F1815] flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-[#B84A27]" />
                    <span>Available Hotel Choices</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('hotels')}
                    className="text-xs font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer"
                  >
                    Browse Hotel Cards →
                  </button>
                </div>
                {draft.selectedHotelId && draft.selectedHotelName && (
                  <p className="text-xs text-[#94371A] bg-[#FFF5EB] border border-[#FAD4B8] rounded-xl px-3.5 py-2">
                    Selected from Hotel Cards: <strong>{draft.selectedHotelName}</strong> ({formatINR(draft.selectedHotelNightlyRate ?? 0)}/nt). Click any tier below to switch.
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
                            ? 'bg-[#FBF6EE] border-[#EFE3D2] opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#FFF5EB] border-[#B84A27] cursor-pointer'
                            : 'bg-white border-[#E7D9C6] hover:bg-[#FBF6EE] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#1F1815]">
                              {choice.label}
                            </span>
                            {!choice.unlocked && (
                              <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#73645B] truncate">{choice.description}</p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-xs font-bold text-[#1F1815]">
                            {formatINR(choice.nightlyRate)}/nt
                          </p>
                          <p className="text-[11px] text-[#94371A]">
                            {formatINR(choice.hotelCostPerPerson)}/person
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
                  <h3 className="font-display text-sm font-bold text-[#1F1815] flex items-center gap-2">
                    <Train className="w-4 h-4 text-[#B84A27]" />
                    <span>Available {draft.transportation} Tiers</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('transport')}
                    className="text-xs font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer"
                  >
                    Compare Transport →
                  </button>
                </div>
                {draft.selectedTransportOptionId && draft.selectedTransportLabel && (
                  <p className="text-xs text-[#94371A] bg-[#FFF5EB] border border-[#FAD4B8] rounded-xl px-3.5 py-2">
                    Selected from Transport Cards: <strong>{draft.selectedTransportLabel}</strong> ({formatINR(draft.selectedTransportFarePerPerson ?? 0)}/person). Click any tier below to switch.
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
                            ? 'bg-[#FBF6EE] border-[#EFE3D2] opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#FFF5EB] border-[#B84A27] cursor-pointer'
                            : 'bg-white border-[#E7D9C6] hover:bg-[#FBF6EE] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#1F1815]">
                              {choice.label}
                            </span>
                            {!choice.unlocked && (
                              <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#73645B] truncate">{choice.description}</p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-xs font-bold text-[#1F1815]">
                            {formatINR(choice.returnFarePerPerson)}/person
                          </p>
                          <p className="text-[11px] text-[#73645B]">
                            {formatINR(choice.transportCostTotal)} total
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
              <p className="text-xs font-semibold text-[#B84A27]">Step 5 · Preferences</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                What experiences matter most on this trip?
              </h2>
              <p className="mt-1 text-sm text-[#4A3F39]">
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
                        ? 'bg-[#FFF5EB] border-[#B84A27] text-[#1F1815]'
                        : 'bg-[#FBF6EE] border-[#E7D9C6] text-[#4A3F39] hover:bg-[#F4EADC]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#B84A27] text-white'
                          : 'bg-white tm-card tm-card-interactive border border-[#E7D9C6] text-[#B84A27]'
                      }`}
                    >
                      {pref.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">{pref.label}</span>
                        {selected && <Check className="w-4 h-4 text-[#B84A27] shrink-0" />}
                      </div>
                      <p className="mt-0.5 text-xs text-[#73645B]">{pref.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Deterministic Financial Review Strip */}
            <div className="mt-6 p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
              <div>
                <p className="text-[#73645B]">Min / Person</p>
                <p className="mt-0.5 font-mono tabular-nums font-bold text-[#94371A]">
                  {formatINR(budgetSummary.minimumBudgetPerPerson)}
                </p>
              </div>
              <div>
                <p className="text-[#73645B]">Transport</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#1F1815]">
                  {formatINR(budgetSummary.transportationCostTotal)}
                </p>
              </div>
              <div>
                <p className="text-[#73645B]">Hotel</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#1F1815]">
                  {formatINR(budgetSummary.hotelCostTotal)}
                </p>
              </div>
              <div>
                <p className="text-[#73645B]">Addl. Expenses</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[#1F1815]">
                  {formatINR(budgetSummary.additionalExpensesTotal)}
                </p>
              </div>
              <div>
                <p className="text-[#73645B]">Total Est. Cost</p>
                <p className="mt-0.5 font-mono tabular-nums font-bold text-[#1F1815]">
                  {formatINR(budgetSummary.totalEstimatedTripCost)}
                </p>
              </div>
              <div>
                <p className="text-[#73645B]">Remaining</p>
                <p
                  className={`mt-0.5 font-mono tabular-nums font-bold ${
                    budgetSummary.remainingBudget >= 0 ? 'text-[#2F6E51]' : 'text-[#B45309]'
                  }`}
                >
                  {formatSignedINR(budgetSummary.remainingBudget)}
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
        <div className="mt-8 pt-6 border-t border-[#EFE3D2] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1 || loading}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
              currentStep === 1 || loading
                ? 'border-[#EFE3D2] text-[#CBD5E1] bg-[#FBF6EE] cursor-not-allowed'
                : 'border-[#E7D9C6] bg-white text-[#1F1815] hover:bg-[#FBF6EE] cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {currentStep < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerateTrip}
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Could not generate itinerary</p>
              <p className="text-sm mt-0.5">{apiError}</p>
            </div>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={handleGenerateTrip}
              className="px-4 py-2 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold whitespace-nowrap cursor-pointer self-start sm:self-center"
            >
              Try Again
            </button>
          )}
        </div>
      )}

      {/* Helpful Animated Loading Experience */}
      {loading && (
        <div
          ref={loadingSectionRef}
          aria-live="polite"
          className="tm-card rounded-2xl p-6 sm:p-8 space-y-6 scroll-mt-24 border-[#FAD4B8] bg-gradient-to-br from-white to-[#FFF5EB]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#B84A27] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#1F1815]">
                  Creating your travel experience...
                </h3>
                <p className="text-xs sm:text-sm text-[#4A3F39] mt-0.5">
                  {loadingElapsedSec < 4
                    ? `Mapping ${draft.startingLocation} → ${draft.destination} (${draft.durationDays} days, ${formatINR(draft.budgetPerPerson)}/person)...`
                    : loadingElapsedSec < 9
                    ? 'Sequencing daily landmarks, local eats, and transit windows...'
                    : 'Adding scenic photo spots and framing ideas for your route...'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center">
              <span className="font-mono tabular-nums text-xs font-semibold text-[#94371A] bg-white px-3 py-1.5 rounded-lg border border-[#FAD4B8]">
                {loadingElapsedSec}s
              </span>
              <button
                type="button"
                onClick={handleCancelGeneration}
                className="px-3.5 py-1.5 rounded-lg border border-[#E7D9C6] bg-white hover:bg-[#FBF6EE] text-xs font-semibold text-[#4A3F39] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-[#F4EADC] overflow-hidden">
            <div
              className="h-full bg-[#B84A27] rounded-full transition-all duration-700"
              style={{ width: `${Math.min(20 + loadingElapsedSec * 9, 92)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 bg-white/80 rounded-xl border border-[#EFE3D2] p-4 space-y-2.5"
              >
                <div className="h-3.5 w-1/2 bg-[#F4EADC] rounded" />
                <div className="h-3 w-4/5 bg-[#FBF6EE] rounded" />
                <div className="h-3 w-2/3 bg-[#FBF6EE] rounded" />
              </div>
            ))}
          </div>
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
