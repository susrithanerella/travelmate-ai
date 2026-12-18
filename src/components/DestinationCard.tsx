import React from 'react';
import { Bookmark, ArrowRight } from 'lucide-react';
import type { DestinationItem } from '../types/travel';
import { SafeImage } from './SafeImage';
import { formatINR } from '../utils/currency';

interface DestinationCardProps {
  destination: DestinationItem;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onPlanDestination: (destination: DestinationItem) => void;
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  isSaved,
  onToggleSave,
  onPlanDestination,
}) => {
  return (
    <article className="group tm-card tm-card-interactive rounded-2xl overflow-hidden flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F4EADC]">
        <SafeImage
          src={destination.image}
          alt={`${destination.name}, ${destination.country}`}
          fallbackLabel={destination.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <button
          type="button"
          onClick={() => onToggleSave(destination.id)}
          aria-label={isSaved ? `Remove ${destination.name} from saved` : `Save ${destination.name}`}
          className={`absolute top-3 right-3 w-10 h-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer shadow-xs ${
            isSaved
              ? 'bg-[#B84A27] text-white border-[#B84A27]'
              : 'bg-white/95 text-[#1F1815] border-[#E7D9C6] hover:bg-white'
          }`}
        >
          <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-[#73645B] font-medium">
          <span>{destination.country}</span>
          <span aria-hidden="true">·</span>
          <span>{destination.bestSeason}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums font-semibold text-[#2F6E51]">
            {formatINR(destination.avgDailyBudget)}/day
          </span>
        </div>

        <h3 className="mt-2 font-display text-lg font-bold text-[#1F1815] leading-snug">
          {destination.name}
        </h3>

        <p className="mt-1.5 text-sm text-[#4A3F39] leading-relaxed line-clamp-2 flex-1">
          {destination.tagline}
        </p>

        <div className="mt-5 pt-4 border-t border-[#EFE3D2] flex items-center justify-between gap-3">
          <span className="text-xs text-[#73645B] tabular-nums">
            {destination.recommendedDays} days · {destination.topTransport}
          </span>
          <button
            type="button"
            onClick={() => onPlanDestination(destination)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B84A27] hover:text-[#94371A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>Plan Trip</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
