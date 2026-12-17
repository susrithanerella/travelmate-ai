import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  Plus,
  Search,
  Square,
  Train,
  Trash2,
} from 'lucide-react';
import type { SavedTrip } from '../types/travel';
import { SafeImage } from '../components/SafeImage';
import { TripPlanView } from '../components/TripPlanView';

export interface TripsViewState {
  filter: 'All' | SavedTrip['status'];
  query: string;
}

interface MyTripsPageProps {
  trips: SavedTrip[];
  selectedTripId: string | null;
  viewState: TripsViewState;
  onUpdateViewState: (patch: Partial<TripsViewState>) => void;
  onSelectTrip: (id: string | null) => void;
  onUpdateTripStatus: (id: string, status: SavedTrip['status']) => void;
  onToggleChecklistItem: (tripId: string, itemId: string) => void;
  onAddChecklistItem: (tripId: string, label: string) => void;
  onDeleteTrip: (id: string) => void;
  onPlanNewTrip: () => void;
  onCreateGroupFromTrip: (trip: SavedTrip) => void;
  onOpenPhotoAssistant: (trip: SavedTrip) => void;
  onRemoveSavedPose: (tripId: string, poseId: string) => void;
}

export const MyTripsPage: React.FC<MyTripsPageProps> = ({
  trips,
  selectedTripId,
  viewState,
  onUpdateViewState,
  onSelectTrip,
  onUpdateTripStatus,
  onToggleChecklistItem,
  onAddChecklistItem,
  onDeleteTrip,
  onPlanNewTrip,
  onCreateGroupFromTrip,
  onOpenPhotoAssistant,
  onRemoveSavedPose,
}) => {
  const { filter, query } = viewState;
  const [newTask, setNewTask] = useState('');

  const activeTrip = trips.find((t) => t.id === selectedTripId) || null;

  const filteredTrips = trips.filter((trip) => {
    const matchesStatus = filter === 'All' || trip.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      trip.title.toLowerCase().includes(q) ||
      trip.destination.toLowerCase().includes(q) ||
      trip.startingLocation.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  if (activeTrip) {
    const completedCount = activeTrip.checklist.filter((c) => c.done).length;
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectTrip(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Trips</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="trip-status-select" className="text-xs font-semibold text-[#475569]">
              Status:
            </label>
            <select
              id="trip-status-select"
              value={activeTrip.status}
              onChange={(e) =>
                onUpdateTripStatus(activeTrip.id, e.target.value as SavedTrip['status'])
              }
              className="px-3 py-1.5 rounded-xl border border-[#E6DFD3] bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="Upcoming">Upcoming</option>
              <option value="Draft">Draft</option>
              <option value="Completed">Completed</option>
            </select>

            <button
              type="button"
              onClick={() => {
                onDeleteTrip(activeTrip.id);
                onSelectTrip(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold hover:bg-[#FEE2E2] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <TripPlanView
          plan={activeTrip}
          onCreateGroupFromPlan={() => onCreateGroupFromTrip(activeTrip)}
          onOpenPhotoAssistant={() => onOpenPhotoAssistant(activeTrip)}
          onRemoveSavedPose={(poseId) => onRemoveSavedPose(activeTrip.id, poseId)}
        />

        {/* Preparation Checklist */}
        <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Trip Preparation Checklist
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {completedCount} of {activeTrip.checklist.length} tasks completed
              </p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-[#EFE9DD]">
            {activeTrip.checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleChecklistItem(activeTrip.id, item.id)}
                className="w-full py-3 flex items-center gap-3 text-left hover:bg-[#FAF7F2] px-2 rounded-lg transition-colors cursor-pointer"
              >
                {item.done ? (
                  <CheckSquare className="w-4 h-4 text-[#2563EB] shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-[#94A3B8] shrink-0" />
                )}
                <span
                  className={`text-sm ${
                    item.done ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newTask.trim()) return;
              onAddChecklistItem(activeTrip.id, newTask.trim());
              setNewTask('');
            }}
            className="mt-4 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add checklist item (e.g. Book airport express ticket)"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#2563EB]">Saved Itineraries</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            My Trips
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
            Review upcoming journeys, adjust budgets, and check off pre-departure tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={onPlanNewTrip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Plan a New Trip</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6DFD3] rounded-xl w-fit">
          {(['All', 'Upcoming', 'Draft', 'Completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onUpdateViewState({ filter: tab })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => onUpdateViewState({ query: e.target.value })}
            placeholder="Search destination or city..."
            aria-label="Search saved trips"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#E6DFD3] bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Trips Grid */}
      {filteredTrips.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            No matching trips found
          </h2>
          <p className="mt-1.5 text-sm text-[#475569]">
            Create a new budget itinerary or clear your active filters to view saved plans.
          </p>
          <button
            type="button"
            onClick={onPlanNewTrip}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <span>Start Planning</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTrips.map((trip) => {
            const doneTasks = trip.checklist.filter((c) => c.done).length;
            return (
              <article
                key={trip.id}
                className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#F4EFE6] overflow-hidden">
                  <SafeImage
                    src={trip.image}
                    alt={trip.title}
                    fallbackLabel={trip.destination}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] font-medium">
                      <div className="flex items-center gap-2">
                        <span className="text-[#1D4ED8] font-semibold">{trip.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{trip.durationDays} Days</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {trip.travelers} Traveler{trip.travelers > 1 ? 's' : ''}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[#0F172A] font-semibold">
                        ${trip.estimatedTotalCost.toLocaleString()}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-xl font-bold text-[#0F172A]">
                      {trip.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#475569]">
                      {trip.startingLocation} → {trip.destination}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#64748B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                        {trip.startDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Train className="w-3.5 h-3.5 text-[#2563EB]" />
                        {trip.transportation}
                      </span>
                      <span className="tabular-nums">
                        Checklist: {doneTasks}/{trip.checklist.length}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#EFE9DD] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#64748B]">
                      {trip.budgetVerdict} · ${trip.totalBudget.toLocaleString()} cap
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectTrip(trip.id)}
                      className="px-4 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      Open Itinerary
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
