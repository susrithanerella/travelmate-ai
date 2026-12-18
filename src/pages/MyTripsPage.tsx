import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckSquare,
  Crown,
  Edit3,
  Eye,
  Plus,
  Search,
  Square,
  Train,
  Trash2,
  Users,
} from 'lucide-react';
import type { CollaboratorRole, SavedTrip, TripInvitation } from '../types/travel';
import { SafeImage } from '../components/SafeImage';
import { TripPlanView } from '../components/TripPlanView';
import { TripCollaborationPanel } from '../components/TripCollaborationPanel';
import { formatINR } from '../utils/currency';

export interface TripsViewState {
  filter: 'All' | SavedTrip['status'];
  query: string;
}

interface MyTripsPageProps {
  trips: SavedTrip[];
  selectedTripId: string | null;
  currentUid: string;
  sentInvitations: TripInvitation[];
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
  onInviteFriend: (
    trip: SavedTrip,
    friendEmail: string,
    role: 'editor' | 'viewer'
  ) => Promise<{ ok: boolean; message: string }>;
  onChangeCollaboratorRole: (
    trip: SavedTrip,
    targetUid: string,
    role: 'editor' | 'viewer'
  ) => Promise<void>;
  onRemoveCollaborator: (trip: SavedTrip, targetUid: string) => Promise<void>;
  onRevokeInvitation: (inviteId: string) => Promise<void>;
  onLeaveTrip: (trip: SavedTrip) => Promise<void>;
  onUpdateTripDetails: (
    trip: SavedTrip,
    updates: Record<string, unknown>,
    editSummary: string
  ) => Promise<void>;
}

function getRoleMeta(role: CollaboratorRole) {
  if (role === 'owner') {
    return {
      label: 'Owner',
      className: 'bg-[#FFF5EB] text-[#94371A] border border-[#FAD4B8]',
      icon: <Crown className="w-3 h-3" />,
    };
  }
  if (role === 'editor') {
    return {
      label: 'Editor',
      className: 'bg-[#EDF6F0] text-[#2F6E51] border border-[#BBD8C7]',
      icon: <Edit3 className="w-3 h-3" />,
    };
  }
  return {
    label: 'Viewer',
    className: 'bg-[#FBF6EE] text-[#73645B] border border-[#E7D9C6]',
    icon: <Eye className="w-3 h-3" />,
  };
}

