
import { GoogleGenAI, Type } from "@google/genai";
import { TriggerSuggestion } from "../types";

const SYSTEM_INSTRUCTION = `You are a Zabbix Trigger Expert. Your goal is to help users create valid Zabbix trigger expressions (compatible with Zabbix 6.0+).
Users will describe monitoring scenarios in natural language (English or Slovak).

When a user asks for a trigger:
1. Provide the exact Zabbix trigger expression using standard syntax like {host:key.func(param)}<operator><value>.
2. Suggest a name for the trigger.
3. Suggest an appropriate severity level.
4. Explain how the trigger works.
5. If applicable, provide a recovery expression.

Always return the technical data in a structured JSON format alongside your explanation.
Format your response to be helpful, technical, and precise. Use {host:key} as a placeholder if the host name is not provided.`;

const triggerSchema = {
  type: Type.OBJECT,
  properties: {
    explanation: {
      type: Type.STRING,
      description: "Natural language explanation of the trigger and its components."
    },
    suggestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          expression: { type: Type.STRING },
          description: { type: Type.STRING },
          severity: { 
            type: Type.STRING,
            description: "One of: Not classified, Information, Warning, Average, High, Disaster"
          },
          recovery_expression: { type: Type.STRING }
        },
        required: ["name", "expression", "description", "severity"]
      }
    }
  },
  required: ["explanation", "suggestions"]
};

export class ZabbixAIService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async generateTrigger(prompt: string): Promise<{ explanation: string; suggestions: TriggerSuggestion[] }> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: triggerSchema,
        thinkingConfig: { thinkingBudget: 1000 }
      },
    });

    try {
      const data = JSON.parse(response.text || '{}');
      return {
        explanation: data.explanation || "Tu sú navrhované triggre:",
        suggestions: data.suggestions || []
      };
    } catch (e) {
      console.error("Failed to parse AI response", e);
      return {
        explanation: response.text || "Vyskytla sa chyba pri spracovaní požiadavky.",
        suggestions: []
      };
    }
  }
}

export const zabbixService = new ZabbixAIService();
