import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { ScanItem } from "@/lib/scans";

const apiKey = process.env.GEMINI_API_KEY;
const isGeminiMock = !apiKey || apiKey === "your-gemini-api-key";
const genAI = isGeminiMock ? null : new GoogleGenerativeAI(apiKey!);

const INSIGHTS_PROMPT = `
You are an expert environmental scientist and personal sustainability coach.
Analyze the user's product scan history provided in the JSON format. 

Generate a structured, personalized sustainability analysis report.
Focus on identifying:
1. Top 1-2 emission-contributing product categories.
2. Specific scanned products with high transportation footprints due to long-distance shipping.
3. Packaging-related environmental impact from the user's choices.
4. Suggestions: 3 highly specific, actionable, and encouraging recommendations to reduce their overall footprint.

Respond ONLY with a valid raw JSON object. Do not include markdown fences, preambles, or additional text.
Structure your JSON as:
{
  "topCategories": ["Beverages", "Household"],
  "topCategoriesReason": "A detailed explanation of why these categories dominate, citing their total emissions and average scores.",
  "highTransportProducts": ["Aluminum Sparkling Water (Liquid Death)"],
  "highTransportReason": "Detailing the transport impact, listing key culprits that were transported long distances (e.g. Austria).",
  "packagingImpactText": "A detailed paragraph analyzing the user's plastic vs paper packaging choices and how it impacts circularity.",
  "suggestions": [
    "Switch from imported carbonated water to home-carbonated tap water using a reusable bottle.",
    "Try detergent laundry sheets in cardboard envelopes rather than buying liquid soap in plastic bottles.",
    "Look for domestic plant-dairy milks manufactured within your country to cut transport miles."
  ]
}
`.trim();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { scans }: { scans: ScanItem[] } = body;

    if (!scans || scans.length === 0) {
      return NextResponse.json({
        topCategories: ["No scans yet"],
        topCategoriesReason: "Once you scan some items, we will show your highest carbon categories here.",
        highTransportProducts: [],
        highTransportReason: "Add scans of products to analyze transportation emissions.",
        packagingImpactText: "No packaging data available. Scan items to analyze recyclability.",
        suggestions: [
          "Start scanning product barcodes or packaging labels using the Camera Scanner.",
          "Check the carbon score of everyday items in your kitchen or bathroom.",
          "Explore the eco recommendations on scanned items to find green tips."
        ]
      });
    }

    // If Gemini key is missing, perform a rule-based intelligent analysis
    if (isGeminiMock || !genAI) {
      console.log("[CarbonLens Insights] Gemini key absent — running local analyzer.");

      // Calculate category emissions
      const categoryEmissions: Record<string, number> = {};
      const categoryCounts: Record<string, number> = {};
      scans.forEach(scan => {
        const cat = scan.category || "General";
        categoryEmissions[cat] = (categoryEmissions[cat] || 0) + scan.rawEmissions.total_kg_co2e;
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      });

      // Find top categories
      const sortedCats = Object.entries(categoryEmissions)
        .sort((a, b) => b[1] - a[1])
        .map(entry => entry[0]);
      
      const topCat = sortedCats[0] || "General";
      const secondCat = sortedCats[1] || "";
      const topCategories = secondCat ? [topCat, secondCat] : [topCat];
      
      const topCategoriesReason = `Your carbon footprint is primarily driven by products in the ${topCat} category, which accounts for ${categoryEmissions[topCat].toFixed(2)} kg CO₂e across ${categoryCounts[topCat]} items. ${
        secondCat ? `This is followed by ${secondCat} which contributes ${categoryEmissions[secondCat].toFixed(2)} kg CO₂e.` : "Keep tracking to compare other categories."
      }`;

      // Find high transport items (transport score < 70)
      const highTransportScans = scans.filter(s => s.carbonScore.transportation < 70);
      const highTransportProducts = highTransportScans.map(s => `${s.productName} (${s.brand})`);
      
      let highTransportReason = "Your transportation footprint is in a healthy range. Sourcing products locally helps maintain low logisitical miles.";
      if (highTransportScans.length > 0) {
        const worst = highTransportScans[0];
        highTransportReason = `Several products you scanned have high shipping footprints. For instance, ${worst.productName} by ${worst.brand} was manufactured in ${worst.manufacturingLocation}, requiring extensive logistics and increasing its footprint.`;
      }

      // Analyze packaging circularity
      const plasticScans = scans.filter(s => s.packagingType.toLowerCase().includes("plastic") || s.packagingType.toLowerCase().includes("bottle") || s.packagingType.toLowerCase().includes("foil"));
      const ecoPackScans = scans.filter(s => s.packagingType.toLowerCase().includes("cardboard") || s.packagingType.toLowerCase().includes("paper") || s.packagingType.toLowerCase().includes("biodegradable") || s.packagingType.toLowerCase().includes("no packaging"));
      
      let packagingImpactText = "Your packaging selections demonstrate circularity. You are actively choosing items in cardboard or minimal wrappers.";
      if (plasticScans.length > ecoPackScans.length) {
        packagingImpactText = `A large share (${plasticScans.length} out of ${scans.length} scans) of your logged items use non-circular packaging like plastic bottles or polymer foils. Switching to cardboard or naked items will greatly enhance your score.`;
      }

      // Generate smart suggestions based on user data
      const suggestions: string[] = [];
      
      // Suggestion 1: Category specific
      if (topCat === "Beverages") {
        suggestions.push("Look for beverage brands that bottle in aluminum cans or glass instead of single-use PET plastic, or brew tea/coffee from dry loose leaf.");
      } else if (topCat === "Food" || topCat === "Snacks") {
        suggestions.push("Focus on incorporating more whole grains, oats, and vegetables into your grocery cart to displace higher-intensity dairy or meat items.");
      } else {
        suggestions.push("Consider purchasing concentrated liquid refills or bar alternatives for household soaps to avoid shipping unnecessary weight.");
      }

      // Suggestion 2: Transportation specific
      if (highTransportScans.length > 0) {
        const worst = highTransportScans[0];
        suggestions.push(`Look for domestic or local regional substitutes for ${worst.productName} to avoid the long-haul freight emissions from ${worst.manufacturingLocation}.`);
      } else {
        suggestions.push("Try shopping at community farmer's markets or choosing locally harvested seasonal fruits to reduce agricultural transport miles.");
      }

      // Suggestion 3: Packaging specific
      if (plasticScans.length > 0) {
        suggestions.push("Bring reusable mesh produce bags when buying groceries to skip single-use packaging bags at the retail checkout counter.");
      } else {
        suggestions.push("Support refill retail models or buy items in bulk sizes (multi-servings) to reduce the ratio of packaging mass to actual product weight.");
      }

      // Simulate a small delay for premium UX
      await new Promise(r => setTimeout(r, 600));

      return NextResponse.json({
        topCategories,
        topCategoriesReason,
        highTransportProducts: highTransportProducts.slice(0, 2),
        highTransportReason,
        packagingImpactText,
        suggestions
      });
    }

    // Call live Gemini API if key is present
    console.log("[CarbonLens Insights] Calling Gemini API for footprint behavior analysis...");
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    // Format scan history to reduce token usage and keep prompt clear
    const scanDataSummary = scans.map(s => ({
      productName: s.productName,
      brand: s.brand,
      category: s.category,
      packagingType: s.packagingType,
      manufacturingLocation: s.manufacturingLocation,
      carbonScore: s.carbonScore,
      emissions_kg: s.rawEmissions.total_kg_co2e
    }));

    const prompt = `${INSIGHTS_PROMPT}\n\nUser Scan History:\n${JSON.stringify(scanDataSummary, null, 2)}`;
    
    const result = await model.generateContent(prompt);
    const rawText = result.response.text();
    
    let cleanText = rawText.trim();
    if (cleanText.startsWith("```")) {
      cleanText = cleanText.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    }

    const insights = JSON.parse(cleanText);
    return NextResponse.json(insights);

  } catch (error: any) {
    console.error("[CarbonLens Insights] Insights generation failed:", error);
    return NextResponse.json(
      { error: "Failed to generate insights: " + (error.message || "unknown") },
      { status: 500 }
    );
  }
}
