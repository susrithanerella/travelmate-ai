import React, { useEffect, useState } from 'react';
import { Check, LogOut, MapPin, ShieldCheck } from 'lucide-react';
import type {
  DestinationItem,
  TransportMode,
  TravelPace,
  UserProfile,
} from '../types/travel';
import { SafeImage } from '../components/SafeImage';
import { formatINR } from '../utils/currency';

interface ProfilePageProps {
  profile: UserProfile;
  userEmail?: string;
  savedDestinations: DestinationItem[];
  tripCount: number;
  joinedGroupsCount: number;
  onUpdateProfile: (updated: UserProfile) => Promise<void> | void;
  onRemoveSavedDestination: (id: string) => void;
  onPlanDestination: (destination: DestinationItem) => void;
  onSignOut?: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  userEmail,
  savedDestinations,
  tripCount,
  joinedGroupsCount,
  onUpdateProfile,
  onRemoveSavedDestination,
  onPlanDestination,
  onSignOut,
}) => {
  const [formState, setFormState] = useState<UserProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setFormState(profile);
  }, [profile]);

  const initials = formState.name
    .split(' ')
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    setSavedNotice(false);
    try {
      await onUpdateProfile({
        ...formState,
        savedDestinationIds: profile.savedDestinationIds,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save profile preferences.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-10 tm-fade-up">
      {/* Header Card */}
      <section className="tm-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex items-start sm:items-center gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] font-display text-2xl font-extrabold flex items-center justify-center shrink-0">
            {initials || 'TM'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F1815]">
                {profile.name}
              </h1>
              {userEmail && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF6F0] border border-[#BBD8C7] text-xs font-semibold text-[#2F6E51]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Account</span>
                </span>
              )}
            </div>
            <p className="text-sm text-[#73645B] mt-0.5">
              {userEmail ? `${userEmail} · ` : ''}
              {profile.handle} · Home base: {profile.homeCity} · Currency:{' '}
              {profile.preferredCurrency || 'INR (₹)'}
            </p>
            <p className="mt-2 text-sm text-[#4A3F39] max-w-xl">{profile.bio}</p>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-[#EFE3D2] shrink-0">
          <div>
            <p className="text-xs text-[#73645B]">Trips</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1F1815]">
              {tripCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Groups</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#1F1815]">
              {joinedGroupsCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#73645B]">Countries</p>
            <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#2F6E51]">
              {profile.countriesVisited}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Editable Travel Preferences */}
        <section className="lg:col-span-7 tm-card rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#1F1815]">
            Travel Preferences & Defaults
          </h2>
          <p className="mt-1 text-sm text-[#73645B]">
            These defaults automatically pre-fill your Trip Planner workspace.
          </p>

          <form onSubmit={handleSave} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prof-name"
                  className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                >
                  Display Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm focus:outline-none focus:border-[#B84A27] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-city"
                  className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                >
                  Default Starting City
                </label>
                <input
                  id="prof-city"
                  type="text"
                  value={formState.homeCity}
                  onChange={(e) => setFormState({ ...formState, homeCity: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm focus:outline-none focus:border-[#B84A27] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-transport"
                  className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm focus:outline-none focus:border-[#B84A27] focus:bg-white"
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
                  className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm focus:outline-none focus:border-[#B84A27] focus:bg-white"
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
                className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
              >
                Traveler Bio
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={formState.bio}
                onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm focus:outline-none focus:border-[#B84A27] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>

              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F6E51]">
                  <Check className="w-4 h-4" />
                  Preferences saved to your account
                </span>
              )}

              {saveError && (
                <span role="alert" className="text-sm font-medium text-[#991B1B]">
                  {saveError}
                </span>
              )}
            </div>
          </form>
        </section>

        {/* Saved Destinations */}
        <section className="lg:col-span-5 tm-card rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#1F1815]">
            Saved Destinations ({savedDestinations.length})
          </h2>
          <p className="mt-1 text-sm text-[#73645B]">
            Bookmarked places ready for your next itinerary.
          </p>

          {savedDestinations.length === 0 ? (
            <div className="mt-6 p-6 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] text-center">
              <p className="text-sm text-[#4A3F39]">
                Bookmark destinations from Home or Explore to compare them here.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-[#EFE3D2]">
              {savedDestinations.map((dest) => (
                <div
                  key={dest.id}
                  className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F4EADC] shrink-0">
                      <SafeImage
                        src={dest.image}
                        alt={dest.name}
                        fallbackLabel={dest.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#1F1815] truncate">
                        {dest.name}
                      </h3>
                      <p className="text-xs text-[#73645B] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#B84A27]" />
                        {dest.country} · {formatINR(dest.avgDailyBudget)}/day
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlanDestination(dest)}
                      className="px-3 py-1.5 rounded-lg bg-[#FFF5EB] border border-[#FAD4B8] hover:bg-[#FCE5D2] text-[#94371A] text-xs font-semibold cursor-pointer"
                    >
                      Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedDestination(dest.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E7D9C6] text-xs text-[#73645B] hover:text-[#1F1815] cursor-pointer"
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
