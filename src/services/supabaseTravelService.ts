import type { User } from '@supabase/supabase-js';
import { requireSupabase } from '../lib/supabase';
import type {
  CollaboratorRole,
  SavedTrip,
  TravelPlanResult,
  TripCollaborator,
  TripEditAttribution,
  TripInvitation,
  UserProfile,
} from '../types/travel';
import { DEFAULT_PROFILE } from '../data/sampleTravelData';

const LEGACY_TRIPS_STORAGE_KEY = 'travelmate_trips_v2_inr';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SupabaseProfileRow {
  id: string;
  email: string;
  full_name: string;
  handle: string;
  home_city: string;
  preferred_currency: string;
  default_transport: string;
  default_pace: string;
  bio: string;
  countries_visited: number;
  saved_destination_ids: string[] | null;
}

interface SupabaseTripRow {
  id: string;
  owner_id: string;
  title: string;
  destination: string;
  starting_location: string;
  duration_days: number;
  start_date: string;
  status: string;
  estimated_total_cost: number;
  total_budget: number;
  data: Record<string, unknown> | null;
  last_edited_by: TripEditAttribution | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseCollaboratorRow {
  trip_id: string;
  user_id: string;
  display_name: string;
  email: string;
  role: CollaboratorRole;
  added_at: string;
}

interface SupabaseInvitationRow {
  id: string;
  trip_id: string;
  trip_title: string;
  trip_destination: string;
  trip_dates: string;
  inviter_id: string;
  inviter_name: string;
  inviter_email: string;
  invitee_email: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  created_at: string;
  updated_at: string;
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof value === 'string' ? value.trim() : fallback;
  return raw.slice(0, maxLen);
}

function formatIsoTimestampLabel(iso?: string): string {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Just now';
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapCollaborationError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('not found') || lower.includes('invalid input syntax for type uuid')) {
    return 'This trip invitation is invalid or no longer exists.';
  }
  if (lower.includes('no longer pending') || lower.includes('revoked') || lower.includes('expired')) {
    return 'This trip invitation is no longer pending (it may have expired, been accepted, declined, or revoked).';
  }
  if (lower.includes('different email')) {
    return 'This invitation was sent to a different email address.';
  }
  if (
    lower.includes('row-level security') ||
    lower.includes('permission') ||
    lower.includes('pgrst116')
  ) {
    return 'Unauthorized action. Only permitted collaborators can perform this operation.';
  }
  if (lower.includes('jwt expired')) {
    return 'Your session expired. Please sign in again.';
  }
  return message;
}

function buildDefaultProfile(user: User): UserProfile {
  const email = (user.email || '').trim().toLowerCase();
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '';
  const displayName = clampStr(
    metaName || email.split('@')[0] || 'Traveler',
    80,
    'Traveler'
  );
  const handleSlug =
    displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'traveler';

  return {
    name: displayName,
    handle: `@${handleSlug}`,
    homeCity: DEFAULT_PROFILE.homeCity,
    preferredCurrency: 'INR (₹)',
    defaultTransport: DEFAULT_PROFILE.defaultTransport,
    defaultPace: DEFAULT_PROFILE.defaultPace,
    bio: DEFAULT_PROFILE.bio,
    countriesVisited: 1,
    savedDestinationIds: [],
  };
}

function mapProfileRow(row: SupabaseProfileRow): UserProfile {
  return {
    name: clampStr(row.full_name, 80, 'Traveler'),
    handle: clampStr(row.handle, 40, '@traveler'),
    homeCity: clampStr(row.home_city, 100, DEFAULT_PROFILE.homeCity),
    preferredCurrency: clampStr(row.preferred_currency, 20, 'INR (₹)'),
    defaultTransport:
      (row.default_transport as UserProfile['defaultTransport']) ||
      DEFAULT_PROFILE.defaultTransport,
    defaultPace:
      (row.default_pace as UserProfile['defaultPace']) || DEFAULT_PROFILE.defaultPace,
    bio: clampStr(row.bio, 400, ''),
    countriesVisited:
      typeof row.countries_visited === 'number' ? row.countries_visited : 1,
    savedDestinationIds: Array.isArray(row.saved_destination_ids)
      ? row.saved_destination_ids.slice(0, 50)
      : [],
  };
}

