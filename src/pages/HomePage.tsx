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
      destination: quickTo.trim() || 'Lisbon, Portugal',
      budget: Math.max(Number(quickBudget) || 1800, 200),
    });
  };

  return (
    <div className="space-y-20">
      {/* Hero Welcome Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center py-2">
            <p className="text-sm font-semibold text-[#2563EB] tracking-tight">
              Intelligent Budget Travel Planner
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.75rem)] font-extrabold text-[#0F172A] leading-[1.08] tracking-tight [text-wrap:balance]">
              Your Journey, Planned Smarter.
            </h1>
            <p className="mt-4 text-lg sm:text-xl text-[#475569] leading-relaxed max-w-xl">
              Explore more. Spend smarter. Travel together.
            </p>
            <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed max-w-xl">
              Enter your departure city, timeline, preferred transit, and total budget to build a day-by-day itinerary with realistic local costs and group cost-sharing.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartPlanning()}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-base transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Start Planning</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#E6DFD3] bg-white hover:bg-[#F4EFE6] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Browse Destinations</span>
              </button>
            </div>
          </div>

          {/* Right Hero Photography */}
          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#E6DFD3] bg-[#F4EFE6] relative">
              <SafeImage
                src={IMAGES.heroMediterranean}
                alt="Sunlit Mediterranean coastal terrace overlooking turquoise sea at golden hour"
                fallbackLabel="Mediterranean Coastline"
                className="w-full h-full object-cover lg:h-full"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
                <p className="text-xs font-medium text-white/85">
                  Featured Route · Sorrento & Amalfi Coast
                </p>
                <p className="font-display text-base font-bold mt-0.5">
                  5-Day Coastal Rail & Ferry Plan from $165/day
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Quick Trip Launcher Strip */}
        <form
          onSubmit={handleQuickPlan}
          className="mt-8 bg-white border border-[#E6DFD3] rounded-2xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label
              htmlFor="quick-from"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              Starting Location
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-from"
                type="text"
                value={quickFrom}
                onChange={(e) => onUpdateQuickLauncher({ from: e.target.value })}
                placeholder="e.g. Boston, MA"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-to"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              Destination
            </label>
            <div className="relative">
              <Compass className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-to"
                type="text"
                value={quickTo}
                onChange={(e) => onUpdateQuickLauncher({ to: e.target.value })}
                placeholder="e.g. Kyoto, Japan"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-budget"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              Total Budget (USD)
            </label>
            <div className="relative">
              <Wallet className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="quick-budget"
                type="number"
                min={200}
                step={50}
                value={quickBudget}
                onChange={(e) => onUpdateQuickLauncher({ budget: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm font-mono tabular-nums text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap h-[42px]"
          >
            Build Itinerary
          </button>
        </form>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('hotels')}
            className="p-4 rounded-2xl bg-white border border-[#E6DFD3] hover:border-[#93C5FD] text-left transition-all cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <BedDouble className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                Hotel Selection
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Budget-filtered stays with live trip cost updates
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('transport')}
            className="p-4 rounded-2xl bg-white border border-[#E6DFD3] hover:border-[#93C5FD] text-left transition-all cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Train className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                Transport Options
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Compare rail, bus, road & flight schedules
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('groups')}
            className="p-4 rounded-2xl bg-white border border-[#E6DFD3] hover:border-[#93C5FD] text-left transition-all cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                Travel Groups
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Invite codes, shared map pins & photo gallery
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('photo-assistant')}
            className="p-4 rounded-2xl bg-white border border-[#E6DFD3] hover:border-[#93C5FD] text-left transition-all cursor-pointer flex items-start gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                AI Photo Assistant
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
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
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Popular Destinations
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
              Curated routes with transparent daily cost benchmarks and direct transit links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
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
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              My Upcoming Trips
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
              Keep departure windows, transit reservations, and trip budgets organized in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('trips')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
          >
            <span>Manage all trips</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {upcomingTrips.length === 0 ? (
          <div className="mt-8 bg-white border border-[#E6DFD3] rounded-2xl p-8 text-center">
            <p className="font-display text-lg font-bold text-[#0F172A]">
              No upcoming trips scheduled yet
            </p>
            <p className="mt-1 text-sm text-[#475569]">
              Generate a tailored route in Plan a Trip and save it to track your itinerary here.
            </p>
            <button
              type="button"
              onClick={() => onStartPlanning()}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              <span>Start Planning</span>
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {upcomingTrips.slice(0, 2).map((trip) => (
              <article
                key={trip.id}
                className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-48 aspect-[4/3] sm:aspect-auto shrink-0 bg-[#F4EFE6]">
                  <SafeImage
                    src={trip.image}
                    alt={trip.title}
                    fallbackLabel={trip.destination}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#64748B] font-medium">
                      <span className="text-[#1D4ED8] font-semibold">{trip.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{trip.durationDays} Days</span>
                      <span aria-hidden="true">·</span>
                      <span>{trip.budgetVerdict}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#0F172A]">
                      {trip.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#475569]">
                      {trip.startingLocation} → {trip.destination}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#2563EB]" />
                        {trip.startDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Train className="w-3.5 h-3.5 text-[#2563EB]" />
                        {trip.transportation}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#EFE9DD] flex items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
                      ${trip.estimatedTotalCost.toLocaleString()}{' '}
                      <span className="text-xs font-sans font-normal text-[#64748B]">
                        / ${trip.totalBudget.toLocaleString()} budget
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenTrip(trip.id)}
                      className="text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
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
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Featured Travel Experiences
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#475569]">
              Small-group excursions and scenic passes priced transparently per traveler.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('groups')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap cursor-pointer"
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
                  budgetPerPerson: Math.max(item.pricePerPerson * 8, 900),
                })
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
};
