import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { calculateCarbonScore } from "@/lib/carbonEngine";

// ─── Gemini Setup ────────────────────────────────────────────
const apiKey = process.env.GEMINI_API_KEY;
const isGeminiMock = !apiKey || apiKey === "your-gemini-api-key";
const genAI = isGeminiMock ? null : new GoogleGenerativeAI(apiKey!);

// Gemini's job: ONLY extract product attributes from the image.
// Carbon scoring is handled by the Carbon Intelligence Engine.
const EXTRACTION_PROMPT = `
You are a precise product-label reader for a sustainability platform.

Analyze the packaged product in this image and extract the following fields.
Respond ONLY with a valid raw JSON object — no markdown, no explanation, no code fences.

{
  "productName": "Common consumer-facing product name",
  "brand": "Brand name, or 'Unknown'",
  "category": "One of: Food, Beverages, Snacks, Personal Care, Cosmetics, Household, Cleaning Products, Electronics, Clothing, Activewear, Toys, Pharmaceuticals, Other",
  "ingredients": ["Array of main ingredients or base materials visible on label. Max 10 items. Empty array if none visible."],
  "manufacturingLocation": "City and/or Country of manufacture from label (e.g. 'Hanoi, Vietnam'). If not visible, make a reasonable geographic estimate based on brand origin.",
  "packagingType": "Describe primary packaging material precisely (e.g. 'Kraft paper box', 'PET plastic bottle', 'Aluminum can', 'Glass jar', 'Foil and recycled paper wrap', 'No packaging (hangtag only)')"
}

Rules:
- Extract ONLY what is factually visible or well-known about the brand. Do not invent data.
- For manufacturingLocation, prefer "City, Country" format.
- For packagingType, be specific about the material (PET, HDPE, kraft paper, aluminium, glass, bioplastic, etc.)
- ingredients should list actual chemical or natural components, not marketing claims.
`.trim();

// ─── Mock Extractions (used when Gemini key is absent) ────────
const MOCK_EXTRACTIONS = [
  {
    productName: "Bamboo Toothbrush",
    brand: "Green Brush Co.",
    category: "Personal Care",
    ingredients: ["Organic Bamboo", "Nylon-6 Bristles", "Natural Plant Wax Coating"],
    manufacturingLocation: "Vietnam",
    packagingType: "Kraft Paper Box",
  },
  {
    productName: "Artisan Dark Chocolate Bar",
    brand: "Cocoa Canopy",
    category: "Snacks",
    ingredients: ["Organic Cocoa Beans", "Raw Cane Sugar", "Cocoa Butter", "Vanilla Extract"],
    manufacturingLocation: "Ecuador",
    packagingType: "Foil and Recycled Paper Wrap",
  },
  {
    productName: "Stainless Steel Water Bottle",
    brand: "Hydro-Loop",
    category: "Activewear",
    ingredients: ["Food-Grade 18/8 Stainless Steel", "Silicone Gasket"],
    manufacturingLocation: "China",
    packagingType: "No Packaging (Hangtag Only)",
  },
  {
    productName: "Oat Milk",
    brand: "Oatly",
    category: "Beverages",
    ingredients: ["Oats", "Water", "Sunflower Oil", "Salt"],
    manufacturingLocation: "Sweden",
    packagingType: "Tetra Pak",
  },
  {
    productName: "Organic Peanut Butter",
    brand: "Wild Friends",
    category: "Food",
    ingredients: ["Organic Peanuts", "Palm Oil", "Salt", "Honey"],
    manufacturingLocation: "USA",
    packagingType: "Glass Jar",
  },
];

// ─── Helper ───────────────────────────────────────────────────
function fileToGenerativePart(base64Data: string, mimeType: string) {
  return { inlineData: { data: base64Data, mimeType } };
}

function cleanJsonString(raw: string): string {
  let s = raw.trim();
  // Strip markdown fences if Gemini adds them despite instructions
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  }
  return s;
}

// ─── POST /api/analyze ────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { image, mimeType, userLocation } = body;

    if (!image) {
      return NextResponse.json(
        { error: "Image data is required" },
        { status: 400 }
      );
    }

    const base64Clean = image.replace(/^data:image\/\w+;base64,/, "");
    const activeMimeType = mimeType || "image/jpeg";

    // ── Phase 1: Extract product attributes ──────────────────
    let extracted: {
      productName: string;
      brand: string;
      category: string;
      ingredients: string[];
      manufacturingLocation: string;
      packagingType: string;
    };

    if (isGeminiMock || !genAI) {
      console.log("[CarbonLens] Gemini key absent — using mock extraction.");
      await new Promise((r) => setTimeout(r, 800)); // simulate latency
      extracted = MOCK_EXTRACTIONS[Math.floor(Math.random() * MOCK_EXTRACTIONS.length)];
    } else {
      console.log("[CarbonLens] Calling Gemini Vision for attribute extraction...");
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const imagePart = fileToGenerativePart(base64Clean, activeMimeType);
      const result = await model.generateContent([EXTRACTION_PROMPT, imagePart]);
      const raw = result.response.text();
      const clean = cleanJsonString(raw);
      extracted = JSON.parse(clean);
    }

    console.log("[CarbonLens] Extracted attributes:", JSON.stringify(extracted, null, 2));

    // ── Phase 2: Run Carbon Intelligence Engine ───────────────
    console.log("[CarbonLens] Running Carbon Intelligence Engine...");
    const carbonResult = await calculateCarbonScore({
      ingredients: extracted.ingredients ?? [],
      packagingType: extracted.packagingType ?? "",
      manufacturingLocation: extracted.manufacturingLocation ?? "",
      category: extracted.category ?? "",
      userLocation: userLocation ?? undefined,
    });

    console.log(
      "[CarbonLens] Carbon scores →",
      JSON.stringify(carbonResult.carbonScore, null, 2)
    );
    console.log(
      "[CarbonLens] Raw emissions (kg CO₂e) →",
      JSON.stringify(carbonResult.rawEmissions, null, 2)
    );
    console.log(
      "[CarbonLens] Transport →",
      `${carbonResult.transportDetails.distanceKm} km via ${carbonResult.transportDetails.mode}`
    );

    // ── Phase 3: Build & return unified response ──────────────
    return NextResponse.json({
      // Product attributes from Gemini (or mock)
      productName: extracted.productName,
      brand: extracted.brand,
      category: extracted.category,
      ingredients: extracted.ingredients,
      manufacturingLocation: extracted.manufacturingLocation,
      packagingType: extracted.packagingType,
      // Carbon scores from the Intelligence Engine
      carbonScore: carbonResult.carbonScore,
      // Raw emission values for transparency
      rawEmissions: carbonResult.rawEmissions,
      // Transport metadata
      transportDetails: carbonResult.transportDetails,
      // Contextual eco tips
      ecoTips: carbonResult.ecoTips,
      // Mode flags
      isMockExtraction: isGeminiMock,
      hasMapsData: !!(process.env.GOOGLE_MAPS_API_KEY &&
        process.env.GOOGLE_MAPS_API_KEY !== "your-google-maps-api-key"),
    });
  } catch (error: any) {
    console.error("[CarbonLens] API error:", error);
    return NextResponse.json(
      { error: "Analysis failed: " + (error.message ?? "unknown error") },
      { status: 500 }
    );
  }
}
