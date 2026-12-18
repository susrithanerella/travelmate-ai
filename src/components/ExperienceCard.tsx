import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ExperienceItem } from '../types/travel';
import { SafeImage } from './SafeImage';
import { formatINR } from '../utils/currency';

interface ExperienceCardProps {
  experience: ExperienceItem;
  onSelectExperience: (experience: ExperienceItem) => void;
}

export const ExperienceCard: React.FC<ExperienceCardProps> = ({
  experience,
  onSelectExperience,
}) => {
  return (
    <article className="group tm-card tm-card-interactive rounded-2xl overflow-hidden flex flex-col sm:flex-row">
      <div className="sm:w-52 aspect-[4/3] sm:aspect-auto shrink-0 overflow-hidden bg-[#F4EADC]">
        <SafeImage
          src={experience.image}
          alt={experience.title}
          fallbackLabel={experience.location}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#73645B] font-medium">
            <span className="font-semibold text-[#2F6E51]">{experience.category}</span>
            <span aria-hidden="true">·</span>
            <span>{experience.location}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{experience.duration}</span>
          </div>

          <h3 className="mt-2 font-display text-lg font-bold text-[#1F1815] leading-snug">
            {experience.title}
          </h3>

          <p className="mt-1.5 text-sm text-[#4A3F39] leading-relaxed">
            {experience.description}
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-[#EFE3D2] flex items-center justify-between gap-4">
          <div className="text-sm">
            <span className="font-mono tabular-nums font-semibold text-[#1F1815]">
              {formatINR(experience.pricePerPerson)}
            </span>
            <span className="text-xs text-[#73645B]"> / traveler · {experience.groupSize}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectExperience(experience)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] hover:bg-[#FCE5D2] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <span>Add to Plan</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
