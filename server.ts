import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        retryOptions: { attempts: 1 },
      },
    });
  }
  return cachedAiClient;
}

const travelPlanSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Catchy editorial title for the trip itinerary.',
    },
    assistantMessage: {
      type: 'string',
      description:
        'A warm, friendly 2-sentence note from TRAVELMATE AI explaining the plan or the requested changes.',
    },
    budgetVerdict: {
      type: 'string',
      enum: ['Comfortable Fit', 'Smart Balance', 'Tight Fit'],
      description: 'Assessment of how well the requested budget fits the destination and duration.',
    },
    estimatedTotalCost: {
      type: 'number',
      description: 'Total estimated cost in Indian Rupees (INR) for all travelers combined.',
    },
    summary: {
      type: 'string',
      description: '2-3 sentence overview of the route, pacing, and value highlights.',
    },
    bestTimeNote: {
      type: 'string',
      description: 'Brief seasonal weather and departure timing note.',
    },
    budgetBreakdown: {
      type: 'object',
      properties: {
        transport: { type: 'number' },
        accommodation: { type: 'number' },
        food: { type: 'number' },
        activities: { type: 'number' },
        buffer: { type: 'number' },
      },
      required: ['transport', 'accommodation', 'food', 'activities', 'buffer'],
    },
    transportPlan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          direction: { type: 'string', enum: ['Outbound', 'Return', 'Local'] },
          mode: { type: 'string' },
          routeSummary: { type: 'string' },
          timingNote: { type: 'string' },
          estimatedCost: { type: 'number' },
        },
        required: ['direction', 'mode', 'routeSummary', 'timingNote', 'estimatedCost'],
      },
    },
    recommendedStays: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          neighborhood: { type: 'string' },
          style: { type: 'string' },
          pricePerNight: { type: 'number' },
          whyItFits: { type: 'string' },
        },
        required: ['name', 'neighborhood', 'style', 'pricePerNight', 'whyItFits'],
      },
    },
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayNumber: { type: 'integer' },
          theme: { type: 'string' },
          dailyEstimatedSpend: { type: 'number' },
          estimatedTimeRequired: {
            type: 'string',
            description: 'Estimated total active exploring time for this day, e.g. "6.5 hours"',
          },
          routeDistanceNote: {
            type: 'string',
            description:
              'Travel distance note ONLY when verified route data was provided in the prompt; otherwise state "Local neighborhood transfers (distance varies)".',
          },
          placesToExplore: {
            type: 'array',
            items: { type: 'string' },
            description: '3-4 key places or neighborhoods to explore on this day.',
          },
          visitingSequence: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ordered step-by-step visiting sequence for the day.',
          },
          photographySpots: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 specific scenic photography spots for this day.',
          },
          photographyPoseIdeas: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 creative, natural photography pose or framing ideas for these spots.',
          },
          slots: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timeOfDay: { type: 'string', enum: ['Morning', 'Afternoon', 'Evening'] },
                timeRange: { type: 'string' },
                title: { type: 'string' },
                description: { type: 'string' },
                location: { type: 'string' },
                estimatedCost: { type: 'number' },
                transitTip: { type: 'string' },
              },
              required: [
                'timeOfDay',
                'timeRange',
                'title',
                'description',
                'location',
                'estimatedCost',
                'transitTip',
              ],
            },
          },
        },
        required: [
          'dayNumber',
          'theme',
          'dailyEstimatedSpend',
          'estimatedTimeRequired',
          'routeDistanceNote',
          'placesToExplore',
          'visitingSequence',
          'photographySpots',
          'photographyPoseIdeas',
          'slots',
        ],
      },
    },
    packingTips: {
      type: 'array',
      items: { type: 'string' },
    },
    moneySavingTips: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'title',
    'assistantMessage',
    'budgetVerdict',
    'estimatedTotalCost',
    'summary',
    'bestTimeNote',
    'budgetBreakdown',
    'transportPlan',
    'recommendedStays',
    'days',
    'packingTips',
    'moneySavingTips',
  ],
};

