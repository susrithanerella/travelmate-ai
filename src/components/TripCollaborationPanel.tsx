import React, { useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Eye,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Plus,
  Send,
  Shield,
  Train,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  CollaboratorRole,
  GroupItineraryStop,
  SavedTrip,
  TransportMode,
  TripInvitation,
  TripSharedExpense,
} from '../types/travel';
import { formatINR } from '../utils/currency';

interface TripCollaborationPanelProps {
  trip: SavedTrip;
  currentUid: string;
  sentInvitations: TripInvitation[];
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

const ROLE_BADGES: Record<
  CollaboratorRole,
  { label: string; className: string; icon: React.ReactNode }
> = {
  owner: {
    label: 'Owner',
    className: 'bg-[#FFF5EB] text-[#94371A] border border-[#FAD4B8]',
    icon: <Crown className="w-3 h-3" />,
  },
  editor: {
    label: 'Editor',
    className: 'bg-[#EDF6F0] text-[#2F6E51] border border-[#BBD8C7]',
    icon: <Edit3 className="w-3 h-3" />,
  },
  viewer: {
    label: 'Viewer',
    className: 'bg-[#FBF6EE] text-[#73645B] border border-[#E7D9C6]',
    icon: <Eye className="w-3 h-3" />,
  },
};

export const TripCollaborationPanel: React.FC<TripCollaborationPanelProps> = ({
  trip,
  currentUid,
  sentInvitations,
  onInviteFriend,
  onChangeCollaboratorRole,
  onRemoveCollaborator,
  onRevokeInvitation,
  onLeaveTrip,
  onUpdateTripDetails,
}) => {
  const myRole: CollaboratorRole =
    trip.roles?.[currentUid] || (trip.ownerId === currentUid ? 'owner' : 'viewer');
  const isOwner = myRole === 'owner';
  const canEdit = myRole === 'owner' || myRole === 'editor';

  // Invite form
  const [friendEmail, setFriendEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviting, setInviting] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Collaborative shared edits
  const [budgetCapInput, setBudgetCapInput] = useState(String(trip.totalBudget));
  const [hotelNameInput, setHotelNameInput] = useState(trip.selectedHotelName || '');
  const [hotelRateInput, setHotelRateInput] = useState(
    trip.selectedHotelNightlyRate ? String(trip.selectedHotelNightlyRate) : ''
  );
  const [transportModeInput, setTransportModeInput] = useState<TransportMode>(
    trip.transportation
  );
  const [transportLabelInput, setTransportLabelInput] = useState(
    trip.selectedTransportLabel || ''
  );
  const [transportFareInput, setTransportFareInput] = useState(
    trip.selectedTransportFarePerPerson ? String(trip.selectedTransportFarePerPerson) : ''
  );
  const [savingLogistics, setSavingLogistics] = useState(false);

  // Shared stop & shared expense
  const [stopDay, setStopDay] = useState(1);
  const [stopTitle, setStopTitle] = useState('');
  const [stopLocation, setStopLocation] = useState('');
  const [expenseItem, setExpenseItem] = useState('');
  const [expenseCost, setExpenseCost] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  React.useEffect(() => {
    setBudgetCapInput(String(trip.totalBudget));
    setHotelNameInput(trip.selectedHotelName || '');
    setHotelRateInput(
      trip.selectedHotelNightlyRate ? String(trip.selectedHotelNightlyRate) : ''
    );
    setTransportModeInput(trip.transportation);
    setTransportLabelInput(trip.selectedTransportLabel || '');
    setTransportFareInput(
      trip.selectedTransportFarePerPerson ? String(trip.selectedTransportFarePerPerson) : ''
    );
  }, [
    trip.id,
    trip.totalBudget,
    trip.selectedHotelName,
    trip.selectedHotelNightlyRate,
    trip.transportation,
    trip.selectedTransportLabel,
    trip.selectedTransportFarePerPerson,
  ]);

  const tripPendingInvites = sentInvitations.filter(
    (inv) => inv.tripId === trip.id && inv.status === 'pending'
  );
  const collaborators = trip.collaborators || [];
  const sharedExpenses: TripSharedExpense[] = trip.sharedExpenses || [];
  const sharedStops: GroupItineraryStop[] = trip.sharedStops || [];

  const totalSharedSpend = sharedExpenses.reduce((sum, e) => sum + e.totalCost, 0);
  const splitPerCollaborator = Math.round(
    totalSharedSpend / Math.max(collaborators.length, 1)
  );

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || inviting) return;
    setInviteFeedback(null);
    setInviting(true);
    try {
      const res = await onInviteFriend(trip, friendEmail.trim(), inviteRole);
      setInviteFeedback(res);
      if (res.ok) {
        setFriendEmail('');
      }
    } catch (err) {
      setInviteFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to send invitation.',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleSaveLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || savingLogistics) return;

    const nextTotalBudget = Math.max(Number(budgetCapInput) || trip.totalBudget, 1000);
    const nextHotelRate = hotelRateInput.trim()
      ? Math.max(Number(hotelRateInput) || 0, 0)
      : null;
    const nextTransportFare = transportFareInput.trim()
      ? Math.max(Number(transportFareInput) || 0, 0)
      : null;

    const nextHotelTotal =
      nextHotelRate !== null
        ? Math.round(nextHotelRate * Math.max(trip.durationDays, 1) * Math.ceil(trip.travelers / 2))
        : trip.budgetBreakdown.accommodation;
    const nextTransportTotal =
      nextTransportFare !== null
        ? Math.round(nextTransportFare * Math.max(trip.travelers, 1))
        : trip.budgetBreakdown.transport;

    const nextEstimatedTotal =
      nextHotelTotal +
      nextTransportTotal +
      (trip.budgetBreakdown.food || 0) +
      (trip.budgetBreakdown.activities || 0) +
      (trip.budgetBreakdown.buffer || 0);

    const ratio = nextEstimatedTotal / Math.max(nextTotalBudget, 1);
    const nextVerdict: SavedTrip['budgetVerdict'] =
      ratio <= 0.85 ? 'Comfortable Fit' : ratio <= 1.0 ? 'Smart Balance' : 'Tight Fit';

    setSavingLogistics(true);
    try {
      await onUpdateTripDetails(
        trip,
        {
          totalBudget: nextTotalBudget,
          estimatedTotalCost: nextEstimatedTotal,
          budgetVerdict: nextVerdict,
          transportation: transportModeInput,
          selectedHotelName: hotelNameInput.trim() || null,
          selectedHotelNightlyRate: nextHotelRate,
          selectedTransportLabel: transportLabelInput.trim() || null,
          selectedTransportFarePerPerson: nextTransportFare,
          budgetBreakdown: {
            ...trip.budgetBreakdown,
            accommodation: nextHotelTotal,
            transport: nextTransportTotal,
          },
        },
        'Updated shared budget, stay & transport plan'
      );
    } finally {
      setSavingLogistics(false);
    }
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || savingItem || !stopTitle.trim() || !stopLocation.trim()) return;
    setSavingItem(true);
    try {
      const currentActor =
        collaborators.find((c) => c.uid === currentUid)?.name || 'Collaborator';
      const nextStops: GroupItineraryStop[] = [
        ...sharedStops,
        {
          id: `stop-${Date.now()}`,
          dayNumber: Math.min(Math.max(stopDay, 1), trip.durationDays),
          timeRange: 'Flexible window',
          title: stopTitle.trim(),
          location: stopLocation.trim(),
          addedBy: currentActor,
        },
      ];
      await onUpdateTripDetails(
        trip,
        { sharedStops: nextStops },
        `Added shared stop "${stopTitle.trim()}"`
      );
      setStopTitle('');
      setStopLocation('');
    } finally {
      setSavingItem(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || savingItem) return;
    const amount = Number(expenseCost);
    if (!expenseItem.trim() || !Number.isFinite(amount) || amount <= 0) return;
    setSavingItem(true);
    try {
      const currentActor =
        collaborators.find((c) => c.uid === currentUid)?.name || 'Collaborator';
      const nextExpenses: TripSharedExpense[] = [
        ...sharedExpenses,
        {
          id: `exp-${Date.now()}`,
          item: expenseItem.trim(),
          totalCost: Math.round(amount),
          paidBy: currentActor,
        },
      ];
      await onUpdateTripDetails(
        trip,
        { sharedExpenses: nextExpenses },
        `Logged shared expense ₹${Math.round(amount).toLocaleString('en-IN')}`
      );
      setExpenseItem('');
      setExpenseCost('');
    } finally {
      setSavingItem(false);
    }
  };

