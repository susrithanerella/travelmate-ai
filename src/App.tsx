import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, Compass, Loader2, X } from 'lucide-react';
import type {
  CollaboratorRole,
  GroupItineraryStop,
  GroupPhoto,
  NavPage,
  PlannerDraftState,
  SavedPhotographyPose,
  SavedTrip,
  TravelGroup,
  TravelPlanRequest,
  TravelPlanResult,
  TripInvitation,
  UserProfile,
} from './types/travel';
import { supabase } from './lib/supabase';
import {
  acceptTripInvitationInSupabase,
  createTripInSupabase,
  deleteTripInSupabase,
  ensureSupabaseUserProfile,
  fetchInvitationsFromSupabase,
  fetchUserTripsFromSupabase,
  leaveCollaborativeTripInSupabase,
  migrateLegacyLocalTripsToSupabase,
  rejectTripInvitationInSupabase,
  removeCollaboratorFromSupabase,
  revokeTripInvitationInSupabase,
  saveSupabaseUserProfile,
  sendTripInvitationInSupabase,
  updateCollaboratorRoleInSupabase,
  updateTripInSupabase,
} from './services/supabaseTravelService';
import { groupCollaborationService } from './services/groupCollaborationService';
import {
  DEFAULT_PROFILE,
  IMAGES,
  SAMPLE_DESTINATIONS,
  SAMPLE_EXPERIENCES,
  SAMPLE_TRAVEL_GROUPS,
} from './data/sampleTravelData';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthPage } from './pages/AuthPage';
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

const DEMO_GROUPS_STORAGE_KEY = 'travelmate_demo_groups_v3_inr';

function userStorageKey(uid: string, suffix: string): string {
  return `travelmate_${uid}_${suffix}_v3`;
}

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
    startingLocation: profile.homeCity || 'Guntur, India',
    destination: '',
    startDate,
    returnDate: end.toISOString().slice(0, 10),
    durationDays,
    durationInputMode: 'days',
    departureTime: 'Mid-Morning (08:30 – 12:00)',
    travelers: 2,
    rooms: 1,
    transportation: profile.defaultTransport || 'High-Speed Train',
    budgetPerPerson: 35000,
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
  if (
    lower.includes('swiss') ||
    lower.includes('alps') ||
    lower.includes('zurich') ||
    lower.includes('bernina')
  ) {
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

function getFriendlySyncError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.toLowerCase().includes('row-level security') ||
    msg.toLowerCase().includes('permission')
  ) {
    return 'Permission denied by database security policy. Verify your account and access role.';
  }
  if (msg.toLowerCase().includes('jwt expired')) {
    return 'Your session expired. Please sign in again.';
  }
  return msg;
}

