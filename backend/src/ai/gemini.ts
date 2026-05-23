import { GoogleGenerativeAI } from '@google/generative-ai';
import { Gate, Incident } from '../db';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
let ai: any = null;

if (apiKey) {
  try {
    ai = new GoogleGenerativeAI(apiKey);
  } catch (error) {
    console.error("Failed to initialize Google Generative AI client:", error);
  }
}

export const generateEmergencyDirectives = async (incident: Incident, gates: Gate[]): Promise<string> => {
  const gateSummary = gates.map(g => `${g.name}: Status=${g.status}, Density=${(g.current_density * 100).toFixed(0)}%`).join('\n');
  
  const prompt = `
    You are the AI Command Advisor for a 100K-capacity Cricket Stadium.
    An emergency incident has occurred:
    - Type: ${incident.type}
    - Severity: ${incident.severity}
    - Location: ${incident.location}
    - Description: ${incident.description}

    Current Gates Status:
    ${gateSummary}

    Provide action-oriented, real-time command suggestions:
    1. Which gates should be designated as primary exit points.
    2. Which gates must be immediate quarantine/lockdown targets.
    3. Specific tasks for volunteers (e.g. medical aid, barricading, queue control).
    4. Accessibility/Voice evacuation message to play over the PA.
    
    Keep response professional, highly structured, concise, and direct.
  `;

  if (!ai) {
    // Fallback rule-based engine
    return generateFallbackDirectives(incident, gates);
  }

  try {
    const model = ai.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error: any) {
    console.error("Gemini API Error, falling back:", error.message);
    return generateFallbackDirectives(incident, gates);
  }
};

export const analyzeCrowdStatus = async (gates: Gate[], occupancy: number): Promise<string> => {
  const gateSummary = gates.map(g => `${g.name}: Density=${(g.current_density * 100).toFixed(0)}%`).join('\n');
  const prompt = `
    Analyze this cricket stadium status and provide a brief status report (max 3 sentences):
    - Current Occupancy: ${occupancy} fans inside.
    - Gate Densities:
      ${gateSummary}
    
    Predict if congestion is likely to happen in the next 15 minutes and suggest preemptive gate rerouting.
  `;

  if (!ai) {
    return generateFallbackStatusReport(gates, occupancy);
  }

  try {
    const model = ai.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error: any) {
    console.error("Gemini API Error, falling back:", error.message);
    return generateFallbackStatusReport(gates, occupancy);
  }
};

function generateFallbackDirectives(incident: Incident, gates: Gate[]): string {
  const openGates = gates.filter(g => g.status === 'OPEN' && g.current_density < 0.7);
  const bestGate = openGates.sort((a, b) => a.current_density - b.current_density)[0]?.name || 'Gate B';
  const worstGate = gates.find(g => incident.location.toLowerCase().includes(g.id.split('_')[1]))?.name || 'Gate A';

  return `### MOCK AI COMMAND ACTION DIRECTIVES (Deterministic Fallback Mode)
1. **REROUTING DIRECTIVE:** High density detected near ${incident.location}. Redirecting all inbound routes from ${worstGate} towards **${bestGate}**.
2. **GATE ACTIONS:** Recommend locking/closing **${worstGate}** and raising capacity status of **${bestGate}**.
3. **VOLUNTEER DEPLOYMENT:** Dispatched 4 volunteers with stretchers to ${incident.location} for immediate crowd pacing.
4. **EVACUATION MESSAGE (PA):** "Attention fans. Please proceed calmly to ${bestGate}. Follow the green LED indicators. Avoid the ${incident.location} corridors. Volunteers are standing by."
*(Note: Setup GEMINI_API_KEY in .env for custom LLM plans)*`;
}

function generateFallbackStatusReport(gates: Gate[], occupancy: number): string {
  const highDensityGates = gates.filter(g => g.current_density > 0.6);
  if (highDensityGates.length > 0) {
    return `Warning: High crowd density detected at ${highDensityGates.map(g => g.name).join(', ')}. Recommend dynamic rerouting to under-utilized gates immediately. Overall stadium occupancy is ${occupancy} users.`;
  }
  return `Stadium operations normal. Influx rates stable across all 8 major entry gates. Occupancy is ${occupancy} fans. Dynamic flow routing recommended for post-match dispersal preparation.`;
}
