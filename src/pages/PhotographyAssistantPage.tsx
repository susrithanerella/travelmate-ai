import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Aperture,
  Bookmark,
  BookmarkCheck,
  Camera,
  Check,
  Compass,
  Loader2,
  MapPin,
  RefreshCw,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  PhotoPoseCategory,
  PhotographyGuideResult,
  PhotographyPoseSuggestion,
  SavedPhotographyPose,
  SavedTrip,
  TravelPlanResult,
} from '../types/travel';
import { SAMPLE_LOCATIONS } from '../data/sampleTravelData';
import { matchRelevantReferenceImage } from '../utils/photoReferenceMatcher';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import { SafeImage } from '../components/SafeImage';

export interface PhotoAssistantViewState {
  locationInput: string;
  landmarkFocus: string;
  lightingMood: string;
  partySize: number;
  activeCategory: 'All' | PhotoPoseCategory;
  targetTripId: string;
  guide: PhotographyGuideResult | null;
}

interface PhotographyAssistantPageProps {
  viewState: PhotoAssistantViewState;
  onUpdateViewState: (patch: Partial<PhotoAssistantViewState>) => void;
  trips: SavedTrip[];
  generatedPlan: TravelPlanResult | null;
  onSavePoseToTrip: (tripId: string, pose: SavedPhotographyPose) => void;
  onRemoveSavedPose: (tripId: string, poseId: string) => void;
  onOpenTrip: (tripId: string) => void;
}

const POSE_CATEGORIES: ('All' | PhotoPoseCategory)[] = [
  'All',
  'Solo Travel',
  'Friends Group',
  'Natural Candid',
  'Creative Scenic',
];

const LIGHTING_OPTIONS = [
  'Any Time of Day',
  'Golden Hour (Sunrise / Sunset)',
  'Blue Hour & Evening Lanterns',
  'Soft Morning Shade',
];

const QUICK_TOURIST_LOCATIONS = [
  'Higashiyama, Kyoto',
  'Alfama, Lisbon',
  'Amalfi Coast, Italy',
  'Ubud, Bali',
  'Hyderabad, India',
  'Kerala, India',
  'Goa, India',
  'Paris, France',
];