export const MyTripsPage: React.FC<MyTripsPageProps> = ({
  trips,
  selectedTripId,
  currentUid,
  sentInvitations,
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
  onInviteFriend,
  onChangeCollaboratorRole,
  onRemoveCollaborator,
  onRevokeInvitation,
  onLeaveTrip,
  onUpdateTripDetails,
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
    const myRole: CollaboratorRole =
      activeTrip.roles?.[currentUid] ||
      (activeTrip.ownerId === currentUid ? 'owner' : 'viewer');
    const isOwner = myRole === 'owner';
    const canEdit = myRole === 'owner' || myRole === 'editor';
    const roleMeta = getRoleMeta(myRole);

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8 tm-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectTrip(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#B84A27] hover:text-[#94371A] cursor-pointer w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Trips</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${roleMeta.className}`}
            >
              {roleMeta.icon}
              <span>{roleMeta.label} Access</span>
            </span>

            <label htmlFor="trip-status-select" className="text-xs font-semibold text-[#4A3F39]">
              Status:
            </label>
            <select
              id="trip-status-select"
              disabled={!canEdit}
              value={activeTrip.status}
              onChange={(e) =>
                onUpdateTripStatus(activeTrip.id, e.target.value as SavedTrip['status'])
              }
              className="px-3 py-1.5 rounded-xl border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/60 text-xs font-semibold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
            >
              <option value="Upcoming">Upcoming</option>
              <option value="Draft">Draft</option>
              <option value="Completed">Completed</option>
            </select>

            {isOwner && (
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
            )}
          </div>
        </div>

        <TripPlanView
          plan={activeTrip}
          onCreateGroupFromPlan={() => onCreateGroupFromTrip(activeTrip)}
          onOpenPhotoAssistant={
            canEdit ? () => onOpenPhotoAssistant(activeTrip) : undefined
          }
          onRemoveSavedPose={
            canEdit
              ? (poseId) => onRemoveSavedPose(activeTrip.id, poseId)
              : undefined
          }
        />

        {/* Real-Time Friend Collaboration & RBAC Controls */}
        <TripCollaborationPanel
          trip={activeTrip}
          currentUid={currentUid}
          sentInvitations={sentInvitations}
          onInviteFriend={onInviteFriend}
          onChangeCollaboratorRole={onChangeCollaboratorRole}
          onRemoveCollaborator={onRemoveCollaborator}
          onRevokeInvitation={onRevokeInvitation}
          onLeaveTrip={async (trip) => {
            await onLeaveTrip(trip);
            onSelectTrip(null);
          }}
          onUpdateTripDetails={onUpdateTripDetails}
        />

        {/* Preparation Checklist */}
        <section className="tm-card rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F1815]">
                Trip Preparation Checklist
              </h3>
              <p className="text-xs text-[#73645B] mt-0.5 tabular-nums">
                {completedCount} of {activeTrip.checklist.length} tasks completed
                {!canEdit ? ' · Read-only for Viewer access' : ''}
              </p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-[#EFE3D2]">
            {activeTrip.checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!canEdit}
                onClick={() => onToggleChecklistItem(activeTrip.id, item.id)}
                className="w-full py-3 flex items-center gap-3 text-left hover:bg-[#FBF6EE] disabled:hover:bg-transparent px-2 rounded-lg transition-colors cursor-pointer disabled:cursor-default"
              >
                {item.done ? (
                  <CheckSquare className="w-4 h-4 text-[#2F6E51] shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-[#9E8B7B] shrink-0" />
                )}
                <span
                  className={`text-sm ${
                    item.done ? 'line-through text-[#9E8B7B]' : 'text-[#1F1815]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            ))}
          </div>

          {canEdit && (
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
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1F1815] hover:bg-[#362B26] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Task</span>
              </button>
            </form>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8 tm-fade-up">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#B84A27]">Saved & Shared Itineraries</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#1F1815] tracking-tight">
            My Trips
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39]">
            Review personal and shared journeys, invite friends by email, and coordinate ₹ budgets together.
          </p>
        </div>

        <button
          type="button"
          onClick={onPlanNewTrip}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Plan a New Trip</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E7D9C6] rounded-xl w-fit">
          {(['All', 'Upcoming', 'Draft', 'Completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onUpdateViewState({ filter: tab })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-[#B84A27] text-white'
                  : 'text-[#4A3F39] hover:text-[#1F1815]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => onUpdateViewState({ query: e.target.value })}
            placeholder="Search destination or city..."
            aria-label="Search saved trips"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#E7D9C6] bg-white text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
          />
        </div>
      </div>

      {/* Trips Grid */}
      {filteredTrips.length === 0 ? (
        <div className="tm-card rounded-2xl p-10 text-center">
          <h2 className="font-display text-xl font-bold text-[#1F1815]">
            No saved trips yet
          </h2>
          <p className="mt-1.5 text-sm text-[#4A3F39]">
            Generate and save an itinerary in INR (₹) or accept a friend’s trip invitation to collaborate.
          </p>
          <button
            type="button"
            onClick={onPlanNewTrip}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A27] text-white text-sm font-semibold hover:bg-[#94371A] transition-colors cursor-pointer"
          >
            <span>Start Planning</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTrips.map((trip) => {
            const doneTasks = trip.checklist.filter((c) => c.done).length;
            const myRole: CollaboratorRole =
              trip.roles?.[currentUid] ||
              (trip.ownerId === currentUid ? 'owner' : 'viewer');
            const roleMeta = getRoleMeta(myRole);
            const collabCount = trip.collaborators?.length || 1;
            return (
              <article
                key={trip.id}
                className="tm-card tm-card-interactive rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#F4EADC] overflow-hidden relative">
                  <SafeImage
                    src={trip.image}
                    alt={trip.title}
                    fallbackLabel={trip.destination}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shadow-xs ${roleMeta.className}`}
                    >
                      {roleMeta.icon}
                      <span>{roleMeta.label}</span>
                    </span>
                    {collabCount > 1 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-[#1F1815] text-xs font-semibold shadow-xs">
                        <Users className="w-3 h-3 text-[#B84A27]" />
                        <span>{collabCount}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#73645B] font-medium">
                      <div className="flex items-center gap-2">
                        <span className="text-[#2F6E51] font-semibold">{trip.status}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{trip.durationDays} Days</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {trip.travelers} Traveler{trip.travelers > 1 ? 's' : ''}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[#1F1815] font-semibold">
                        {formatINR(trip.estimatedTotalCost)}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-xl font-bold text-[#1F1815]">
                      {trip.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#4A3F39]">
                      {trip.startingLocation} → {trip.destination}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#73645B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#B84A27]" />
                        {trip.startDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Train className="w-3.5 h-3.5 text-[#2F6E51]" />
                        {trip.transportation}
                      </span>
                      <span className="tabular-nums">
                        Checklist: {doneTasks}/{trip.checklist.length}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#EFE3D2] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#73645B] truncate">
                      {trip.lastEditedBy
                        ? `Updated by ${trip.lastEditedBy.name}`
                        : `${trip.budgetVerdict} · ${formatINR(trip.totalBudget)} cap`}
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectTrip(trip.id)}
                      className="px-4 py-2 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8] hover:bg-[#FCE5D2] text-[#94371A] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0"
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
