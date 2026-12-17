# TRAVELMATE AI

**An AI-powered smart budget-based travel planner for group trips.**

TRAVELMATE AI helps solo and group travelers turn a starting city, destination, travel window, transport preference, and per-person budget into a complete, cost-aware itinerary—combining deterministic route and lodging budget calculations with Gemini-powered day-by-day planning, location-specific photography direction, and collaborative group trip workspaces.

---

## 1. Project Overview

**TRAVELMATE AI** is a full-stack web application built with React, TypeScript, Tailwind CSS, Express, and the `@google/genai` SDK. Rather than acting as a generic chat prompt box, it provides an end-to-end travel planning workflow covering route budgeting, hotel and transport style filtering, day-by-day AI itinerary generation and refinement, saved trip checklists, destination discovery, AI photography pose guidance, and prototype group trip coordination.

All financial minimums and totals are calculated deterministically by application logic (`src/utils/budgetCalculator.ts`) using sample route, hotel, and transit data, while Google Gemini focuses on structured itinerary design, natural-language itinerary edits, and location-specific photography coaching.

---

## 2. Problem Statement

Planning a group or multi-day trip often breaks down across disconnected tools and guesswork:

- **Unrealistic or opaque budgets:** Many planners apply generic cost estimates instead of calculating route-specific return transportation, nightly hotel costs, room counts, and traveler splits separately.
- **Last-minute budget surprises:** Travelers rarely see upfront how changing trip duration, room count, or transport mode (Train, Bus, Car, Flight) shifts their minimum required per-person budget.
- **Fragmented group coordination:** Co-travelers struggle to align around shared schedules, split group expenses, share check-in locations, and collect trip photos in one workspace.
- **Generic itineraries:** Static templates miss departure timing windows, visiting sequences, local budget swaps, and location-specific photography spots.

---

## 3. Proposed Solution

TRAVELMATE AI connects deterministic budget math with structured Gemini AI generation inside a unified workspace:

1. **Dynamic Route-Specific Budget Engine:** Calculates minimum per-person budgets separately for each origin–destination pair using `Return Transportation Cost Per Person + Hotel Cost Per Person`, where `Hotel Cost Per Person = (Nightly Hotel Rate × Number of Nights × Number of Rooms) / Number of Travellers`.
2. **Guided 5-Step Trip Builder:** Captures starting city and destination (with autocomplete), departure/return dates and time window, transport mode, budget slider/input with live affordability alerts, and traveler interests—preserving state across steps and navigation tabs.
3. **Budget-Filtered Stay & Transit Selection:** Allows travelers to compare clearly labeled sample hotel tiers and transport schedules filtered to their budget, updating total estimated trip cost in real time.
4. **Structured AI Itinerary & Photography Coaching:** Calls server-side Gemini endpoints with JSON Schema output to build day-by-day schedules, natural-language refinements, and curated solo/group/candid/scenic photography pose playbooks.
5. **Group Travel Hub:** Enables creating trip groups with auto-generated invitation codes, joining via code, managing shared itineraries and expense splits, toggling simulated map location sharing, and uploading photos to a shared gallery.

---

## 4. Key Features

- **Home & Quick Trip Launcher (`HomePage`)**: Editorial landing experience (`"Your Journey, Planned Smarter."`), quick origin/destination/budget launcher, quick-access tool cards, popular destinations, upcoming saved trips, and featured experiences.
- **5-Step Trip Builder (`PlanTripPage`)**:
  - **Step 1 (Location):** Origin and destination inputs with autocomplete (`LocationAutocomplete`) and quick city suggestions.
  - **Step 2 (Travel Details):** Departure date, return date or night count toggle, departure time window, number of travelers, and hotel room count.
  - **Step 3 (Transportation):** Selectable cards for Train, Bus, Car, and Flight showing route-specific minimum return fare estimates.
  - **Step 4 (Dynamic Budget):** Per-person budget input and slider displaying Minimum Budget/Person, Transport Cost, Hotel Cost, Additional Expenses, Total Estimated Trip Cost, Remaining Budget, and unlockable stay/transport tiers—plus friendly shortfall warnings with one-click affordable alternatives.
  - **Step 5 (Preferences):** Multi-select travel interests (Nature, Adventure, Sightseeing, Photography, Relaxation, Shopping, Food and culture) and final cost summary before generation.
