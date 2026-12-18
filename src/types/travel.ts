export type NavPage =
  | 'home'
  | 'plan'
  | 'hotels'
  | 'transport'
  | 'trips'
  | 'explore'
  | 'photo-assistant'
  | 'groups'
  | 'profile';

export type TransportMode =
  | 'Flight'
  | 'High-Speed Train'
  | 'Road Trip'
  | 'Bus & Coach'
  | 'Mixed Transit';

export type DepartureWindow =
  | 'Early Morning (05:00 – 08:30)'
  | 'Mid-Morning (08:30 – 12:00)'
  | 'Afternoon (12:00 – 17:00)'
  | 'Evening / Overnight (17:00 – 23:00)';

export type TravelPace = 'Relaxed' | 'Balanced' | 'Packed';

export interface TripPlanRequest {
  startingLocation: string;
  destination: string;
  durationDays: number;
  startDate: string;
  returnDate?: string;
  departureTime: string;
  transportation: TransportMode;
  budget: number;
  budgetPerPerson?: number;
  travelers: number;
  rooms?: number;
  pace: TravelPace;
  interests: string[];
}

export type TravelPlanRequest = TripPlanRequest;

export interface SampleLocation {
  id: string;
  city: string;
  regionLabel: string;
  fullName: string;
  lat: number;
  lng: number;
  minNightlyHotelRate: number;
  dailyExtrasPerPerson: number;
  fareScale: number;
}

export interface PlannerDraftState {
  step: number;
  startingLocation: string;
  destination: string;
  startDate: string;
  returnDate: string;
  durationDays: number;
  durationInputMode: 'days' | 'returnDate';
  departureTime: string;
  travelers: number;
  rooms: number;
  transportation: TransportMode;
  budgetPerPerson: number;
  selectedHotelTierId: string;
  selectedTransportTierId: string;
  selectedHotelId?: string | null;
  selectedHotelName?: string | null;
  selectedHotelNightlyRate?: number | null;
  selectedHotelRoomType?: string | null;
  selectedTransportOptionId?: string | null;
  selectedTransportLabel?: string | null;
  selectedTransportFarePerPerson?: number | null;
  selectedTransportSchedule?: string | null;
  preferences: string[];
}

export interface HotelTierOption {
  id: 'budget' | 'comfort' | 'boutique' | 'luxury';
  label: string;
  description: string;
  nightlyRate: number;
  hotelCostPerPerson: number;
  hotelCostTotal: number;
  unlocked: boolean;
}

export interface SampleHotelOption {
  id: string;
  tierId: 'budget' | 'comfort' | 'boutique' | 'luxury';
  name: string;
  location: string;
  pricePerNight: number;
  rating: number;
  reviewCount: number;
  roomType: string;
  image: string;
  summary: string;
  hotelCostPerPerson: number;
  hotelCostTotal: number;
  withinBudget: boolean;
}

export interface TransportTierOption {
  id: 'saver' | 'standard' | 'express' | 'premium';
  mode: TransportMode;
  label: string;
  description: string;
  returnFarePerPerson: number;
  transportCostTotal: number;
  unlocked: boolean;
}

export interface SampleTransportOption {
  id: string;
  tierId: 'saver' | 'standard' | 'express' | 'premium';
  mode: TransportMode;
  transportType: 'Train' | 'Bus' | 'Car' | 'Flight';
  carrierLabel: string;
  departureLocation: string;
  arrivalLocation: string;
  departureTime: string;
  arrivalTime: string;
  durationLabel: string;
  estimatedFarePerPerson: number;
  estimatedFareTotal: number;
  withinBudget: boolean;
}

export interface AffordableAlternative {
  id: string;
  title: string;
  description: string;
  newMinimumPerPerson: number;
  actionLabel: string;
  patch: Partial<PlannerDraftState>;
}

