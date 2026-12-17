import React, { useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import type {
  DestinationItem,
  TransportMode,
  TravelPace,
  UserProfile,
} from '../types/travel';
import { SafeImage } from '../components/SafeImage';

interface ProfilePageProps {
  profile: UserProfile;
  savedDestinations: DestinationItem[];
  tripCount: number;
  joinedGroupsCount: number;
  onUpdateProfile: (updated: UserProfile) => void;
  onRemoveSavedDestination: (id: string) => void;
  onPlanDestination: (destination: DestinationItem) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  savedDestinations,
  tripCount,
  joinedGroupsCount,
  onUpdateProfile,
  onRemoveSavedDestination,
  onPlanDestination,
}) => {
  const [formState, setFormState] = useState<UserProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFormState(profile);
  }, [profile]);

  const initials = formState.name
    .split(' ')
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...formState,
      savedDestinationIds: profile.savedDestinationIds,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-10">
      {/* Header Card */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-display text-2xl font-extrabold flex items-center justify-center shrink-0">
            {initials || 'TM'}
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              {profile.name}
            </h1>
            <p className="text-sm text-[#64748B]">
              {profile.handle} · Home base: {profile.homeCity}
            </p>
            <p className="mt-2 text-sm text-[#475569] max-w-xl">{profile.bio}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-[#EFE9DD] shrink-0">
          <div>
            <p className="text-xs text-[#64748B]">Trips</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F172A]">
              {tripCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Groups</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F172A]">
              {joinedGroupsCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Countries</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1D4ED8]">
              {profile.countriesVisited}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Editable Travel Preferences */}
        <section className="lg:col-span-7 bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Travel Preferences & Defaults
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            These defaults automatically pre-fill your Trip Planner workspace.
          </p>

          <form onSubmit={handleSave} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prof-name"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Display Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-city"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Default Starting City
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={formState.homeCity}
                  onChange={(e) => setFormState({ ...formState, homeCity: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-transport"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Preferred Transport
                </label>
                <select
                  id="prof-transport"
                  value={formState.defaultTransport}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      defaultTransport: e.target.value as TransportMode,
                    })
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
                <label
                  htmlFor="prof-pace"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  Default Itinerary Pace
                </label>
                <select
                  id="prof-pace"
                  value={formState.defaultPace}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      defaultPace: e.target.value as TravelPace,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="Relaxed">Relaxed</option>
                  <option value="Balanced">Balanced</option>
                  <option value="Packed">Packed</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-bio"
                className="block text-xs font-semibold text-[#334155] mb-1.5"
              >
                Traveler Bio
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={formState.bio}
                onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-4">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Save Preferences
              </button>

              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D]">
                  <Check className="w-4 h-4" />
                  Preferences saved
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Saved Destinations */}
        <section className="lg:col-span-5 bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Saved Destinations ({savedDestinations.length})
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Bookmarked places ready for your next itinerary.
          </p>

          {savedDestinations.length === 0 ? (
            <div className="mt-6 p-6 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-center">
              <p className="text-sm text-[#475569]">
                Bookmark destinations from Home or Explore to compare them here.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-[#EFE9DD]">
              {savedDestinations.map((dest) => (
                <div
                  key={dest.id}
                  className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F4EFE6] shrink-0">
                      <SafeImage
                        src={dest.image}
                        alt={dest.name}
                        fallbackLabel={dest.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#0F172A] truncate">
                        {dest.name}
                      </h3>
                      <p className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#2563EB]" />
                        {dest.country} · ${dest.avgDailyBudget}/day
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlanDestination(dest)}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold cursor-pointer"
                    >
                      Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedDestination(dest.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E6DFD3] text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