- **Hotel & Transport Selection (`HotelSelectionPage`, `TransportSelectionPage`)**: Sample accommodation cards and departure/arrival transport schedules filtered by budget fit, stay tier, or transport type; selections immediately recalculate the planner's estimated trip cost.
- **Day-Wise Itinerary Workspace (`TripPlanView`)**: Shows places to explore, ordered visiting sequence, Morning/Afternoon/Evening time slots, estimated daily expenses, transit notes, photography spots, pose ideas, packing/saving tips, print view, and trip saving.
- **My Trips & Checklists (`MyTripsPage`)**: Saved trip library with status filtering (`All`, `Upcoming`, `Draft`, `Completed`), search, interactive preparation checklists, and attached saved photography poses.
- **Explore Directory (`ExplorePage`)**: Searchable and filterable catalog of destinations (region and daily budget tiers) and guided/self-guided experiences with bookmarking.
- **Travel Groups Hub (`TravelGroupsPage`, `GroupSharedMap`)**:
  - Create new trip groups with automatic `TM-XXX-####` invitation codes or join existing groups by code.
  - View member rosters, log and split shared expenses per member, collaborate on a shared day-by-day itinerary, toggle simulated location sharing on a vector group map, and upload/view trip photos in a gallery lightbox.
- **AI Photography Assistant (`PhotographyAssistantPage`)**: Generates spot recommendations, camera angles, lighting guidance, and pose cards across four categories (`Solo Travel`, `Friends Group`, `Natural Candid`, `Creative Scenic`), with relevant reference imagery matching and one-click saving to an active draft or saved trip.
- **Traveler Profile (`ProfilePage`)**: Editable display name, home city, preferred transport, default pace, bio, trip/group counters, and bookmarked destinations.
- **Cross-Page State Persistence**: Drafts, saved trips, groups, profile settings, generated itineraries, and page filters persist in browser `localStorage`.

---

## 5. AI Capabilities

All Gemini AI requests are executed server-side in `server.ts` using `@google/genai` (`ai.interactions.create`) with strict JSON schemas (`response_format` with `application/json`), `store: false`, and automatic rate-limit fallback from `gemini-4-hydrogen` to `gemini-3.5-flash-lite`:

| Endpoint | Capability | Grounding & Constraints |
| :--- | :--- | :--- |
| `POST /api/trips/generate` | Generates personalized multi-day itineraries with places to explore, visiting sequences, Morning/Afternoon/Evening slots, estimated times, photography spots, pose ideas, sample stays, transport segments, packing tips, and money-saving tips. | Deterministic costs from `budgetCalculator.ts` are enforced server-side via `applyDeterministicBudget`. Prompt rules forbid inventing live hotel availability, confirmed ticket prices, or unverified route distances. |
| `POST /api/trips/refine` | Handles one-click adjustments (**Regenerate itinerary**, **Make it cheaper**, **Change activities**) and free-text natural-language requests inside `TripPlanView`. | Preserves route parameters, verified distance (when supplied), and deterministic budget allocations while rewriting activities and neighborhoods. |
| `POST /api/photography/suggest` | Produces 4–5 location-specific photo spots and 8 structured pose cards (2 each for Solo Travel, Friends Group, Natural Candid, Creative Scenic) with camera angles, lighting windows, and framing notes. | Paired client-side with `photoReferenceMatcher.ts` so reference photos are displayed only when a relevant destination image asset exists. |

---

## 6. Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React (`lucide-react`)
- **Backend:** Node.js (`v22`), Express 4 (`express`), `dotenv`, `tsx` (development runner)
- **AI SDK:** `@google/genai` (Gemini Interactions API with structured JSON Schema responses)
- **Client Persistence:** Browser `localStorage` for saved trips, travel groups, profile preferences, planner draft, generated plan, and UI filter states
- **Collaboration Boundary:** `GroupCollaborationAdapter` (`src/services/groupCollaborationService.ts`) encapsulating simulated check-ins, invite codes, and client-side compressed image uploads for future real-time backend swap-in

---

## 7. System Architecture