const photographyGuideSchema = {
  type: 'object',
  properties: {
    location: {
      type: 'string',
      description: 'Confirmed tourist destination or landmark name.',
    },
    summary: {
      type: 'string',
      description:
        'A practical 2-sentence photography overview describing light, colors, architecture, or terrain at this location.',
    },
    spots: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Specific spot, overlook, alley, or monument name.' },
          bestTime: { type: 'string', description: 'Optimal time of day / light window.' },
          angleTip: { type: 'string', description: 'Recommended camera height, lens focal feel, or perspective.' },
          whyItWorks: { type: 'string', description: 'Why this spot frames travelers cleanly.' },
        },
        required: ['name', 'bestTime', 'angleTip', 'whyItWorks'],
      },
    },
    poses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Solo Travel', 'Friends Group', 'Natural Candid', 'Creative Scenic'],
          },
          title: { type: 'string', description: 'Short evocative pose name.' },
          poseInstruction: {
            type: 'string',
            description: 'Clear, natural, step-by-step posture, gaze, hand/foot placement, and movement instruction.',
          },
          cameraAngle: {
            type: 'string',
            description: 'Specific camera angle & lens tip (e.g., "Low-angle 0.5x wide from waist height", "Eye-level 2x portrait").',
          },
          lightingTip: {
            type: 'string',
            description: 'Practical lighting direction note (e.g., "Backlight 30 mins before sunset for warm rim glow").',
          },
          spotName: {
            type: 'string',
            description: 'Specific spot at the tourist location where this pose works best.',
          },
          framingNote: {
            type: 'string',
            description: 'Composition tip such as rule-of-thirds, leading lines, or foreground framing.',
          },
        },
        required: [
          'id',
          'category',
          'title',
          'poseInstruction',
          'cameraAngle',
          'lightingTip',
          'spotName',
          'framingNote',
        ],
      },
    },
  },
  required: ['location', 'summary', 'spots', 'poses'],
};

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: number; message?: string };
  if (anyErr.status === 429) return true;
  const msg = String(anyErr.message ?? '').toLowerCase();
  return msg.includes('429') || msg.includes('rate limit') || msg.includes('quota') || msg.includes('resource_exhausted');
}

function isTimeoutError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg = String((err as { message?: string }).message ?? '').toLowerCase();
  return msg.includes('timed out') || msg.includes('timeout') || msg.includes('aborted');
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function createWithRetry(
  prompt: string,
  systemInstruction: string,
  schema: Record<string, unknown> = travelPlanSchema
) {
  const attempts: { model: string; thinkingLevel: 'minimal' | 'low'; timeoutMs: number }[] = [
    { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal', timeoutMs: 26000 },
    { model: 'gemini-4-hydrogen', thinkingLevel: 'low', timeoutMs: 30000 },
  ];

  let lastError: unknown;

  for (const cfg of attempts) {
    try {
      return await withTimeout(
        getAiClient().interactions.create({
          model: cfg.model,
          input: prompt,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: cfg.thinkingLevel },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
          store: false,
        }),
        cfg.timeoutMs,
        `AI request (${cfg.model})`
      );
    } catch (err) {
      lastError = err;
      if (!isRateLimitError(err) && !isTimeoutError(err)) {
        // Still allow fallback to the secondary model in case of transient model error
        continue;
      }
    }
  }
  throw lastError;
}

interface CalculatedBudgetInput {
  minimumBudgetPerPerson?: number;
  transportationCostTotal?: number;
  hotelCostTotal?: number;
  additionalExpensesTotal?: number;
  totalEstimatedTripCost?: number;
  selectedHotelNightlyRate?: number;
  selectedHotelLabel?: string;
  selectedTransportLabel?: string;
  numberOfRooms?: number;
  verifiedDistanceKm?: number | null;
}

function applyDeterministicBudget(
  parsed: Record<string, unknown>,
  calc: CalculatedBudgetInput | undefined,
  budget: number
) {
  let finalBudgetBreakdown = parsed.budgetBreakdown;
  let finalEstimatedTotal = parsed.estimatedTotalCost;
  let finalVerdict = parsed.budgetVerdict;

  if (calc && typeof calc.totalEstimatedTripCost === 'number') {
    const transportVal = Number(calc.transportationCostTotal) || 0;
    const hotelVal = Number(calc.hotelCostTotal) || 0;
    const additionalVal = Number(calc.additionalExpensesTotal) || 0;
    const foodShare = Math.round(additionalVal * 0.52);
    const activitiesShare = Math.round(additionalVal * 0.36);
    const bufferShare = Math.max(additionalVal - foodShare - activitiesShare, 0);

    finalBudgetBreakdown = {
      transport: transportVal,
      accommodation: hotelVal,
      food: foodShare,
      activities: activitiesShare,
      buffer: bufferShare,
    };
    const computedTotal = Number(calc.totalEstimatedTripCost);
    finalEstimatedTotal = computedTotal;

    const ratio = computedTotal / Math.max(budget, 1);
    finalVerdict =
      ratio <= 0.85
        ? 'Comfortable Fit'
        : ratio <= 1.0
        ? 'Smart Balance'
        : 'Tight Fit';
  }

  return {
    budgetBreakdown: finalBudgetBreakdown,
    estimatedTotalCost: finalEstimatedTotal,
    budgetVerdict: finalVerdict,
  };
}

