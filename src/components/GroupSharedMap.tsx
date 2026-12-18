import React, { useEffect, useState } from 'react';
import { Compass, MapPin, Navigation, RefreshCw } from 'lucide-react';
import type { GroupItineraryStop, GroupMember } from '../types/travel';

interface GroupSharedMapProps {
  destination: string;
  members: GroupMember[];
  itineraryStops: GroupItineraryStop[];
  isUserLocationShared: boolean;
  currentUserName: string;
  onToggleUserLocation: () => void;
  onSimulateCheckIn: () => void;
}

export const GroupSharedMap: React.FC<GroupSharedMapProps> = ({
  destination,
  members,
  itineraryStops,
  isUserLocationShared,
  currentUserName,
  onToggleUserLocation,
  onSimulateCheckIn,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    members.find((m) => m.locationSharingEnabled)?.id || members[0]?.id || null
  );

  useEffect(() => {
    setSelectedMemberId((prev) => {
      const stillVisible = members.some(
        (m) => m.id === prev && m.locationSharingEnabled
      );
      if (stillVisible) return prev;
      return members.find((m) => m.locationSharingEnabled)?.id || members[0]?.id || null;
    });
  }, [destination, members]);

  const visibleMembers = members.filter((m) => m.locationSharingEnabled);
  const selectedMember =
    visibleMembers.find((m) => m.id === selectedMemberId) ||
    visibleMembers[0] ||
    null;

  const stopPins = itineraryStops.slice(0, 5).map((stop, idx) => ({
    id: stop.id,
    title: stop.location,
    day: stop.dayNumber,
    x: 20 + ((idx * 19 + 11) % 62),
    y: 24 + ((idx * 23 + 15) % 54),
  }));

  return (
    <div className="tm-card rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Map Header & Location-Sharing Toggle */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#1F1815]">
            Shared Group Map · {destination}
          </h3>
          <p className="text-xs text-[#4A3F39] mt-0.5">
            Simulated member check-ins and landmark pins. Toggle location sharing to show or pause your pin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Location Sharing Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={isUserLocationShared}
            onClick={onToggleUserLocation}
            className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              isUserLocationShared
                ? 'bg-[#EDF6F0] border-[#BBD8C7] text-[#2F6E51]'
                : 'bg-[#FBF6EE] border-[#E7D9C6] text-[#4A3F39]'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>
              Share My Location: {isUserLocationShared ? 'On' : 'Paused'}
            </span>
          </button>

          <button
            type="button"
            onClick={onSimulateCheckIn}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-xs font-semibold text-[#1F1815] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#B84A27]" />
            <span>Simulate Check-in Update</span>
          </button>
        </div>
      </div>

      {/* Interactive Map Canvas + Active Pin Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 relative rounded-2xl border border-[#E7D9C6] bg-[#F4EADC] overflow-hidden min-h-[340px]">
          {/* Cartographic Vector Base (Warm Beige, Sage Parks, Coastal Teal-Blue Waterway) */}
          <svg
            viewBox="0 0 800 460"
            className="absolute inset-0 w-full h-full object-cover"
            aria-label={`Simulated shared travel map of ${destination}`}
          >
            <rect width="800" height="460" fill="#F6EFE4" />
            {/* Park & Green Zones */}
            <path
              d="M 60 50 Q 190 25 250 130 Q 210 210 85 170 Z"
              fill="#DCEADF"
            />
            <path
              d="M 550 280 Q 690 240 755 345 Q 690 435 535 390 Z"
              fill="#DCEADF"
            />
            {/* Waterway / River */}
            <path
              d="M -20 350 C 160 280, 290 365, 470 250 C 610 160, 710 190, 820 120"
              fill="none"
              stroke="#C9E1E6"
              strokeWidth="34"
              strokeLinecap="round"
            />
            {/* Secondary Grid Roads */}
            <g stroke="#E6DAC8" strokeWidth="2">
              <line x1="0" y1="115" x2="800" y2="115" />
              <line x1="0" y1="225" x2="800" y2="225" />
              <line x1="0" y1="335" x2="800" y2="335" />
              <line x1="160" y1="0" x2="160" y2="460" />
              <line x1="340" y1="0" x2="340" y2="460" />
              <line x1="520" y1="0" x2="520" y2="460" />
              <line x1="680" y1="0" x2="680" y2="460" />
            </g>
            {/* Primary Transit Corridor */}
            <path
              d="M 90 410 Q 320 265 465 210 T 720 75"
              fill="none"
              stroke="#E1C9B4"
              strokeWidth="5"
              strokeDasharray="8 6"
            />
          </svg>

          {/* Top-Left Destination Watermark Label */}
          <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-white/95 border border-[#E7D9C6] text-xs font-semibold text-[#1F1815] flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-[#B84A27]" />
            <span>{destination} · Prototype Map</span>
          </div>

          {/* Itinerary Stop Landmarks */}
          {stopPins.map((stop) => (
            <div
              key={stop.id}
              style={{ left: `${stop.x}%`, top: `${stop.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <div className="flex flex-col items-center">
                <div className="w-6 h-6 rounded-full bg-white border border-[#9E8B7B] text-[#4A3F39] flex items-center justify-center shadow-xs">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <span className="mt-1 px-2 py-0.5 rounded bg-white/95 border border-[#E7D9C6] text-[10px] font-medium text-[#4A3F39] whitespace-nowrap max-w-[130px] truncate">
                  D{stop.day}: {stop.title}
                </span>
              </div>
            </div>
          ))}

          {/* Active Member Location Pins */}
          {visibleMembers.map((member) => {
            const isCurrentUser = member.name === currentUserName;
            const isFocused = selectedMember?.id === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => setSelectedMemberId(member.id)}
                style={{ left: `${member.mapX}%`, top: `${member.mapY}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-display font-bold border-2 transition-transform shadow-sm ${
                    isFocused ? 'scale-110' : 'group-hover:scale-105'
                  } ${
                    isCurrentUser
                      ? 'bg-[#2F6E51] text-white border-white'
                      : 'bg-[#B84A27] text-white border-white'
                  }`}
                >
                  {member.initials}
                </span>
                <span
                  className={`mt-1 px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap border ${
                    isFocused
                      ? 'bg-[#1F1815] text-white border-[#1F1815]'
                      : 'bg-white text-[#1F1815] border-[#E7D9C6]'
                  }`}
                >
                  {isCurrentUser ? `${member.name} (You)` : member.name}
                </span>
              </button>
            );
          })}

          {visibleMembers.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/65 backdrop-blur-[1px] p-6 text-center">
              <div className="max-w-xs bg-white border border-[#E7D9C6] rounded-xl p-4 shadow-sm">
                <p className="text-sm font-bold text-[#1F1815]">
                  No active member pins shared
                </p>
                <p className="mt-1 text-xs text-[#4A3F39]">
                  Turn on “Share My Location” above to display your pin on the group map.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Selected Pin & Member Location List */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-4 bg-[#FBF6EE] border border-[#E7D9C6] rounded-2xl p-4">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#4A3F39]">
              Shared Member Locations ({visibleMembers.length} active)
            </p>

            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {members.map((member) => {
                const isSelected = selectedMember?.id === member.id;
                const isYou = member.name === currentUserName;
                return (
                  <button
                    key={member.id}
                    type="button"
                    disabled={!member.locationSharingEnabled}
                    onClick={() => setSelectedMemberId(member.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      !member.locationSharingEnabled
                        ? 'bg-white/60 border-[#EFE3D2] opacity-65 cursor-default'
                        : isSelected
                        ? 'bg-[#FFF5EB] border-[#B84A27] cursor-pointer'
                        : 'bg-white border-[#E7D9C6] hover:bg-[#F4EADC] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1F1815] truncate">
                        {member.name}
                        {isYou ? ' (You)' : ''}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          member.locationSharingEnabled
                            ? 'text-[#2F6E51]'
                            : 'text-[#73645B]'
                        }`}
                      >
                        {member.locationSharingEnabled ? 'Sharing' : 'Paused'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4A3F39] truncate">
                      {member.lastCheckIn}
                    </p>
                    <p className="mt-0.5 font-mono tabular-nums text-[10px] text-[#73645B]">
                      {member.locationSharingEnabled
                        ? `${member.lat.toFixed(4)}, ${member.lng.toFixed(4)} · ${member.lastUpdated}`
                        : member.lastUpdated}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7D9C6] text-[11px] text-[#73645B]">
            Ready for live GPS/Firestore sync via the collaboration adapter.
          </div>
        </div>
      </div>
    </div>
  );
};
