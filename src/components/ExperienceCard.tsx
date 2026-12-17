import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ExperienceItem } from '../types/travel';
import { SafeImage } from './SafeImage';

interface ExperienceCardProps {
  experience: ExperienceItem;
  onSelectExperience: (experience: ExperienceItem) => void;
}

export const ExperienceCard: React.FC<ExperienceCardProps> = ({
  experience,
  onSelectExperience,
}) => {
  return (
    <article className="group bg-white border border-[#E6DFD3] rounded-2xl overflow-hidden flex flex-col sm:flex-row">
      <div className="sm:w-52 aspect-[4/3] sm:aspect-auto shrink-0 overflow-hidden bg-[#F4EFE6]">
        <SafeImage
          src={experience.image}
          alt={experience.title}
          fallbackLabel={experience.location}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] font-medium">
            <span>{experience.category}</span>
            <span aria-hidden="true">·</span>
            <span>{experience.location}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{experience.duration}</span>
          </div>

          <h3 className="mt-2 font-display text-lg font-bold text-[#0F172A] leading-snug">
            {experience.title}
          </h3>

          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            {experience.description}
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-[#EFE9DD] flex items-center justify-between gap-4">
          <div className="text-sm">
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              ${experience.pricePerPerson}
            </span>
            <span className="text-xs text-[#64748B]"> / traveler · {experience.groupSize}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectExperience(experience)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <span>Add to Plan</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