const SYSTEM_INSTRUCTION =
  'You are TRAVELMATE AI, a warm, friendly, and practical travel itinerary designer. ' +
  'Create realistic, geographically accurate, concise day-by-day travel itineraries tailored to the destination, ' +
  'departure time window, transportation preference, duration, and traveler interests. ' +
  'CRITICAL GROUNDING & SPEED RULES: ' +
  '1) NEVER invent live hotel availability (e.g., never say "2 rooms left", "available now", or "book at confirmed rate"). Describe stay styles and neighborhoods as sample recommendations only. ' +
  '2) NEVER invent confirmed ticket prices; express all monetary values in Indian Rupees (INR / ₹) and treat all costs as sample estimates aligned with the pre-calculated INR figures provided. ' +
  '3) Only cite intercity travel distance if a verified route distance in km is explicitly supplied in the prompt; for local sightseeing, state "Local neighborhood transfers (distance varies)". ' +
  '4) Keep slot descriptions crisp (1-2 sentences) so full trips generate rapidly. For every day, include 3-4 placesToExplore, an ordered visitingSequence, estimatedTimeRequired, 2-3 photographySpots, 2-3 creative photographyPoseIdeas, and 3 slots (Morning, Afternoon, Evening). ' +
  '5) Write assistantMessage in a friendly, helpful tone summarizing what you planned or adjusted.';

