import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Copy,
  Image as ImageIcon,
  Info,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Plus,
  RefreshCw,
  Train,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  GroupItineraryStop,
  GroupPhoto,
  TransportMode,
  TravelGroup,
} from '../types/travel';
import { IMAGES } from '../data/sampleTravelData';
import { groupCollaborationService } from '../services/groupCollaborationService';
import { SafeImage } from '../components/SafeImage';
import { GroupSharedMap } from '../components/GroupSharedMap';

export type GroupHubTab = 'overview' | 'itinerary' | 'map' | 'gallery';

export interface GroupsViewState {
  filter: 'all' | 'joined';
  selectedGroupId: string | null;
  hubTab: GroupHubTab;
}

interface TravelGroupsPageProps {
  groups: TravelGroup[];
  userName: string;
  viewState: GroupsViewState;
  onUpdateViewState: (patch: Partial<GroupsViewState>) => void;
  onToggleJoinGroup: (groupId: string) => void;
  onJoinByInviteCode: (
    code: string
  ) => { ok: boolean; group?: TravelGroup; error?: string };
  onRegenerateInviteCode: (groupId: string) => void;
  onToggleLocationSharing: (groupId: string) => void;
  onSimulateMemberMovement: (groupId: string) => void;
  onAddItineraryStop: (
    groupId: string,
    stop: Omit<GroupItineraryStop, 'id'>
  ) => void;
  onUploadGroupPhoto: (groupId: string, photo: GroupPhoto) => void;
  onCreateGroup: (
    newGroup: Omit<
      TravelGroup,
      | 'id'
      | 'joined'
      | 'sharedExpenses'
      | 'inviteCode'
      | 'isUserLocationShared'
      | 'members'
      | 'sharedItinerary'
      | 'photos'
    >
  ) => TravelGroup;
  onAddSharedExpense: (
    groupId: string,
    expense: { item: string; totalCost: number; paidBy: string }
  ) => void;
}

const SAMPLE_SNAPSHOT_CHOICES = [
  { label: 'Coastal Cove', url: IMAGES.amalfiCove },
  { label: 'Alpine Rail', url: IMAGES.swissRail },
  { label: 'Terrace Morning', url: IMAGES.baliTerraces },
  { label: 'Historic Lane', url: IMAGES.kyotoStreet },
];

