import React, { useState } from 'react';
import {
  Aperture,
  Calendar,
  Camera,
  Check,
  Clock,
  Info,
  Loader2,
  MapPin,
  MessageSquare,
  Printer,
  RefreshCw,
  Send,
  Share2,
  Shuffle,
  Train,
  Trash2,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import type { TravelPlanResult } from '../types/travel';
import { formatINR, formatSignedINR, INR_PRICING_DISCLOSURE } from '../utils/currency';

interface TripPlanViewProps {
  plan: TravelPlanResult;
  onSaveTrip?: (plan: TravelPlanResult) => void;
  isSaved?: boolean;
  onCreateGroupFromPlan?: (plan: TravelPlanResult) => void;
  onRegenerate?: () => void;
  onMakeCheaper?: () => void;
  onChangeActivities?: () => void;
  onRefineWithPrompt?: (instruction: string) => Promise<void> | void;
  onOpenHotels?: () => void;
  onOpenTransport?: () => void;
  onOpenPhotoAssistant?: (destination: string) => void;
  onRemoveSavedPose?: (poseId: string) => void;
  isRefining?: boolean;
  activeActionLabel?: string | null;
}

const NATURAL_LANGUAGE_SUGGESTIONS = [
  'Add more local street food stops',
  'Give me slower mornings and relaxed cafes',
  'Focus on golden-hour photography spots',
  'Swap in hidden neighborhood gems',
];

export const TripPlanView: React.FC<TripPlanViewProps> = ({
  plan,
  onSaveTrip,
  isSaved = false,
  onCreateGroupFromPlan,
  onRegenerate,
  onMakeCheaper,
  onChangeActivities,
  onRefineWithPrompt,
  onOpenHotels,
  onOpenTransport,
  onOpenPhotoAssistant,
  onRemoveSavedPose,
  isRefining = false,
  activeActionLabel = null,
}) => {
  const [focusedDay, setFocusedDay] = useState<'all' | number>('all');
  const [promptText, setPromptText] = useState('');

  const budgetRows = [
    { label: 'Transport & Transit', value: plan.budgetBreakdown.transport, color: 'bg-[#B84A27]' },
    { label: 'Accommodation (Sample Stay)', value: plan.budgetBreakdown.accommodation, color: 'bg-[#D8663D]' },
    { label: 'Food & Dining (Est.)', value: plan.budgetBreakdown.food, color: 'bg-[#EA8A47]' },
    { label: 'Activities & Entry (Est.)', value: plan.budgetBreakdown.activities, color: 'bg-[#5A8F73]' },
    { label: 'Contingency Buffer', value: plan.budgetBreakdown.buffer, color: 'bg-[#D5C3B0]' },
  ];

  const totalAllocated = Math.max(
    budgetRows.reduce((acc, row) => acc + row.value, 0),
    1
  );

  const remainingBudget = plan.totalBudget - plan.estimatedTotalCost;

  const visibleDays =
    focusedDay === 'all'
      ? plan.days
      : plan.days.filter((d) => d.dayNumber === focusedDay);

  const verdictStyle =
    plan.budgetVerdict === 'Comfortable Fit'
      ? 'text-[#2F6E51] bg-[#EDF6F0] border-[#BBD8C7]'
      : plan.budgetVerdict === 'Smart Balance'
      ? 'text-[#94371A] bg-[#FFF5EB] border-[#FAD4B8]'
      : 'text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]';

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim() || !onRefineWithPrompt || isRefining) return;
    const text = promptText.trim();
    setPromptText('');
    await onRefineWithPrompt(text);
  };

  return (
    <div className="space-y-8 tm-fade-up">
      {/* Sample Data & Estimate Transparency Banner */}
      <div className="px-4 py-3 rounded-xl bg-[#F4EADC] border border-[#E7D9C6] flex items-start sm:items-center gap-2.5 text-xs text-[#4A3F39]">
        <Info className="w-4 h-4 text-[#B84A27] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-[#1F1815]">Sample Estimates Only:</strong> All hotel styles, transit fares, and daily expenses are displayed in Indian Rupees (₹). {INR_PRICING_DISCLOSURE}
        </span>
      </div>

      {/* Plan Header Summary & Action Buttons */}
      <section className="tm-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#73645B] font-medium">
              <span>{plan.startingLocation} to {plan.destination}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{plan.durationDays} Days</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {plan.travelers} Traveler{plan.travelers > 1 ? 's' : ''}
              </span>
              {plan.verifiedDistanceKm && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">~{plan.verifiedDistanceKm.toLocaleString()} km route</span>
                </>
              )}
            </div>

            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#1F1815] tracking-tight">
              {plan.title}
            </h2>

            <p className="mt-3 text-sm sm:text-base text-[#4A3F39] leading-relaxed">
              {plan.summary}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4A3F39]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#B84A27]" />
                {plan.startDate}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B84A27]" />
                {plan.departureTime}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Train className="w-3.5 h-3.5 text-[#B84A27]" />
                {plan.transportation}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${verdictStyle}`}>
              Estimated Fit: {plan.budgetVerdict}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onSaveTrip && (
                <button
                  type="button"
                  onClick={() => onSaveTrip(plan)}
                  disabled={isSaved}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isSaved
                      ? 'bg-[#EDF6F0] text-[#2F6E51] border border-[#BBD8C7] cursor-default'
                      : 'bg-[#B84A27] text-white hover:bg-[#94371A]'
                  }`}
                >
                  {isSaved && <Check className="w-4 h-4" />}
                  <span>{isSaved ? 'Saved to My Trips' : 'Save my trip'}</span>
                </button>
              )}

              {onCreateGroupFromPlan && (
                <button
                  type="button"
                  onClick={() => onCreateGroupFromPlan(plan)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-sm font-semibold text-[#1F1815] whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-[#B84A27]" />
                  <span>Invite Group</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-white hover:bg-[#FBF6EE] text-sm font-medium text-[#4A3F39] whitespace-nowrap transition-colors cursor-pointer"
                title="Print itinerary summary"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">Print</span>
              </button>
            </div>
          </div>
        </div>

        {/* 6-Metric Deterministic Budget Strip */}
        <div className="mt-8 pt-6 border-t border-[#EFE3D2] grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
          <div>
            <p className="text-xs text-[#73645B]">Target Budget</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#1F1815]">
              {formatINR(plan.totalBudget)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Transport Cost (Est.)</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#1F1815]">
              {formatINR(plan.budgetBreakdown.transport)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Hotel Cost (Est.)</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#1F1815]">
              {formatINR(plan.budgetBreakdown.accommodation)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Additional Expenses</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#1F1815]">
              {formatINR(plan.budgetBreakdown.food + plan.budgetBreakdown.activities + plan.budgetBreakdown.buffer)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Total Estimated Cost</p>
            <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#B84A27]">
              {formatINR(plan.estimatedTotalCost)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">
              {remainingBudget >= 0 ? 'Remaining Budget' : 'Budget Shortfall'}
            </p>
            <p
              className={`mt-1 font-mono tabular-nums text-lg font-semibold ${
                remainingBudget >= 0 ? 'text-[#2F6E51]' : 'text-[#B45309]'
              }`}
            >
              {formatSignedINR(remainingBudget)}
            </p>
          </div>
        </div>

        {/* Quick AI Adjustment Buttons */}
        {(onRegenerate || onMakeCheaper || onChangeActivities) && (
          <div className="mt-6 pt-5 border-t border-[#EFE3D2] flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[#73645B] mr-1">
              Quick adjust:
            </span>

            {onRegenerate && (
              <button
                type="button"
                disabled={isRefining}
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] disabled:opacity-60 text-xs font-semibold text-[#1F1815] transition-colors cursor-pointer"
              >
                {isRefining && activeActionLabel === 'regenerate' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B84A27]" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-[#B84A27]" />
                )}
                <span>Regenerate itinerary</span>
              </button>
            )}

            {onMakeCheaper && (
              <button
                type="button"
                disabled={isRefining}
                onClick={onMakeCheaper}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] disabled:opacity-60 text-xs font-semibold text-[#1F1815] transition-colors cursor-pointer"
              >
                {isRefining && activeActionLabel === 'cheaper' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B84A27]" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-[#2F6E51]" />
                )}
                <span>Make it cheaper</span>
              </button>
            )}

            {onChangeActivities && (
              <button
                type="button"
                disabled={isRefining}
                onClick={onChangeActivities}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] disabled:opacity-60 text-xs font-semibold text-[#1F1815] transition-colors cursor-pointer"
              >
                {isRefining && activeActionLabel === 'activities' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B84A27]" />
                ) : (
                  <Shuffle className="w-3.5 h-3.5 text-[#B84A27]" />
                )}
                <span>Change activities</span>
              </button>
            )}

            {onOpenPhotoAssistant && (
              <button
                type="button"
                onClick={() => onOpenPhotoAssistant(plan.destination)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#FAD4B8] bg-[#FFF5EB] hover:bg-[#FCE5D2] text-xs font-semibold text-[#94371A] transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>AI Photography Assistant</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Friendly Natural Language AI Assistant Panel */}
      {onRefineWithPrompt && (
        <section className="tm-card rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-display text-base font-bold text-[#1F1815]">
                Ask TRAVELMATE AI to Tweak Your Trip
              </h3>
              <p className="mt-0.5 text-sm text-[#4A3F39] leading-relaxed">
                {plan.assistantMessage ||
                  "Tell me in plain language what you'd like to adjust—more food stops, gentler mornings, extra photography time, or budget swaps."}
              </p>
            </div>
          </div>

          <form onSubmit={handlePromptSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              disabled={isRefining}
              placeholder="e.g. Swap Day 2 afternoon for a local street food walk and sunset viewpoint..."
              aria-label="Natural language trip adjustment request"
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
            />
            <button
              type="submit"
              disabled={isRefining || !promptText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E2AD99] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {isRefining && activeActionLabel === 'prompt' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Update Itinerary</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#73645B]">Try asking:</span>
            {NATURAL_LANGUAGE_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={isRefining}
                onClick={() => onRefineWithPrompt(suggestion)}
                className="px-3 py-1 rounded-lg border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#FFF5EB] hover:border-[#FAD4B8] text-xs font-medium text-[#4A3F39] hover:text-[#94371A] transition-colors cursor-pointer"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Day-Wise Itinerary Cards */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-[#1F1815]">
              Personalized Day-by-Day Itinerary
            </h3>
            <p className="text-sm text-[#4A3F39] mt-0.5">
              Visiting sequence, places to explore, sample estimated expenses, and creative photography spots for each day.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E7D9C6] rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setFocusedDay('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                focusedDay === 'all'
                  ? 'bg-[#B84A27] text-white'
                  : 'text-[#4A3F39] hover:text-[#1F1815]'
              }`}
            >
              All Days
            </button>
            {plan.days.map((day) => (
              <button
                key={day.dayNumber}
                type="button"
                onClick={() => setFocusedDay(day.dayNumber)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  focusedDay === day.dayNumber
                    ? 'bg-[#B84A27] text-white'
                    : 'text-[#4A3F39] hover:text-[#1F1815]'
                }`}
              >
                Day {day.dayNumber}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {visibleDays.map((day) => (
            <article
              key={day.dayNumber}
              className="tm-card rounded-2xl overflow-hidden"
            >
              {/* Day Card Header */}
              <div className="px-6 py-5 bg-[#FBF6EE] border-b border-[#EFE3D2] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#73645B] font-medium">
                    <span className="font-semibold text-[#B84A27]">Day {day.dayNumber}</span>
                    {day.estimatedTimeRequired && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Est. time: {day.estimatedTimeRequired}</span>
                      </>
                    )}
                    {day.routeDistanceNote && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{day.routeDistanceNote}</span>
                      </>
                    )}
                  </div>
                  <h4 className="mt-1 font-display text-xl font-bold text-[#1F1815]">
                    {day.theme}
                  </h4>
                </div>

                <div className="text-left md:text-right shrink-0">
                  <span className="text-xs text-[#73645B] block">Est. daily expenses</span>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#B84A27]">
                    {formatINR(day.dailyEstimatedSpend)}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Places to Explore & Visiting Sequence */}
                {(day.placesToExplore?.length || day.visitingSequence?.length) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-[#EFE3D2]">
                    {day.placesToExplore && day.placesToExplore.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#4A3F39] mb-2">
                          Places to Explore
                        </p>
                        <ul className="space-y-1.5">
                          {day.placesToExplore.map((place, i) => (
                            <li
                              key={i}
                              className="text-sm text-[#1F1815] flex items-start gap-2"
                            >
                              <MapPin className="w-3.5 h-3.5 text-[#B84A27] shrink-0 mt-1" />
                              <span>{place}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {day.visitingSequence && day.visitingSequence.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#4A3F39] mb-2">
                          Suggested Visiting Sequence
                        </p>
                        <ol className="space-y-1.5">
                          {day.visitingSequence.map((step, i) => (
                            <li
                              key={i}
                              className="text-sm text-[#4A3F39] flex items-start gap-2.5"
                            >
                              <span className="font-mono tabular-nums text-xs font-semibold text-[#2F6E51] mt-0.5">
                                {String(i + 1).padStart(2, '0')}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                )}

                {/* Activities to Do (Morning / Afternoon / Evening) */}
                <div>
                  <p className="text-xs font-semibold text-[#4A3F39] mb-3">
                    Activities & Schedule
                  </p>
                  <div className="divide-y divide-[#EFE3D2]">
                    {day.slots.map((slot, idx) => (
                      <div
                        key={`${slot.timeOfDay}-${idx}`}
                        className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
                      >
                        <div className="md:col-span-3">
                          <p className="text-xs font-semibold text-[#B84A27]">
                            {slot.timeOfDay}
                          </p>
                          <p className="mt-0.5 font-mono tabular-nums text-xs text-[#73645B]">
                            {slot.timeRange}
                          </p>
                        </div>

                        <div className="md:col-span-7">
                          <h5 className="font-display text-base font-bold text-[#1F1815]">
                            {slot.title}
                          </h5>
                          <p className="mt-1 text-sm text-[#4A3F39] leading-relaxed">
                            {slot.description}
                          </p>
                          <p className="mt-2 text-xs text-[#73645B]">
                            <span className="font-medium text-[#4A3F39]">{slot.location}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{slot.transitTip}</span>
                          </p>
                        </div>

                        <div className="md:col-span-2 md:text-right">
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#1F1815]">
                            ~{formatINR(slot.estimatedCost)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Photography Spots & Creative Pose Ideas */}
                {(day.photographySpots?.length || day.photographyPoseIdeas?.length) && (
                  <div className="pt-6 border-t border-[#EFE3D2] grid grid-cols-1 md:grid-cols-2 gap-6">
                    {day.photographySpots && day.photographySpots.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#4A3F39] mb-2 flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-[#B84A27]" />
                          <span>Photography Spots</span>
                        </p>
                        <ul className="space-y-1.5">
                          {day.photographySpots.map((spot, i) => (
                            <li key={i} className="text-sm text-[#4A3F39] flex items-start gap-2">
                              <span className="text-[#B84A27] font-bold">·</span>
                              <span>{spot}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {day.photographyPoseIdeas && day.photographyPoseIdeas.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#4A3F39] mb-2 flex items-center gap-1.5">
                          <Aperture className="w-3.5 h-3.5 text-[#2F6E51]" />
                          <span>Creative Photography Pose Ideas</span>
                        </p>
                        <ul className="space-y-1.5">
                          {day.photographyPoseIdeas.map((pose, i) => (
                            <li key={i} className="text-sm text-[#4A3F39] flex items-start gap-2">
                              <span className="text-[#2F6E51] font-bold">·</span>
                              <span>{pose}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Budget Allocation + Sample Transport & Stays */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-5 tm-card rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#1F1815]">
              Estimated Budget Breakdown
            </h3>
            <Wallet className="w-4 h-4 text-[#B84A27]" />
          </div>
          <p className="mt-1 text-xs text-[#73645B]">{plan.bestTimeNote}</p>

          <div className="mt-5 h-3 w-full rounded-full overflow-hidden flex bg-[#F4EADC]">
            {budgetRows.map((row) => (
              <div
                key={row.label}
                style={{ width: `${Math.max((row.value / totalAllocated) * 100, 2)}%` }}
                className={`${row.color} h-full`}
                title={`${row.label}: ${formatINR(row.value)}`}
              />
            ))}
          </div>

          <div className="mt-6 divide-y divide-[#EFE3D2]">
            {budgetRows.map((row) => {
              const pct = Math.round((row.value / totalAllocated) * 100);
              return (
                <div
                  key={row.label}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-sm ${row.color}`} />
                    <span className="text-[#4A3F39] font-medium">{row.label}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-xs text-[#73645B]">{pct}%</span>
                    <span className="font-semibold text-[#1F1815]">
                      {formatINR(row.value)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 tm-card rounded-2xl p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1F1815]">
                Sample Transportation Schedule
              </h3>
              {onOpenTransport && (
                <button
                  type="button"
                  onClick={onOpenTransport}
                  className="text-xs font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer"
                >
                  Change Transport →
                </button>
              )}
            </div>
            <div className="mt-4 divide-y divide-[#EFE3D2]">
              {plan.transportPlan.map((seg, idx) => (
                <div
                  key={`${seg.direction}-${idx}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#73645B] font-medium">
                      <span className="text-[#B84A27] font-semibold">{seg.direction}</span>
                      <span aria-hidden="true">·</span>
                      <span>{seg.mode}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#1F1815]">
                      {seg.routeSummary}
                    </p>
                    <p className="text-xs text-[#4A3F39] mt-0.5">{seg.timingNote}</p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#1F1815] shrink-0">
                    ~{formatINR(seg.estimatedCost)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-[#EFE3D2]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1F1815]">
                Sample Stay Styles (Subject to Availability)
              </h3>
              {onOpenHotels && (
                <button
                  type="button"
                  onClick={onOpenHotels}
                  className="text-xs font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer"
                >
                  Change Hotel →
                </button>
              )}
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {plan.recommendedStays.map((stay, idx) => (
                <div
                  key={`${stay.name}-${idx}`}
                  className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#73645B]">
                        {stay.neighborhood} · {stay.style}
                      </p>
                      <h4 className="mt-1 font-display text-sm font-bold text-[#1F1815]">
                        {stay.name}
                      </h4>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#B84A27] shrink-0">
                      ~{formatINR(stay.pricePerNight)}/nt
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#4A3F39] leading-relaxed">
                    {stay.whyItFits}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Packing & Money-Saving Tips */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section className="tm-card rounded-2xl p-6">
          <h3 className="font-display text-lg font-bold text-[#1F1815]">
            Smart Packing Notes
          </h3>
          <ul className="mt-4 space-y-2.5">
            {plan.packingTips.map((tip, i) => (
              <li key={i} className="text-sm text-[#4A3F39] flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#B84A27] mt-0.5 tabular-nums">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="tm-card rounded-2xl p-6">
          <h3 className="font-display text-lg font-bold text-[#1F1815]">
            Budget Optimization Tips
          </h3>
          <ul className="mt-4 space-y-2.5">
            {plan.moneySavingTips.map((tip, i) => (
              <li key={i} className="text-sm text-[#4A3F39] flex items-start gap-2.5">
                <span className="font-mono text-xs text-[#2F6E51] mt-0.5 tabular-nums">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Saved Photography Poses for this Trip */}
      {(plan.savedPoses?.length || onOpenPhotoAssistant) && (
        <section className="tm-card rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F1815]">
                Saved Photography Poses ({plan.savedPoses?.length || 0})
              </h3>
              <p className="text-xs text-[#73645B] mt-0.5">
                Pose directions, camera angles, and viewpoints saved from AI Photography Assistant for {plan.destination}.
              </p>
            </div>
            {onOpenPhotoAssistant && (
              <button
                type="button"
                onClick={() => onOpenPhotoAssistant(plan.destination)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#FAD4B8] bg-[#FFF5EB] hover:bg-[#FCE5D2] text-xs font-semibold text-[#94371A] transition-colors cursor-pointer w-fit"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Find More Poses for {plan.destination}</span>
              </button>
            )}
          </div>

          {!plan.savedPoses || plan.savedPoses.length === 0 ? (
            <p className="text-sm text-[#4A3F39]">
              No poses saved to this trip yet. Open the AI Photography Assistant to bookmark solo, group, candid, or scenic shot ideas.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plan.savedPoses.map((pose) => (
                <div
                  key={pose.id}
                  className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#73645B]">
                      <span className="font-semibold text-[#B84A27]">{pose.category}</span>
                      <span>{pose.spotName}</span>
                    </div>
                    <h4 className="mt-1 font-display text-sm font-bold text-[#1F1815]">
                      {pose.title}
                    </h4>
                    <p className="mt-1.5 text-xs text-[#4A3F39] leading-relaxed">
                      {pose.poseInstruction}
                    </p>
                    <p className="mt-2 text-[11px] text-[#73645B]">
                      <strong className="text-[#4A3F39]">Angle:</strong> {pose.cameraAngle}
                    </p>
                  </div>

                  {onRemoveSavedPose && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onRemoveSavedPose(pose.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