const PHOTOGRAPHY_SYSTEM_INSTRUCTION =
  'You are TRAVELMATE AI Photography Director, an approachable editorial travel photographer who coaches everyday travelers using smartphones or mirrorless cameras. ' +
  'Generate specific, location-accurate photography spot recommendations, camera angle instructions, and natural, unawkward pose ideas tailored to the exact tourist destination requested. ' +
  'Always cover all 4 pose categories evenly (Solo Travel, Friends Group, Natural Candid, Creative Scenic) with actionable posture, gaze, camera height/focal length, lighting, and framing tips. ' +
  'Never invent private access or restricted rooftop permissions; suggest real public viewpoints, streets, arches, waterfronts, and landmarks.';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'travelmate-ai' });
  });

  app.post('/api/trips/generate', async (req, res) => {
    const body = req.body ?? {};
    const startingLocation = String(body.startingLocation ?? '').trim();
    const destination = String(body.destination ?? '').trim();
    const durationDays = Math.min(Math.max(Number(body.durationDays) || 4, 1), 14);
    const startDate = String(body.startDate ?? '').trim() || 'Upcoming flexible dates';
    const returnDate = String(body.returnDate ?? '').trim();
    const departureTime = String(body.departureTime ?? 'Mid-Morning (08:30 – 12:00)').trim();
    const transportation = String(body.transportation ?? 'Flight').trim();
    const budget = Math.max(Number(body.budget) || 45000, 1000);
    const travelers = Math.min(Math.max(Number(body.travelers) || 1, 1), 12);
    const budgetPerPerson = Number(body.budgetPerPerson) || Math.round(budget / travelers);
    const pace = String(body.pace ?? 'Balanced').trim();
    const interests: string[] = Array.isArray(body.interests)
      ? body.interests.map((x: unknown) => String(x)).slice(0, 8)
      : [];
    const calc = body.calculatedBudget as CalculatedBudgetInput | undefined;
    const variationSeed = String(body.variationHint ?? '').trim();

    if (!startingLocation || !destination) {
      res.status(400).json({
        error: 'Please enter both a starting location and a destination.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets to generate AI travel plans.',
      });
      return;
    }

    const verifiedKm =
      calc?.verifiedDistanceKm && calc.verifiedDistanceKm > 0
        ? calc.verifiedDistanceKm
        : null;

    const prompt = [
      `Plan a complete ${durationDays}-day personalized trip for ${travelers} traveler(s).`,
      `Starting location: ${startingLocation}`,
      `Destination: ${destination}`,
      verifiedKm
        ? `Verified route distance (sample origin-to-destination): ~${verifiedKm} km.`
        : 'Route distance between origin and destination is unverified; do NOT invent exact km distances.',
      `Departure date: ${startDate}`,
      returnDate ? `Return date: ${returnDate}` : '',
      `Preferred departure time: ${departureTime}`,
      `Preferred primary transportation: ${transportation}${calc?.selectedTransportLabel ? ` (${calc.selectedTransportLabel})` : ''}`,
      `Budget per person: ₹${budgetPerPerson} INR (Total combined budget for ${travelers} traveler(s): ₹${budget} INR). Express all sample estimates in INR.`,
      calc?.selectedHotelLabel
        ? `Sample Stay Style: ${calc.selectedHotelLabel} (est. ₹${calc.selectedHotelNightlyRate}/night for ${calc.numberOfRooms ?? 1} room(s))`
        : '',
      calc?.totalEstimatedTripCost
        ? `Pre-calculated sample totals (INR) — Transport: ₹${calc.transportationCostTotal}, Hotel: ₹${calc.hotelCostTotal}, Additional Expenses: ₹${calc.additionalExpensesTotal}, Total Estimated Cost: ₹${calc.totalEstimatedTripCost}`
        : '',
      `Travel pace: ${pace}`,
      interests.length > 0 ? `Travel interests: ${interests.join(', ')}` : '',
      variationSeed ? `Special direction: ${variationSeed}` : '',
      `Generate ${durationDays} distinct itinerary days (dayNumber 1 through ${durationDays}) with placesToExplore, visitingSequence, estimatedTimeRequired, routeDistanceNote, photographySpots, creative photographyPoseIdeas, 2-3 sample stay styles (no live availability claims), outbound/return/local transport plan respecting ${departureTime}, 4 packing tips, and 4 money-saving tips.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await createWithRetry(prompt, SYSTEM_INSTRUCTION);
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI planner returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const grounded = applyDeterministicBudget(parsed, calc, budget);

      res.json({
        ...parsed,
        ...grounded,
        verifiedDistanceKm: verifiedKm ?? undefined,
        startingLocation,
        destination,
        durationDays,
        startDate,
        departureTime,
        transportation,
        travelers,
        totalBudget: budget,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to generate travel plan right now.';
      console.error('Gemini trip generation error:', message);
      const status = isTimeoutError(error) ? 504 : isRateLimitError(error) ? 429 : 500;
      res.status(status).json({
        error: isTimeoutError(error)
          ? 'Trip generation took longer than expected. Please try again — your route and budget choices are still saved.'
          : isRateLimitError(error)
          ? 'The AI planner is handling high demand right now. Please wait a few seconds and click Try Again.'
          : `Failed to generate itinerary: ${message}`,
      });
    }
  });

  app.post('/api/trips/refine', async (req, res) => {
    const body = req.body ?? {};
    const currentPlan = body.currentPlan as Record<string, unknown> | undefined;
    const instruction = String(body.instruction ?? '').trim();
    const actionType = String(body.actionType ?? 'custom').trim();
    const calc = body.calculatedBudget as CalculatedBudgetInput | undefined;

    if (!currentPlan || !instruction) {
      res.status(400).json({
        error: 'Current trip plan and refinement instruction are required.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets to refine your itinerary.',
      });
      return;
    }

    const startingLocation = String(currentPlan.startingLocation ?? '');
    const destination = String(currentPlan.destination ?? '');
    const durationDays = Number(currentPlan.durationDays) || 4;
    const startDate = String(currentPlan.startDate ?? '');
    const departureTime = String(currentPlan.departureTime ?? '');
    const transportation = String(body.transportation ?? currentPlan.transportation ?? 'Flight');
    const travelers = Number(currentPlan.travelers) || 1;
    const budget = Number(body.budget ?? currentPlan.totalBudget) || 45000;
    const verifiedKm =
      calc?.verifiedDistanceKm && calc.verifiedDistanceKm > 0
        ? calc.verifiedDistanceKm
        : typeof currentPlan.verifiedDistanceKm === 'number'
        ? currentPlan.verifiedDistanceKm
        : null;

    const compactCurrentDays = Array.isArray(currentPlan.days)
      ? currentPlan.days.map((d: Record<string, unknown>) => ({
          dayNumber: d.dayNumber,
          theme: d.theme,
          placesToExplore: d.placesToExplore,
          slots: Array.isArray(d.slots)
            ? d.slots.map((s: Record<string, unknown>) => ({
                timeOfDay: s.timeOfDay,
                title: s.title,
                location: s.location,
              }))
            : [],
        }))
      : [];

    const prompt = [
      `Refine this existing ${durationDays}-day trip from ${startingLocation} to ${destination} for ${travelers} traveler(s).`,
      `Action mode: ${actionType}`,
      `User request: "${instruction}"`,
      verifiedKm
        ? `Verified route distance (sample origin-to-destination): ~${verifiedKm} km.`
        : 'Do NOT invent unverified km distances.',
      `Departure date: ${startDate} | Departure window: ${departureTime} | Transport: ${transportation}`,
      `Total budget cap: ₹${budget} INR. Express all sample estimates in INR.`,
      calc?.totalEstimatedTripCost
        ? `Pre-calculated sample totals (INR) — Transport: ₹${calc.transportationCostTotal}, Hotel: ₹${calc.hotelCostTotal}, Additional Expenses: ₹${calc.additionalExpensesTotal}, Total Estimated Cost: ₹${calc.totalEstimatedTripCost}`
        : '',
      `Current itinerary summary: ${JSON.stringify(compactCurrentDays)}`,
      `Return the updated complete ${durationDays}-day itinerary (all days 1..${durationDays}) with placesToExplore, visitingSequence, estimatedTimeRequired, routeDistanceNote, photographySpots, photographyPoseIdeas, slots, and a friendly assistantMessage explaining what changed.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await createWithRetry(prompt, SYSTEM_INSTRUCTION);
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI assistant returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const grounded = applyDeterministicBudget(parsed, calc, budget);

      res.json({
        ...parsed,
        ...grounded,
        verifiedDistanceKm: verifiedKm ?? undefined,
        startingLocation,
        destination,
        durationDays,
        startDate,
        departureTime,
        transportation,
        travelers,
        totalBudget: budget,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to refine itinerary right now.';
      console.error('Gemini trip refinement error:', message);
      const status = isTimeoutError(error) ? 504 : isRateLimitError(error) ? 429 : 500;
      res.status(status).json({
        error: isTimeoutError(error)
          ? 'Updating your itinerary timed out. Please try your request again.'
          : isRateLimitError(error)
          ? 'The AI planner is busy right now. Please try again in a few seconds.'
          : `Failed to update itinerary: ${message}`,
      });
    }
  });

  app.post('/api/photography/suggest', async (req, res) => {
    const body = req.body ?? {};
    const location = String(body.location ?? '').trim();
    const landmarkFocus = String(body.landmarkFocus ?? '').trim();
    const lightingMood = String(body.lightingMood ?? 'Any Time of Day').trim();
    const travelers = Math.min(Math.max(Number(body.travelers) || 2, 1), 12);

    if (!location) {
      res.status(400).json({
        error: 'Please enter or select a tourist location to get photography suggestions.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets to generate AI photography suggestions.',
      });
      return;
    }

    const prompt = [
      `Create a location-specific travel photography & pose guide for: ${location}.`,
      landmarkFocus ? `Specific neighborhood or landmark focus: ${landmarkFocus}.` : '',
      `Preferred lighting / time window: ${lightingMood}.`,
      `Typical party size: ${travelers} traveler(s).`,
      'Requirements:',
      '1. Provide 4 or 5 specific, real-world Recommended Photo Spots at this destination (spots array), each with bestTime, camera angleTip, and whyItWorks.',
      '2. Provide exactly 8 pose suggestions (poses array): 2 for "Solo Travel", 2 for "Friends Group", 2 for "Natural Candid", and 2 for "Creative Scenic".',
      '3. Give each pose a distinct id (e.g. "pose-1" .. "pose-8"), vivid title, practical poseInstruction (what to do with hands, feet, head, props, or walking motion), specific cameraAngle (e.g., low angle 0.5x wide, waist-level 2x portrait, over-the-shoulder framing), lightingTip, spotName (matching the destination), and framingNote.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await createWithRetry(
        prompt,
        PHOTOGRAPHY_SYSTEM_INSTRUCTION,
        photographyGuideSchema
      );
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI Photography Assistant returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        ...parsed,
        location: String(parsed.location || location),
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to generate photography suggestions right now.';
      console.error('Gemini photography assistant error:', message);
      const status = isTimeoutError(error) ? 504 : isRateLimitError(error) ? 429 : 500;
      res.status(status).json({
        error: isTimeoutError(error)
          ? 'Photography guide generation timed out. Please try again.'
          : isRateLimitError(error)
          ? 'The AI Photography Assistant is busy right now. Please try again shortly.'
          : `Failed to generate photography suggestions: ${message}`,
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRAVELMATE AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