export const TravelGroupsPage: React.FC<TravelGroupsPageProps> = ({
  groups,
  userName,
  viewState,
  onUpdateViewState,
  onToggleJoinGroup,
  onJoinByInviteCode,
  onRegenerateInviteCode,
  onToggleLocationSharing,
  onSimulateMemberMovement,
  onAddItineraryStop,
  onUploadGroupPhoto,
  onCreateGroup,
  onAddSharedExpense,
}) => {
  const { filter, selectedGroupId, hubTab } = viewState;

  // Invite Code Join Bar
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Create Group Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [destination, setDestination] = useState('');
  const [startingCity, setStartingCity] = useState('Boston, MA');
  const [dates, setDates] = useState('Aug 12 – Aug 17, 2027');
  const [durationDays, setDurationDays] = useState(5);
  const [budgetPerPerson, setBudgetPerPerson] = useState(1250);
  const [transportation, setTransportation] =
    useState<TransportMode>('High-Speed Train');
  const [spotsTotal, setSpotsTotal] = useState(6);
  const [vibe, setVibe] = useState('Local Food, Scenic Rail & Walking');
  const [description, setDescription] = useState('');

  // Shared Expense Form
  const [expenseItem, setExpenseItem] = useState('');
  const [expenseCost, setExpenseCost] = useState('');

  // Shared Itinerary Add Form
  const [stopDay, setStopDay] = useState(1);
  const [stopTime, setStopTime] = useState('10:00 – 12:00');
  const [stopTitle, setStopTitle] = useState('');
  const [stopLocation, setStopLocation] = useState('');

  // Photo Gallery Upload & Lightbox
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoDayLabel, setPhotoDayLabel] = useState('Day 1');
  const [samplePhotoUrl, setSamplePhotoUrl] = useState(IMAGES.baliTerraces);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<GroupPhoto | null>(null);

  useEffect(() => {
    if (!showCreateModal && !lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxPhoto(null);
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateModal, lightboxPhoto]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const displayedGroups =
    filter === 'joined' ? groups.filter((g) => g.joined) : groups;

  const handleCopyInviteCode = (group: TravelGroup) => {
    navigator.clipboard?.writeText(group.inviteCode).catch(() => {});
    setCopiedCodeId(group.id);
    setTimeout(() => setCopiedCodeId(null), 1800);
  };

  const handleJoinCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    if (!inviteInput.trim()) {
      setInviteError('Please enter an invitation code.');
      return;
    }
    const result = onJoinByInviteCode(inviteInput.trim());
    if (!result.ok || !result.group) {
      setInviteError(result.error || 'Invitation code not found.');
      return;
    }
    setInviteInput('');
    onUpdateViewState({ selectedGroupId: result.group.id, hubTab: 'overview' });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !destination.trim()) return;

    const initials = userName
      .split(' ')
      .map((s) => s[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const created = onCreateGroup({
      name: groupName.trim(),
      destination: destination.trim(),
      startingCity: startingCity.trim() || 'Flexible',
      dates: dates.trim(),
      durationDays,
      budgetPerPerson,
      transportation,
      spotsTotal,
      spotsFilled: 1,
      organizer: userName,
      organizerInitials: initials || 'TM',
      vibe: vibe.trim(),
      description:
        description.trim() ||
        'Collaborative group trip splitting accommodation and local transport costs.',
      image: groups[0]?.image || IMAGES.heroMediterranean,
    });

    setShowCreateModal(false);
    setGroupName('');
    setDestination('');
    setDescription('');
    onUpdateViewState({ selectedGroupId: created.id, hubTab: 'overview' });
  };

  const handleAddStopSubmit = (e: React.FormEvent, groupId: string) => {
    e.preventDefault();
    if (!stopTitle.trim() || !stopLocation.trim()) return;
    onAddItineraryStop(groupId, {
      dayNumber: stopDay,
      timeRange: stopTime.trim() || 'Flexible',
      title: stopTitle.trim(),
      location: stopLocation.trim(),
      addedBy: userName,
    });
    setStopTitle('');
    setStopLocation('');
  };

  const handlePhotoUploadSubmit = async (e: React.FormEvent, groupId: string) => {
    e.preventDefault();
    setUploadingPhoto(true);
    try {
      const photo = await groupCollaborationService.uploadPhoto({
        file: selectedFile || undefined,
        fallbackSampleUrl: selectedFile ? undefined : samplePhotoUrl,
        caption: photoCaption,
        dayLabel: photoDayLabel,
        uploadedBy: userName,
      });
      onUploadGroupPhoto(groupId, photo);
      setPhotoCaption('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  // ============================================================================
  // GROUP DETAIL HUB VIEW
  // ============================================================================
  if (selectedGroup) {
    const totalShared = selectedGroup.sharedExpenses.reduce(
      (sum, exp) => sum + exp.totalCost,
      0
    );
    const perMemberSplit = Math.round(
      totalShared / Math.max(selectedGroup.members.length, selectedGroup.spotsFilled, 1)
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-6">
        {/* Back + Prototype Info */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={() => onUpdateViewState({ selectedGroupId: null })}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Travel Groups</span>
          </button>

          <span className="text-xs text-[#64748B]">
            Prototype collaboration mode · Simulated members, locations & local photo storage
          </span>
        </div>

        {/* Group Hub Banner */}
        <section className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-4 aspect-[16/10] lg:aspect-auto bg-[#F4EFE6]">
              <SafeImage
                src={selectedGroup.image}
                alt={selectedGroup.name}
                fallbackLabel={selectedGroup.destination}
                className="w-full h-full object-cover lg:h-full"
              />
            </div>

            <div className="lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] font-medium">
                  <span className="font-semibold text-[#1D4ED8]">
                    {selectedGroup.destination}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedGroup.dates}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {selectedGroup.durationDays} Days
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#0F172A] font-semibold">
                    ${selectedGroup.budgetPerPerson.toLocaleString()}/person
                  </span>
                </div>

                <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                  {selectedGroup.name}
                </h1>
                <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                  {selectedGroup.description}
                </p>
              </div>

              {/* Invitation Code & Action Strip */}
              <div className="pt-4 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] flex items-center gap-2.5">
                    <KeyRound className="w-4 h-4 text-[#2563EB]" />
                    <span className="text-xs text-[#64748B]">Invite Code:</span>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#0F172A]">
                      {selectedGroup.inviteCode}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyInviteCode(selectedGroup)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6DFD3] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                  >
                    {copiedCodeId === selectedGroup.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRegenerateInviteCode(selectedGroup.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6DFD3] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>New Code</span>
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleJoinGroup(selectedGroup.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      selectedGroup.joined
                        ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                        : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {selectedGroup.joined && <Check className="w-4 h-4" />}
                    <span>
                      {selectedGroup.joined ? 'Joined Group' : 'Join This Group'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Hub Sub-Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Travel group workspace tabs"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6DFD3] rounded-2xl w-fit"
        >
          {[
            {
              id: 'overview' as GroupHubTab,
              label: `Members & Splits (${selectedGroup.members.length})`,
              icon: <Users className="w-4 h-4" />,
            },
            {
              id: 'itinerary' as GroupHubTab,
              label: `Shared Itinerary (${selectedGroup.sharedItinerary.length})`,
              icon: <Calendar className="w-4 h-4" />,
            },
            {
              id: 'map' as GroupHubTab,
              label: 'Shared Group Map',
              icon: <MapIcon className="w-4 h-4" />,
            },
            {
              id: 'gallery' as GroupHubTab,
              label: `Photo Gallery (${selectedGroup.photos.length})`,
              icon: <Camera className="w-4 h-4" />,
            },
          ].map((tab) => {
            const active = hubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onUpdateViewState({ hubTab: tab.id })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#FAF7F2]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: MEMBERS & COST SPLIT */}
        {hubTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Group Members Roster */}
            <section className="lg:col-span-6 bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Group Members ({selectedGroup.members.length}/{selectedGroup.spotsTotal})
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Sample co-travelers and live check-in status
                  </p>
                </div>
                <Users className="w-4 h-4 text-[#2563EB]" />
              </div>

              <div className="divide-y divide-[#EFE9DD]">
                {selectedGroup.members.map((member) => {
                  const isYou = member.name === userName;
                  return (
                    <div
                      key={member.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-display text-xs font-bold flex items-center justify-center shrink-0">
                          {member.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A] truncate">
                            {member.name}
                            {isYou ? ' (You)' : ''}
                          </p>
                          <p className="text-xs text-[#64748B] truncate">
                            {member.role} · {member.lastCheckIn}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          member.locationSharingEnabled
                            ? 'text-[#15803D]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {member.locationSharingEnabled
                          ? 'Location on'
                          : 'Location paused'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Shared Cost Splitter */}
            <section className="lg:col-span-6 bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Shared Expense Ledger
                  </h2>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    Pool total: ${totalShared.toLocaleString()} · Est. ${perMemberSplit.toLocaleString()}/member
                  </p>
                </div>
                <Wallet className="w-4 h-4 text-[#2563EB]" />
              </div>

              <div className="divide-y divide-[#EFE9DD] max-h-60 overflow-y-auto">
                {selectedGroup.sharedExpenses.length === 0 ? (
                  <p className="py-4 text-sm text-[#64748B]">
                    No shared expenses logged yet. Add lodging, passes, or group dinners below.
                  </p>
                ) : (
                  selectedGroup.sharedExpenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="py-3 first:pt-0 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#0F172A]">{exp.item}</p>
                        <p className="text-xs text-[#64748B]">Paid by {exp.paidBy}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-[#0F172A]">
                          ${exp.totalCost.toLocaleString()}
                        </p>
                        <p className="text-xs text-[#1D4ED8]">
                          $
                          {Math.round(
                            exp.totalCost /
                              Math.max(selectedGroup.members.length, 1)
                          )}{' '}
                          / ea
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const cost = Number(expenseCost);
                  if (!expenseItem.trim() || !cost || cost <= 0) return;
                  onAddSharedExpense(selectedGroup.id, {
                    item: expenseItem.trim(),
                    totalCost: cost,
                    paidBy: userName,
                  });
                  setExpenseItem('');
                  setExpenseCost('');
                }}
                className="pt-4 border-t border-[#EFE9DD] flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={expenseItem}
                  onChange={(e) => setExpenseItem(e.target.value)}
                  placeholder="Shared item (e.g. Ferry tickets)"
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
                <input
                  type="number"
                  min={1}
                  value={expenseCost}
                  onChange={(e) => setExpenseCost(e.target.value)}
                  placeholder="$ Total"
                  className="w-full sm:w-28 px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Add Split
                </button>
              </form>
            </section>
          </div>
        )}

        {/* TAB 2: SHARED TRIP ITINERARY */}
        {hubTab === 'itinerary' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Shared Trip Itinerary · {selectedGroup.destination}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Group activities synced across all members
                </p>
              </div>

              <div className="divide-y divide-[#EFE9DD]">
                {selectedGroup.sharedItinerary
                  .slice()
                  .sort((a, b) => a.dayNumber - b.dayNumber)
                  .map((stop) => (
                    <div
                      key={stop.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#64748B] font-medium">
                          <span className="font-semibold text-[#1D4ED8]">
                            Day {stop.dayNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{stop.timeRange}</span>
                          <span aria-hidden="true">·</span>
                          <span>Added by {stop.addedBy}</span>
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-[#0F172A]">
                          {stop.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#475569] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#2563EB]" />
                          <span>{stop.location}</span>
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            {/* Add Shared Itinerary Stop */}
            <section className="lg:col-span-4 bg-white border border-[#E6DFD3] rounded-2xl p-6 h-fit">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Suggest a Group Stop
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Add an activity or meetup point to the shared schedule.
              </p>

              <form
                onSubmit={(e) => handleAddStopSubmit(e, selectedGroup.id)}
                className="mt-4 space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Day
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedGroup.durationDays}
                      value={stopDay}
                      onChange={(e) => setStopDay(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Time Window
                    </label>
                    <input
                      type="text"
                      value={stopTime}
                      onChange={(e) => setStopTime(e.target.value)}
                      placeholder="10:00 – 12:00"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Activity Title
                  </label>
                  <input
                    type="text"
                    required
                    value={stopTitle}
                    onChange={(e) => setStopTitle(e.target.value)}
                    placeholder="e.g. Sunset Ferry Pier Meetup"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Location / Landmark
                  </label>
                  <input
                    type="text"
                    required
                    value={stopLocation}
                    onChange={(e) => setStopLocation(e.target.value)}
                    placeholder="e.g. Pier 4 Waterfront"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Add to Shared Itinerary
                </button>
              </form>
            </section>
          </div>
        )}

        {/* TAB 3: SHARED GROUP MAP & LOCATION TOGGLE */}
        {hubTab === 'map' && (
          <GroupSharedMap
            destination={selectedGroup.destination}
            members={selectedGroup.members}
            itineraryStops={selectedGroup.sharedItinerary}
            isUserLocationShared={selectedGroup.isUserLocationShared}
            currentUserName={userName}
            onToggleUserLocation={() => onToggleLocationSharing(selectedGroup.id)}
            onSimulateCheckIn={() => onSimulateMemberMovement(selectedGroup.id)}
          />
        )}

        {/* TAB 4: SHARED PHOTO GALLERY */}
        {hubTab === 'gallery' && (
          <div className="space-y-6">
            {/* Upload Trip Picture Panel */}
            <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Shared Trip Photo Gallery
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Upload photos from your device or add a simulated prototype snapshot for the group.
                  </p>
                </div>
                <span className="text-xs text-[#64748B] font-mono tabular-nums">
                  {selectedGroup.photos.length} photo
                  {selectedGroup.photos.length === 1 ? '' : 's'}
                </span>
              </div>

              <form
                onSubmit={(e) => handlePhotoUploadSubmit(e, selectedGroup.id)}
                className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2"
              >
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Select Image File (Optional)
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-xs text-[#334155] cursor-pointer">
                    <span className="truncate">
                      {selectedFile
                        ? selectedFile.name
                        : 'Choose photo or use sample preset'}
                    </span>
                    <Upload className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] || null)
                      }
                      className="sr-only"
                    />
                  </label>
                </div>

                {!selectedFile && (
                  <div className="md:col-span-3">
                    <label
                      htmlFor="sample-photo-preset"
                      className="block text-xs font-semibold text-[#334155] mb-1.5"
                    >
                      Sample Photo Preset
                    </label>
                    <select
                      id="sample-photo-preset"
                      value={samplePhotoUrl}
                      onChange={(e) => setSamplePhotoUrl(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                    >
                      {SAMPLE_SNAPSHOT_CHOICES.map((choice) => (
                        <option key={choice.label} value={choice.url}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={selectedFile ? 'md:col-span-4' : 'md:col-span-3'}>
                  <label
                    htmlFor="photo-caption-input"
                    className="block text-xs font-semibold text-[#334155] mb-1.5"
                  >
                    Caption
                  </label>
                  <input
                    id="photo-caption-input"
                    type="text"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="e.g. Golden hour overlook walk"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="md:col-span-2 flex gap-2">
                  <select
                    aria-label="Day label"
                    value={photoDayLabel}
                    onChange={(e) => setPhotoDayLabel(e.target.value)}
                    className="w-24 px-2.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  >
                    {Array.from({ length: selectedGroup.durationDays }).map(
                      (_, idx) => (
                        <option key={idx + 1} value={`Day ${idx + 1}`}>
                          Day {idx + 1}
                        </option>
                      )
                    )}
                  </select>

                  <button
                    type="submit"
                    disabled={uploadingPhoto}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'Adding...' : 'Upload'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Gallery Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {selectedGroup.photos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden text-left hover:border-[#93C5FD] transition-colors cursor-pointer flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-[#F4EFE6] overflow-hidden">
                    <SafeImage
                      src={photo.imageUrl}
                      alt={photo.caption}
                      fallbackLabel={photo.dayLabel}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span className="font-semibold text-[#1D4ED8]">
                        {photo.dayLabel}
                      </span>
                      <span>{photo.uploadedAt}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A] line-clamp-2">
                      {photo.caption}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Uploaded by {photo.uploadedBy}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Photo Lightbox Viewer */}
        {lightboxPhoto && (
          <div
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Trip photo viewer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E6DFD3] rounded-2xl max-w-3xl w-full overflow-hidden"
            >
              <div className="relative bg-[#0F172A] aspect-[16/10]">
                <SafeImage
                  src={lightboxPhoto.imageUrl}
                  alt={lightboxPhoto.caption}
                  fallbackLabel={lightboxPhoto.caption}
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  aria-label="Close photo viewer"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#0F172A] flex items-center justify-center hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    {lightboxPhoto.dayLabel} · {lightboxPhoto.uploadedAt}
                  </p>
                  <p className="mt-1 text-base font-bold text-[#0F172A]">
                    {lightboxPhoto.caption}
                  </p>
                </div>
                <span className="text-xs text-[#64748B]">
                  Shared by {lightboxPhoto.uploadedBy}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // GROUPS DIRECTORY VIEW
  // ============================================================================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#2563EB]">
            Shared Budgets & Co-Travel
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Travel Groups
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
            Create a trip group, share an invitation code, coordinate on a shared group map, and collect trip memories in one gallery.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Create Trip Group</span>
        </button>
      </div>

      {/* Prototype Transparency Note */}
      <div className="px-4 py-3 rounded-xl bg-[#F4EFE6] border border-[#E6DFD3] flex items-start sm:items-center gap-2.5 text-xs text-[#475569]">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-[#0F172A]">Prototype Mode:</strong> Co-traveler rosters, shared map pins, and invitation codes run on simulated sample data locally while keeping clean adapter boundaries for future real-time sync and cloud photo storage.
        </span>
      </div>

      {/* Join Trip via Invitation Code Bar */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5">
            <h2 className="font-display text-base font-bold text-[#0F172A] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#2563EB]" />
              <span>Join a Trip with Invitation Code</span>
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Try sample codes:{' '}
              <button
                type="button"
                onClick={() => setInviteInput('TM-AMA-7410')}
                className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                TM-AMA-7410
              </button>
              {' · '}
              <button
                type="button"
                onClick={() => setInviteInput('TM-UBD-5298')}
                className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                TM-UBD-5298
              </button>
              {' · '}
              <button
                type="button"
                onClick={() => setInviteInput('TM-LIS-3064')}
                className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                TM-LIS-3064
              </button>
            </p>
          </div>

          <form
            onSubmit={handleJoinCodeSubmit}
            className="lg:col-span-7 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={inviteInput}
              onChange={(e) => {
                setInviteInput(e.target.value.toUpperCase());
                setInviteError(null);
              }}
              placeholder="Enter invitation code (e.g. TM-AMA-7410)"
              aria-label="Group invitation code"
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono uppercase text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              Join by Code
            </button>
          </form>
        </div>

        {inviteError && (
          <p role="alert" className="mt-3 text-xs font-medium text-[#B45309]">
            {inviteError}
          </p>
        )}
      </section>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6DFD3] rounded-xl">
        <button
          type="button"
          onClick={() => onUpdateViewState({ filter: 'all' })}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            filter === 'all'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          All Groups ({groups.length})
        </button>
        <button
          type="button"
          onClick={() => onUpdateViewState({ filter: 'joined' })}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            filter === 'joined'
              ? 'bg-[#2563EB] text-white'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          My Joined Groups ({groups.filter((g) => g.joined).length})
        </button>
      </div>

      {/* Groups Grid */}
      {displayedGroups.length === 0 ? (
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center">
          <p className="font-display text-lg font-bold text-[#0F172A]">
            You haven’t joined any travel groups yet
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            Enter an invitation code above, browse open groups, or create your own group trip.
          </p>
          <button
            type="button"
            onClick={() => onUpdateViewState({ filter: 'all' })}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
          >
            Browse All Groups
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {displayedGroups.map((group) => {
            const spotsLeft = Math.max(group.spotsTotal - group.spotsFilled, 0);
            return (
              <article
                key={group.id}
                className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#F4EFE6] overflow-hidden">
                  <SafeImage
                    src={group.image}
                    alt={group.name}
                    fallbackLabel={group.destination}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] font-medium">
                      <span>
                        {group.destination} · {group.durationDays} Days
                      </span>
                      <span className="font-mono tabular-nums text-[#1D4ED8] font-semibold">
                        ${group.budgetPerPerson.toLocaleString()} / person
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-xl font-bold text-[#0F172A]">
                      {group.name}
                    </h2>
                    <p className="mt-1 text-xs font-medium text-[#2563EB]">
                      {group.vibe}
                    </p>
                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                      {group.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#64748B]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                        {group.dates}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Train className="w-3.5 h-3.5 text-[#2563EB]" />
                        {group.transportation}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                        {group.spotsFilled}/{group.spotsTotal} spots ({spotsLeft} left)
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#475569]">
                      <KeyRound className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Code:</span>
                      <span className="font-mono font-bold text-[#0F172A]">
                        {group.inviteCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyInviteCode(group)}
                        className="text-[#2563EB] hover:underline font-semibold cursor-pointer"
                      >
                        {copiedCodeId === group.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateViewState({
                            selectedGroupId: group.id,
                            hubTab: 'overview',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] hover:bg-[#F4EFE6] text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
                      >
                        <span>Open Group Hub</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleJoinGroup(group.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          group.joined
                            ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                            : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                        }`}
                      >
                        {group.joined && <Check className="w-3.5 h-3.5" />}
                        <span>{group.joined ? 'Joined' : 'Join Group'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Travel Group Modal */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Travel Group"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateSubmit}
            className="bg-white border border-[#E6DFD3] rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#2563EB]">
                  New Group Trip + Auto Invite Code
                </p>
                <h3 className="font-display text-xl font-bold text-[#0F172A]">
                  Create a Travel Group
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="w-9 h-9 rounded-xl border border-[#E6DFD3] flex items-center justify-center hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Northern Spain Rail & Tapas Week"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Destination
                </label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g. San Sebastián, Spain"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Starting City
                </label>
                <input
                  type="text"
                  value={startingCity}
                  onChange={(e) => setStartingCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Dates
                </label>
                <input
                  type="text"
                  value={dates}
                  onChange={(e) => setDates(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value) || 4)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Budget Per Person (USD)
                </label>
                <input
                  type="number"
                  min={200}
                  value={budgetPerPerson}
                  onChange={(e) => setBudgetPerPerson(Number(e.target.value) || 800)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Transport Mode
                </label>
                <select
                  value={transportation}
                  onChange={(e) =>
                    setTransportation(e.target.value as TransportMode)
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="Flight">Flight</option>
                  <option value="High-Speed Train">High-Speed Train</option>
                  <option value="Road Trip">Road Trip</option>
                  <option value="Bus & Coach">Bus & Coach</option>
                  <option value="Mixed Transit">Mixed Transit</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Group Size (Max Spots)
                </label>
                <input
                  type="number"
                  min={2}
                  max={16}
                  value={spotsTotal}
                  onChange={(e) =>
                    setSpotsTotal(
                      Math.min(Math.max(Number(e.target.value) || 4, 2), 16)
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Trip Vibe & Focus
                </label>
                <input
                  type="text"
                  value={vibe}
                  onChange={(e) => setVibe(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe lodging plan, pace, and how shared costs are split..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E6DFD3] text-sm font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
              >
                Create & Generate Invite Code
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
