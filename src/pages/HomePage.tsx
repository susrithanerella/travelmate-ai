import React from 'react';
import { ArrowRight, BedDouble, Calendar, Camera, Compass, MapPin, Train, Users, Wallet } from 'lucide-react';
import type {
  DestinationItem,
  ExperienceItem,
  NavPage,
  SavedTrip,
} from '../types/travel';
import { IMAGES } from '../data/sampleTravelData';
import { SafeImage } from '../components/SafeImage';
import { DestinationCard } from '../components/DestinationCard';
import { ExperienceCard } from '../components/ExperienceCard';
import { formatINR } from '../utils/currency';

export interface HomeQuickLauncherState {
  from: string;
  to: string;
  budget: string;
}

interface HomePageProps {
  destinations: DestinationItem[];
  experiences: ExperienceItem[];
  upcomingTrips: SavedTrip[];
  savedDestinationIds: string[];
  defaultStartCity: string;
  quickLauncherState: HomeQuickLauncherState;
  onUpdateQuickLauncher: (patch: Partial<HomeQuickLauncherState>) => void;
  onToggleSaveDestination: (id: string) => void;
  onNavigate: (page: NavPage) => void;
  onStartPlanning: (prefill?: {
    startingLocation?: string;
    destination?: string;
    budget?: number;
    budgetPerPerson?: number;
    durationDays?: number;
  }) => void;
  onOpenTrip: (tripId: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  destinations,
  experiences,
  upcomingTrips,
  savedDestinationIds,
  defaultStartCity,
  quickLauncherState,
  onUpdateQuickLauncher,
  onToggleSaveDestination,
  onNavigate,
  onStartPlanning,
  onOpenTrip,
}) => {
  const quickFrom = quickLauncherState.from;
  const quickTo = quickLauncherState.to;
  const quickBudget = quickLauncherState.budget;

  const handleQuickPlan = (e: React.FormEvent) => {
    e.preventDefault();
    onStartPlanning({
      startingLocation: quickFrom.trim() || defaultStartCity,
      destination: quickTo.trim() || 'Kerala, India',
      budget: Math.max(Number(quickBudget) || 45000, 2000),
    });
  };

  return (
    <div className="space-y-20 tm-fade-up">
      {/* Hero Welcome Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-sm font-semibold text-[#B84A27] tracking-tight">
              Intelligent Budget Travel Planner
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.75rem)] font-extrabold text-[#1F1815] leading-[1.08] tracking-tight [text-wrap:balance]">
              Your Journey, Planned Smarter.
            </h1>
            <p className="mt-4 text-lg sm:text-xl text-[#4A3F39] leading-relaxed max-w-xl">
              Explore more. Spend smarter. Travel together.
            </p>
            <p className="mt-3 text-sm sm:text-base text-[#73645B] leading-relaxed max-w-xl">
              Enter your departure city, timeline, preferred transit, and total budget to build a day-by-day itinerary with realistic local costs and group cost-sharing.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartPlanning()}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white font-semibold text-base transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <span>Start Planning</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#E7D9C6] bg-white hover:bg-[#F4EADC] text-[#1F1815] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Browse Destinations</span>
              </button>
            </div>
          </div>

          {/* Right Hero Photography */}
          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-3xl overflow-hidden border border-[#E7D9C6] bg-[#F4EADC] relative shadow-[0_12px_32px_-10px_rgba(88,52,32,0.16)]">
              <SafeImage
                src={IMAGES.heroMediterranean}
                alt="Sunlit coastal terrace overlooking turquoise sea at golden hour"
                fallbackLabel="Featured Travel Route"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#1F1815]/80 via-[#1F1815]/35 to-transparent text-white">
                <p className="text-xs font-medium text-[#FCE5D2]">
                  Featured Route · Sorrento & Amalfi Coast
                </p>
                <p className="font-display text-lg font-bold mt-0.5">
                  5-Day Coastal Rail & Ferry Plan from ₹14,000/day
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Quick Trip Launcher Strip */}
        <form
          onSubmit={handleQuickPlan}
          className="mt-8 tm-card rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label
              htmlFor="quick-from"
              className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
            >
              Starting Location
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#B84A27] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-from"
                type="text"
                value={quickFrom}
                onChange={(e) => onUpdateQuickLauncher({ from: e.target.value })}
                placeholder="e.g. Guntur, India"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-to"
              className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
            >
              Destination
            </label>
            <div className="relative">
              <Compass className="w-4 h-4 text-[#2F6E51] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-to"
                type="text"
                value={quickTo}
                onChange={(e) => onUpdateQuickLauncher({ to: e.target.value })}
                placeholder="e.g. Kerala, India"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-budget"
              className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
            >
              Total Budget (INR)
            </label>
            <div className="relative">
              <Wallet className="w-4 h-4 text-[#D8663D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-budget"
                type="number"
                min={2000}
                step={500}
                value={quickBudget}
                onChange={(e) => onUpdateQuickLauncher({ budget: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm font-mono tabular-nums text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-5 rounded-xl bg-[#1F1815] hover:bg-[#362B26] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap h-[42px]"
          >
            Build Itinerary
          </button>
        </form>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('hotels')}
            className="p-4 rounded-2xl tm-card tm-card-interactive text-left cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] flex items-center justify-center shrink-0">
              <BedDouble className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] group-hover:text-[#B84A27] transition-colors">
                Hotel Selection
              </p>
              <p className="mt-0.5 text-xs text-[#73645B]">
                Budget-filtered stays with live trip cost updates
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('transport')}
            className="p-4 rounded-2xl tm-card tm-card-interactive text-left cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EDF6F0] border border-[#BBD8C7] text-[#2F6E51] flex items-center justify-center shrink-0">
              <Train className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] group-hover:text-[#2F6E51] transition-colors">
                Transport Options
              </p>
              <p className="mt-0.5 text-xs text-[#73645B]">
                Compare rail, bus, road & flight schedules
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('groups')}
            className="p-4 rounded-2xl tm-card tm-card-interactive text-left cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#D8663D] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] group-hover:text-[#B84A27] transition-colors">
                Travel Groups
              </p>
              <p className="mt-0.5 text-xs text-[#73645B]">
                Invite collaborators, shared map & photo gallery
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('photo-assistant')}
            className="p-4 rounded-2xl tm-card tm-card-interactive text-left cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EDF6F0] border border-[#BBD8C7] text-[#2F6E51] flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#1F1815] group-hover:text-[#2F6E51] transition-colors">
                AI Photo Assistant
              </p>
              <p className="mt-0.5 text-xs text-[#73645B]">
                Solo, group & scenic poses per destination
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Popular Destinations Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815] tracking-tight">
              Popular Destinations
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39]">
              Curated routes with transparent daily cost benchmarks and direct transit links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B84A27] hover:text-[#94371A] whitespace-nowrap cursor-pointer"
          >
            <span>Explore all destinations</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {destinations.slice(0, 3).map((dest) => (
            <DestinationCard
              key={dest.id}
              destination={dest}
              isSaved={savedDestinationIds.includes(dest.id)}
              onToggleSave={onToggleSaveDestination}
              onPlanDestination={(d) =>
                onStartPlanning({
                  destination: `${d.name}, ${d.country}`,
                  durationDays: d.recommendedDays,
                  budgetPerPerson: d.avgDailyBudget * d.recommendedDays,
                })
              }
            />
          ))}
        </div>
      </section>

      {/* My Upcoming Trips Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815] tracking-tight">
              My Upcoming Trips
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39]">
              Keep departure windows, transit reservations, and trip budgets organized in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('trips')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B84A27] hover:text-[#94371A] whitespace-nowrap cursor-pointer"
          >
            <span>Manage all trips</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {upcomingTrips.length === 0 ? (
          <div className="mt-8 tm-card rounded-2xl p-8 text-center">
            <p className="font-display text-lg font-bold text-[#1F1815]">
              No upcoming trips scheduled yet
            </p>
            <p className="mt-1 text-sm text-[#4A3F39]">
              Generate a tailored route in Plan a Trip and save it to track your itinerary here.
            </p>
            <button
              type="button"
              onClick={() => onStartPlanning()}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B84A27] text-white text-sm font-semibold hover:bg-[#94371A] transition-colors cursor-pointer"
            >
              <span>Start Planning</span>
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {upcomingTrips.slice(0, 2).map((trip) => (
              <article
                key={trip.id}
                className="tm-card tm-card-interactive rounded-2xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-48 aspect-[4/3] sm:aspect-auto shrink-0 bg-[#F4EADC]">
                  <SafeImage
                    src={trip.image}
                    alt={trip.title}
                    fallbackLabel={trip.destination}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#73645B] font-medium">
                      <span className="text-[#2F6E51] font-semibold">{trip.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{trip.durationDays} Days</span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.budgetVerdict}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#1F1815]">
                      {trip.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#4A3F39]">
                      {trip.startingLocation} → {trip.destination}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#73645B]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#B84A27]" />
                        {trip.startDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Train className="w-3.5 h-3.5 text-[#2F6E51]" />
                        {trip.transportation}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#EFE3D2] flex items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#1F1815]">
                      {formatINR(trip.estimatedTotalCost)}{' '}
                      <span className="text-xs font-sans font-normal text-[#73645B]">
                        / {formatINR(trip.totalBudget)} budget
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenTrip(trip.id)}
                      className="text-sm font-semibold text-[#B84A27] hover:text-[#94371A] whitespace-nowrap cursor-pointer"
                    >
                      View Itinerary →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Featured Travel Experiences */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F1815] tracking-tight">
              Featured Travel Experiences
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#4A3F39]">
              Small-group excursions and scenic passes priced transparently per traveler.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('groups')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B84A27] hover:text-[#94371A] whitespace-nowrap cursor-pointer"
          >
            <span>Browse Travel Groups</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {experiences.map((exp) => (
            <ExperienceCard
              key={exp.id}
              experience={exp}
              onSelectExperience={(item) =>
                onStartPlanning({
                  destination: item.location,
                  budgetPerPerson: Math.max(item.pricePerPerson * 6, 30000),
                })
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
};
