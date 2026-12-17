import { IMAGES } from '../data/sampleTravelData';

export interface ReferenceImageMatch {
  image: string | null;
  caption: string | null;
}

const LOCATION_REFERENCE_RULES: {
  keywords: string[];
  image: string;
  caption: string;
}[] = [
  {
    keywords: ['kyoto', 'higashiyama', 'gion', 'arashiyama', 'kiyomizu', 'ninenzaka', 'uji'],
    image: IMAGES.kyotoStreet,
    caption: 'Higashiyama wooden street & evening lanterns (local reference)',
  },
  {
    keywords: ['lisbon', 'alfama', 'sintra', 'belem', 'belém', 'tagus', 'miradouro', 'baixa'],
    image: IMAGES.lisbonCoast,
    caption: 'Lisbon hillside overlook & riverfront vista (local reference)',
  },
  {
    keywords: ['swiss', 'bernina', 'engadin', 'moritz', 'pontresina', 'landwasser', 'alps', 'val roseg'],
    image: IMAGES.swissRail,
    caption: 'Alpine viaduct & mountain rail landscape (local reference)',
  },
  {
    keywords: ['ubud', 'bali', 'sidemen', 'tegallalang', 'campuhan'],
    image: IMAGES.baliTerraces,
    caption: 'Ubud terraced rice valley at sunrise (local reference)',
  },
  {
    keywords: ['amalfi', 'positano', 'capri', 'ravello'],
    image: IMAGES.amalfiCove,
    caption: 'Amalfi limestone cliffside cove & harbor (local reference)',
  },
  {
    keywords: ['sorrento', 'naples', 'mediterranean coast'],
    image: IMAGES.heroMediterranean,
    caption: 'Sunlit coastal terrace overlooking the sea (local reference)',
  },
];

/**
 * Returns a relevant reference image ONLY when our curated visual library has an
 * authentic match for the selected tourist location or landmark.
 * Returns null otherwise so no unrelated photos are shown.
 */
export function matchRelevantReferenceImage(
  location: string,
  spotName?: string
): ReferenceImageMatch {
  const haystack = `${location} ${spotName ?? ''}`.toLowerCase();
  for (const rule of LOCATION_REFERENCE_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return {
        image: rule.image,
        caption: rule.caption,
      };
    }
  }
  return { image: null, caption: null };
}