function mapCollaboratorRow(row: SupabaseCollaboratorRow): TripCollaborator {
  return {
    uid: row.user_id,
    name: clampStr(
      row.display_name || row.email.split('@')[0] || 'Collaborator',
      80,
      'Collaborator'
    ),
    email: clampStr(row.email, 120, ''),
    role: row.role,
    addedAt: row.added_at
      ? row.added_at.slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  };
}

function mapInvitationRow(row: SupabaseInvitationRow): TripInvitation {
  const email = clampStr(row.invitee_email, 120, '');
  return {
    id: row.id,
    tripId: row.trip_id,
    tripTitle: row.trip_title,
    tripDestination: row.trip_destination,
    tripDates: row.trip_dates,
    inviterUid: row.inviter_id,
    inviterName: row.inviter_name,
    inviterEmail: row.inviter_email,
    inviteeUid: '',
    inviteeEmail: email,
    inviteeName: email.split('@')[0] || email,
    role: row.role === 'viewer' ? 'viewer' : 'editor',
    status: row.status,
    createdAtMs: Date.parse(row.created_at) || Date.now(),
    updatedAtMs: Date.parse(row.updated_at) || Date.now(),
  };
}

function mapTripRowToSavedTrip(
  row: SupabaseTripRow,
  dbCollaborators?: TripCollaborator[]
): SavedTrip {
  const payload = (row.data || {}) as Record<string, unknown>;
  const payloadCollabs = Array.isArray(payload.collaborators)
    ? (payload.collaborators as TripCollaborator[])
    : [];

  const resolvedCollabs: TripCollaborator[] =
    dbCollaborators && dbCollaborators.length > 0
      ? [...dbCollaborators]
      : [...payloadCollabs];

  // Ensure the authoritative trip owner always exists in collaborators & roles
  const hasOwnerRow = resolvedCollabs.some((c) => c.uid === row.owner_id);
  if (!hasOwnerRow) {
    const ownerFallback =
      payloadCollabs.find((c) => c.uid === row.owner_id) ||
      payloadCollabs.find((c) => c.role === 'owner');
    resolvedCollabs.unshift({
      uid: row.owner_id,
      name:
        ownerFallback?.name ||
        (row.last_edited_by?.uid === row.owner_id
          ? row.last_edited_by.name
          : 'Trip Owner'),
      email: ownerFallback?.email || '',
      role: 'owner',
      addedAt: row.created_at
        ? row.created_at.slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    });
  }

  // Sort owner first, then editors, then viewers
  const roleRank: Record<CollaboratorRole, number> = {
    owner: 0,
    editor: 1,
    viewer: 2,
  };
  resolvedCollabs.sort((a, b) => roleRank[a.role] - roleRank[b.role]);

  const rolesMap: Record<string, CollaboratorRole> = {};
  for (const col of resolvedCollabs) {
    rolesMap[col.uid] = col.uid === row.owner_id ? 'owner' : col.role;
  }
  rolesMap[row.owner_id] = 'owner';

  const createdAt = row.created_at
    ? row.created_at.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return {
    id: row.id,
    title: String(row.title || payload.title || 'Untitled Trip'),
    destination: String(row.destination || payload.destination || ''),
    startingLocation: String(
      row.starting_location || payload.startingLocation || 'India'
    ),
    durationDays: Number(row.duration_days || payload.durationDays) || 4,
    startDate: String(row.start_date || payload.startDate || ''),
    departureTime: String(payload.departureTime || 'Mid-Morning (08:30 – 12:00)'),
    transportation:
      (payload.transportation as SavedTrip['transportation']) || 'High-Speed Train',
    travelers: Number(payload.travelers) || 1,
    totalBudget: Number(row.total_budget ?? payload.totalBudget) || 0,
    estimatedTotalCost:
      Number(row.estimated_total_cost ?? payload.estimatedTotalCost) || 0,
    budgetVerdict:
      (payload.budgetVerdict as SavedTrip['budgetVerdict']) || 'Smart Balance',
    summary: String(payload.summary || ''),
    bestTimeNote: String(payload.bestTimeNote || ''),
    assistantMessage:
      typeof payload.assistantMessage === 'string'
        ? payload.assistantMessage
        : undefined,
    verifiedDistanceKm:
      typeof payload.verifiedDistanceKm === 'number'
        ? payload.verifiedDistanceKm
        : undefined,
    budgetBreakdown: (payload.budgetBreakdown as SavedTrip['budgetBreakdown']) || {
      transport: 0,
      accommodation: 0,
      food: 0,
      activities: 0,
      buffer: 0,
    },
    transportPlan: Array.isArray(payload.transportPlan)
      ? (payload.transportPlan as SavedTrip['transportPlan'])
      : [],
    recommendedStays: Array.isArray(payload.recommendedStays)
      ? (payload.recommendedStays as SavedTrip['recommendedStays'])
      : [],
    days: Array.isArray(payload.days) ? (payload.days as SavedTrip['days']) : [],
    packingTips: Array.isArray(payload.packingTips)
      ? (payload.packingTips as string[])
      : [],
    moneySavingTips: Array.isArray(payload.moneySavingTips)
      ? (payload.moneySavingTips as string[])
      : [],
    savedPoses: Array.isArray(payload.savedPoses)
      ? (payload.savedPoses as SavedTrip['savedPoses'])
      : [],
    status: (row.status as SavedTrip['status']) || 'Upcoming',
    image: String(payload.image || ''),
    createdAt,
    checklist: Array.isArray(payload.checklist)
      ? (payload.checklist as SavedTrip['checklist'])
      : [],
    ownerId: row.owner_id,
    memberUids: Object.keys(rolesMap),
    roles: rolesMap,
    collaborators: resolvedCollabs,
    selectedHotelName:
      typeof payload.selectedHotelName === 'string'
        ? payload.selectedHotelName
        : null,
    selectedHotelNightlyRate:
      typeof payload.selectedHotelNightlyRate === 'number'
        ? payload.selectedHotelNightlyRate
        : null,
    selectedHotelRoomType:
      typeof payload.selectedHotelRoomType === 'string'
        ? payload.selectedHotelRoomType
        : null,
    selectedTransportLabel:
      typeof payload.selectedTransportLabel === 'string'
        ? payload.selectedTransportLabel
        : null,
    selectedTransportFarePerPerson:
      typeof payload.selectedTransportFarePerPerson === 'number'
        ? payload.selectedTransportFarePerPerson
        : null,
    sharedExpenses: Array.isArray(payload.sharedExpenses)
      ? (payload.sharedExpenses as SavedTrip['sharedExpenses'])
      : [],
    sharedStops: Array.isArray(payload.sharedStops)
      ? (payload.sharedStops as SavedTrip['sharedStops'])
      : [],
    lastEditedBy: row.last_edited_by || undefined,
    lastEditedAtLabel: formatIsoTimestampLabel(row.updated_at),
  };
}

