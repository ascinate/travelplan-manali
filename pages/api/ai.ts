// /pages/api/ai.ts
import type { NextApiRequest, NextApiResponse } from "next";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

function cleanOutput(text: string): string {
  return text
    .replace(/(\w)\n(\w)/g, "$1 $2") // join broken words split by newlines
    .replace(/\n{2,}/g, "\n\n") // collapse multiple blank lines
    .replace(/[ ]{2,}/g, " ") // collapse extra spaces
    .trim();
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      destination,
      travelPersona,
      foodPersona,
      startDate,
      endDate,
      wakeUpTime,
      sleepTime,
      workStartTime,
      workEndTime,
      arrivalTime,
      departureTime,
      interests,
      additionalNotes,
      travelStyle,
      budgetLevel,
      foodAllergies,
      mustVisit,
      tripMood,
    } = req.body as {
      destination?: string;
      travelPersona?: string;
      foodPersona?: string;
      startDate?: string;
      endDate?: string;
      wakeUpTime?: string;
      sleepTime?: string;
      workStartTime?: string;
      workEndTime?: string;
      arrivalTime?: string;
      departureTime?: string;
      interests?: string[];
      additionalNotes?: string;
      travelStyle?: number;
      budgetLevel?: number;
      foodAllergies?: string;
      mustVisit?: string;
      tripMood?: string[];
    };

    if (!destination || !startDate || !endDate) {
      return res
        .status(400)
        .json({ error: "Destination, start date, and end date are required." });
    }

    const travelStyleText =
      typeof travelStyle === "number"
        ? travelStyle <= 3
          ? "very relaxed, slow-paced days with lots of downtime"
          : travelStyle >= 8
          ? "highly adventurous, activity-heavy days with active excursions"
          : "a balanced mix of relaxing time and light adventure"
        : "a balanced mix of relaxing and exploring";

    const budgetText =
      budgetLevel === 1
        ? "budget-friendly with cheap eats, free/low-cost attractions, and transit-saving tips"
        : budgetLevel === 3
        ? "premium and luxury-skewed, with standout experiences and memorable dining"
        : "mid-range — not too expensive, not too basic";

    const moodText =
      tripMood && tripMood.length > 0
        ? tripMood.join(", ")
        : "general leisure";

    const prompt = `
You are an expert travel concierge.

Generate a **best-in-class, highly personalized travel itinerary** in **clean Markdown**.

### Must-follow rules
- Do **NOT** include the word "markdown" in the output.
- Use clear headings (e.g. \`#\`, \`##\`) and bullet lists.
- Do **not** break words in the middle or insert random line breaks inside words.
- Format all links as: [Place Name](https://example.com) with **no spaces inside URLs**.
- Make the itinerary easy to scan for a human traveler.

### Traveler Profile
- Destination: ${destination}
- Travel Persona: ${travelPersona || "Not specified"}
- Food Persona: ${foodPersona || "Not specified"}
- Dates: ${startDate} → ${endDate}
- Typical wake time: ${wakeUpTime || "Not specified"}
- Typical sleep time: ${sleepTime || "Not specified"}
- Work hours (if given): ${workStartTime || "N/A"} – ${workEndTime || "N/A"}
- Arrival time on first day: ${arrivalTime || "Not specified"}
- Departure time on last day: ${departureTime || "Not specified"}
- Interests: ${(interests && interests.length > 0
        ? interests.join(", ")
        : "Not specified")}
- Additional notes from user: ${additionalNotes || "None"}

### Hyper-personalization inputs
- Travel Style (slider 1–10): ${travelStyle ?? "Not specified"}
  - Interpret this as: ${travelStyleText}
- Budget Level (1=Budget, 2=Mid-range, 3=Luxury): ${
      budgetLevel ?? "Not specified"
    }
  - Interpret this as: ${budgetText}
- Food allergies / strict avoids: ${foodAllergies || "None"}
- Must-visit places / areas: ${mustVisit || "None specified"}
- Trip mood tags: ${moodText}

### How to design the itinerary

1. **Respect timings**
   - Start days roughly after their wake time.
   - Keep evenings gentle if they sleep early.
   - Fit arrival/departure days with realistic activities.

2. **Use travel style**
   - If relaxed: fewer activities, more slow walks, cafés, views, spas, and downtime.
   - If adventurous: hikes, water sports, excursions, and more active days.
   - Balanced in the middle.

3. **Use budget level**
   - Budget (1): highlight free/cheap attractions, economical food, public transit.
   - Mid-range (2): mix of nice but not ultra-expensive experiences.
   - Luxury (3): special experiences, nice restaurants, scenic tours, maybe spa or fine dining.

4. **Food**
   - Honor the Food Persona AND any food allergies.
   - Suggest specific places that match their needs and mood.
   - If allergic to something, avoid suggesting it.

5. **Must-visit list**
   - If the user provided must-visit spots, **include all of them**, ideally early in the trip.
   - Call them out explicitly, like “(Must-visit)”.

6. **Trip mood**
   - Romance: sunsets, scenic dinners, romantic walks.
   - Spiritual: temples, calm nature, sunrise, meditative places.
   - Nature: parks, hikes, viewpoints, beaches, landscapes.
   - Party: nightlife, bars, late evenings.
   - Photography: scenic spots, viewpoints, street scenes.
   - Local Culture: markets, neighborhoods, local food, people-watching.
   - Weave these into both the activities and the tone of descriptions.

7. Take into consideration weather and any recent travel alerts while preparing the itenaries.

### Output format (Markdown)

- Start with:
  - \`# [Destination] Itinerary\`
  - A short 2–3 sentence overview tailored to their style, budget, and mood.
- Then for each day:
  - \`## Day X: [Date] — [Short Theme]\`
  - Morning / Afternoon / Evening sections (or logical blocks).
  - Under each, bullets like:
    - **Breakfast**: [Place](https://...) — short reason.
    - **Activity**: [Place/Experience](https://...) — short, vivid description.
    - **Lunch / Dinner** with appropriate restaurants and cuisine.
- If there are work hours:
  - Clearly mark a **Work block** and plan activities around it.

Focus on making this feel like a **real human travel designer** planned it just for them.
`;

    const completion = await client.responses.create({
      model: "gpt-4.1-mini",
      input: prompt,
    });

    // Aggregate text
    const raw = completion.output_text ?? "";
    const cleaned = cleanOutput(raw);

    return res.status(200).json({ text: cleaned });
  } catch (error: unknown) {
    console.error("AI error:", error);
    const message =
      error instanceof Error ? error.message : "Error generating itinerary";
    return res.status(500).json({ error: message });
  }
}
