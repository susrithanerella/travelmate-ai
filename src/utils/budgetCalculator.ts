import type {
  AffordableAlternative,
  BudgetCalculationSummary,
  HotelTierOption,
  PlannerDraftState,
  SampleHotelOption,
  SampleLocation,
  SampleTransportOption,
  TransportMode,
  TransportTierOption,
} from '../types/travel';
import { IMAGES, SAMPLE_LOCATIONS } from '../data/sampleTravelData';
import { formatINR } from './currency';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function deterministicHash(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 10000;
  }
  return Math.abs(hash);
}

function resolveLocation(
  input: string,
  fallbackId = 'loc-lisbon'
): { location: SampleLocation; isCustom: boolean } {
  const q = input.trim().toLowerCase();
  if (!q) {
    const fallbackLoc =
      SAMPLE_LOCATIONS.find((loc) => loc.id === fallbackId) || SAMPLE_LOCATIONS[0];
    return {
      location: fallbackLoc,
      isCustom: false,
    };
  }

  const exact = SAMPLE_LOCATIONS.find(
    (loc) =>
      loc.fullName.toLowerCase() === q ||
      loc.city.toLowerCase() === q ||
      q.includes(loc.city.toLowerCase()) ||
      loc.fullName.toLowerCase().includes(q)
  );

  if (exact) {
    return { location: exact, isCustom: false };
  }

  const h = deterministicHash(q);
  const pseudoLat = ((h % 110) - 45);
  const pseudoLng = (((h * 7) % 240) - 100);
  const hotelRate = 3800 + (h % 65) * 100;
  const extras = 1600 + (h % 24) * 100;

  return {
    location: {
      id: `custom-${h}`,
      city: input.trim(),
      regionLabel: 'Custom Destination',
      fullName: input.trim(),
      lat: pseudoLat,
      lng: pseudoLng,
      minNightlyHotelRate: hotelRate,
      dailyExtrasPerPerson: extras,
      fareScale: 0.72 + ((h % 35) / 100),
    },
    isCustom: true,
  };
}

function computeModeReturnFarePerPerson(
  distanceKm: number,
  mode: TransportMode,
  fareScale: number,
  travelers: number
): number {
  const d = Math.max(distanceKm, 120);
  const scale = Math.max(fareScale, 0.4);

  switch (mode) {
    case 'Bus & Coach': {
      const raw = (900 + d * 3.8) * scale;
      return Math.max(Math.round(raw / 50) * 50, 900);
    }
    case 'High-Speed Train': {
      const raw = (1200 + d * 5.2) * scale;
      return Math.max(Math.round(raw / 50) * 50, 1200);
    }
    case 'Road Trip': {
      // Fuel + tolls split across travelers in the vehicle (INR)
      const vehicleRoundTripCost = (1500 + d * 11) * scale;
      const perPerson = vehicleRoundTripCost / Math.max(Math.min(travelers, 4), 1);
      return Math.max(Math.round(perPerson / 50) * 50, 1200);
    }
    case 'Flight': {
      const baseAirportFee = 4200 * scale;
      const airSegment = d < 700 ? d * 9.5 : d < 2500 ? d * 7.2 : 16500 + d * 4.5;
      return Math.max(Math.round(((baseAirportFee + airSegment) * scale) / 50) * 50, 4500);
    }
    case 'Mixed Transit':
    default: {
      const raw = (1600 + d * 6.0) * scale;
      return Math.max(Math.round(raw / 50) * 50, 1600);
    }
  }
}

