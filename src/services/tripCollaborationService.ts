import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  hashEmailForDirectory,
  OperationType,
} from '../lib/firebase';
import type {
  CollaboratorRole,
  SavedTrip,
  TravelPlanResult,
  TripCollaborator,
  TripInvitation,
  UserProfile,
} from '../types/travel';
import { DEFAULT_PROFILE } from '../data/sampleTravelData';

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof value === 'string' ? value.trim() : fallback;
  return raw.slice(0, maxLen);
}

function formatTimestampLabel(ts: unknown): string {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

function mapTripDocToSavedTrip(id: string, data: Record<string, unknown>): SavedTrip {
  const createdTs = data.createdAt;
  const createdAt =
    createdTs instanceof Timestamp
      ? createdTs.toDate().toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  return {
    id,
    title: String(data.title || 'Untitled Trip'),
    destination: String(data.destination || ''),
    startingLocation: String(data.startingLocation || ''),
    durationDays: Number(data.durationDays) || 4,
    startDate: String(data.startDate || ''),
    departureTime: String(data.departureTime || ''),
    transportation: (data.transportation as SavedTrip['transportation']) || 'High-Speed Train',
    travelers: Number(data.travelers) || 1,
    totalBudget: Number(data.totalBudget) || 0,
    estimatedTotalCost: Number(data.estimatedTotalCost) || 0,
    budgetVerdict: (data.budgetVerdict as SavedTrip['budgetVerdict']) || 'Smart Balance',
    summary: String(data.summary || ''),
    bestTimeNote: String(data.bestTimeNote || ''),
    assistantMessage:
      typeof data.assistantMessage === 'string' ? data.assistantMessage : undefined,
    verifiedDistanceKm:
      typeof data.verifiedDistanceKm === 'number' ? data.verifiedDistanceKm : undefined,
    budgetBreakdown: (data.budgetBreakdown as SavedTrip['budgetBreakdown']) || {
      transport: 0,
      accommodation: 0,
      food: 0,
      activities: 0,
      buffer: 0,
    },
    transportPlan: Array.isArray(data.transportPlan) ? data.transportPlan : [],
    recommendedStays: Array.isArray(data.recommendedStays) ? data.recommendedStays : [],
    days: Array.isArray(data.days) ? data.days : [],
    packingTips: Array.isArray(data.packingTips) ? data.packingTips : [],
    moneySavingTips: Array.isArray(data.moneySavingTips) ? data.moneySavingTips : [],
    savedPoses: Array.isArray(data.savedPoses) ? data.savedPoses : [],
    status: (data.status as SavedTrip['status']) || 'Upcoming',
    image: String(data.image || ''),
    createdAt,
    checklist: Array.isArray(data.checklist) ? data.checklist : [],
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    memberUids: Array.isArray(data.memberUids) ? (data.memberUids as string[]) : undefined,
    roles:
      data.roles && typeof data.roles === 'object'
        ? (data.roles as Record<string, CollaboratorRole>)
        : undefined,
    collaborators: Array.isArray(data.collaborators)
      ? (data.collaborators as TripCollaborator[])
      : undefined,
    selectedHotelName:
      typeof data.selectedHotelName === 'string' ? data.selectedHotelName : null,
    selectedHotelNightlyRate:
      typeof data.selectedHotelNightlyRate === 'number'
        ? data.selectedHotelNightlyRate
        : null,
    selectedHotelRoomType:
      typeof data.selectedHotelRoomType === 'string' ? data.selectedHotelRoomType : null,
    selectedTransportLabel:
      typeof data.selectedTransportLabel === 'string' ? data.selectedTransportLabel : null,
    selectedTransportFarePerPerson:
      typeof data.selectedTransportFarePerPerson === 'number'
        ? data.selectedTransportFarePerPerson
        : null,
    sharedExpenses: Array.isArray(data.sharedExpenses)
      ? (data.sharedExpenses as SavedTrip['sharedExpenses'])
      : [],
    sharedStops: Array.isArray(data.sharedStops)
      ? (data.sharedStops as SavedTrip['sharedStops'])
      : [],
    lastEditedBy:
      data.lastEditedBy && typeof data.lastEditedBy === 'object'
        ? (data.lastEditedBy as SavedTrip['lastEditedBy'])
        : undefined,
    lastEditedAtLabel: formatTimestampLabel(data.lastEditedAt),
  };
}

function mapInvitationDoc(id: string, data: Record<string, unknown>): TripInvitation {
  return {
    id,
    tripId: String(data.tripId || ''),
    tripTitle: String(data.tripTitle || ''),
    tripDestination: String(data.tripDestination || ''),
    tripDates: String(data.tripDates || ''),
    inviterUid: String(data.inviterUid || ''),
    inviterName: String(data.inviterName || ''),
    inviterEmail: String(data.inviterEmail || ''),
    inviteeUid: String(data.inviteeUid || ''),
    inviteeEmail: String(data.inviteeEmail || ''),
    inviteeName: String(data.inviteeName || ''),
    role: data.role === 'viewer' ? 'viewer' : 'editor',
    status: (data.status as TripInvitation['status']) || 'pending',
    createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
    updatedAtMs: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now(),
  };
}

export async function ensureUserProfileAndDirectory(user: User): Promise<UserProfile> {
  const email = (user.email || '').trim().toLowerCase();
  const displayName = clampStr(
    user.displayName || email.split('@')[0] || 'Traveler',
    80,
    'Traveler'
  );
  const userDocRef = doc(db, 'users', user.uid);
  const directoryHash = email ? await hashEmailForDirectory(email) : null;

  let resolvedProfile: UserProfile;
  try {
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const d = snap.data();
      resolvedProfile = {
        name: clampStr(d.name, 80, displayName),
        handle: clampStr(d.handle, 40, `@${displayName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'traveler'}`),
        homeCity: clampStr(d.homeCity, 100, DEFAULT_PROFILE.homeCity),
        preferredCurrency: clampStr(d.preferredCurrency, 20, 'INR (₹)'),
        defaultTransport: (d.defaultTransport as UserProfile['defaultTransport']) || DEFAULT_PROFILE.defaultTransport,
        defaultPace: (d.defaultPace as UserProfile['defaultPace']) || DEFAULT_PROFILE.defaultPace,
        bio: clampStr(d.bio, 400, DEFAULT_PROFILE.bio),
        countriesVisited: typeof d.countriesVisited === 'number' ? d.countriesVisited : 1,
        savedDestinationIds: Array.isArray(d.savedDestinationIds)
          ? (d.savedDestinationIds as string[]).slice(0, 50)
          : [],
      };
    } else {
      const handleSlug = displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'traveler';
      resolvedProfile = {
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
      await setDoc(userDocRef, {
        uid: user.uid,
        email: clampStr(email, 120),
        ...resolvedProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  if (directoryHash) {
    const dirRef = doc(db, 'userDirectory', directoryHash);
    try {
      const dirSnap = await getDoc(dirRef);
      if (!dirSnap.exists() || dirSnap.data()?.name !== resolvedProfile.name) {
        await setDoc(
          dirRef,
          {
            uid: user.uid,
            name: resolvedProfile.name,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userDirectory/${directoryHash}`);
    }
  }

  return resolvedProfile;
}

export async function saveUserProfileToFirestore(
  user: User,
  profile: UserProfile
): Promise<void> {
  const email = (user.email || '').trim().toLowerCase();
  const userDocRef = doc(db, 'users', user.uid);
  const safeName = clampStr(profile.name, 80, 'Traveler');
  try {
    await updateDoc(userDocRef, {
      name: safeName,
      handle: clampStr(profile.handle, 40, '@traveler'),
      homeCity: clampStr(profile.homeCity, 100, DEFAULT_PROFILE.homeCity),
      preferredCurrency: clampStr(profile.preferredCurrency, 20, 'INR (₹)'),
      defaultTransport: profile.defaultTransport,
      defaultPace: profile.defaultPace,
      bio: clampStr(profile.bio, 400, ''),
      countriesVisited: Math.min(Math.max(Math.round(profile.countriesVisited || 0), 0), 250),
      savedDestinationIds: (profile.savedDestinationIds || []).slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
  }

  if (email) {
    const directoryHash = await hashEmailForDirectory(email);
    const dirRef = doc(db, 'userDirectory', directoryHash);
    try {
      await setDoc(
        dirRef,
        {
          uid: user.uid,
          name: safeName,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userDirectory/${directoryHash}`);
    }
  }
}

export function subscribeUserTrips(
  uid: string,
  onData: (trips: SavedTrip[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'trips';
  const q = query(
    collection(db, path),
    where('memberUids', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapTripDocToSavedTrip(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeIncomingInvitations(
  uid: string,
  onData: (invites: TripInvitation[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'tripInvitations';
  const q = query(
    collection(db, path),
    where('inviteeUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapInvitationDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSentInvitations(
  uid: string,
  onData: (invites: TripInvitation[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'tripInvitations';
  const q = query(
    collection(db, path),
    where('inviterUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapInvitationDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createTripInFirestore(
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
  const tripId = `trip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 10);
  const safeName = clampStr(user.name, 80, 'Trip Organizer');
  const safeEmail = clampStr(user.email, 120, '');
  const checklist = [
    { id: `chk-${Date.now()}-1`, label: `Confirm ${plan.transportation} travel plan`, done: false },
    { id: `chk-${Date.now()}-2`, label: 'Review sample hotel choices & book stay', done: false },
    { id: `chk-${Date.now()}-3`, label: 'Download offline local transit maps', done: false },
  ];
  const collaborators: TripCollaborator[] = [
    {
      uid: user.uid,
      name: safeName,
      email: safeEmail,
      role: 'owner',
      addedAt: nowIso,
    },
  ];
  const payload: Record<string, unknown> = {
    ownerId: user.uid,
    memberUids: [user.uid],
    roles: { [user.uid]: 'owner' },
    collaborators,
    title: clampStr(plan.title, 160, `${plan.destination || 'Curated'} Trip`),
    destination: clampStr(plan.destination, 120, 'Destination'),
    startingLocation: clampStr(plan.startingLocation, 120, 'India'),
    durationDays: Math.min(Math.max(Math.round(plan.durationDays || 4), 1), 30),
    startDate: clampStr(plan.startDate, 40),
    departureTime: clampStr(plan.departureTime, 60),
    transportation: plan.transportation,
    travelers: Math.min(Math.max(Math.round(plan.travelers || 1), 1), 20),
    totalBudget: Math.max(Number(plan.totalBudget) || 0, 0),
    estimatedTotalCost: Math.max(Number(plan.estimatedTotalCost) || 0, 0),
    budgetVerdict: plan.budgetVerdict,
    summary: clampStr(plan.summary, 2000),
    bestTimeNote: clampStr(plan.bestTimeNote, 600),
    budgetBreakdown: plan.budgetBreakdown,
    transportPlan: (plan.transportPlan || []).slice(0, 12),
    recommendedStays: (plan.recommendedStays || []).slice(0, 10),
    days: (plan.days || []).slice(0, 14),
    packingTips: (plan.packingTips || []).slice(0, 20).map((t) => clampStr(t, 300)),
    moneySavingTips: (plan.moneySavingTips || []).slice(0, 20).map((t) => clampStr(t, 300)),
    savedPoses: (plan.savedPoses || []).slice(0, 40),
    status: 'Upcoming',
    image: clampStr(coverImage, 500),
    checklist,
    selectedHotelName: extra?.selectedHotelName ?? null,
    selectedHotelNightlyRate: extra?.selectedHotelNightlyRate ?? null,
    selectedHotelRoomType: extra?.selectedHotelRoomType ?? null,
    selectedTransportLabel: extra?.selectedTransportLabel ?? null,
    selectedTransportFarePerPerson: extra?.selectedTransportFarePerPerson ?? null,
    sharedExpenses: [],
    sharedStops: [],
    lastEditedBy: {
      uid: user.uid,
      name: safeName,
      role: 'owner',
      summary: 'Created trip itinerary',
    },
    createdAt: serverTimestamp(),
    lastEditedAt: serverTimestamp(),
  };

  if (typeof plan.assistantMessage === 'string' && plan.assistantMessage.trim()) {
    payload.assistantMessage = clampStr(plan.assistantMessage, 1000);
  }
  if (typeof plan.verifiedDistanceKm === 'number' && Number.isFinite(plan.verifiedDistanceKm)) {
    payload.verifiedDistanceKm = plan.verifiedDistanceKm;
  }

  try {
    await setDoc(doc(db, 'trips', tripId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `trips/${tripId}`);
  }

  return {
    ...plan,
    id: tripId,
    status: 'Upcoming',
    image: coverImage,
    createdAt: nowIso,
    checklist,
    ownerId: user.uid,
    memberUids: [user.uid],
    roles: { [user.uid]: 'owner' },
    collaborators,
    selectedHotelName: extra?.selectedHotelName ?? null,
    selectedHotelNightlyRate: extra?.selectedHotelNightlyRate ?? null,
    selectedHotelRoomType: extra?.selectedHotelRoomType ?? null,
    selectedTransportLabel: extra?.selectedTransportLabel ?? null,
    selectedTransportFarePerPerson: extra?.selectedTransportFarePerPerson ?? null,
    sharedExpenses: [],
    sharedStops: [],
    lastEditedBy: {
      uid: user.uid,
      name: safeName,
      role: 'owner',
      summary: 'Created trip itinerary',
    },
    lastEditedAtLabel: 'Just now',
  };
}

export async function updateTripContentInFirestore(
  tripId: string,
  updates: Record<string, unknown>,
  actor: { uid: string; name: string; role: CollaboratorRole },
  editSummary: string
): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      ...updates,
      lastEditedBy: {
        uid: actor.uid,
        name: clampStr(actor.name, 80, 'Collaborator'),
        role: actor.role,
        summary: clampStr(editSummary, 160, 'Updated trip'),
      },
      lastEditedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTripInFirestore(tripId: string): Promise<void> {
  const path = `trips/${tripId}`;
  try {
    await deleteDoc(doc(db, 'trips', tripId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function sendTripInvitation(params: {
  trip: SavedTrip;
  inviter: { uid: string; name: string; email: string };
  friendEmail: string;
  role: 'editor' | 'viewer';
}): Promise<{ ok: boolean; message: string }> {
  const normalizedEmail = params.friendEmail.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  if (normalizedEmail === params.inviter.email.trim().toLowerCase()) {
    return { ok: false, message: 'You are already the owner of this trip.' };
  }

  const emailHash = await hashEmailForDirectory(normalizedEmail);
  const dirPath = `userDirectory/${emailHash}`;
  let friendUid = '';
  let friendName = '';

  try {
    const dirSnap = await getDoc(doc(db, 'userDirectory', emailHash));
    if (!dirSnap.exists()) {
      return {
        ok: false,
        message: `No verified TRAVELMATE AI account found for "${normalizedEmail}". Ask your friend to sign up and verify their email first.`,
      };
    }
    const d = dirSnap.data();
    friendUid = String(d.uid || '');
    friendName = clampStr(d.name, 80, normalizedEmail.split('@')[0]);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, dirPath);
  }

  if (!friendUid) {
    return { ok: false, message: 'Unable to resolve collaborator account.' };
  }

  if (params.trip.memberUids?.includes(friendUid)) {
    return {
      ok: false,
      message: `${friendName} (${normalizedEmail}) is already connected to this trip.`,
    };
  }

  const inviteId = `${params.trip.id}_${friendUid}`;
  const inviteRef = doc(db, 'tripInvitations', inviteId);
  const inviterName = clampStr(params.inviter.name, 80, 'Trip Organizer');
  const inviterEmail = clampStr(params.inviter.email.toLowerCase(), 120);
  const tripTitle = clampStr(params.trip.title, 160);
  const tripDestination = clampStr(params.trip.destination, 120);
  const tripDates = clampStr(
    `${params.trip.startDate || 'Flexible'} · ${params.trip.durationDays} days`,
    80
  );

  try {
    const existingSnap = await getDoc(inviteRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (existingData.status === 'pending') {
        return {
          ok: false,
          message: `An active invitation is already pending for ${normalizedEmail}.`,
        };
      }
      await updateDoc(inviteRef, {
        status: 'pending',
        role: params.role,
        tripTitle,
        tripDestination,
        tripDates,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(inviteRef, {
        tripId: params.trip.id,
        tripTitle,
        tripDestination,
        tripDates,
        inviterUid: params.inviter.uid,
        inviterName,
        inviterEmail,
        inviteeUid: friendUid,
        inviteeEmail: clampStr(normalizedEmail, 120),
        inviteeName: friendName,
        role: params.role,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tripInvitations/${inviteId}`);
  }

  return {
    ok: true,
    message: `Invitation sent to ${friendName} (${normalizedEmail}) as ${params.role === 'editor' ? 'Editor' : 'Viewer'}.`,
  };
}

export async function acceptTripInvitation(
  invite: TripInvitation,
  user: { uid: string; name: string; email: string }
): Promise<void> {
  const tripRef = doc(db, 'trips', invite.tripId);
  const inviteRef = doc(db, 'tripInvitations', invite.id);

  let tripSnap;
  try {
    tripSnap = await getDoc(tripRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `trips/${invite.tripId}`);
  }

  if (!tripSnap.exists()) {
    throw new Error('This trip is no longer available.');
  }

  const data = tripSnap.data();
  const prevMemberUids = Array.isArray(data.memberUids) ? (data.memberUids as string[]) : [];
  const prevRoles =
    data.roles && typeof data.roles === 'object'
      ? ({ ...(data.roles as Record<string, CollaboratorRole>) })
      : {};
  const prevCollabs = Array.isArray(data.collaborators)
    ? ([...(data.collaborators as TripCollaborator[])])
    : [];

  if (prevMemberUids.includes(user.uid)) {
    throw new Error('You are already a collaborator on this trip.');
  }

  const nextMemberUids = [...prevMemberUids, user.uid];
  const nextRoles: Record<string, CollaboratorRole> = {
    ...prevRoles,
    [user.uid]: invite.role,
  };
  const nextCollabs: TripCollaborator[] = [
    ...prevCollabs,
    {
      uid: user.uid,
      name: clampStr(user.name, 80, 'Friend'),
      email: clampStr(user.email.toLowerCase(), 120),
      role: invite.role,
      addedAt: new Date().toISOString().slice(0, 10),
    },
  ];

  const batch = writeBatch(db);
  batch.update(tripRef, {
    memberUids: nextMemberUids,
    roles: nextRoles,
    collaborators: nextCollabs,
    lastEditedBy: {
      uid: user.uid,
      name: clampStr(user.name, 80, 'Friend'),
      role: invite.role,
      summary: `Joined trip as ${invite.role}`,
    },
    lastEditedAt: serverTimestamp(),
  });
  batch.update(inviteRef, {
    status: 'accepted',
    respondedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `trips/${invite.tripId}`);
  }
}

export async function rejectTripInvitation(inviteId: string): Promise<void> {
  const path = `tripInvitations/${inviteId}`;
  try {
    await updateDoc(doc(db, 'tripInvitations', inviteId), {
      status: 'rejected',
      respondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function revokeTripInvitation(inviteId: string): Promise<void> {
  const path = `tripInvitations/${inviteId}`;
  try {
    await updateDoc(doc(db, 'tripInvitations', inviteId), {
      status: 'revoked',
      respondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCollaboratorRole(
  trip: SavedTrip,
  targetUid: string,
  newRole: 'editor' | 'viewer',
  owner: { uid: string; name: string }
): Promise<void> {
  const nextRoles: Record<string, CollaboratorRole> = {
    ...(trip.roles || { [trip.ownerId || owner.uid]: 'owner' }),
    [targetUid]: newRole,
  };
  const nextCollabs = (trip.collaborators || []).map((c) =>
    c.uid === targetUid ? { ...c, role: newRole } : c
  );
  const targetName = nextCollabs.find((c) => c.uid === targetUid)?.name || 'collaborator';

  await updateTripContentInFirestore(
    trip.id,
    {
      roles: nextRoles,
      collaborators: nextCollabs,
    },
    { uid: owner.uid, name: owner.name, role: 'owner' },
    `Changed ${targetName}'s permission to ${newRole}`
  );
}

export async function removeCollaboratorFromTrip(
  trip: SavedTrip,
  targetUid: string,
  owner: { uid: string; name: string }
): Promise<void> {
  const nextMemberUids = (trip.memberUids || []).filter((id) => id !== targetUid);
  const nextRoles = { ...(trip.roles || {}) };
  delete nextRoles[targetUid];
  const removed = (trip.collaborators || []).find((c) => c.uid === targetUid);
  const nextCollabs = (trip.collaborators || []).filter((c) => c.uid !== targetUid);

  await updateTripContentInFirestore(
    trip.id,
    {
      memberUids: nextMemberUids,
      roles: nextRoles,
      collaborators: nextCollabs,
    },
    { uid: owner.uid, name: owner.name, role: 'owner' },
    `Removed ${removed?.name || 'collaborator'} from trip`
  );
}

export async function leaveCollaborativeTrip(
  trip: SavedTrip,
  user: { uid: string; name: string }
): Promise<void> {
  const nextMemberUids = (trip.memberUids || []).filter((id) => id !== user.uid);
  const nextRoles = { ...(trip.roles || {}) };
  const myRole = nextRoles[user.uid] || 'viewer';
  delete nextRoles[user.uid];
  const nextCollabs = (trip.collaborators || []).filter((c) => c.uid !== user.uid);

  await updateTripContentInFirestore(
    trip.id,
    {
      memberUids: nextMemberUids,
      roles: nextRoles,
      collaborators: nextCollabs,
    },
    { uid: user.uid, name: user.name, role: myRole },
    `${user.name} left the trip`
  );
}