export interface BudgetCalculationSummary {
  distanceKm: number;
  isEstimatedCustomRoute: boolean;
  numberOfNights: number;
  numberOfRooms: number;
  travelers: number;
  minNightlyHotelRate: number;
  minReturnTransportPerPerson: number;
  minHotelCostPerPerson: number;
  minimumBudgetPerPerson: number;
  selectedTransportCostPerPerson: number;
  transportationCostTotal: number;
  selectedHotelNightlyRate: number;
  hotelCostPerPerson: number;
  hotelCostTotal: number;
  additionalExpensesPerPerson: number;
  additionalExpensesTotal: number;
  totalEstimatedTripCost: number;
  totalUserBudget: number;
  remainingBudget: number;
  remainingBudgetPerPerson: number;
  isBelowMinimum: boolean;
  shortfallPerPerson: number;
  modeMinimumFares: Record<TransportMode, number>;
  hotelChoices: HotelTierOption[];
  transportChoices: TransportTierOption[];
  selectedHotelChoice: HotelTierOption;
  selectedTransportChoice: TransportTierOption;
  selectedHotelLabelDisplay: string;
  selectedTransportLabelDisplay: string;
  alternatives: AffordableAlternative[];
}

export interface BudgetAllocation {
  transport: number;
  accommodation: number;
  food: number;
  activities: number;
  buffer: number;
}

export interface ItinerarySlot {
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
  timeRange: string;
  title: string;
  description: string;
  location: string;
  estimatedCost: number;
  transitTip: string;
}

export interface ItineraryDay {
  dayNumber: number;
  theme: string;
  dailyEstimatedSpend: number;
  estimatedTimeRequired?: string;
  routeDistanceNote?: string;
  placesToExplore?: string[];
  visitingSequence?: string[];
  photographySpots?: string[];
  photographyPoseIdeas?: string[];
  slots: ItinerarySlot[];
}

export interface RecommendedStay {
  name: string;
  neighborhood: string;
  style: string;
  pricePerNight: number;
  whyItFits: string;
}

export interface TransportSegment {
  direction: 'Outbound' | 'Return' | 'Local';
  mode: string;
  routeSummary: string;
  timingNote: string;
  estimatedCost: number;
}

export interface TravelPlanResult {
  title: string;
  destination: string;
  startingLocation: string;
  durationDays: number;
  startDate: string;
  departureTime: string;
  transportation: TransportMode;
  travelers: number;
  totalBudget: number;
  estimatedTotalCost: number;
  budgetVerdict: 'Comfortable Fit' | 'Smart Balance' | 'Tight Fit';
  summary: string;
  bestTimeNote: string;
  assistantMessage?: string;
  verifiedDistanceKm?: number;
  budgetBreakdown: BudgetAllocation;
  transportPlan: TransportSegment[];
  recommendedStays: RecommendedStay[];
  days: ItineraryDay[];
  packingTips: string[];
  moneySavingTips: string[];
  savedPoses?: SavedPhotographyPose[];
}

export type CollaboratorRole = 'owner' | 'editor' | 'viewer';

export interface TripCollaborator {
  uid: string;
  name: string;
  email: string;
  role: CollaboratorRole;
  addedAt: string;
}

export interface TripEditAttribution {
  uid: string;
  name: string;
  role: CollaboratorRole;
  summary: string;
}

export interface TripSharedExpense {
  id: string;
  item: string;
  totalCost: number;
  paidBy: string;
}