function buildTripDataPayload(
  trip: Partial<SavedTrip> & TravelPlanResult
): Record<string, unknown> {
  return {
    departureTime: clampStr(trip.departureTime, 60),
    transportation: trip.transportation,
    travelers: Math.min(Math.max(Math.round(trip.travelers || 1), 1), 20),
    budgetVerdict: trip.budgetVerdict,
    summary: clampStr(trip.summary, 2000),
    bestTimeNote: clampStr(trip.bestTimeNote, 600),
    assistantMessage:
      typeof trip.assistantMessage === 'string'
        ? clampStr(trip.assistantMessage, 1000)
        : undefined,
    verifiedDistanceKm:
      typeof trip.verifiedDistanceKm === 'number' &&
      Number.isFinite(trip.verifiedDistanceKm)
        ? trip.verifiedDistanceKm
        : undefined,
    budgetBreakdown: trip.budgetBreakdown,
    transportPlan: (trip.transportPlan || []).slice(0, 12),
    recommendedStays: (trip.recommendedStays || []).slice(0, 10),
    days: (trip.days || []).slice(0, 14),
    packingTips: (trip.packingTips || []).slice(0, 20).map((t) => clampStr(t, 300)),
    moneySavingTips: (trip.moneySavingTips || [])
      .slice(0, 20)
      .map((t) => clampStr(t, 300)),
    savedPoses: (trip.savedPoses || []).slice(0, 40),
    image: clampStr(trip.image, 500),
    checklist: (trip.checklist || []).slice(0, 50),
    selectedHotelName: trip.selectedHotelName ?? null,
    selectedHotelNightlyRate: trip.selectedHotelNightlyRate ?? null,
    selectedHotelRoomType: trip.selectedHotelRoomType ?? null,
    selectedTransportLabel: trip.selectedTransportLabel ?? null,
    selectedTransportFarePerPerson: trip.selectedTransportFarePerPerson ?? null,
    sharedExpenses: (trip.sharedExpenses || []).slice(0, 100),
    sharedStops: (trip.sharedStops || []).slice(0, 80),
    collaborators: trip.collaborators || [],
  };
}

