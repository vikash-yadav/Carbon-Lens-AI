import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { ScanItem } from "@/lib/scans";

const apiKey = process.env.GEMINI_API_KEY;
const isGeminiMock = !apiKey || apiKey === "your-gemini-api-key";
const genAI = isGeminiMock ? null : new GoogleGenerativeAI(apiKey!);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { scans, month }: { scans: ScanItem[]; month: string } = body; // month in format YYYY-MM

    if (!month) {
      return NextResponse.json({ error: "Month parameter is required" }, { status: 400 });
    }

    const filteredScans = (scans || []).filter((s) => {
      const scanDate = new Date(s.timestamp);
      const scanMonthStr = `${scanDate.getFullYear()}-${String(scanDate.getMonth() + 1).padStart(2, "0")}`;
      return scanMonthStr === month;
    });

    if (filteredScans.length === 0) {
      return NextResponse.json({
        month,
        scansCount: 0,
        totalEmissions: 0,
        averageScore: 0,
        topCategory: "None",
        grade: "N/A",
        aiSummary: "You did not log any scans during this month. Try scanning a few products next month to start tracking your footprint!",
      });
    }

    // Compute aggregates
    const scansCount = filteredScans.length;
    const totalEmissions = parseFloat(filteredScans.reduce((sum, s) => sum + s.rawEmissions.total_kg_co2e, 0).toFixed(3));
    const averageScore = Math.round(filteredScans.reduce((sum, s) => sum + s.carbonScore.total, 0) / scansCount);

    // Top category
    const categoryEmissions: Record<string, number> = {};
    filteredScans.forEach((s) => {
      categoryEmissions[s.category] = (categoryEmissions[s.category] || 0) + s.rawEmissions.total_kg_co2e;
    });
    const topCategory = Object.entries(categoryEmissions)
      .sort((a, b) => b[1] - a[1])
      .map((entry) => entry[0])[0] || "General";

    // Grade calculation
    let grade = "C";
    if (averageScore >= 90) grade = "A";
    else if (averageScore >= 75) grade = "B";
    else if (averageScore >= 60) grade = "C";
    else if (averageScore >= 45) grade = "D";
    else grade = "E";

    let aiSummary = "";

    if (isGeminiMock || !genAI) {
      // Local report generator fallback
      console.log("[CarbonLens Reports] Gemini key absent — running local analyzer.");
      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const [yearStr, monthNumStr] = month.split("-");
      const monthName = monthNames[parseInt(monthNumStr) - 1] || "Selected Month";

      let feedback = "";
      if (grade === "A") {
        feedback = "Outstanding carbon awareness! Your average score represents exceptional sustainability choices across the board.";
      } else if (grade === "B") {
        feedback = "Great work! You are making mostly sustainable choices. Your choices are keeping emissions relatively low.";
      } else if (grade === "C") {
        feedback = "A solid performance. You have a mix of eco-friendly and high-impact products. Focus on reducing packaging waste.";
      } else {
        feedback = "You logged high-emissions items this month. Consider checking local alternatives to reduce your transport miles.";
      }

      aiSummary = `During ${monthName} ${yearStr}, you successfully analyzed ${scansCount} products with an aggregate carbon impact of ${totalEmissions.toFixed(2)} kg CO₂e. Your average Eco Score was ${averageScore}/100, earning you a grade ${grade} report. ${feedback} For the next month, aim to decrease emissions in the ${topCategory} category, and try to purchase products locally or in paper packaging to lift your score.`;

      // Simulating a delay
      await new Promise((r) => setTimeout(r, 400));
    } else {
      console.log("[CarbonLens Reports] Querying Gemini for monthly report text...");
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `
        Draft a monthly sustainability report for a user who scanned products this month.
        Aggregated Metrics:
        - Month: ${month}
        - Total Products Scanned: ${scansCount}
        - Total Carbon Footprint: ${totalEmissions} kg CO2e
        - Average Eco Score: ${averageScore}/100 (Grade ${grade})
        - Highest-Impact Category: ${topCategory}

        Write a brief, engaging, personalized 3-4 sentence summary of their environmental performance this month. Praise their positive choices, call out areas to improve, and suggest a specific goal for next month. Keep the tone warm, coaching, and highly motivational! Do not write in bullet points. Return only the raw text response.
      `.trim();

      const result = await model.generateContent(prompt);
      aiSummary = result.response.text().trim();
    }

    return NextResponse.json({
      month,
      scansCount,
      totalEmissions,
      averageScore,
      topCategory,
      grade,
      aiSummary,
    });
  } catch (error: any) {
    console.error("[CarbonLens Reports] Report generation failed:", error);
    return NextResponse.json({ error: "Failed to generate report: " + (error.message || "unknown") }, { status: 500 });
  }
}