export interface TripInvitation {
  id: string;
  tripId: string;
  tripTitle: string;
  tripDestination: string;
  tripDates: string;
  inviterUid: string;
  inviterName: string;
  inviterEmail: string;
  inviteeUid: string;
  inviteeEmail: string;
  inviteeName: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedTrip extends TravelPlanResult {
  id: string;
  status: 'Upcoming' | 'Draft' | 'Completed';
  image: string;
  createdAt: string;
  checklist: { id: string; label: string; done: boolean }[];
  ownerId?: string;
  memberUids?: string[];
  roles?: Record<string, CollaboratorRole>;
  collaborators?: TripCollaborator[];
  selectedHotelName?: string | null;
  selectedHotelNightlyRate?: number | null;
  selectedHotelRoomType?: string | null;
  selectedTransportLabel?: string | null;
  selectedTransportFarePerPerson?: number | null;
  sharedExpenses?: TripSharedExpense[];
  sharedStops?: GroupItineraryStop[];
  lastEditedBy?: TripEditAttribution;
  lastEditedAtLabel?: string;
}

export interface DestinationItem {
  id: string;
  name: string;
  country: string;
  region: 'Europe' | 'Asia' | 'Americas' | 'Oceania';
  tagline: string;
  description: string;
  image: string;
  avgDailyBudget: number;
  recommendedDays: number;
  bestSeason: string;
  topTransport: TransportMode;
  highlights: string[];
}

export interface ExperienceItem {
  id: string;
  title: string;
  location: string;
  region: 'Europe' | 'Asia' | 'Americas' | 'Oceania';
  duration: string;
  pricePerPerson: number;
  groupSize: string;
  category: string;
  description: string;
  image: string;
  included: string[];
}

export interface GroupMember {
  id: string;
  name: string;
  initials: string;
  role: 'Organizer' | 'Co-Traveler';
  locationSharingEnabled: boolean;
  lastCheckIn: string;
  lastUpdated: string;
  mapX: number;
  mapY: number;
  lat: number;
  lng: number;
}

export interface GroupItineraryStop {
  id: string;
  dayNumber: number;
  timeRange: string;
  title: string;
  location: string;
  addedBy: string;
}

export interface GroupPhoto {
  id: string;
  imageUrl: string;
  caption: string;
  uploadedBy: string;
  dayLabel: string;
  uploadedAt: string;
  isSimulatedSample?: boolean;
}

export interface TravelGroup {
  id: string;
  inviteCode: string;
  name: string;
  destination: string;
  startingCity: string;
  dates: string;
  durationDays: number;
  budgetPerPerson: number;
  transportation: TransportMode;
  spotsTotal: number;
  spotsFilled: number;
  organizer: string;
  organizerInitials: string;
  vibe: string;
  description: string;
  image: string;
  joined: boolean;
  isUserLocationShared: boolean;
  members: GroupMember[];
  sharedItinerary: GroupItineraryStop[];
  photos: GroupPhoto[];
  sharedExpenses: { id: string; item: string; totalCost: number; paidBy: string }[];
}

export interface UserProfile {
  name: string;
  handle: string;
  homeCity: string;
  preferredCurrency: string;
  defaultTransport: TransportMode;
  defaultPace: TravelPace;
  bio: string;
  countriesVisited: number;
  savedDestinationIds: string[];
}

export type PhotoPoseCategory =
  | 'Solo Travel'
  | 'Friends Group'
  | 'Natural Candid'
  | 'Creative Scenic';

export interface PhotographySpotRecommendation {
  name: string;
  bestTime: string;
  angleTip: string;
  whyItWorks: string;
  referenceImage?: string | null;
  referenceCaption?: string | null;
}

export interface PhotographyPoseSuggestion {
  id: string;
  category: PhotoPoseCategory;
  title: string;
  poseInstruction: string;
  cameraAngle: string;
  lightingTip: string;
  spotName: string;
  framingNote: string;
  referenceImage?: string | null;
  referenceCaption?: string | null;
}

export interface PhotographyGuideResult {
  location: string;
  summary: string;
  spots: PhotographySpotRecommendation[];
  poses: PhotographyPoseSuggestion[];
}

export interface SavedPhotographyPose {
  id: string;
  location: string;
  category: PhotoPoseCategory;
  title: string;
  poseInstruction: string;
  cameraAngle: string;
  spotName: string;
  lightingTip: string;
  framingNote: string;
  referenceImage?: string | null;
  savedAt: string;
}
