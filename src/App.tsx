import React, { useEffect, useState } from 'react';
import type {
  GroupItineraryStop,
  GroupPhoto,
  NavPage,
  PlannerDraftState,
  SavedPhotographyPose,
  SavedTrip,
  TravelGroup,
  TravelPlanRequest,
  TravelPlanResult,
  UserProfile,
} from './types/travel';
import { groupCollaborationService } from './services/groupCollaborationService';
import {
  DEFAULT_PROFILE,
  IMAGES,
  SAMPLE_DESTINATIONS,
  SAMPLE_EXPERIENCES,
  SAMPLE_TRAVEL_GROUPS,
  SAMPLE_UPCOMING_TRIPS,
} from './data/sampleTravelData';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage, type HomeQuickLauncherState } from './pages/HomePage';
import { PlanTripPage } from './pages/PlanTripPage';
import { HotelSelectionPage, type HotelViewState } from './pages/HotelSelectionPage';
import { TransportSelectionPage, type TransportViewState } from './pages/TransportSelectionPage';
import { MyTripsPage, type TripsViewState } from './pages/MyTripsPage';
import { ExplorePage, type ExploreViewState } from './pages/ExplorePage';
import { TravelGroupsPage, type GroupsViewState } from './pages/TravelGroupsPage';
import { ProfilePage } from './pages/ProfilePage';
import {
  PhotographyAssistantPage,
  type PhotoAssistantViewState,
} from './pages/PhotographyAssistantPage';
import { calculateDynamicTripBudget } from './utils/budgetCalculator';

const STORAGE_KEYS = {
  trips: 'travelmate_trips_v1',
  groups: 'travelmate_groups_v1',
  profile: 'travelmate_profile_v1',
  plannerDraft: 'travelmate_planner_draft_v1',
  generatedPlan: 'travelmate_generated_plan_v1',
  uiState: 'travelmate_ui_state_v1',
};

interface StoredGeneratedPlanState {
  plan: TravelPlanResult | null;
  isSaved: boolean;
  lastSavedTripId: string | null;
}