export default function App() {
  // Supabase Authentication State
  const [authReady, setAuthReady] = useState(false);
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [verificationTick, setVerificationTick] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Supabase User Profile & Trips
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [incomingInvitations, setIncomingInvitations] = useState<TripInvitation[]>([]);
  const [sentInvitations, setSentInvitations] = useState<TripInvitation[]>([]);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  // Sample Group Explorer Demo Data
  const [groups, setGroups] = useState<TravelGroup[]>(() => {
    const stored = loadFromStorage<TravelGroup[]>(
      DEMO_GROUPS_STORAGE_KEY,
      SAMPLE_TRAVEL_GROUPS
    );
    return stored.map((g, idx) => {
      const sampleFallback =
        SAMPLE_TRAVEL_GROUPS.find((s) => s.id === g.id) ||
        SAMPLE_TRAVEL_GROUPS[idx % SAMPLE_TRAVEL_GROUPS.length];
      return {
        ...sampleFallback,
        ...g,
        inviteCode: g.inviteCode || sampleFallback?.inviteCode || `TM-TRP-${1000 + idx}`,
        isUserLocationShared: g.isUserLocationShared ?? g.joined,
        members:
          Array.isArray(g.members) && g.members.length > 0
            ? g.members
            : sampleFallback?.members || [],
        sharedItinerary:
          Array.isArray(g.sharedItinerary) && g.sharedItinerary.length > 0
            ? g.sharedItinerary
            : sampleFallback?.sharedItinerary || [],
        photos:
          Array.isArray(g.photos) && g.photos.length > 0
            ? g.photos
            : sampleFallback?.photos || [],
      };
    });
  });

  // Scoped workspace draft & cross-page UI state
  const [plannerDraft, setPlannerDraft] = useState<PlannerDraftState>(() =>
    createDefaultDraft(DEFAULT_PROFILE)
  );
  const [generatedPlan, setGeneratedPlan] = useState<TravelPlanResult | null>(null);
  const [isGeneratedPlanSaved, setIsGeneratedPlanSaved] = useState<boolean>(false);
  const [lastSavedTripId, setLastSavedTripId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState<NavPage>('home');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  const [quickLauncherState, setQuickLauncherState] = useState<HomeQuickLauncherState>({
    from: DEFAULT_PROFILE.homeCity,
    to: '',
    budget: '45000',
  });
  const [exploreViewState, setExploreViewState] = useState<ExploreViewState>({
    regionFilter: 'All',
    budgetTier: 'all',
    query: '',
  });
  const [tripsViewState, setTripsViewState] = useState<TripsViewState>({
    filter: 'All',
    query: '',
  });
  const [groupsViewState, setGroupsViewState] = useState<GroupsViewState>({
    mode: 'collab',
    selectedCollabTripId: null,
    filter: 'all',
    selectedGroupId: null,
    hubTab: 'overview',
  });
  const [hotelViewState, setHotelViewState] = useState<HotelViewState>({
    budgetFilterOnly: true,
    tierFilter: 'all',
    sortBy: 'price-asc',
  });
  const [transportViewState, setTransportViewState] = useState<TransportViewState>({
    budgetFilterOnly: true,
    typeFilter: 'All',
  });
  const [photoAssistantState, setPhotoAssistantState] = useState<PhotoAssistantViewState>({
    locationInput: 'Higashiyama, Kyoto',
    landmarkFocus: '',
    lightingMood: 'Golden Hour (Sunrise / Sunset)',
    partySize: 2,
    activeCategory: 'All',
    targetTripId: '',
    guide: null,
  });

  // 1. Subscribe to Supabase Auth Session & Recovery Events
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      setSupabaseUser(null);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSupabaseUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSupabaseUser(session?.user ?? null);
      setAuthReady(true);
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  const isUserVerified = Boolean(supabaseUser?.email_confirmed_at);
  const verifiedUid =
    supabaseUser && isUserVerified && !isPasswordRecovery ? supabaseUser.id : null;

  // 2. Load per-user local draft/UI cache when verified user changes
  useEffect(() => {
    if (!verifiedUid) {
      setTrips([]);
      setIncomingInvitations([]);
      setSentInvitations([]);
      setProfile(DEFAULT_PROFILE);
      setPlannerDraft(createDefaultDraft(DEFAULT_PROFILE));
      setGeneratedPlan(null);
      setIsGeneratedPlanSaved(false);
      setLastSavedTripId(null);
      setSelectedTripId(null);
      setCurrentPage('home');
      setSyncError(null);
      return;
    }

    const defaults = createDefaultDraft(DEFAULT_PROFILE);
    const storedDraft = loadFromStorage<Partial<PlannerDraftState>>(
      userStorageKey(verifiedUid, 'draft'),
      defaults
    );
    setPlannerDraft({
      ...defaults,
      ...storedDraft,
      rooms:
        storedDraft.rooms ??
        Math.ceil((storedDraft.travelers ?? defaults.travelers) / 2),
      selectedHotelTierId: storedDraft.selectedHotelTierId ?? 'budget',
      selectedTransportTierId: storedDraft.selectedTransportTierId ?? 'saver',
    });

    const storedPlan = loadFromStorage<StoredGeneratedPlanState>(
      userStorageKey(verifiedUid, 'plan'),
      { plan: null, isSaved: false, lastSavedTripId: null }
    );
    setGeneratedPlan(storedPlan.plan);
    setIsGeneratedPlanSaved(storedPlan.isSaved);
    setLastSavedTripId(storedPlan.lastSavedTripId);

    const storedUi = loadFromStorage<{
      currentPage?: NavPage;
      selectedTripId?: string | null;
      quickLauncherState?: HomeQuickLauncherState;
      exploreViewState?: ExploreViewState;
      tripsViewState?: TripsViewState;
      groupsViewState?: GroupsViewState;
      hotelViewState?: HotelViewState;
      transportViewState?: TransportViewState;
      photoAssistantState?: PhotoAssistantViewState;
    }>(userStorageKey(verifiedUid, 'ui'), {});

    setCurrentPage(storedUi.currentPage || 'home');
    setSelectedTripId(storedUi.selectedTripId ?? null);
    setQuickLauncherState(
      storedUi.quickLauncherState || {
        from: DEFAULT_PROFILE.homeCity,
        to: '',
        budget: '45000',
      }
    );
    setExploreViewState(
      storedUi.exploreViewState || {
        regionFilter: 'All',
        budgetTier: 'all',
        query: '',
      }
    );
    setTripsViewState(
      storedUi.tripsViewState || {
        filter: 'All',
        query: '',
      }
    );
    setGroupsViewState(
      storedUi.groupsViewState || {
        mode: 'collab',
        selectedCollabTripId: null,
        filter: 'all',
        selectedGroupId: null,
        hubTab: 'overview',
      }
    );
    setHotelViewState(
      storedUi.hotelViewState || {
        budgetFilterOnly: true,
        tierFilter: 'all',
        sortBy: 'price-asc',
      }
    );
    setTransportViewState(
      storedUi.transportViewState || {
        budgetFilterOnly: true,
        typeFilter: 'All',
      }
    );
    setPhotoAssistantState(
      storedUi.photoAssistantState || {
        locationInput: storedPlan.plan?.destination || 'Higashiyama, Kyoto',
        landmarkFocus: '',
        lightingMood: 'Golden Hour (Sunrise / Sunset)',
        partySize: 2,
        activeCategory: 'All',
        targetTripId: storedPlan.plan ? '__active_plan__' : '',
        guide: null,
      }
    );
  }, [verifiedUid]);

  // 3. Load Supabase Profile, migrate legacy localStorage trips once, and sync trips & invites
  useEffect(() => {
    if (!authReady || !supabaseUser || !isUserVerified || isPasswordRecovery) {
      return;
    }

    let cancelled = false;
    setSyncError(null);
    const userEmail = supabaseUser.email || '';

    const refreshTripsAndInvites = async () => {
      const [loadedTrips, invites] = await Promise.all([
        fetchUserTripsFromSupabase(),
        fetchInvitationsFromSupabase(userEmail, supabaseUser.id),
      ]);
      if (!cancelled) {
        setTrips(loadedTrips);
        setIncomingInvitations(invites.incoming);
        setSentInvitations(invites.sent);
      }
    };

    const bootstrapUserData = async () => {
      try {
        const loadedProfile = await ensureSupabaseUserProfile(supabaseUser);
        if (cancelled) return;
        setProfile(loadedProfile);
        setPlannerDraft((prev) =>
          prev.startingLocation === DEFAULT_PROFILE.homeCity && loadedProfile.homeCity
            ? { ...prev, startingLocation: loadedProfile.homeCity }
            : prev
        );

        await migrateLegacyLocalTripsToSupabase({
          uid: supabaseUser.id,
          name: loadedProfile.name,
          email: userEmail,
        });

        await refreshTripsAndInvites();
      } catch (err) {
        if (!cancelled) {
          setSyncError(getFriendlySyncError(err));
        }
      }
    };

    void bootstrapUserData();

    const channel = supabase
      ?.channel(`collab-sync-${supabaseUser.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trips' },
        () => {
          void fetchUserTripsFromSupabase()
            .then((nextTrips) => {
              if (!cancelled) setTrips(nextTrips);
            })
            .catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trip_collaborators' },
        () => {
          void fetchUserTripsFromSupabase()
            .then((nextTrips) => {
              if (!cancelled) setTrips(nextTrips);
            })
            .catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trip_invitations' },
        () => {
          void fetchInvitationsFromSupabase(userEmail, supabaseUser.id)
            .then((invites) => {
              if (!cancelled) {
                setIncomingInvitations(invites.incoming);
                setSentInvitations(invites.sent);
              }
            })
            .catch(() => {});
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [authReady, supabaseUser, isUserVerified, isPasswordRecovery, verificationTick]);

  // 4. Persist demo groups & per-UID draft caches cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DEMO_GROUPS_STORAGE_KEY, JSON.stringify(groups));
      } catch {
        // Ignore storage quota errors
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [groups]);

  useEffect(() => {
    if (!verifiedUid) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          userStorageKey(verifiedUid, 'draft'),
          JSON.stringify(plannerDraft)
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [verifiedUid, plannerDraft]);

  useEffect(() => {
    if (!verifiedUid) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          userStorageKey(verifiedUid, 'plan'),
          JSON.stringify({
            plan: generatedPlan,
            isSaved: isGeneratedPlanSaved,
            lastSavedTripId,
          } satisfies StoredGeneratedPlanState)
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [verifiedUid, generatedPlan, isGeneratedPlanSaved, lastSavedTripId]);

  useEffect(() => {
    if (!verifiedUid) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          userStorageKey(verifiedUid, 'ui'),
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
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    verifiedUid,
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

  // Auth loading / sign-in / password-recovery / email-verification gates
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FBF6EE] text-[#1F1815] flex items-center justify-center p-6">
        <div className="tm-card rounded-2xl p-8 flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-2xl bg-[#FCE5D2] border border-[#F3C5A2] text-[#B84A27] flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#4A3F39]">
            <Loader2 className="w-4 h-4 animate-spin text-[#B84A27]" />
            <span>Loading TRAVELMATE AI workspace...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!supabaseUser) {
    return <AuthPage />;
  }

  if (isPasswordRecovery) {
    return (
      <AuthPage
        isPasswordRecovery
        onPasswordRecoveryComplete={async () => {
          setIsPasswordRecovery(false);
          if (supabase) {
            const { data } = await supabase.auth.getUser();
            setSupabaseUser(data.user ?? null);
          }
          setVerificationTick((v) => v + 1);
        }}
      />
    );
  }

  if (!isUserVerified) {
    return (
      <AuthPage
        pendingVerificationUser={supabaseUser}
        onVerificationConfirmed={async () => {
          if (supabase) {
            const { data } = await supabase.auth.getUser();
            setSupabaseUser(data.user ?? null);
          }
          setVerificationTick((v) => v + 1);
        }}
      />
    );
  }

  const metaFullName =
    typeof supabaseUser.user_metadata?.full_name === 'string'
      ? supabaseUser.user_metadata.full_name
      : '';

  const currentActorInfo = {
    uid: supabaseUser.id,
    name: profile.name || metaFullName || 'Traveler',
    email: supabaseUser.email || '',
  };

  const getMyTripRole = (trip: SavedTrip): CollaboratorRole =>
    trip.roles?.[supabaseUser.id] ||
    (trip.ownerId === supabaseUser.id ? 'owner' : 'viewer');

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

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

  const handleSavePoseToTrip = async (tripId: string, pose: SavedPhotographyPose) => {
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
        const linkedTrip = trips.find((t) => t.id === lastSavedTripId);
        if (linkedTrip) {
          const role = getMyTripRole(linkedTrip);
          if (role === 'owner' || role === 'editor') {
            try {
              const updated = await updateTripInSupabase(
                linkedTrip,
                { savedPoses: [pose, ...(linkedTrip.savedPoses || [])] },
                { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
                `Saved photography pose "${pose.title}"`
              );
              setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            } catch (err) {
              setSyncError(getFriendlySyncError(err));
            }
          }
        }
      }
      return;
    }

    const targetTrip = trips.find((t) => t.id === tripId);
    if (!targetTrip) return;
    const role = getMyTripRole(targetTrip);
    if (role === 'viewer') {
      setSyncError('Viewer accounts cannot save or edit poses on this trip.');
      return;
    }

    try {
      const updated = await updateTripInSupabase(
        targetTrip,
        { savedPoses: [pose, ...(targetTrip.savedPoses || [])] },
        { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
        `Saved photography pose "${pose.title}"`
      );
      setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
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
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
    }
  };

  const handleRemoveSavedPose = async (tripId: string, poseId: string) => {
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
        const linkedTrip = trips.find((t) => t.id === lastSavedTripId);
        if (linkedTrip) {
          const role = getMyTripRole(linkedTrip);
          if (role === 'owner' || role === 'editor') {
            try {
              const updated = await updateTripInSupabase(
                linkedTrip,
                {
                  savedPoses: (linkedTrip.savedPoses || []).filter(
                    (p) => p.id !== poseId
                  ),
                },
                { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
                'Removed saved photography pose'
              );
              setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            } catch (err) {
              setSyncError(getFriendlySyncError(err));
            }
          }
        }
      }
      return;
    }

    const targetTrip = trips.find((t) => t.id === tripId);
    if (!targetTrip) return;
    const role = getMyTripRole(targetTrip);
    if (role === 'viewer') return;

    try {
      const updated = await updateTripInSupabase(
        targetTrip,
        {
          savedPoses: (targetTrip.savedPoses || []).filter((p) => p.id !== poseId),
        },
        { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
        'Removed saved photography pose'
      );
      setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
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
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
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

  const handleSaveTrip = async (plan: TravelPlanResult): Promise<SavedTrip | null> => {
    setSyncError(null);
    try {
      const created = await createTripInSupabase(
        currentActorInfo,
        plan,
        pickImageForDestination(plan.destination),
        {
          selectedHotelName: plannerDraft.selectedHotelName,
          selectedHotelNightlyRate: plannerDraft.selectedHotelNightlyRate,
          selectedHotelRoomType: plannerDraft.selectedHotelRoomType,
          selectedTransportLabel: plannerDraft.selectedTransportLabel,
          selectedTransportFarePerPerson: plannerDraft.selectedTransportFarePerPerson,
        }
      );
      setTrips((prev) => [created, ...prev.filter((t) => t.id !== created.id)]);
      setLastSavedTripId(created.id);
      setIsGeneratedPlanSaved(true);
      return created;
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
      return null;
    }
  };

  const handleCreateGroupFromPlan = async (plan: TravelPlanResult) => {
    let targetTripId =
      'id' in plan && typeof (plan as SavedTrip).id === 'string'
        ? (plan as SavedTrip).id
        : lastSavedTripId;

    if (!targetTripId) {
      const created = await handleSaveTrip(plan);
      if (!created) return;
      targetTripId = created.id;
    }

    setGroupsViewState((prev) => ({
      ...prev,
      mode: 'collab',
      selectedCollabTripId: targetTripId,
    }));
    navigate('groups');
  };

  const handleUpdateProfile = async (updated: UserProfile) => {
    setSyncError(null);
    await saveSupabaseUserProfile(supabaseUser, updated);
    setProfile(updated);
  };

  const handleToggleSaveDestination = async (id: string) => {
    const exists = profile.savedDestinationIds.includes(id);
    const nextProfile: UserProfile = {
      ...profile,
      savedDestinationIds: exists
        ? profile.savedDestinationIds.filter((item) => item !== id)
        : [...profile.savedDestinationIds, id],
    };
    setProfile(nextProfile);
    try {
      await saveSupabaseUserProfile(supabaseUser, nextProfile);
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
    }
  };

  // Sample Demo Group Handlers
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
        error: `No demo group found for code "${normalized}". Try TM-AMA-7410 or TM-UBD-5298.`,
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

  const refreshCollaborativeWorkspace = async () => {
    const [nextTrips, nextInvites] = await Promise.all([
      fetchUserTripsFromSupabase(),
      fetchInvitationsFromSupabase(currentActorInfo.email, currentActorInfo.uid),
    ]);
    setTrips(nextTrips);
    setIncomingInvitations(nextInvites.incoming);
    setSentInvitations(nextInvites.sent);
  };

  const handleUpdateTripDetails = async (
    trip: SavedTrip,
    updates: Record<string, unknown>,
    editSummary: string
  ) => {
    const role = getMyTripRole(trip);
    if (role === 'viewer') {
      const msg = 'Viewer accounts have read-only access and cannot modify shared trips.';
      setSyncError(msg);
      throw new Error(msg);
    }
    try {
      const updated = await updateTripInSupabase(
        trip,
        updates as Partial<SavedTrip>,
        { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
        editSummary
      );
      setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      const friendly = getFriendlySyncError(err);
      setSyncError(friendly);
      void refreshCollaborativeWorkspace().catch(() => {});
      throw err instanceof Error ? err : new Error(friendly);
    }
  };

  const handleInviteFriend = async (
    trip: SavedTrip,
    friendEmail: string,
    role: 'editor' | 'viewer'
  ): Promise<{ ok: boolean; message: string }> => {
    setSyncError(null);
    const res = await sendTripInvitationInSupabase({
      trip,
      inviter: currentActorInfo,
      friendEmail,
      role,
    });
    if (res.ok && res.invitation) {
      setSentInvitations((prev) => [
        res.invitation!,
        ...prev.filter((inv) => inv.id !== res.invitation!.id),
      ]);
    }
    return { ok: res.ok, message: res.message };
  };

  const handleAcceptInvitation = async (invite: TripInvitation) => {
    setSyncError(null);
    try {
      await acceptTripInvitationInSupabase(invite.id, currentActorInfo.name);
      await refreshCollaborativeWorkspace();
      setSelectedTripId(invite.tripId);
    } catch (err) {
      const msg = getFriendlySyncError(err);
      setSyncError(msg);
      void refreshCollaborativeWorkspace().catch(() => {});
      throw err instanceof Error ? err : new Error(msg);
    }
  };

  const handleRejectInvitation = async (inviteId: string) => {
    setSyncError(null);
    try {
      await rejectTripInvitationInSupabase(inviteId);
      setIncomingInvitations((prev) =>
        prev.map((inv) =>
          inv.id === inviteId ? { ...inv, status: 'rejected' } : inv
        )
      );
    } catch (err) {
      const msg = getFriendlySyncError(err);
      setSyncError(msg);
      void refreshCollaborativeWorkspace().catch(() => {});
      throw err instanceof Error ? err : new Error(msg);
    }
  };

  const handleRevokeInvitation = async (inviteId: string) => {
    setSyncError(null);
    try {
      await revokeTripInvitationInSupabase(inviteId);
      setSentInvitations((prev) =>
        prev.map((inv) =>
          inv.id === inviteId ? { ...inv, status: 'revoked' } : inv
        )
      );
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
      void refreshCollaborativeWorkspace().catch(() => {});
    }
  };

  const handleChangeCollaboratorRole = async (
    trip: SavedTrip,
    targetUid: string,
    role: 'editor' | 'viewer'
  ) => {
    setSyncError(null);
    try {
      await updateCollaboratorRoleInSupabase(trip, targetUid, role, {
        uid: currentActorInfo.uid,
        name: currentActorInfo.name,
      });
      await refreshCollaborativeWorkspace();
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
      void refreshCollaborativeWorkspace().catch(() => {});
    }
  };

  const handleRemoveCollaborator = async (trip: SavedTrip, targetUid: string) => {
    setSyncError(null);
    try {
      await removeCollaboratorFromSupabase(trip, targetUid, {
        uid: currentActorInfo.uid,
        name: currentActorInfo.name,
      });
      await refreshCollaborativeWorkspace();
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
      void refreshCollaborativeWorkspace().catch(() => {});
    }
  };

  const handleLeaveTrip = async (trip: SavedTrip) => {
    setSyncError(null);
    try {
      await leaveCollaborativeTripInSupabase(trip, {
        uid: currentActorInfo.uid,
        name: currentActorInfo.name,
      });
      setTrips((prev) => prev.filter((t) => t.id !== trip.id));
      if (selectedTripId === trip.id) {
        setSelectedTripId(null);
      }
      setGroupsViewState((prev) =>
        prev.selectedCollabTripId === trip.id
          ? { ...prev, selectedCollabTripId: null }
          : prev
      );
    } catch (err) {
      setSyncError(getFriendlySyncError(err));
    }
  };

  const upcomingTrips = trips.filter((t) => t.status === 'Upcoming');
  const savedDestinations = SAMPLE_DESTINATIONS.filter((d) =>
    profile.savedDestinationIds.includes(d.id)
  );
  const pendingInviteCount = incomingInvitations.filter(
    (inv) => inv.status === 'pending'
  ).length;
  const sharedTripsCount = trips.filter(
    (t) => (t.collaborators?.length || 1) > 1
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF6EE] text-[#1F1815]">
      <Navbar
        currentPage={currentPage}
        onNavigate={navigate}
        userName={profile.name}
        userEmail={supabaseUser.email || undefined}
        pendingInviteCount={pendingInviteCount}
        onSignOut={() => void handleSignOut()}
      />

      {syncError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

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
            onToggleSaveDestination={(id) => void handleToggleSaveDestination(id)}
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
              void handleSaveTrip(plan);
            }}
            onCreateGroupFromPlan={(plan) => {
              void handleCreateGroupFromPlan(plan);
            }}
            onOpenPhotoAssistant={(destination) =>
              openPhotoAssistant(destination, '__active_plan__')
            }
            onRemoveSavedPose={(poseId) =>
              void handleRemoveSavedPose('__active_plan__', poseId)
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
            currentUid={supabaseUser.id}
            sentInvitations={sentInvitations}
            viewState={tripsViewState}
            onUpdateViewState={(patch) =>
              setTripsViewState((prev) => ({ ...prev, ...patch }))
            }
            onSelectTrip={setSelectedTripId}
            onUpdateTripStatus={(id, status) => {
              const target = trips.find((t) => t.id === id);
              if (!target) return;
              const role = getMyTripRole(target);
              if (role === 'viewer') return;
              void updateTripInSupabase(
                target,
                { status },
                { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
                `Changed trip status to ${status}`
              )
                .then((updated) =>
                  setTrips((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  )
                )
                .catch((err) => setSyncError(getFriendlySyncError(err)));
            }}
            onToggleChecklistItem={(tripId, itemId) => {
              const target = trips.find((t) => t.id === tripId);
              if (!target) return;
              const role = getMyTripRole(target);
              if (role === 'viewer') return;
              const nextChecklist = target.checklist.map((c) =>
                c.id === itemId ? { ...c, done: !c.done } : c
              );
              void updateTripInSupabase(
                target,
                { checklist: nextChecklist },
                { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
                'Updated preparation checklist'
              )
                .then((updated) =>
                  setTrips((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  )
                )
                .catch((err) => setSyncError(getFriendlySyncError(err)));
            }}
            onAddChecklistItem={(tripId, label) => {
              const target = trips.find((t) => t.id === tripId);
              if (!target) return;
              const role = getMyTripRole(target);
              if (role === 'viewer') return;
              const nextChecklist = [
                ...target.checklist,
                { id: `chk-${Date.now()}`, label, done: false },
              ];
              void updateTripInSupabase(
                target,
                { checklist: nextChecklist },
                { uid: currentActorInfo.uid, name: currentActorInfo.name, role },
                `Added checklist task "${label}"`
              )
                .then((updated) =>
                  setTrips((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  )
                )
                .catch((err) => setSyncError(getFriendlySyncError(err)));
            }}
            onDeleteTrip={(id) => {
              const target = trips.find((t) => t.id === id);
              if (target && getMyTripRole(target) !== 'owner') return;
              void deleteTripInSupabase(id)
                .then(() => {
                  setTrips((prev) => prev.filter((t) => t.id !== id));
                  if (lastSavedTripId === id) {
                    setIsGeneratedPlanSaved(false);
                    setLastSavedTripId(null);
                  }
                })
                .catch((err) => setSyncError(getFriendlySyncError(err)));
            }}
            onPlanNewTrip={() => handleStartPlanning()}
            onCreateGroupFromTrip={(trip) => {
              setGroupsViewState((prev) => ({
                ...prev,
                mode: 'collab',
                selectedCollabTripId: trip.id,
              }));
              navigate('groups');
            }}
            onOpenPhotoAssistant={(trip) =>
              openPhotoAssistant(trip.destination, trip.id)
            }
            onRemoveSavedPose={(tripId, poseId) =>
              void handleRemoveSavedPose(tripId, poseId)
            }
            onInviteFriend={handleInviteFriend}
            onChangeCollaboratorRole={handleChangeCollaboratorRole}
            onRemoveCollaborator={handleRemoveCollaborator}
            onRevokeInvitation={handleRevokeInvitation}
            onLeaveTrip={handleLeaveTrip}
            onUpdateTripDetails={handleUpdateTripDetails}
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
            onToggleSaveDestination={(id) => void handleToggleSaveDestination(id)}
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
                budgetPerPerson: Math.max(exp.pricePerPerson * 6, 30000),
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
            onSavePoseToTrip={(tripId, pose) =>
              void handleSavePoseToTrip(tripId, pose)
            }
            onRemoveSavedPose={(tripId, poseId) =>
              void handleRemoveSavedPose(tripId, poseId)
            }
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
            currentUid={supabaseUser.id}
            trips={trips}
            incomingInvitations={incomingInvitations}
            sentInvitations={sentInvitations}
            onAcceptInvitation={handleAcceptInvitation}
            onRejectInvitation={handleRejectInvitation}
            onInviteFriend={handleInviteFriend}
            onChangeCollaboratorRole={handleChangeCollaboratorRole}
            onRemoveCollaborator={handleRemoveCollaborator}
            onRevokeInvitation={handleRevokeInvitation}
            onLeaveTrip={handleLeaveTrip}
            onUpdateTripDetails={handleUpdateTripDetails}
            onOpenTripInMyTrips={(tripId) => {
              setSelectedTripId(tripId);
              setCurrentPage('trips');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onPlanNewTrip={() => handleStartPlanning()}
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
            userEmail={supabaseUser.email || undefined}
            savedDestinations={savedDestinations}
            tripCount={trips.length}
            joinedGroupsCount={sharedTripsCount + groups.filter((g) => g.joined).length}
            onUpdateProfile={handleUpdateProfile}
            onRemoveSavedDestination={(id) => void handleToggleSaveDestination(id)}
            onPlanDestination={(d) =>
              handleStartPlanning({
                destination: `${d.name}, ${d.country}`,
                durationDays: d.recommendedDays,
                budgetPerPerson: d.avgDailyBudget * d.recommendedDays,
                transportation: d.topTransport,
              })
            }
            onSignOut={() => void handleSignOut()}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