export function calculateDynamicTripBudget(
  draft: PlannerDraftState
): BudgetCalculationSummary {
  const travelers = Math.max(draft.travelers || 1, 1);
  const numberOfNights = Math.max(draft.durationDays || 1, 1);
  const numberOfRooms = Math.max(draft.rooms || Math.ceil(travelers / 2), 1);

  const originResolved = resolveLocation(draft.startingLocation, 'loc-guntur');
  const destResolved = resolveLocation(draft.destination, 'loc-kerala');

  let distanceKm = haversineKm(
    originResolved.location.lat,
    originResolved.location.lng,
    destResolved.location.lat,
    destResolved.location.lng
  );
  if (distanceKm < 90) {
    distanceKm = 240; // Minimum regional intercity baseline
  }

  const combinedFareScale =
    (originResolved.location.fareScale + destResolved.location.fareScale) / 2;

  const modes: TransportMode[] = [
    'High-Speed Train',
    'Bus & Coach',
    'Road Trip',
    'Flight',
    'Mixed Transit',
  ];

  const modeMinimumFares = modes.reduce((acc, m) => {
    acc[m] = computeModeReturnFarePerPerson(
      distanceKm,
      m,
      combinedFareScale,
      travelers
    );
    return acc;
  }, {} as Record<TransportMode, number>);

  const minReturnTransportPerPerson =
    modeMinimumFares[draft.transportation] ?? modeMinimumFares['Flight'];

  const minNightlyHotelRate = destResolved.location.minNightlyHotelRate;

  // Exact formula: Nightly Hotel Rate * Number of Nights * Number of Rooms / Number of Travellers
  const minHotelCostPerPerson = Math.round(
    (minNightlyHotelRate * numberOfNights * numberOfRooms) / travelers
  );

  // Exact formula: Return Transportation Cost Per Person + Hotel Cost Per Person
  const minimumBudgetPerPerson =
    minReturnTransportPerPerson + minHotelCostPerPerson;

  const userBudgetPerPerson = Math.max(draft.budgetPerPerson || 0, 0);

  // Transport Tier Choices (dynamically unlocked as user increases budget)
  const transportTierDefs: {
    id: TransportTierOption['id'];
    label: string;
    description: string;
    multiplier: number;
  }[] = [
    {
      id: 'saver',
      label: 'Economy Saver',
      description: 'Base return fare on off-peak departure slots.',
      multiplier: 1.0,
    },
    {
      id: 'standard',
      label: 'Standard Direct',
      description: 'Direct return routing with reserved seating included.',
      multiplier: 1.25,
    },
    {
      id: 'express',
      label: 'Express Comfort',
      description: 'Extra legroom, flexible timing & priority boarding.',
      multiplier: 1.55,
    },
    {
      id: 'premium',
      label: 'Premium Flexible',
      description: 'First-class / business cabin with free schedule changes.',
      multiplier: 2.1,
    },
  ];

  const transportChoices: TransportTierOption[] = transportTierDefs.map((tier) => {
    const farePerPerson = Math.round(minReturnTransportPerPerson * tier.multiplier);
    return {
      id: tier.id,
      mode: draft.transportation,
      label: tier.label,
      description: tier.description,
      returnFarePerPerson: farePerPerson,
      transportCostTotal: farePerPerson * travelers,
      unlocked: userBudgetPerPerson >= farePerPerson + minHotelCostPerPerson,
    };
  });

  // Pick selected transport choice if unlocked, else highest unlocked or saver
  const requestedTransport = transportChoices.find(
    (t) => t.id === draft.selectedTransportTierId
  );
  const selectedTransportChoice =
    requestedTransport && requestedTransport.unlocked
      ? requestedTransport
      : [...transportChoices].reverse().find((t) => t.unlocked) ||
        transportChoices[0];

  // Hotel Tier Choices (dynamically unlocked as user increases budget)
  const hotelTierDefs: {
    id: HotelTierOption['id'];
    label: string;
    description: string;
    multiplier: number;
  }[] = [
    {
      id: 'budget',
      label: 'Smart Budget Stay',
      description: 'Clean guesthouses, hostels & central transit inns.',
      multiplier: 1.0,
    },
    {
      id: 'comfort',
      label: '3-Star Comfort Hotel',
      description: 'Private rooms, Wi-Fi & breakfast near main hubs.',
      multiplier: 1.45,
    },
    {
      id: 'boutique',
      label: '4-Star Boutique Stay',
      description: 'Curated neighborhood stays with terrace or spa access.',
      multiplier: 2.05,
    },
    {
      id: 'luxury',
      label: 'Luxury Resort / Heritage',
      description: 'Premier waterfront or heritage properties with concierge.',
      multiplier: 3.0,
    },
  ];

  const hotelChoices: HotelTierOption[] = hotelTierDefs.map((tier) => {
    const nightlyRate = Math.round(minNightlyHotelRate * tier.multiplier);
    const hotelCostTotal = nightlyRate * numberOfNights * numberOfRooms;
    const hotelCostPerPerson = Math.round(hotelCostTotal / travelers);
    return {
      id: tier.id,
      label: tier.label,
      description: tier.description,
      nightlyRate,
      hotelCostPerPerson,
      hotelCostTotal,
      unlocked:
        userBudgetPerPerson >=
        selectedTransportChoice.returnFarePerPerson + hotelCostPerPerson,
    };
  });

  const requestedHotel = hotelChoices.find(
    (h) => h.id === draft.selectedHotelTierId
  );
  const selectedHotelChoice =
    requestedHotel && requestedHotel.unlocked
      ? requestedHotel
      : [...hotelChoices].reverse().find((h) => h.unlocked) || hotelChoices[0];

  // Specific hotel / transport option overrides from the Hotel Selection & Transport Selection pages
  const activeTransportFarePerPerson =
    draft.selectedTransportOptionId &&
    typeof draft.selectedTransportFarePerPerson === 'number' &&
    draft.selectedTransportFarePerPerson > 0
      ? draft.selectedTransportFarePerPerson
      : selectedTransportChoice.returnFarePerPerson;

  const activeHotelNightlyRate =
    draft.selectedHotelId &&
    typeof draft.selectedHotelNightlyRate === 'number' &&
    draft.selectedHotelNightlyRate > 0
      ? draft.selectedHotelNightlyRate
      : selectedHotelChoice.nightlyRate;

  const selectedHotelCostTotal =
    activeHotelNightlyRate * numberOfNights * numberOfRooms;
  const selectedHotelCostPerPerson = Math.round(
    selectedHotelCostTotal / travelers
  );

  const selectedTransportCostTotal = activeTransportFarePerPerson * travelers;

  // Additional estimated expenses (food, local transit, sightseeing based on destination & preferences)
  const prefWeight =
    1 +
    (draft.preferences.includes('Shopping') ? 0.18 : 0) +
    (draft.preferences.includes('Adventure') ? 0.14 : 0) +
    (draft.preferences.includes('Food and culture') ? 0.12 : 0) +
    (draft.preferences.includes('Sightseeing') ? 0.08 : 0);

  const additionalExpensesPerPerson = Math.round(
    destResolved.location.dailyExtrasPerPerson * prefWeight * numberOfNights
  );
  const additionalExpensesTotal = additionalExpensesPerPerson * travelers;

  const transportationCostTotal = selectedTransportCostTotal;
  const hotelCostTotal = selectedHotelCostTotal;
  const totalEstimatedTripCost =
    transportationCostTotal + hotelCostTotal + additionalExpensesTotal;

  const totalUserBudget = userBudgetPerPerson * travelers;
  const remainingBudget = totalUserBudget - totalEstimatedTripCost;
  const remainingBudgetPerPerson =
    userBudgetPerPerson - Math.round(totalEstimatedTripCost / travelers);

  const isBelowMinimum = userBudgetPerPerson < minimumBudgetPerPerson;
  const shortfallPerPerson = Math.max(
    minimumBudgetPerPerson - userBudgetPerPerson,
    0
  );

  // Build dynamic affordable alternatives if budget is below minimum
  const alternatives: AffordableAlternative[] = [];
  if (isBelowMinimum) {
    // 1. Cheapest transport alternative on the same route
    const sortedModes = [...modes].sort(
      (a, b) => modeMinimumFares[a] - modeMinimumFares[b]
    );
    const cheapestMode = sortedModes[0];
    if (cheapestMode && cheapestMode !== draft.transportation) {
      const altMin = modeMinimumFares[cheapestMode] + minHotelCostPerPerson;
      if (altMin < minimumBudgetPerPerson) {
        alternatives.push({
          id: 'alt-transport',
          title: `Switch transport to ${cheapestMode}`,
          description: `Lowers return fare to ${formatINR(modeMinimumFares[cheapestMode])}/person, bringing minimum budget down to ${formatINR(altMin)}/person.`,
          newMinimumPerPerson: altMin,
          actionLabel: `Use ${cheapestMode}`,
          patch: {
            transportation: cheapestMode,
            selectedTransportTierId: 'saver',
          },
        });
      }
    }

    // 2. Shorten trip duration by 1-2 nights
    if (numberOfNights > 2) {
      const maxAffordableNights = Math.max(
        1,
        Math.floor(
          ((userBudgetPerPerson - minReturnTransportPerPerson) * travelers) /
            Math.max(minNightlyHotelRate * numberOfRooms, 1)
        )
      );
      const suggestedNights = Math.min(numberOfNights - 1, Math.max(maxAffordableNights, 2));
      const newHotelPerPerson = Math.round(
        (minNightlyHotelRate * suggestedNights * numberOfRooms) / travelers
      );
      const altMin = minReturnTransportPerPerson + newHotelPerPerson;
      const startObj = new Date(`${draft.startDate}T00:00:00`);
      startObj.setDate(startObj.getDate() + suggestedNights);

      alternatives.push({
        id: 'alt-duration',
        title: `Shorten stay to ${suggestedNights} night${suggestedNights > 1 ? 's' : ''}`,
        description: `Reduces hotel cost per person to ${formatINR(newHotelPerPerson)}, making minimum budget ${formatINR(altMin)}/person.`,
        newMinimumPerPerson: altMin,
        actionLabel: `Set ${suggestedNights} Nights`,
        patch: {
          durationDays: suggestedNights,
          returnDate: !Number.isNaN(startObj.getTime())
            ? startObj.toISOString().slice(0, 10)
            : draft.returnDate,
        },
      });
    }

    // 3. Nearby affordable destination alternative
    const affordableDest = SAMPLE_LOCATIONS.filter(
      (loc) => loc.id !== destResolved.location.id && loc.id !== originResolved.location.id
    )
      .map((loc) => {
        const dKm = Math.max(
          haversineKm(
            originResolved.location.lat,
            originResolved.location.lng,
            loc.lat,
            loc.lng
          ),
          140
        );
        const fScale = (originResolved.location.fareScale + loc.fareScale) / 2;
        const bestFare = Math.min(
          computeModeReturnFarePerPerson(dKm, 'Bus & Coach', fScale, travelers),
          computeModeReturnFarePerPerson(dKm, 'High-Speed Train', fScale, travelers)
        );
        const hCost = Math.round(
          (loc.minNightlyHotelRate * numberOfNights * numberOfRooms) / travelers
        );
        return {
          loc,
          minCost: bestFare + hCost,
          mode: 'High-Speed Train' as TransportMode,
        };
      })
      .sort((a, b) => a.minCost - b.minCost)
      .find((item) => item.minCost < minimumBudgetPerPerson);

    if (affordableDest) {
      alternatives.push({
        id: 'alt-destination',
        title: `Consider ${affordableDest.loc.fullName}`,
        description: `Estimated minimum of ${formatINR(affordableDest.minCost)}/person for ${numberOfNights} nights via ${affordableDest.mode}.`,
        newMinimumPerPerson: affordableDest.minCost,
        actionLabel: `Switch to ${affordableDest.loc.city}`,
        patch: {
          destination: affordableDest.loc.fullName,
          transportation: affordableDest.mode,
          selectedHotelTierId: 'budget',
          selectedTransportTierId: 'saver',
        },
      });
    }
  }

  return {
    distanceKm,
    isEstimatedCustomRoute: originResolved.isCustom || destResolved.isCustom,
    numberOfNights,
    numberOfRooms,
    travelers,
    minNightlyHotelRate,
    minReturnTransportPerPerson,
    minHotelCostPerPerson,
    minimumBudgetPerPerson,
    selectedTransportCostPerPerson: activeTransportFarePerPerson,
    transportationCostTotal,
    selectedHotelNightlyRate: activeHotelNightlyRate,
    hotelCostPerPerson: selectedHotelCostPerPerson,
    hotelCostTotal,
    additionalExpensesPerPerson,
    additionalExpensesTotal,
    totalEstimatedTripCost,
    totalUserBudget,
    remainingBudget,
    remainingBudgetPerPerson,
    isBelowMinimum,
    shortfallPerPerson,
    modeMinimumFares,
    hotelChoices,
    transportChoices,
    selectedHotelChoice,
    selectedTransportChoice,
    selectedHotelLabelDisplay:
      draft.selectedHotelId && draft.selectedHotelName
        ? draft.selectedHotelName
        : selectedHotelChoice.label,
    selectedTransportLabelDisplay:
      draft.selectedTransportOptionId && draft.selectedTransportLabel
        ? draft.selectedTransportLabel
        : `${draft.transportation} (${selectedTransportChoice.label})`,
    alternatives,
  };
}