export async function ensureSupabaseUserProfile(user: User): Promise<UserProfile> {
  const supabase = requireSupabase();
  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(mapCollaborationError(fetchError.message));
  }

  if (existing) {
    return mapProfileRow(existing as SupabaseProfileRow);
  }

  const defaults = buildDefaultProfile(user);
  const email = clampStr(user.email || '', 120);
  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        email,
        full_name: defaults.name,
        handle: defaults.handle,
        home_city: defaults.homeCity,
        preferred_currency: defaults.preferredCurrency || 'INR (₹)',
        default_transport: defaults.defaultTransport,
        default_pace: defaults.defaultPace,
        bio: defaults.bio,
        countries_visited: defaults.countriesVisited,
        saved_destination_ids: defaults.savedDestinationIds,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (insertError) {
    throw new Error(mapCollaborationError(insertError.message));
  }

  return mapProfileRow(inserted as SupabaseProfileRow);
}

export async function saveSupabaseUserProfile(
  user: User,
  profile: UserProfile
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: clampStr(profile.name, 80, 'Traveler'),
      handle: clampStr(profile.handle, 40, '@traveler'),
      home_city: clampStr(profile.homeCity, 100, DEFAULT_PROFILE.homeCity),
      preferred_currency: clampStr(profile.preferredCurrency, 20, 'INR (₹)'),
      default_transport: profile.defaultTransport,
      default_pace: profile.defaultPace,
      bio: clampStr(profile.bio, 400, ''),
      countries_visited: Math.min(
        Math.max(Math.round(profile.countriesVisited || 0), 0),
        250
      ),
      saved_destination_ids: (profile.savedDestinationIds || []).slice(0, 50),
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
}

export async function fetchUserTripsFromSupabase(): Promise<SavedTrip[]> {
  const supabase = requireSupabase();
  const { data: tripRows, error: tripsError } = await supabase
    .from('trips')
    .select('*')
    .order('created_at', { ascending: false });

  if (tripsError) {
    throw new Error(mapCollaborationError(tripsError.message));
  }

  const rows = (tripRows || []) as SupabaseTripRow[];
  if (rows.length === 0) {
    return [];
  }

  const tripIds = rows.map((r) => r.id);
  const { data: collabRows } = await supabase
    .from('trip_collaborators')
    .select('*')
    .in('trip_id', tripIds);

  const collabsByTrip = new Map<string, TripCollaborator[]>();
  for (const rawCol of (collabRows || []) as SupabaseCollaboratorRow[]) {
    const list = collabsByTrip.get(rawCol.trip_id) || [];
    list.push(mapCollaboratorRow(rawCol));
    collabsByTrip.set(rawCol.trip_id, list);
  }

  return rows.map((row) =>
    mapTripRowToSavedTrip(row, collabsByTrip.get(row.id))
  );
}