  return (
    <section className="tm-card rounded-2xl p-6 sm:p-8 space-y-7">
      {/* Header & Real-Time Attribution Strip */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[#EFE3D2]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold text-[#1F1815] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#B84A27]" />
              <span>Collaborative Trip Planning</span>
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${ROLE_BADGES[myRole].className}`}
            >
              {ROLE_BADGES[myRole].icon}
              <span>Your Role: {ROLE_BADGES[myRole].label}</span>
            </span>
          </div>
          {trip.lastEditedBy && (
            <p className="mt-1.5 text-xs text-[#73645B] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2F6E51]" />
              <span>
                Last updated by <strong className="text-[#1F1815]">{trip.lastEditedBy.name}</strong> ({trip.lastEditedBy.role}) · {trip.lastEditedBy.summary} · {trip.lastEditedAtLabel || 'Synced'}
              </span>
            </p>
          )}
        </div>

        {!isOwner && (
          <button
            type="button"
            onClick={() => void onLeaveTrip(trip)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold hover:bg-[#FEE2E2] cursor-pointer w-fit"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Leave Shared Trip</span>
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="px-4 py-3 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] flex items-center gap-2.5 text-xs text-[#4A3F39]">
          <Shield className="w-4 h-4 text-[#B84A27] shrink-0" />
          <span>
            You have <strong>Viewer</strong> access on this trip. Ask the trip owner ({collaborators.find((c) => c.role === 'owner')?.name || 'Organizer'}) if you need Editor permission to make changes.
          </span>
        </div>
      )}

      {/* Grid: Collaborators & Invite Friend Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Connected Collaborators */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#1F1815]">
              Connected Collaborators ({collaborators.length})
            </h3>
          </div>

          <div className="divide-y divide-[#EFE3D2] rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] px-4">
            {collaborators.map((collab) => {
              const badge = ROLE_BADGES[collab.role];
              const isSelf = collab.uid === currentUid;
              return (
                <div
                  key={collab.uid}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F1815] truncate">
                      {collab.name} {isSelf ? '(You)' : ''}
                    </p>
                    <p className="text-xs text-[#73645B] truncate">{collab.email}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isOwner && collab.role !== 'owner' ? (
                      <>
                        <select
                          aria-label={`Permission for ${collab.name}`}
                          value={collab.role}
                          onChange={(e) =>
                            void onChangeCollaboratorRole(
                              trip,
                              collab.uid,
                              e.target.value as 'editor' | 'viewer'
                            )
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#E7D9C6] bg-white text-xs font-semibold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void onRemoveCollaborator(trip, collab.uid)}
                          title={`Remove ${collab.name}`}
                          className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.className}`}
                      >
                        {badge.icon}
                        <span>{badge.label}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isOwner && tripPendingInvites.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-[#73645B]">
                Pending Sent Invitations ({tripPendingInvites.length})
              </p>
              <div className="space-y-2">
                {tripPendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E7D9C6] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1F1815] truncate">
                        {inv.inviteeName} ({inv.inviteeEmail})
                      </p>
                      <p className="text-[#73645B]">
                        Invited as {inv.role === 'editor' ? 'Editor' : 'Viewer'} · Waiting for response
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRevokeInvitation(inv.id)}
                      className="text-xs font-semibold text-[#991B1B] hover:underline shrink-0 cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Invite Friend by Registered Email (Owner Only) */}
        <div className="lg:col-span-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#1F1815]">
            Invite Friends by Registered Email
          </h3>

          {isOwner ? (
            <form
              onSubmit={handleInviteSubmit}
              className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] space-y-3"
            >
              <p className="text-xs text-[#4A3F39]">
                Enter the verified email of a friend who has created a TRAVELMATE AI account. They can accept or decline from their dashboard.
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#73645B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={friendEmail}
                    onChange={(e) => setFriendEmail(e.target.value)}
                    placeholder="friend@example.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-white text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                  />
                </div>

                <select
                  aria-label="Invitation permission role"
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as 'editor' | 'viewer')
                  }
                  className="px-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-white text-xs font-semibold text-[#1F1815] focus:outline-none focus:border-[#B84A27]"
                >
                  <option value="editor">Editor (Can edit)</option>
                  <option value="viewer">Viewer (Read only)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={inviting || !friendEmail.trim()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {inviting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending Invite...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Secure Trip Invitation</span>
                  </>
                )}
              </button>