export const PhotographyAssistantPage: React.FC<PhotographyAssistantPageProps> = ({
  viewState,
  onUpdateViewState,
  trips,
  generatedPlan,
  onSavePoseToTrip,
  onRemoveSavedPose,
  onOpenTrip,
}) => {
  const {
    locationInput,
    landmarkFocus,
    lightingMood,
    partySize,
    activeCategory,
    targetTripId,
    guide,
  } = viewState;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tripTargets = useMemo(() => {
    const list: { id: string; label: string; savedPoses: SavedPhotographyPose[] }[] = [];
    if (generatedPlan) {
      list.push({
        id: '__active_plan__',
        label: `Current Draft: ${generatedPlan.destination}`,
        savedPoses: generatedPlan.savedPoses || [],
      });
    }
    for (const trip of trips) {
      list.push({
        id: trip.id,
        label: `${trip.title} (${trip.destination})`,
        savedPoses: trip.savedPoses || [],
      });
    }
    return list;
  }, [generatedPlan, trips]);

  const currentTarget =
    tripTargets.find((t) => t.id === targetTripId) || tripTargets[0] || null;

  const savedPoseIdsForTarget = useMemo(() => {
    const set = new Set<string>();
    (currentTarget?.savedPoses || []).forEach((p) => {
      set.add(`${p.location.toLowerCase()}::${p.title.toLowerCase()}`);
    });
    return set;
  }, [currentTarget]);

  const generateSuggestions = async (overrideLocation?: string) => {
    const targetLocation = (overrideLocation ?? locationInput).trim();
    if (!targetLocation) {
      setError('Please enter or select a tourist location first.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/photography/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location: targetLocation,
          landmarkFocus: landmarkFocus.trim(),
          lightingMood,
          travelers: partySize,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate photography suggestions.');
      }

      const resolvedLocation = String(data.location || targetLocation);
      const rawSpots = Array.isArray(data.spots) ? data.spots : [];
      const rawPoses = Array.isArray(data.poses) ? data.poses : [];

      const enrichedSpots = rawSpots.map(
        (spot: { name: string; bestTime: string; angleTip: string; whyItWorks: string }) => {
          const match = matchRelevantReferenceImage(resolvedLocation, spot.name);
          return {
            ...spot,
            referenceImage: match.image,
            referenceCaption: match.caption,
          };
        }
      );

      const enrichedPoses: PhotographyPoseSuggestion[] = rawPoses.map(
        (pose: PhotographyPoseSuggestion, idx: number) => {
          const match = matchRelevantReferenceImage(resolvedLocation, pose.spotName);
          return {
            ...pose,
            id: pose.id || `pose-${Date.now()}-${idx}`,
            referenceImage: match.image,
            referenceCaption: match.caption,
          };
        }
      );

      onUpdateViewState({
        guide: {
          location: resolvedLocation,
          summary: String(data.summary || ''),
          spots: enrichedSpots,
          poses: enrichedPoses,
        },
        activeCategory: 'All',
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach AI Photography Assistant.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void generateSuggestions();
  };

  const handleToggleSavePose = (pose: PhotographyPoseSuggestion) => {
    if (!currentTarget || !guide) return;
    const key = `${guide.location.toLowerCase()}::${pose.title.toLowerCase()}`;
    const existing = currentTarget.savedPoses.find(
      (p) => `${p.location.toLowerCase()}::${p.title.toLowerCase()}` === key
    );

    if (existing) {
      onRemoveSavedPose(currentTarget.id, existing.id);
      return;
    }

    const savedItem: SavedPhotographyPose = {
      id: `saved-pose-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      location: guide.location,
      category: pose.category,
      title: pose.title,
      poseInstruction: pose.poseInstruction,
      cameraAngle: pose.cameraAngle,
      spotName: pose.spotName,
      lightingTip: pose.lightingTip,
      framingNote: pose.framingNote,
      referenceImage: pose.referenceImage ?? null,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    onSavePoseToTrip(currentTarget.id, savedItem);
  };

  const filteredPoses = useMemo(() => {
    if (!guide) return [];
    if (activeCategory === 'All') return guide.poses;
    return guide.poses.filter((p) => p.category === activeCategory);
  }, [guide, activeCategory]);

  const locationReferenceMatch = guide
    ? matchRelevantReferenceImage(guide.location)
    : matchRelevantReferenceImage(locationInput);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#2563EB]">AI Photography Assistant</p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
            Location-Specific Poses, Angles & Photo Spots
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#475569]">
            Pick any tourist location to get solo, group, candid, and scenic pose ideas with camera angles and recommended spots—and save your favorites directly to your trip.
          </p>
        </div>

        {currentTarget && (
          <div className="bg-white border border-[#E6DFD3] rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
            <label
              htmlFor="target-trip-select"
              className="text-xs font-semibold text-[#475569] whitespace-nowrap"
            >
              Save poses to:
            </label>
            <select
              id="target-trip-select"
              value={currentTarget.id}
              onChange={(e) => onUpdateViewState({ targetTripId: e.target.value })}
              className="px-3 py-1.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB] max-w-[260px]"
            >
              {tripTargets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <span className="text-xs font-mono tabular-nums font-semibold text-[#1D4ED8]">
              {currentTarget.savedPoses.length} saved
            </span>
          </div>
        )}
      </div>

      {/* Location & Settings Controls */}
      <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-7 space-y-5">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <LocationAutocomplete
              id="photo-location"
              label="Tourist Location or City"
              value={locationInput}
              onChange={(val) => onUpdateViewState({ locationInput: val })}
              locations={SAMPLE_LOCATIONS}
              placeholder="e.g. Higashiyama, Kyoto or Charminar, Hyderabad"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="photo-landmark"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              Specific Spot (Optional)
            </label>
            <div className="relative">
              <Compass className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="photo-landmark"
                type="text"
                value={landmarkFocus}
                onChange={(e) => onUpdateViewState({ landmarkFocus: e.target.value })}
                placeholder="e.g. Old town lanes, cliffside, market"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="photo-lighting"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              Lighting Window
            </label>
            <div className="relative">
              <Sun className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                id="photo-lighting"
                value={lightingMood}
                onChange={(e) => onUpdateViewState({ lightingMood: e.target.value })}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                {LIGHTING_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading || !locationInput.trim()}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#93C5FD] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Get Pose Ideas</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Party size & quick tourist spot presets */}
        <div className="pt-4 border-t border-[#EFE9DD] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B] mr-1">
              Quick tourist spots:
            </span>
            {QUICK_TOURIST_LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                disabled={loading}
                onClick={() => {
                  onUpdateViewState({ locationInput: loc });
                  void generateSuggestions(loc);
                }}
                className={`px-3 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  locationInput.toLowerCase() === loc.toLowerCase()
                    ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                    : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#334155] hover:bg-[#F4EFE6]'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Users className="w-3.5 h-3.5 text-[#64748B]" />
            <span className="text-xs font-medium text-[#475569]">Party size:</span>
            {[1, 2, 4].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onUpdateViewState({ partySize: count })}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors ${
                  partySize === count
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#FAF7F2] border border-[#E6DFD3] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {count === 1 ? 'Solo' : `${count}`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl p-5 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">Could not generate photography suggestions</p>
            <p className="text-sm mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Initial Prompt State */}
      {!guide && !loading && !error && (
        <section className="bg-white border border-[#E6DFD3] rounded-2xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className={locationReferenceMatch.image ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
            <p className="text-xs font-semibold text-[#2563EB]">
              Ready for {locationInput}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              Generate curated poses and camera angles with Gemini AI
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
              Click <strong>Get Pose Ideas</strong> or choose any quick tourist spot above. We’ll organize suggestions into Solo Travel, Friends Group, Natural Candid, and Creative Scenic poses—complete with lens heights, lighting tips, and photo spots you can save straight to your trip.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => void generateSuggestions()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Generate Guide for {locationInput}</span>
              </button>
            </div>
          </div>

          {/* Display reference image ONLY when relevant image exists for selected location */}
          {locationReferenceMatch.image && (
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E6DFD3] bg-[#F4EFE6]">
                <SafeImage
                  src={locationReferenceMatch.image}
                  alt={locationReferenceMatch.caption || locationInput}
                  fallbackLabel={locationInput}
                  className="w-full h-full object-cover"
                />
              </div>
              {locationReferenceMatch.caption && (
                <p className="mt-2 text-xs text-[#64748B]">
                  {locationReferenceMatch.caption}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-6 animate-pulse">
          <div className="bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-3">
            <div className="h-6 w-1/3 bg-[#F4EFE6] rounded-lg" />
            <div className="h-4 w-2/3 bg-[#F4EFE6] rounded-lg" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-64 bg-white border border-[#E6DFD3] rounded-2xl p-6 space-y-4"
              >
                <div className="h-5 w-1/2 bg-[#F4EFE6] rounded-lg" />
                <div className="h-4 w-full bg-[#FAF7F2] rounded-lg" />
                <div className="h-4 w-5/6 bg-[#FAF7F2] rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Generated Photography Guide Results */}
      {!loading && guide && (
        <div className="space-y-10">
          {/* Location Overview Banner */}
          <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className={locationReferenceMatch.image ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{guide.location}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lightingMood}</span>
                </div>

                <button
                  type="button"
                  onClick={() => void generateSuggestions(guide.location)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh ideas</span>
                </button>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                Photography Playbook: {guide.location}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                {guide.summary}
              </p>

              {!locationReferenceMatch.image && (
                <p className="text-xs text-[#64748B]">
                  No sample reference photo is stored for {guide.location} yet, so cards show clean angle and framing guidance without unrelated stock imagery.
                </p>
              )}
            </div>

            {locationReferenceMatch.image && (
              <div className="lg:col-span-4">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DFD3] bg-[#F4EFE6]">
                  <SafeImage
                    src={locationReferenceMatch.image}
                    alt={locationReferenceMatch.caption || guide.location}
                    fallbackLabel={guide.location}
                    className="w-full h-full object-cover"
                  />
                </div>
                {locationReferenceMatch.caption && (
                  <p className="mt-2 text-xs text-[#64748B]">
                    {locationReferenceMatch.caption}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Recommended Photo Spots */}
          <section className="space-y-5">
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0F172A]">
                Recommended Photo Spots ({guide.spots.length})
              </h3>
              <p className="text-sm text-[#475569] mt-1">
                Best lighting windows and camera angles for key landmarks in {guide.location}.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {guide.spots.map((spot, idx) => (
                <article
                  key={`${spot.name}-${idx}`}
                  className="bg-white border border-[#E6DFD3] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] font-medium">
                      <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        SPOT 0{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{spot.bestTime}</span>
                    </div>

                    <h4 className="mt-2 font-display text-lg font-bold text-[#0F172A]">
                      {spot.name}
                    </h4>

                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                      {spot.whyItWorks}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EFE9DD] flex items-start gap-2 text-xs text-[#334155]">
                    <Aperture className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#0F172A]">Angle:</strong> {spot.angleTip}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Categorized Visual Pose Cards */}
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#0F172A]">
                  Pose & Framing Cards ({filteredPoses.length})
                </h3>
                <p className="text-sm text-[#475569] mt-1">
                  Filter by solo, group, candid, or creative scenic shots and bookmark favorites to your trip.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E6DFD3] rounded-xl w-fit">
                {POSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onUpdateViewState({ activeCategory: cat })}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredPoses.map((pose) => {
                const isPoseSaved = savedPoseIdsForTarget.has(
                  `${guide.location.toLowerCase()}::${pose.title.toLowerCase()}`
                );

                return (
                  <article
                    key={pose.id}
                    className="bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      {/* Visual header: reference image ONLY when relevant image exists */}
                      {pose.referenceImage ? (
                        <div className="aspect-[16/9] bg-[#F4EFE6] relative overflow-hidden">
                          <SafeImage
                            src={pose.referenceImage}
                            alt={pose.spotName}
                            fallbackLabel={guide.location}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 px-4 py-2.5 bg-gradient-to-t from-black/70 to-transparent text-white text-xs flex items-center justify-between gap-2">
                            <span className="font-medium truncate">{pose.spotName}</span>
                            <span className="text-white/80 shrink-0">Reference view</span>
                          </div>
                        </div>
                      ) : (
                        <div className="px-6 py-4 bg-[#FAF7F2] border-b border-[#EFE9DD] flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#475569] min-w-0">
                            <Aperture className="w-4 h-4 text-[#2563EB] shrink-0" />
                            <span className="font-medium text-[#0F172A] truncate">
                              {pose.spotName}
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-[#64748B] shrink-0">
                            Framing guide
                          </span>
                        </div>
                      )}

                      <div className="p-6 space-y-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B]">
                          <span className="font-semibold text-[#1D4ED8]">{pose.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{pose.cameraAngle}</span>
                        </div>

                        <h4 className="font-display text-xl font-bold text-[#0F172A]">
                          {pose.title}
                        </h4>

                        <p className="text-sm text-[#334155] leading-relaxed">
                          {pose.poseInstruction}
                        </p>

                        <div className="pt-3 border-t border-[#EFE9DD] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#475569]">
                          <div>
                            <span className="font-semibold text-[#0F172A] block mb-0.5">
                              Lighting Direction
                            </span>
                            <span>{pose.lightingTip}</span>
                          </div>
                          <div>
                            <span className="font-semibold text-[#0F172A] block mb-0.5">
                              Composition & Framing
                            </span>
                            <span>{pose.framingNote}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-6 py-4 bg-[#FAF7F2] border-t border-[#EFE9DD] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#64748B] truncate">
                        {currentTarget
                          ? `Target: ${currentTarget.label}`
                          : 'Create or save a trip to bookmark'}
                      </span>

                      {currentTarget && (
                        <button
                          type="button"
                          onClick={() => handleToggleSavePose(pose)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            isPoseSaved
                              ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                              : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                          }`}
                        >
                          {isPoseSaved ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>Saved to Trip</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>Save Pose to Trip</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Saved Poses Drawer for Selected Trip */}
      {currentTarget && currentTarget.savedPoses.length > 0 && (
        <section className="bg-white border border-[#E6DFD3] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0F172A]">
                Saved Poses for {currentTarget.label} ({currentTarget.savedPoses.length})
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                These poses stay attached to your itinerary inside My Trips.
              </p>
            </div>

            {currentTarget.id !== '__active_plan__' && (
              <button
                type="button"
                onClick={() => onOpenTrip(currentTarget.id)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>View inside Trip Itinerary →</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {currentTarget.savedPoses.map((saved) => (
              <div
                key={saved.id}
                className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#1D4ED8]">{saved.category}</span>
                    <span>{saved.location}</span>
                  </div>
                  <h4 className="mt-1 font-display text-sm font-bold text-[#0F172A]">
                    {saved.title}
                  </h4>
                  <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                    {saved.poseInstruction}
                  </p>
                  <p className="mt-2 text-[11px] text-[#64748B]">
                    <strong className="text-[#334155]">Spot:</strong> {saved.spotName} ·{' '}
                    {saved.cameraAngle}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onRemoveSavedPose(currentTarget.id, saved.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