function formatDurationMinutes(totalMinutes: number): string {
  const mins = Math.max(Math.round(totalMinutes), 45);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function addMinutesToClock(startHour: number, startMin: number, addMins: number): string {
  const total = (startHour * 60 + startMin + Math.round(addMins)) % (24 * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  const suffix = hh * 60 + mm < startHour * 60 + startMin ? ' (+1d)' : '';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${suffix}`;
}

export function buildSampleHotelsForTrip(
  draft: PlannerDraftState
): SampleHotelOption[] {
  const summary = calculateDynamicTripBudget(draft);
  const destText = draft.destination.trim() || 'Kerala, India';
  const destResolved = resolveLocation(destText, 'loc-kerala');
  const cityLabel = destResolved.location.city;
  const baseRate = destResolved.location.minNightlyHotelRate;
  const userBudgetPerPerson = Math.max(draft.budgetPerPerson || 0, 0);

  // Use baseline transport cost when filtering hotel affordability
  const activeTransportPerPerson = summary.selectedTransportCostPerPerson;

  const templates: {
    id: string;
    tierId: SampleHotelOption['tierId'];
    namePrefix: string;
    neighborhood: string;
    multiplier: number;
    rating: number;
    reviewCount: number;
    roomType: string;
    image: string;
    summary: string;
  }[] = [
    {
      id: 'hotel-budget-harbor',
      tierId: 'budget',
      namePrefix: 'Sunlit Travelers Guesthouse',
      neighborhood: `Central Transit Quarter · ${cityLabel}`,
      multiplier: 1.0,
      rating: 4.3,
      reviewCount: 214,
      roomType: 'Standard Twin Private Room',
      image: IMAGES.hotelBudgetGuesthouse,
      summary: 'Clean, bright guesthouse steps from transit hubs with shared kitchen and lockers.',
    },
    {
      id: 'hotel-budget-garden',
      tierId: 'budget',
      namePrefix: 'Loom & Timber Courtyard Inn',
      neighborhood: `Old Town Lane · ${cityLabel}`,
      multiplier: 1.15,
      rating: 4.5,
      reviewCount: 186,
      roomType: 'Compact Queen Courtyard Room',
      image: IMAGES.hotelHeritageCourtyard,
      summary: 'Locally run heritage-style inn with shaded veranda and morning tea service.',
    },
    {
      id: 'hotel-comfort-central',
      tierId: 'comfort',
      namePrefix: 'Horizon Urban Hotel',
      neighborhood: `Downtown Promenade · ${cityLabel}`,
      multiplier: 1.45,
      rating: 4.6,
      reviewCount: 412,
      roomType: 'Superior City-View Queen',
      image: IMAGES.hotelComfortCity,
      summary: 'Quiet contemporary rooms with high-speed Wi-Fi, workspace desk, and breakfast option.',
    },
    {
      id: 'hotel-comfort-park',
      tierId: 'comfort',
      namePrefix: 'Verde & Stone Suites',
      neighborhood: `Botanical District · ${cityLabel}`,
      multiplier: 1.65,
      rating: 4.7,
      reviewCount: 298,
      roomType: 'Deluxe King Studio',
      image: IMAGES.hotelHeritageCourtyard,
      summary: 'Airy veranda suites tucked near leafy neighborhood parks and local cafes.',
    },
    {
      id: 'hotel-boutique-terrace',
      tierId: 'boutique',
      namePrefix: 'Casa Arches Terrace Hotel',
      neighborhood: `Historic Hilltop · ${cityLabel}`,
      multiplier: 2.05,
      rating: 4.8,
      reviewCount: 340,
      roomType: 'Private Terrace Balcony Suite',
      image: IMAGES.hotelBoutiqueTerrace,
      summary: 'Boutique limestone residence featuring private arched balconies and sunset views.',
    },
    {
      id: 'hotel-luxury-colonnade',
      tierId: 'luxury',
      namePrefix: 'Grand Colonnade Resort',
      neighborhood: `Waterfront Reserve · ${cityLabel}`,
      multiplier: 2.9,
      rating: 4.9,
      reviewCount: 518,
      roomType: 'Premier Poolside Pavilion',
      image: IMAGES.hotelLuxuryResort,
      summary: 'Serene reflection-pool resort with shaded colonnade lounges and concierge planning.',
    },
  ];

  return templates.map((tpl) => {
    const pricePerNight = Math.round(baseRate * tpl.multiplier);
    const hotelCostTotal =
      pricePerNight * summary.numberOfNights * summary.numberOfRooms;
    const hotelCostPerPerson = Math.round(hotelCostTotal / summary.travelers);
    const withinBudget =
      hotelCostPerPerson + activeTransportPerPerson <= userBudgetPerPerson;

    return {
      id: tpl.id,
      tierId: tpl.tierId,
      name: `${cityLabel} ${tpl.namePrefix}`,
      location: tpl.neighborhood,
      pricePerNight,
      rating: tpl.rating,
      reviewCount: tpl.reviewCount,
      roomType: tpl.roomType,
      image: tpl.image,
      summary: tpl.summary,
      hotelCostPerPerson,
      hotelCostTotal,
      withinBudget,
    };
  });
}

export function buildSampleTransportForTrip(
  draft: PlannerDraftState
): SampleTransportOption[] {
  const summary = calculateDynamicTripBudget(draft);
  const originText = draft.startingLocation.trim() || 'Guntur, India';
  const destText = draft.destination.trim() || 'Kerala, India';
  const originCity = resolveLocation(originText, 'loc-guntur').location.city;
  const destCity = resolveLocation(destText, 'loc-kerala').location.city;
  const d = summary.distanceKm;
  const userBudgetPerPerson = Math.max(draft.budgetPerPerson || 0, 0);
  const activeHotelPerPerson = summary.hotelCostPerPerson;

  const baseHour = draft.departureTime.includes('Early Morning')
    ? 6
    : draft.departureTime.includes('Mid-Morning')
    ? 9
    : draft.departureTime.includes('Afternoon')
    ? 14
    : 19;

  const templates: {
    id: string;
    tierId: SampleTransportOption['tierId'];
    mode: TransportMode;
    transportType: SampleTransportOption['transportType'];
    carrierLabel: string;
    depHub: string;
    arrHub: string;
    depHourOffset: number;
    depMin: number;
    durationMinutes: number;
    fareMultiplier: number;
  }[] = [
    {
      id: 'transport-bus-saver',
      tierId: 'saver',
      mode: 'Bus & Coach',
      transportType: 'Bus',
      carrierLabel: 'Intercity Express Coach (Sample)',
      depHub: `${originCity} Central Bus Terminal`,
      arrHub: `${destCity} Coach Station`,
      depHourOffset: 0,
      depMin: 15,
      durationMinutes: (d / 55) * 60 + 25,
      fareMultiplier: 1.0,
    },
    {
      id: 'transport-bus-sleeper',
      tierId: 'standard',
      mode: 'Bus & Coach',
      transportType: 'Bus',
      carrierLabel: 'AC Sleeper Direct Coach (Sample)',
      depHub: `${originCity} South Coach Bay`,
      arrHub: `${destCity} Downtown Stop`,
      depHourOffset: 2,
      depMin: 45,
      durationMinutes: (d / 60) * 60 + 15,
      fareMultiplier: 1.28,
    },
    {
      id: 'transport-train-saver',
      tierId: 'saver',
      mode: 'High-Speed Train',
      transportType: 'Train',
      carrierLabel: 'Regional Rail Express (Sample)',
      depHub: `${originCity} Junction`,
      arrHub: `${destCity} Central Rail`,
      depHourOffset: 0,
      depMin: 30,
      durationMinutes: (d / 85) * 60 + 20,
      fareMultiplier: 1.0,
    },
    {
      id: 'transport-train-express',
      tierId: 'express',
      mode: 'High-Speed Train',
      transportType: 'Train',
      carrierLabel: 'High-Speed Superfast Chair Car (Sample)',
      depHub: `${originCity} Main Station`,
      arrHub: `${destCity} Terminus`,
      depHourOffset: 1,
      depMin: 45,
      durationMinutes: (d / 120) * 60 + 15,
      fareMultiplier: 1.48,
    },
    {
      id: 'transport-car-saver',
      tierId: 'saver',
      mode: 'Road Trip',
      transportType: 'Car',
      carrierLabel: 'Compact Hatchback Self-Drive (Est. Fuel & Tolls)',
      depHub: `${originCity} City Pickup`,
      arrHub: `${destCity} Center`,
      depHourOffset: 0,
      depMin: 0,
      durationMinutes: (d / 66) * 60 + 30,
      fareMultiplier: 1.0,
    },
    {
      id: 'transport-car-suv',
      tierId: 'standard',
      mode: 'Road Trip',
      transportType: 'Car',
      carrierLabel: 'Comfort Sedan / SUV Highway Pass (Est. Fuel & Tolls)',
      depHub: `${originCity} Home Pickup`,
      arrHub: `${destCity} Hotel Drop-off`,
      depHourOffset: 1,
      depMin: 0,
      durationMinutes: (d / 72) * 60 + 20,
      fareMultiplier: 1.32,
    },
    {
      id: 'transport-flight-saver',
      tierId: 'saver',
      mode: 'Flight',
      transportType: 'Flight',
      carrierLabel: 'Economy Saver Airfare (Sample)',
      depHub: `${originCity} Regional Airport`,
      arrHub: `${destCity} Airport`,
      depHourOffset: 0,
      depMin: 40,
      durationMinutes: (d / 680) * 60 + 105,
      fareMultiplier: 1.0,
    },
    {
      id: 'transport-flight-direct',
      tierId: 'express',
      mode: 'Flight',
      transportType: 'Flight',
      carrierLabel: 'Direct Flex Economy Flight (Sample)',
      depHub: `${originCity} International Terminal`,
      arrHub: `${destCity} International Airport`,
      depHourOffset: 2,
      depMin: 20,
      durationMinutes: (d / 740) * 60 + 85,
      fareMultiplier: 1.45,
    },
  ];

  return templates.map((tpl) => {
    const baseModeFare = summary.modeMinimumFares[tpl.mode];
    const estimatedFarePerPerson = Math.round(baseModeFare * tpl.fareMultiplier);
    const estimatedFareTotal = estimatedFarePerPerson * summary.travelers;
    const depHour = (baseHour + tpl.depHourOffset) % 24;
    const depClock = `${String(depHour).padStart(2, '0')}:${String(tpl.depMin).padStart(2, '0')}`;
    const arrClock = addMinutesToClock(depHour, tpl.depMin, tpl.durationMinutes);

    return {
      id: tpl.id,
      tierId: tpl.tierId,
      mode: tpl.mode,
      transportType: tpl.transportType,
      carrierLabel: tpl.carrierLabel,
      departureLocation: tpl.depHub,
      arrivalLocation: tpl.arrHub,
      departureTime: depClock,
      arrivalTime: arrClock,
      durationLabel: formatDurationMinutes(tpl.durationMinutes),
      estimatedFarePerPerson,
      estimatedFareTotal,
      withinBudget:
        estimatedFarePerPerson + activeHotelPerPerson <= userBudgetPerPerson,
    };
  });
}