              {inviteFeedback && (
                <div
                  role="alert"
                  className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                    inviteFeedback.ok
                      ? 'bg-[#EDF6F0] border border-[#BBD8C7] text-[#24553F]'
                      : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                  }`}
                >
                  {inviteFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{inviteFeedback.message}</span>
                </div>
              )}
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] text-xs text-[#73645B]">
              Only the trip owner can invite or remove collaborators on this private trip.
            </div>
          )}
        </div>
      </div>

      {/* Live Shared Logistics Editor (Budget, Hotel, Transport) */}
      <form
        onSubmit={handleSaveLogistics}
        className="pt-5 border-t border-[#EFE3D2] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#1F1815]">
              Shared Budget, Hotel & Transport Sync
            </h3>
            <p className="text-xs text-[#73645B]">
              Updates synchronize in real time across all connected collaborators.
            </p>
          </div>
          {canEdit && (
            <button
              type="submit"
              disabled={savingLogistics}
              className="px-4 py-2 rounded-xl bg-[#1F1815] hover:bg-[#3A2D27] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer w-fit"
            >
              {savingLogistics ? 'Syncing...' : 'Save Shared Changes'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] space-y-2">
            <label className="text-xs font-semibold text-[#4A3F39] flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#B84A27]" />
              <span>Group Budget Cap (INR ₹)</span>
            </label>
            <input
              type="number"
              min={1000}
              step={500}
              disabled={!canEdit}
              value={budgetCapInput}
              onChange={(e) => setBudgetCapInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-sm font-mono tabular-nums font-bold text-[#1F1815]"
            />
            <p className="text-[11px] text-[#73645B]">
              Est. total: {formatINR(trip.estimatedTotalCost)} ({trip.budgetVerdict})
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] space-y-2">
            <label className="text-xs font-semibold text-[#4A3F39] flex items-center gap-1.5">
              <BedDouble className="w-3.5 h-3.5 text-[#B84A27]" />
              <span>Shared Stay Choice & Nightly ₹</span>
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={hotelNameInput}
              onChange={(e) => setHotelNameInput(e.target.value)}
              placeholder="e.g. Backwater Courtyard Resort"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-xs text-[#1F1815]"
            />
            <input
              type="number"
              min={0}
              step={100}
              disabled={!canEdit}
              value={hotelRateInput}
              onChange={(e) => setHotelRateInput(e.target.value)}
              placeholder="Nightly rate ₹"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-xs font-mono tabular-nums text-[#1F1815]"
            />
          </div>

          <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] space-y-2">
            <label className="text-xs font-semibold text-[#4A3F39] flex items-center gap-1.5">
              <Train className="w-3.5 h-3.5 text-[#B84A27]" />
              <span>Shared Transport Mode & Fare ₹</span>
            </label>
            <div className="flex gap-2">
              <select
                disabled={!canEdit}
                value={transportModeInput}
                onChange={(e) =>
                  setTransportModeInput(e.target.value as TransportMode)
                }
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-xs text-[#1F1815]"
              >
                <option value="Flight">Flight</option>
                <option value="High-Speed Train">High-Speed Train</option>
                <option value="Road Trip">Road Trip</option>
                <option value="Bus & Coach">Bus & Coach</option>
                <option value="Mixed Transit">Mixed Transit</option>
              </select>
              <input
                type="number"
                min={0}
                step={50}
                disabled={!canEdit}
                value={transportFareInput}
                onChange={(e) => setTransportFareInput(e.target.value)}
                placeholder="₹/person"
                className="w-24 px-2.5 py-1.5 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-xs font-mono tabular-nums text-[#1F1815]"
              />
            </div>
            <input
              type="text"
              disabled={!canEdit}
              value={transportLabelInput}
              onChange={(e) => setTransportLabelInput(e.target.value)}
              placeholder="Schedule or route note"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E7D9C6] bg-white disabled:bg-[#F4EADC]/50 text-xs text-[#1F1815]"
            />
          </div>
        </div>
      </form>

      {/* Shared Activity Stops & Shared Expense Split */}
      <div className="pt-5 border-t border-[#EFE3D2] grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shared Custom Stops */}
        <div className="space-y-3">
          <h3 className="font-display text-base font-bold text-[#1F1815]">
            Collaborator Activity Suggestions ({sharedStops.length})
          </h3>
          <div className="space-y-2 max-h-52 overflow-y-auto">
            {sharedStops.length === 0 ? (
              <p className="text-xs text-[#73645B] py-2">
                No extra collaborator stops added yet.
              </p>
            ) : (
              sharedStops.map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1F1815]">
                      Day {s.dayNumber}: {s.title}
                    </p>
                    <p className="text-[#73645B] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[#B84A27]" />
                      <span>
                        {s.location} · Added by {s.addedBy}
                      </span>
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {canEdit && (
            <form onSubmit={handleAddStop} className="flex flex-wrap gap-2 pt-1">
              <input
                type="number"
                min={1}
                max={trip.durationDays}
                value={stopDay}
                onChange={(e) => setStopDay(Number(e.target.value) || 1)}
                aria-label="Day number"
                className="w-16 px-2.5 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs font-mono"
              />
              <input
                type="text"
                required
                value={stopTitle}
                onChange={(e) => setStopTitle(e.target.value)}
                placeholder="Stop or café idea"
                className="flex-1 min-w-[130px] px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs"
              />
              <input
                type="text"
                required
                value={stopLocation}
                onChange={(e) => setStopLocation(e.target.value)}
                placeholder="Area / landmark"
                className="flex-1 min-w-[120px] px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs"
              />
              <button
                type="submit"
                disabled={savingItem}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Stop</span>
              </button>
            </form>
          )}
        </div>

        {/* Shared Expense Split */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#1F1815]">
              Shared Expense Split ({sharedExpenses.length})
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#2F6E51] font-semibold">
              Total: {formatINR(totalSharedSpend)} · {formatINR(splitPerCollaborator)}/ea
            </span>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {sharedExpenses.length === 0 ? (
              <p className="text-xs text-[#73645B] py-2">
                Log shared cabs, ferries, villas, or group meals below to split in ₹.
              </p>
            ) : (
              sharedExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F1815]">{exp.item}</p>
                    <p className="text-[#73645B]">Paid by {exp.paidBy}</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-bold text-[#1F1815]">{formatINR(exp.totalCost)}</p>
                    <p className="text-[#94371A]">
                      {formatINR(
                        Math.round(exp.totalCost / Math.max(collaborators.length, 1))
                      )}{' '}
                      / ea
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {canEdit && (
            <form onSubmit={handleAddExpense} className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                required
                value={expenseItem}
                onChange={(e) => setExpenseItem(e.target.value)}
                placeholder="Shared expense item"
                className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs"
              />
              <input
                type="number"
                required
                min={1}
                value={expenseCost}
                onChange={(e) => setExpenseCost(e.target.value)}
                placeholder="₹ Amount"
                className="w-28 px-3 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-xs font-mono tabular-nums"
              />
              <button
                type="submit"
                disabled={savingItem}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Split</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