export async function migrateLegacyLocalTripsToSupabase(user: {
  uid: string;
  name: string;
  email: string;
}): Promise<number> {
  const migrationFlagKey = `travelmate_supabase_migrated_${user.uid}`;
  try {
    if (localStorage.getItem(migrationFlagKey) === '1') {
      return 0;
    }

    const raw = localStorage.getItem(LEGACY_TRIPS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(migrationFlagKey, '1');
      return 0;
    }

    const parsed = JSON.parse(raw) as SavedTrip[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(migrationFlagKey, '1');
      return 0;
    }

    const supabase = requireSupabase();
    const { data: existingRows, error: existingErr } = await supabase
      .from('trips')
      .select('id');

    if (existingErr) {
      throw new Error(existingErr.message);
    }

    const existingIds = new Set(
      ((existingRows || []) as { id: string }[]).map((r) => r.id)
    );

    const uidPrefix = user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    const nowIso = new Date().toISOString();
    const safeName = clampStr(user.name, 80, 'Traveler');
    const safeEmail = clampStr(user.email.toLowerCase(), 120);

    const rowsToInsert = parsed
      .map((trip) => {
        const migratedId = `mig_${uidPrefix}_${trip.id}`;
        if (existingIds.has(trip.id) || existingIds.has(migratedId)) {
          return null;
        }
        const ownerCollab: TripCollaborator = {
          uid: user.uid,
          name: safeName,
          email: safeEmail,
          role: 'owner',
          addedAt: nowIso.slice(0, 10),
        };
        const attribution: TripEditAttribution = {
          uid: user.uid,
          name: safeName,
          role: 'owner',
          summary: 'Migrated saved trip from local workspace',
        };
        return {
          id: migratedId,
          owner_id: user.uid,
          title: clampStr(trip.title, 160, `${trip.destination || 'Saved'} Trip`),
          destination: clampStr(trip.destination, 120, 'Destination'),
          starting_location: clampStr(trip.startingLocation, 120, 'India'),
          duration_days: Math.min(Math.max(Math.round(trip.durationDays || 4), 1), 30),
          start_date: clampStr(trip.startDate, 40, 'Flexible'),
          status: trip.status || 'Upcoming',
          estimated_total_cost: Math.max(Number(trip.estimatedTotalCost) || 0, 0),
          total_budget: Math.max(Number(trip.totalBudget) || 0, 0),
          data: buildTripDataPayload({
            ...trip,
            collaborators: [ownerCollab],
          }),
          last_edited_by: attribution,
          created_at: trip.createdAt
            ? new Date(`${trip.createdAt}T00:00:00Z`).toISOString()
            : nowIso,
          updated_at: nowIso,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rowsToInsert.length > 0) {
      const { error: upsertErr } = await supabase
        .from('trips')
        .upsert(rowsToInsert, { onConflict: 'id', ignoreDuplicates: true });
      if (upsertErr) {
        throw new Error(upsertErr.message);
      }

      const ownerRows = rowsToInsert.map((r) => ({
        trip_id: r.id,
        user_id: user.uid,
        display_name: safeName,
        email: safeEmail,
        role: 'owner' as const,
      }));
      await supabase
        .from('trip_collaborators')
        .upsert(ownerRows, { onConflict: 'trip_id,user_id', ignoreDuplicates: true });
    }

    localStorage.setItem(migrationFlagKey, '1');
    return rowsToInsert.length;
  } catch {
    return 0;
  }
}

export async function createTripInSupabase(
  user: { uid: string; name: string; email: string },
  plan: TravelPlanResult,
  coverImage: string,
  extra?: {
    selectedHotelName?: string | null;
    selectedHotelNightlyRate?: number | null;
    selectedHotelRoomType?: string | null;
    selectedTransportLabel?: string | null;
    selectedTransportFarePerPerson?: number | null;
  }
): Promise<SavedTrip> {
  const supabase = requireSupabase();
  const tripId = `trip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const safeName = clampStr(user.name, 80, 'Trip Organizer');
  const safeEmail = clampStr(user.email.toLowerCase(), 120, '');

  const checklist = [
    {
      id: `chk-${Date.now()}-1`,
      label: `Confirm ${plan.transportation} travel plan`,
      done: false,
    },
    {
      id: `chk-${Date.now()}-2`,
      label: 'Review sample hotel choices & book stay',
      done: false,
    },
    {
      id: `chk-${Date.now()}-3`,
      label: 'Download offline local transit maps',
      done: false,
    },
  ];

  const ownerCollab: TripCollaborator = {
    uid: user.uid,
    name: safeName,
    email: safeEmail,
    role: 'owner',
    addedAt: nowIso.slice(0, 10),
  };

  const attribution: TripEditAttribution = {
    uid: user.uid,
    name: safeName,
    role: 'owner',
    summary: 'Created trip itinerary',
  };

  const fullTripDraft: Partial<SavedTrip> & TravelPlanResult = {
    ...plan,
    image: coverImage,
    checklist,
    collaborators: [ownerCollab],
    selectedHotelName: extra?.selectedHotelName ?? null,
    selectedHotelNightlyRate: extra?.selectedHotelNightlyRate ?? null,
    selectedHotelRoomType: extra?.selectedHotelRoomType ?? null,
    selectedTransportLabel: extra?.selectedTransportLabel ?? null,
    selectedTransportFarePerPerson: extra?.selectedTransportFarePerPerson ?? null,
    sharedExpenses: [],
    sharedStops: [],
  };

  const { data: inserted, error } = await supabase
    .from('trips')
    .insert({
      id: tripId,
      owner_id: user.uid,
      title: clampStr(plan.title, 160, `${plan.destination || 'Curated'} Trip`),
      destination: clampStr(plan.destination, 120, 'Destination'),
      starting_location: clampStr(plan.startingLocation, 120, 'India'),
      duration_days: Math.min(Math.max(Math.round(plan.durationDays || 4), 1), 30),
      start_date: clampStr(plan.startDate, 40, 'Flexible'),
      status: 'Upcoming',
      estimated_total_cost: Math.max(Number(plan.estimatedTotalCost) || 0, 0),
      total_budget: Math.max(Number(plan.totalBudget) || 0, 0),
      data: buildTripDataPayload(fullTripDraft),
      last_edited_by: attribution,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }

  await supabase.from('trip_collaborators').upsert(
    {
      trip_id: tripId,
      user_id: user.uid,
      display_name: safeName,
      email: safeEmail,
      role: 'owner',
    },
    { onConflict: 'trip_id,user_id', ignoreDuplicates: true }
  );

  return mapTripRowToSavedTrip(inserted as SupabaseTripRow, [ownerCollab]);
}

export async function updateTripInSupabase(
  trip: SavedTrip,
  updates: Partial<SavedTrip>,
  actor: { uid: string; name: string; role: CollaboratorRole },
  editSummary: string
): Promise<SavedTrip> {
  if (actor.role === 'viewer') {
    throw new Error('Viewers have read-only access and cannot edit this trip.');
  }

  const supabase = requireSupabase();
  const mergedTrip: SavedTrip = {
    ...trip,
    ...updates,
  };
  const attribution: TripEditAttribution = {
    uid: actor.uid,
    name: clampStr(actor.name, 80, 'Collaborator'),
    role: actor.role,
    summary: clampStr(editSummary, 160, 'Updated trip'),
  };

  const { data: updated, error } = await supabase
    .from('trips')
    .update({
      title: clampStr(mergedTrip.title, 160, 'Trip'),
      destination: clampStr(mergedTrip.destination, 120, 'Destination'),
      starting_location: clampStr(mergedTrip.startingLocation, 120, 'India'),
      duration_days: Math.min(
        Math.max(Math.round(mergedTrip.durationDays || 4), 1),
        30
      ),
      start_date: clampStr(mergedTrip.startDate, 40, 'Flexible'),
      status: mergedTrip.status,
      estimated_total_cost: Math.max(Number(mergedTrip.estimatedTotalCost) || 0, 0),
      total_budget: Math.max(Number(mergedTrip.totalBudget) || 0, 0),
      data: buildTripDataPayload(mergedTrip),
      last_edited_by: attribution,
      updated_at: new Date().toISOString(),
    })
    .eq('id', trip.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }

  return mapTripRowToSavedTrip(updated as SupabaseTripRow, trip.collaborators);
}

export async function deleteTripInSupabase(tripId: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from('trips').delete().eq('id', tripId);
  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
}

// ============================================================================
// PHASE 3: COLLABORATIVE TRIP INVITATIONS & ROLE MANAGEMENT
// ============================================================================

export async function fetchInvitationsFromSupabase(
  userEmail: string,
  uid: string
): Promise<{ incoming: TripInvitation[]; sent: TripInvitation[] }> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_invitations')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }

  const normalizedEmail = userEmail.trim().toLowerCase();
  const mapped = ((data || []) as SupabaseInvitationRow[]).map(mapInvitationRow);

  return {
    incoming: mapped.filter(
      (inv) =>
        normalizedEmail !== '' &&
        inv.inviteeEmail.toLowerCase() === normalizedEmail
    ),
    sent: mapped.filter((inv) => inv.inviterUid === uid),
  };
}

export async function sendTripInvitationInSupabase(params: {
  trip: SavedTrip;
  inviter: { uid: string; name: string; email: string };
  friendEmail: string;
  role: 'editor' | 'viewer';
}): Promise<{ ok: boolean; message: string; invitation?: TripInvitation }> {
  const supabase = requireSupabase();
  const normalizedEmail = params.friendEmail.trim().toLowerCase();
  const inviterEmail = params.inviter.email.trim().toLowerCase();

  if (params.trip.ownerId !== params.inviter.uid) {
    return {
      ok: false,
      message: 'Only the trip owner can send collaborator invitations.',
    };
  }

  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    return {
      ok: false,
      message: 'Please enter a valid email address.',
    };
  }

  if (normalizedEmail === inviterEmail) {
    return {
      ok: false,
      message: 'You are already the owner of this trip.',
    };
  }

  const alreadyMember = (params.trip.collaborators || []).some(
    (c) => c.email.toLowerCase() === normalizedEmail
  );
  if (alreadyMember) {
    return {
      ok: false,
      message: `${normalizedEmail} is already connected to this trip.`,
    };
  }

  const { data: existingInvites, error: checkErr } = await supabase
    .from('trip_invitations')
    .select('id, status')
    .eq('trip_id', params.trip.id)
    .ilike('invitee_email', normalizedEmail);

  if (checkErr) {
    return {
      ok: false,
      message: mapCollaborationError(checkErr.message),
    };
  }

  const pendingMatch = (existingInvites || []).find(
    (row: { id: string; status: string }) => row.status === 'pending'
  );
  if (pendingMatch) {
    return {
      ok: false,
      message: `An active invitation is already pending for ${normalizedEmail}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const tripDates = `${params.trip.startDate} (${params.trip.durationDays} days)`;

  const { data: createdRow, error: insertErr } = await supabase
    .from('trip_invitations')
    .insert({
      trip_id: params.trip.id,
      trip_title: clampStr(params.trip.title, 160, 'Curated Trip'),
      trip_destination: clampStr(params.trip.destination, 120, 'Destination'),
      trip_dates: clampStr(tripDates, 80, 'Flexible'),
      inviter_id: params.inviter.uid,
      inviter_name: clampStr(params.inviter.name, 80, 'Trip Organizer'),
      inviter_email: clampStr(inviterEmail, 120, ''),
      invitee_email: normalizedEmail,
      role: params.role,
      status: 'pending',
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select('*')
    .single();

  if (insertErr) {
    return {
      ok: false,
      message: mapCollaborationError(insertErr.message),
    };
  }

  return {
    ok: true,
    message: `Invitation sent to ${normalizedEmail} as ${
      params.role === 'editor' ? 'Editor' : 'Viewer'
    }. They will see it once signed in with that email.`,
    invitation: mapInvitationRow(createdRow as SupabaseInvitationRow),
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVITE_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000;

export async function acceptTripInvitationInSupabase(
  inviteId: string,
  accepterName: string
): Promise<void> {
  const cleanId = inviteId.trim();
  if (!cleanId || !UUID_REGEX.test(cleanId)) {
    throw new Error('This trip invitation link or ID is invalid.');
  }

  const supabase = requireSupabase();
  const { data: inviteRow, error: lookupErr } = await supabase
    .from('trip_invitations')
    .select('id, status, updated_at')
    .eq('id', cleanId)
    .maybeSingle();

  if (lookupErr) {
    throw new Error(mapCollaborationError(lookupErr.message));
  }
  if (!inviteRow) {
    throw new Error(
      'This invitation was not found or belongs to a different account.'
    );
  }
  if (inviteRow.status !== 'pending') {
    throw new Error(
      `This invitation is no longer pending (status: ${inviteRow.status}).`
    );
  }

  const updatedMs = Date.parse(inviteRow.updated_at);
  if (Number.isFinite(updatedMs) && Date.now() - updatedMs > INVITE_EXPIRY_MS) {
    throw new Error(
      'This trip invitation has expired. Ask the trip owner to send a fresh invitation.'
    );
  }

  const { error } = await supabase.rpc('accept_trip_invitation', {
    invite_uuid: cleanId,
    accepter_name: clampStr(accepterName, 80, 'Traveler'),
  });

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
}

export async function rejectTripInvitationInSupabase(inviteId: string): Promise<void> {
  const cleanId = inviteId.trim();
  if (!cleanId || !UUID_REGEX.test(cleanId)) {
    throw new Error('This trip invitation is invalid.');
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_invitations')
    .update({
      status: 'rejected',
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
  if (!data) {
    throw new Error(
      'This invitation could not be declined because it is invalid, expired, or no longer pending.'
    );
  }
}

export async function revokeTripInvitationInSupabase(inviteId: string): Promise<void> {
  const cleanId = inviteId.trim();
  if (!cleanId || !UUID_REGEX.test(cleanId)) {
    throw new Error('This trip invitation is invalid.');
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_invitations')
    .update({
      status: 'revoked',
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanId)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
  if (!data) {
    throw new Error(
      'This invitation could not be revoked because it is no longer pending.'
    );
  }
}

export async function updateCollaboratorRoleInSupabase(
  trip: SavedTrip,
  targetUid: string,
  newRole: 'editor' | 'viewer',
  owner: { uid: string; name: string }
): Promise<void> {
  if (trip.ownerId !== owner.uid) {
    throw new Error('Only the trip owner can change collaborator permissions.');
  }
  if (targetUid === owner.uid) {
    throw new Error('The trip owner role cannot be downgraded.');
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_collaborators')
    .update({ role: newRole })
    .eq('trip_id', trip.id)
    .eq('user_id', targetUid)
    .select('user_id, display_name')
    .maybeSingle();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
  if (!data) {
    throw new Error('Collaborator not found on this trip.');
  }

  const targetName =
    (data as { display_name?: string }).display_name || 'collaborator';
  await supabase
    .from('trips')
    .update({
      last_edited_by: {
        uid: owner.uid,
        name: clampStr(owner.name, 80, 'Owner'),
        role: 'owner',
        summary: `Changed ${targetName} access to ${newRole}`,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', trip.id);
}

export async function removeCollaboratorFromSupabase(
  trip: SavedTrip,
  targetUid: string,
  owner: { uid: string; name: string }
): Promise<void> {
  if (trip.ownerId !== owner.uid) {
    throw new Error('Only the trip owner can remove collaborators.');
  }
  if (targetUid === owner.uid) {
    throw new Error('The trip owner cannot be removed.');
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_collaborators')
    .delete()
    .eq('trip_id', trip.id)
    .eq('user_id', targetUid)
    .select('user_id, display_name')
    .maybeSingle();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
  if (!data) {
    throw new Error('Collaborator not found or already removed.');
  }

  const targetName =
    (data as { display_name?: string }).display_name || 'collaborator';
  await supabase
    .from('trips')
    .update({
      last_edited_by: {
        uid: owner.uid,
        name: clampStr(owner.name, 80, 'Owner'),
        role: 'owner',
        summary: `Removed ${targetName} from trip`,
      },
      updated_at: new Date().toISOString(),
    })
    .eq('id', trip.id);
}

export async function leaveCollaborativeTripInSupabase(
  trip: SavedTrip,
  user: { uid: string; name: string }
): Promise<void> {
  if (trip.ownerId === user.uid) {
    throw new Error(
      'Trip owners cannot leave their own trip. Delete the trip instead if no longer needed.'
    );
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('trip_collaborators')
    .delete()
    .eq('trip_id', trip.id)
    .eq('user_id', user.uid)
    .select('user_id')
    .maybeSingle();

  if (error) {
    throw new Error(mapCollaborationError(error.message));
  }
  if (!data) {
    throw new Error('You are no longer a collaborator on this trip.');
  }
}