function createDefaultDraft(profile: UserProfile): PlannerDraftState {
  const startDate = '2027-05-15';
  const durationDays = 5;
  const end = new Date(`${startDate}T00:00:00`);
  end.setDate(end.getDate() + durationDays);
  return {
    step: 1,
    startingLocation: profile.homeCity || 'Boston, MA',
    destination: '',
    startDate,
    returnDate: end.toISOString().slice(0, 10),
    durationDays,
    durationInputMode: 'days',
    departureTime: 'Mid-Morning (08:30 – 12:00)',
    travelers: 2,
    rooms: 1,
    transportation: profile.defaultTransport || 'High-Speed Train',
    budgetPerPerson: 1100,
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
    preferences: ['Sightseeing', 'Food and culture'],
  };
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function pickImageForDestination(destination: string): string {
  const lower = destination.toLowerCase();
  if (lower.includes('kyoto') || lower.includes('japan') || lower.includes('tokyo')) {
    return IMAGES.kyotoStreet;
  }
  if (lower.includes('lisbon') || lower.includes('portugal') || lower.includes('sintra')) {
    return IMAGES.lisbonCoast;
  }
  if (lower.includes('swiss') || lower.includes('alps') || lower.includes('zurich') || lower.includes('bernina')) {
    return IMAGES.swissRail;
  }
  if (lower.includes('bali') || lower.includes('ubud') || lower.includes('indonesia')) {
    return IMAGES.baliTerraces;
  }
  if (lower.includes('amalfi') || lower.includes('positano') || lower.includes('italy')) {
    return IMAGES.amalfiCove;
  }
  if (lower.includes('kerala') || lower.includes('goa')) {
    return IMAGES.baliTerraces;
  }
  return IMAGES.heroMediterranean;
}

export default function App() {
  const [trips, setTrips] = useState<SavedTrip[]>(() =>
    loadFromStorage(STORAGE_KEYS.trips, SAMPLE_UPCOMING_TRIPS)
  );
  const [groups, setGroups] = useState<TravelGroup[]>(() => {
    const stored = loadFromStorage<TravelGroup[]>(STORAGE_KEYS.groups, SAMPLE_TRAVEL_GROUPS);
    return stored.map((g, idx) => {
      const sampleFallback =
        SAMPLE_TRAVEL_GROUPS.find((s) => s.id === g.id) || SAMPLE_TRAVEL_GROUPS[idx % SAMPLE_TRAVEL_GROUPS.length];
      return {
        ...sampleFallback,
        ...g,
        inviteCode: g.inviteCode || sampleFallback?.inviteCode || `TM-TRP-${1000 + idx}`,
        isUserLocationShared: g.isUserLocationShared ?? g.joined,
        members: Array.isArray(g.members) && g.members.length > 0 ? g.members : sampleFallback?.members || [],
        sharedItinerary:
          Array.isArray(g.sharedItinerary) && g.sharedItinerary.length > 0
            ? g.sharedItinerary
            : sampleFallback?.sharedItinerary || [],
        photos: Array.isArray(g.photos) && g.photos.length > 0 ? g.photos : sampleFallback?.photos || [],
      };
    });
  });
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadFromStorage(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [plannerDraft, setPlannerDraft] = useState<PlannerDraftState>(() => {
    const defaults = createDefaultDraft(DEFAULT_PROFILE);
    const stored = loadFromStorage<Partial<PlannerDraftState>>(STORAGE_KEYS.plannerDraft, defaults);
    return {
      ...defaults,
      ...stored,
      rooms: stored.rooms ?? Math.ceil((stored.travelers ?? defaults.travelers) / 2),
      selectedHotelTierId: stored.selectedHotelTierId ?? 'budget',
      selectedTransportTierId: stored.selectedTransportTierId ?? 'saver',
    };
  });

  const storedPlanState = loadFromStorage<StoredGeneratedPlanState>(
    STORAGE_KEYS.generatedPlan,
    { plan: null, isSaved: false, lastSavedTripId: null }
  );
  const [generatedPlan, setGeneratedPlan] = useState<TravelPlanResult | null>(
    storedPlanState.plan
  );
  const [isGeneratedPlanSaved, setIsGeneratedPlanSaved] = useState<boolean>(
    storedPlanState.isSaved
  );
  const [lastSavedTripId, setLastSavedTripId] = useState<string | null>(
    storedPlanState.lastSavedTripId
  );

  // Retained cross-page UI & filter state
  const storedUiState = loadFromStorage<{
    currentPage?: NavPage;
    selectedTripId?: string | null;
    quickLauncherState?: HomeQuickLauncherState;
    exploreViewState?: ExploreViewState;
    tripsViewState?: TripsViewState;
    groupsViewState?: GroupsViewState;
    hotelViewState?: HotelViewState;
    transportViewState?: TransportViewState;
    photoAssistantState?: PhotoAssistantViewState;
  }>(STORAGE_KEYS.uiState, {});

  const [currentPage, setCurrentPage] = useState<NavPage>(
    storedUiState.currentPage || 'home'
  );
  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    storedUiState.selectedTripId ?? null
  );

  const [quickLauncherState, setQuickLauncherState] = useState<HomeQuickLauncherState>(
    () =>
      storedUiState.quickLauncherState || {
        from: profile.homeCity || 'Boston, MA',
        to: '',
        budget: '1800',
      }
  );
  const [exploreViewState, setExploreViewState] = useState<ExploreViewState>(
    () =>
      storedUiState.exploreViewState || {
        regionFilter: 'All',
        budgetTier: 'all',
        query: '',
      }
  );
  const [tripsViewState, setTripsViewState] = useState<TripsViewState>(
    () =>
      storedUiState.tripsViewState || {
        filter: 'All',
        query: '',
      }
  );
  const [groupsViewState, setGroupsViewState] = useState<GroupsViewState>(
    () =>
      storedUiState.groupsViewState || {
        filter: 'all',
        selectedGroupId: null,
        hubTab: 'overview',
      }
  );
  const [hotelViewState, setHotelViewState] = useState<HotelViewState>(
    () =>
      storedUiState.hotelViewState || {
        budgetFilterOnly: true,
        tierFilter: 'all',
        sortBy: 'price-asc',
      }
  );
  const [transportViewState, setTransportViewState] = useState<TransportViewState>(
    () =>
      storedUiState.transportViewState || {
        budgetFilterOnly: true,
        typeFilter: 'All',
      }
  );
  const [photoAssistantState, setPhotoAssistantState] = useState<PhotoAssistantViewState>(
    () =>
      storedUiState.photoAssistantState || {
        locationInput:
          storedPlanState.plan?.destination ||
          trips[0]?.destination ||
          'Higashiyama, Kyoto',
        landmarkFocus: '',
        lightingMood: 'Golden Hour (Sunrise / Sunset)',
        partySize: 2,
        activeCategory: 'All',
        targetTripId: storedPlanState.plan
          ? '__active_plan__'
          : trips[0]?.id || '',
        guide: null,
      }
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.trips, JSON.stringify(trips));
    } catch {
      // Ignore storage quota errors
    }
  }, [trips]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.groups, JSON.stringify(groups));
    } catch {
      // Ignore storage quota errors
    }
  }, [groups]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.plannerDraft, JSON.stringify(plannerDraft));
    } catch {
      // Ignore storage quota errors
    }
  }, [plannerDraft]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.generatedPlan,
        JSON.stringify({
          plan: generatedPlan,
          isSaved: isGeneratedPlanSaved,
          lastSavedTripId,
        } satisfies StoredGeneratedPlanState)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [generatedPlan, isGeneratedPlanSaved, lastSavedTripId]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.uiState,
        JSON.stringify({
          currentPage,
          selectedTripId,
          quickLauncherState,
          exploreViewState,
          tripsViewState,
          groupsViewState,
          hotelViewState,
          transportViewState,
          photoAssistantState,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    currentPage,
    selectedTripId,
    quickLauncherState,
    exploreViewState,
    tripsViewState,
    groupsViewState,
    hotelViewState,
    transportViewState,
    photoAssistantState,
  ]);

  const navigate = (page: NavPage) => {
    if (page === 'trips' && currentPage === 'trips') {
      setSelectedTripId(null);
    }
    if (page === 'groups' && currentPage === 'groups') {
      setGroupsViewState((prev) => ({ ...prev, selectedGroupId: null }));
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPhotoAssistant = (location?: string, tripId?: string | null) => {
    setPhotoAssistantState((prev) => {
      const nextLocation = location?.trim() || prev.locationInput;
      const locationChanged =
        Boolean(location?.trim()) &&
        prev.guide?.location.toLowerCase() !== nextLocation.toLowerCase();
      return {
        ...prev,
        locationInput: nextLocation,
        targetTripId: tripId ?? prev.targetTripId,
        guide: locationChanged ? null : prev.guide,
      };
    });
    setCurrentPage('photo-assistant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSavePoseToTrip = (tripId: string, pose: SavedPhotographyPose) => {
    if (tripId === '__active_plan__') {
      setGeneratedPlan((prev) =>
        prev
          ? {
              ...prev,
              savedPoses: [pose, ...(prev.savedPoses || [])],
            }
          : prev
      );
      if (lastSavedTripId) {
        setTrips((prev) =>
          prev.map((t) =>
            t.id === lastSavedTripId
              ? { ...t, savedPoses: [pose, ...(t.savedPoses || [])] }
              : t
          )
        );
      }
      return;
    }

    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              savedPoses: [pose, ...(t.savedPoses || [])],
            }
          : t
      )
    );
    if (lastSavedTripId === tripId) {
      setGeneratedPlan((prev) =>
        prev
          ? {
              ...prev,
              savedPoses: [pose, ...(prev.savedPoses || [])],
            }
          : prev
      );
    }
  };

  const handleRemoveSavedPose = (tripId: string, poseId: string) => {
    if (tripId === '__active_plan__') {
      setGeneratedPlan((prev) =>
        prev
          ? {
              ...prev,
              savedPoses: (prev.savedPoses || []).filter((p) => p.id !== poseId),
            }
          : prev
      );
      if (lastSavedTripId) {
        setTrips((prev) =>
          prev.map((t) =>
            t.id === lastSavedTripId
              ? {
                  ...t,
                  savedPoses: (t.savedPoses || []).filter((p) => p.id !== poseId),
                }
              : t
          )
        );
      }
      return;
    }

    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              savedPoses: (t.savedPoses || []).filter((p) => p.id !== poseId),
            }
          : t
      )
    );
    if (lastSavedTripId === tripId) {
      setGeneratedPlan((prev) =>
        prev
          ? {
              ...prev,
              savedPoses: (prev.savedPoses || []).filter((p) => p.id !== poseId),
            }
          : prev
      );
    }
  };

  const updatePlannerDraftSynced = (
    updater: (prev: PlannerDraftState) => PlannerDraftState
  ) => {
    setPlannerDraft((prev) => {
      const next = updater(prev);
      setGeneratedPlan((currentPlan) => {
        if (!currentPlan) return currentPlan;
        const summary = calculateDynamicTripBudget(next);
        const foodShare = Math.round(summary.additionalExpensesTotal * 0.52);
        const activitiesShare = Math.round(summary.additionalExpensesTotal * 0.36);
        const bufferShare = Math.max(
          summary.additionalExpensesTotal - foodShare - activitiesShare,
          0
        );
        const ratio =
          summary.totalEstimatedTripCost / Math.max(summary.totalUserBudget, 1);
        const verdict: TravelPlanResult['budgetVerdict'] =
          ratio <= 0.85
            ? 'Comfortable Fit'
            : ratio <= 1.0
            ? 'Smart Balance'
            : 'Tight Fit';

        return {
          ...currentPlan,
          transportation: next.transportation,
          totalBudget: summary.totalUserBudget,
          estimatedTotalCost: summary.totalEstimatedTripCost,
          budgetVerdict: verdict,
          budgetBreakdown: {
            transport: summary.transportationCostTotal,
            accommodation: summary.hotelCostTotal,
            food: foodShare,
            activities: activitiesShare,
            buffer: bufferShare,
          },
        };
      });
      return next;
    });
  };

  const handleStartPlanning = (prefill?: Partial<TravelPlanRequest>) => {
    if (prefill) {
      setPlannerDraft((prev) => {
        const nextDays = prefill.durationDays ?? prev.durationDays;
        const start = prefill.startDate ?? prev.startDate;
        const end = new Date(`${start}T00:00:00`);
        end.setDate(end.getDate() + nextDays);
        const nextTravelers = prefill.travelers ?? prev.travelers;
        const perPerson =
          prefill.budgetPerPerson && prefill.budgetPerPerson > 0
            ? Math.round(prefill.budgetPerPerson)
            : prefill.budget && nextTravelers
            ? Math.round(prefill.budget / nextTravelers)
            : prev.budgetPerPerson;
        const destinationChanged =
          prefill.destination !== undefined &&
          prefill.destination !== prev.destination;

        return {
          ...prev,
          step: 1,
          startingLocation: prefill.startingLocation ?? prev.startingLocation,
          destination: prefill.destination ?? prev.destination,
          durationDays: nextDays,
          startDate: start,
          returnDate: end.toISOString().slice(0, 10),
          travelers: nextTravelers,
          rooms: prefill.rooms ?? Math.ceil(nextTravelers / 2),
          transportation: prefill.transportation ?? prev.transportation,
          budgetPerPerson: perPerson,
          ...(destinationChanged
            ? {
                selectedHotelId: null,
                selectedHotelName: null,
                selectedHotelNightlyRate: null,
                selectedHotelRoomType: null,
                selectedTransportOptionId: null,
                selectedTransportLabel: null,
                selectedTransportFarePerPerson: null,
                selectedTransportSchedule: null,
              }
            : {}),
        };
      });
    }
    navigate('plan');
  };

  const handleSaveTrip = (plan: TravelPlanResult) => {
    const newTripId = `trip-${Date.now()}`;
    const newTrip: SavedTrip = {
      ...plan,
      id: newTripId,
      status: 'Upcoming',
      image: pickImageForDestination(plan.destination),
      createdAt: new Date().toISOString().slice(0, 10),
      checklist: [
        { id: `chk-${Date.now()}-1`, label: `Confirm ${plan.transportation} booking`, done: false },
        { id: `chk-${Date.now()}-2`, label: 'Reserve preferred accommodation', done: false },
        { id: `chk-${Date.now()}-3`, label: 'Download offline local transit maps', done: false },
      ],
    };
    setTrips((prev) => [newTrip, ...prev]);
    setLastSavedTripId(newTripId);
  };

  const handleCreateGroupFromPlan = (plan: TravelPlanResult) => {
    const initials = profile.name
      .split(' ')
      .map((s) => s[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const sharedStops: GroupItineraryStop[] = plan.days.slice(0, 4).map((d, idx) => ({
      id: `gi-${Date.now()}-${idx}`,
      dayNumber: d.dayNumber,
      timeRange: d.slots[0]?.timeRange || '09:30 – 12:30',
      title: d.slots[0]?.title || d.theme,
      location: d.slots[0]?.location || plan.destination,
      addedBy: profile.name,
    }));

    const newGroup: TravelGroup = {
      id: `grp-${Date.now()}`,
      inviteCode: groupCollaborationService.generateInviteCode(plan.destination),
      name: plan.title,
      destination: plan.destination,
      startingCity: plan.startingLocation,
      dates: `${plan.startDate} (${plan.durationDays} days)`,
      durationDays: plan.durationDays,
      budgetPerPerson: Math.round(plan.estimatedTotalCost / Math.max(plan.travelers, 1)),
      transportation: plan.transportation,
      spotsTotal: Math.max(plan.travelers + 2, 4),
      spotsFilled: 1,
      organizer: profile.name,
      organizerInitials: initials || 'TM',
      vibe: `${plan.transportation} · Budget-Aligned Itinerary`,
      description: plan.summary,
      image: pickImageForDestination(plan.destination),
      joined: true,
      isUserLocationShared: true,
      members: [
        {
          id: `mem-${Date.now()}`,
          name: profile.name,
          initials: initials || 'TM',
          role: 'Organizer',
          locationSharingEnabled: true,
          lastCheckIn: `${plan.destination} Arrival Hub`,
          lastUpdated: 'Just now (sample)',
          mapX: 50,
          mapY: 48,
          lat: 38.7223,
          lng: -9.1393,
        },
      ],
      sharedItinerary: sharedStops,
      photos: [
        {
          id: `ph-${Date.now()}`,
          imageUrl: pickImageForDestination(plan.destination),
          caption: `${plan.destination} trip inspiration cover`,
          uploadedBy: profile.name,
          dayLabel: 'Day 1',
          uploadedAt: 'Today',
          isSimulatedSample: true,
        },
      ],
      sharedExpenses: [
        {
          id: `exp-${Date.now()}`,
          item: 'Estimated Lodging Deposit',
          totalCost: Math.round(plan.budgetBreakdown.accommodation * 0.5),
          paidBy: profile.name,
        },
      ],
    };
    setGroups((prev) => [newGroup, ...prev]);
    setGroupsViewState((prev) => ({
      ...prev,
      selectedGroupId: newGroup.id,
      hubTab: 'overview',
    }));
    navigate('groups');
  };

  const handleToggleSaveDestination = (id: string) => {
    setProfile((prev) => {
      const exists = prev.savedDestinationIds.includes(id);
      return {
        ...prev,
        savedDestinationIds: exists
          ? prev.savedDestinationIds.filter((item) => item !== id)
          : [...prev.savedDestinationIds, id],
      };
    });
  };

  const getUserInitials = () =>
    profile.name
      .split(' ')
      .map((s) => s[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'TM';

  const handleToggleJoinGroup = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        if (g.joined) {
          return {
            ...g,
            joined: false,
            isUserLocationShared: false,
            spotsFilled: Math.max(1, g.spotsFilled - 1),
            members: g.members.filter((m) => m.name !== profile.name),
          };
        }
        const hasMember = g.members.some((m) => m.name === profile.name);
        return {
          ...g,
          joined: true,
          spotsFilled: Math.min(g.spotsTotal, g.spotsFilled + 1),
          members: hasMember
            ? g.members
            : [
                ...g.members,
                {
                  id: `mem-${Date.now()}`,
                  name: profile.name,
                  initials: getUserInitials(),
                  role: 'Co-Traveler',
                  locationSharingEnabled: false,
                  lastCheckIn: `${g.destination} Meetup Point`,
                  lastUpdated: 'Just joined',
                  mapX: 52,
                  mapY: 54,
                  lat: 35.0116,
                  lng: 135.7681,
                },
              ],
        };
      })
    );
  };

  const handleJoinByInviteCode = (
    code: string
  ): { ok: boolean; group?: TravelGroup; error?: string } => {
    const normalized = code.trim().toUpperCase();
    const match = groups.find((g) => g.inviteCode.toUpperCase() === normalized);
    if (!match) {
      return {
        ok: false,
        error: `No group found for invitation code "${normalized}". Try TM-AMA-7410 or TM-UBD-5298.`,
      };
    }

    if (!match.joined) {
      handleToggleJoinGroup(match.id);
    }
    return { ok: true, group: { ...match, joined: true } };
  };

  const handleRegenerateInviteCode = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              inviteCode: groupCollaborationService.generateInviteCode(g.destination),
            }
          : g
      )
    );
  };

  const handleToggleLocationSharing = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const nextEnabled = !g.isUserLocationShared;
        void groupCollaborationService.broadcastLocationToggle(
          groupId,
          profile.name,
          nextEnabled
        );

        const hasUser = g.members.some((m) => m.name === profile.name);
        const updatedMembers = hasUser
          ? g.members.map((m) =>
              m.name === profile.name
                ? {
                    ...m,
                    locationSharingEnabled: nextEnabled,
                    lastUpdated: nextEnabled ? 'Just now (you)' : 'Paused',
                  }
                : m
            )
          : [
              ...g.members,
              {
                id: `mem-${Date.now()}`,
                name: profile.name,
                initials: getUserInitials(),
                role: 'Co-Traveler' as const,
                locationSharingEnabled: nextEnabled,
                lastCheckIn: `${g.destination} Center`,
                lastUpdated: nextEnabled ? 'Just now (you)' : 'Paused',
                mapX: 52,
                mapY: 48,
                lat: 35.0116,
                lng: 135.7681,
              },
            ];

        return {
          ...g,
          isUserLocationShared: nextEnabled,
          members: updatedMembers,
        };
      })
    );
  };

  const handleSimulateMemberMovement = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              members: groupCollaborationService.simulateCheckInMovement(
                g,
                profile.name
              ),
            }
          : g
      )
    );
  };

  const handleAddItineraryStop = (
    groupId: string,
    stop: Omit<GroupItineraryStop, 'id'>
  ) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              sharedItinerary: [
                ...g.sharedItinerary,
                { id: `gi-${Date.now()}`, ...stop },
              ],
            }
          : g
      )
    );
  };

  const handleUploadGroupPhoto = (groupId: string, photo: GroupPhoto) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              photos: [photo, ...g.photos],
            }
          : g
      )
    );
  };

  const handleCreateGroup = (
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
  ): TravelGroup => {
    const coverImg = pickImageForDestination(newGroup.destination);
    const created: TravelGroup = {
      ...newGroup,
      id: `grp-${Date.now()}`,
      inviteCode: groupCollaborationService.generateInviteCode(newGroup.destination),
      image: coverImg,
      joined: true,
      isUserLocationShared: true,
      members: [
        {
          id: `mem-${Date.now()}`,
          name: profile.name,
          initials: getUserInitials(),
          role: 'Organizer',
          locationSharingEnabled: true,
          lastCheckIn: `${newGroup.destination} Arrival Zone`,
          lastUpdated: 'Just now (sample)',
          mapX: 50,
          mapY: 46,
          lat: 35.0116,
          lng: 135.7681,
        },
      ],
      sharedItinerary: [
        {
          id: `gi-${Date.now()}`,
          dayNumber: 1,
          timeRange: '10:00 – 12:30',
          title: `Welcome Meetup & ${newGroup.destination} Orientation Walk`,
          location: `${newGroup.destination} Center`,
          addedBy: profile.name,
        },
      ],
      photos: [
        {
          id: `ph-${Date.now()}`,
          imageUrl: coverImg,
          caption: `${newGroup.destination} trip kickoff cover`,
          uploadedBy: profile.name,
          dayLabel: 'Day 1',
          uploadedAt: 'Today',
          isSimulatedSample: true,
        },
      ],
      sharedExpenses: [],
    };
    setGroups((prev) => [created, ...prev]);
    return created;
  };

  const handleAddSharedExpense = (
    groupId: string,
    expense: { item: string; totalCost: number; paidBy: string }
  ) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              sharedExpenses: [
                ...g.sharedExpenses,
                { id: `exp-${Date.now()}`, ...expense },
              ],
            }
          : g
      )
    );
  };

  const upcomingTrips = trips.filter((t) => t.status === 'Upcoming');
  const savedDestinations = SAMPLE_DESTINATIONS.filter((d) =>
    profile.savedDestinationIds.includes(d.id)
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#0F172A]">
      <Navbar currentPage={currentPage} onNavigate={navigate} />

      <main className="flex-1 pb-12">
        {currentPage === 'home' && (
          <HomePage
            destinations={SAMPLE_DESTINATIONS}
            experiences={SAMPLE_EXPERIENCES}
            upcomingTrips={upcomingTrips}
            savedDestinationIds={profile.savedDestinationIds}
            defaultStartCity={profile.homeCity}
            quickLauncherState={quickLauncherState}
            onUpdateQuickLauncher={(patch) =>
              setQuickLauncherState((prev) => ({ ...prev, ...patch }))
            }
            onToggleSaveDestination={handleToggleSaveDestination}
            onNavigate={navigate}
            onStartPlanning={handleStartPlanning}
            onOpenTrip={(tripId) => {
              setSelectedTripId(tripId);
              setCurrentPage('trips');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentPage === 'plan' && (
          <PlanTripPage
            draft={plannerDraft}
            defaultPace={profile.defaultPace}
            generatedPlan={generatedPlan}
            isSaved={isGeneratedPlanSaved}
            onUpdateDraft={updatePlannerDraftSynced}
            onResetDraft={() => {
              setPlannerDraft(createDefaultDraft(profile));
              setLastSavedTripId(null);
            }}
            onSetGeneratedPlan={(plan, saved = false) => {
              setGeneratedPlan(plan);
              setIsGeneratedPlanSaved(saved);
              if (!saved) {
                setLastSavedTripId(null);
              }
            }}
            onSaveTrip={(plan) => {
              handleSaveTrip(plan);
              setIsGeneratedPlanSaved(true);
            }}
            onCreateGroupFromPlan={handleCreateGroupFromPlan}
            onOpenPhotoAssistant={(destination) =>
              openPhotoAssistant(destination, '__active_plan__')
            }
            onRemoveSavedPose={(poseId) =>
              handleRemoveSavedPose('__active_plan__', poseId)
            }
            onNavigate={navigate}
          />
        )}

        {currentPage === 'hotels' && (
          <HotelSelectionPage
            draft={plannerDraft}
            viewState={hotelViewState}
            onUpdateViewState={(patch) =>
              setHotelViewState((prev) => ({ ...prev, ...patch }))
            }
            onUpdateDraft={updatePlannerDraftSynced}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'transport' && (
          <TransportSelectionPage
            draft={plannerDraft}
            viewState={transportViewState}
            onUpdateViewState={(patch) =>
              setTransportViewState((prev) => ({ ...prev, ...patch }))
            }
            onUpdateDraft={updatePlannerDraftSynced}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'trips' && (
          <MyTripsPage
            trips={trips}
            selectedTripId={selectedTripId}
            viewState={tripsViewState}
            onUpdateViewState={(patch) =>
              setTripsViewState((prev) => ({ ...prev, ...patch }))
            }
            onSelectTrip={setSelectedTripId}
            onUpdateTripStatus={(id, status) =>
              setTrips((prev) =>
                prev.map((t) => (t.id === id ? { ...t, status } : t))
              )
            }
            onToggleChecklistItem={(tripId, itemId) =>
              setTrips((prev) =>
                prev.map((t) =>
                  t.id === tripId
                    ? {
                        ...t,
                        checklist: t.checklist.map((c) =>
                          c.id === itemId ? { ...c, done: !c.done } : c
                        ),
                      }
                    : t
                )
              )
            }
            onAddChecklistItem={(tripId, label) =>
              setTrips((prev) =>
                prev.map((t) =>
                  t.id === tripId
                    ? {
                        ...t,
                        checklist: [
                          ...t.checklist,
                          { id: `chk-${Date.now()}`, label, done: false },
                        ],
                      }
                    : t
                )
              )
            }
            onDeleteTrip={(id) => {
              setTrips((prev) => prev.filter((t) => t.id !== id));
              if (lastSavedTripId === id) {
                setIsGeneratedPlanSaved(false);
                setLastSavedTripId(null);
              }
            }}
            onPlanNewTrip={() => handleStartPlanning()}
            onCreateGroupFromTrip={handleCreateGroupFromPlan}
            onOpenPhotoAssistant={(trip) =>
              openPhotoAssistant(trip.destination, trip.id)
            }
            onRemoveSavedPose={handleRemoveSavedPose}
          />
        )}

        {currentPage === 'explore' && (
          <ExplorePage
            destinations={SAMPLE_DESTINATIONS}
            experiences={SAMPLE_EXPERIENCES}
            savedDestinationIds={profile.savedDestinationIds}
            viewState={exploreViewState}
            onUpdateViewState={(patch) =>
              setExploreViewState((prev) => ({ ...prev, ...patch }))
            }
            onToggleSaveDestination={handleToggleSaveDestination}
            onPlanDestination={(d) =>
              handleStartPlanning({
                destination: `${d.name}, ${d.country}`,
                durationDays: d.recommendedDays,
                budgetPerPerson: d.avgDailyBudget * d.recommendedDays,
                transportation: d.topTransport,
              })
            }
            onPlanExperience={(exp) =>
              handleStartPlanning({
                destination: exp.location,
                budgetPerPerson: Math.max(exp.pricePerPerson * 8, 900),
              })
            }
            onOpenPhotoAssistant={(location) => openPhotoAssistant(location)}
          />
        )}

        {currentPage === 'photo-assistant' && (
          <PhotographyAssistantPage
            viewState={photoAssistantState}
            onUpdateViewState={(patch) =>
              setPhotoAssistantState((prev) => ({ ...prev, ...patch }))
            }
            trips={trips}
            generatedPlan={generatedPlan}
            onSavePoseToTrip={handleSavePoseToTrip}
            onRemoveSavedPose={handleRemoveSavedPose}
            onOpenTrip={(tripId) => {
              setSelectedTripId(tripId);
              setCurrentPage('trips');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentPage === 'groups' && (
          <TravelGroupsPage
            groups={groups}
            userName={profile.name}
            viewState={groupsViewState}
            onUpdateViewState={(patch) =>
              setGroupsViewState((prev) => ({ ...prev, ...patch }))
            }
            onToggleJoinGroup={handleToggleJoinGroup}
            onJoinByInviteCode={handleJoinByInviteCode}
            onRegenerateInviteCode={handleRegenerateInviteCode}
            onToggleLocationSharing={handleToggleLocationSharing}
            onSimulateMemberMovement={handleSimulateMemberMovement}
            onAddItineraryStop={handleAddItineraryStop}
            onUploadGroupPhoto={handleUploadGroupPhoto}
            onCreateGroup={handleCreateGroup}
            onAddSharedExpense={handleAddSharedExpense}
          />
        )}

        {currentPage === 'profile' && (
          <ProfilePage
            profile={profile}
            savedDestinations={savedDestinations}
            tripCount={trips.length}
            joinedGroupsCount={groups.filter((g) => g.joined).length}
            onUpdateProfile={setProfile}
            onRemoveSavedDestination={handleToggleSaveDestination}
            onPlanDestination={(d) =>
              handleStartPlanning({
                destination: `${d.name}, ${d.country}`,
                durationDays: d.recommendedDays,
                budgetPerPerson: d.avgDailyBudget * d.recommendedDays,
                transportation: d.topTransport,
              })
            }
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