```text
travelmate-ai/
├── index.html                        # HTML entry point & Google Fonts (Plus Jakarta Sans, DM Sans, JetBrains Mono)
├── metadata.json                     # App metadata & server-side Gemini capability declaration
├── package.json                      # Scripts (dev, build, start, lint) & dependencies
├── server.ts                         # Express server, Gemini AI endpoints (/api/*), Vite dev middleware / static dist serving
├── vite.config.ts                    # Vite + React + Tailwind v4 configuration & static asset bundler plugin
├── .env.example                      # Required environment variable template
└── src/
    ├── main.tsx                      # React root mount
    ├── index.css                     # Tailwind CSS import & print media rules
    ├── App.tsx                       # Root state container, localStorage sync, navigation, and budget/pose synchronization
    ├── types/
    │   └── travel.ts                 # Shared TypeScript interfaces for trips, budgets, groups, and photography guides
    ├── data/
    │   └── sampleTravelData.ts       # Sample locations, destinations, experiences, starter trips, and travel groups
    ├── utils/
    │   ├── budgetCalculator.ts       # Deterministic route distance, minimum budget, hotel/transport tier, and alternative math
    │   └── photoReferenceMatcher.ts  # Location-aware reference image matcher for photography cards
    ├── services/
    │   └── groupCollaborationService.ts # Adapter contract & simulated prototype implementation for group check-ins and photos
    ├── components/
    │   ├── Navbar.tsx                # Sticky 3-zone top navigation bar + mobile drawer
    │   ├── Footer.tsx                # Application footer navigation
    │   ├── LocationAutocomplete.tsx  # Accessible combobox autocomplete with quick city suggestions
    │   ├── PlannerWorkspaceBar.tsx   # Shared sub-navigation & live estimated cost bar across Plan / Hotels / Transport
    │   ├── TripPlanView.tsx          # Day-wise itinerary cards, budget breakdown chart, AI refinement chat, & saved poses
    │   ├── GroupSharedMap.tsx        # Interactive SVG destination map with member pins & location-sharing switch
    │   ├── DestinationCard.tsx       # Destination card with bookmark toggle & per-person budget prefill
    │   ├── ExperienceCard.tsx        # Featured experience card
    │   └── SafeImage.tsx             # Image component with graceful fallback placeholder
    └── pages/
        ├── HomePage.tsx
        ├── PlanTripPage.tsx
        ├── HotelSelectionPage.tsx
        ├── TransportSelectionPage.tsx
        ├── MyTripsPage.tsx
        ├── ExplorePage.tsx
        ├── TravelGroupsPage.tsx
        ├── PhotographyAssistantPage.tsx
        └── ProfilePage.tsx
```

### Request Flow

1. **Client (`React` + `Vite`)** performs instant local calculations (`calculateDynamicTripBudget`), manages step state and filters, and sends trip or photography payloads to `/api/*`.
2. **Server (`server.ts`)** validates inputs, reads `process.env.GEMINI_API_KEY`, invokes the Gemini Interactions API with schema enforcement, applies `applyDeterministicBudget` to lock financial figures to app-computed values, and returns JSON to the client.
3. **API Keys Stay Server-Side:** `GEMINI_API_KEY` is never bundled into `dist/` or accessed in frontend code.

---

## 8. Installation and Setup Instructions

### Prerequisites

- **Node.js** `v22+` (native TypeScript execution is used by `npm start` via `node server.ts`)
- **npm** (or a compatible Node package manager)
- A **Google Gemini API Key**

### Steps

1. **Clone or open the repository** in your terminal:
   ```bash
   git clone <your-repository-url>
   cd <repository-folder>
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create your local environment file** from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Then open `.env` and add your `GEMINI_API_KEY`.

---

## 9. Environment Variables

Defined in `.env.example`:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes (for AI routes) | Server-side API key used by `@google/genai` in `server.ts` for `/api/trips/generate`, `/api/trips/refine`, and `/api/photography/suggest`. Never expose this in client-side code or `VITE_` variables. |
| `APP_URL` | Optional | Hosted application URL (injected automatically at runtime in AI Studio / Cloud Run environments). |
| `PORT` | Optional | Port the Express server listens on. Defaults to `3000` (`Number(process.env.PORT) || 3000`) bound to `0.0.0.0`. |
| `NODE_ENV` | Optional | Set to `production` when running the built `dist/` bundle via `npm start`. |

---

## 10. How to Run the Project

### Development Mode

Starts the Express API server with Vite middleware on port `3000`:

```bash
npm run dev
```

Then open `http://localhost:3000` in your browser.

### Type-Check & Build

Run TypeScript validation and build the production frontend bundle into `dist/`:

```bash
npm run lint
npm run build
```

### Production Mode

After running `npm run build`, start the Express server serving both `/api/*` and static files from `dist/`:

```bash
NODE_ENV=production npm start
```

### Health Check

```bash
curl http://localhost:3000/api/health
# {"ok":true,"service":"travelmate-ai"}
```

---

## 11. Future Enhancements

- **Real-Time Group Sync & Cloud Storage:** Replace `SimulatedGroupCollaborationService` in `src/services/groupCollaborationService.ts` with a real-time backend (such as WebSockets or Firestore listeners) and cloud object storage for live GPS check-ins, persistent shared expense ledgers, and multi-device group photo albums.
- **User Authentication & Cloud Trip Sync:** Persist user profiles, saved trips, and saved photography poses in a cloud database across devices instead of browser-only `localStorage`.
- **Live Transit, Hotel & Mapping Integrations:** Connect verified routing/distance APIs, live accommodation rates, and interactive tile maps while keeping clearly separated estimated vs. live-quoted pricing.
- **Automated End-to-End Test Suite:** Add automated unit tests for `budgetCalculator.ts` and integration tests for UI flows and `/api/*` endpoints.
