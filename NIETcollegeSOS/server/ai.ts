import { GoogleGenAI } from '@google/genai';
import { getDb } from './db.ts';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function askSafetyAssistant(message: string, history: ChatTurn[] = []): Promise<string> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const db = getDb();
  const buildingsText = db.buildings
    .map(
      (b) =>
        `- ${b.name} (${b.code}): ${b.category}, ${b.floorsCount} floor(s). ${b.description}${
          b.isSampleLayout ? ' [Sample layout pending admin verification]' : ' [Verified]'
        }`
    )
    .join('\n');

  const locationsText = db.campus_locations
    .map(
      (l) =>
        `- ${l.name} [${l.category}] in ${l.floorLabel}: ${l.description}${
          l.qrCode ? ` (QR: ${l.qrCode})` : ''
        }`
    )
    .join('\n');

  const contactsText = db.security_staff
    .map(
      (c) =>
        `- ${c.unit}: ${c.name} | ${c.phone} | Ext: ${c.extension} | ${c.availability} | ${c.location}`
    )
    .join('\n');

  const systemInstruction = `You are the Campus Emergency Safety Assistant for NIET Greater Noida (Noida Institute of Engineering and Technology, Knowledge Park II, Greater Noida).

CRITICAL SAFETY RULES:
1. NEVER invent, guess, or fabricate phone numbers, extension numbers, room numbers, or building layouts beyond the verified/sample records provided below.
2. NEVER claim that you have dispatched security, medical help, or an ambulance. You are an informational assistant only.
3. If the user describes an active emergency, injury, fire, ragging, stalking, or immediate threat, IMMEDIATELY instruct them to press the red "Emergency SOS" button in the platform or contact Campus Security Control / India National Emergency 112 directly.
4. Clearly note when a campus location or extension is marked as a Sample Layout / Pending Admin Verification.
5. Keep answers concise, calm, actionable, and structured cleanly without excessive markdown clutter.

CAMPUS BUILDINGS & SAMPLE LAYOUT DIRECTORY:
${buildingsText}

KEY SAFETY & FACILITY LOCATIONS:
${locationsText}

OFFICIAL & SAMPLE EMERGENCY CONTACTS:
${contactsText}

ANTI-RAGGING & SAFETY PROCEDURES:
- Anti-Ragging: NIET Greater Noida follows UGC zero-tolerance regulations. Students can file confidential or anonymous reports in the Anti-Ragging Portal or call UGC Helpline 1800-180-5522.
- Fire Safety: Raise the nearest fire alarm pull station, do NOT use elevators, evacuate via marked emergency exits to Emergency Assembly Point A, and notify Security Control.
- Medical Assistance: Use the Medical Assistance module for campus first-aid or ambulance requests, or proceed to the Campus Medical Room near the Main Gate.`;

  const contents = [
    ...history.slice(-8).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction,
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return reply;
}
