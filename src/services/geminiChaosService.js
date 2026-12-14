import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const ChaosReportSchema = z.object({
  riskScore: z.number().describe("Vulnerability score from 1 to 100"),
  vulnerabilities: z.array(
    z.object({
      targetTableOrRoute: z.string(),
      attackType: z.enum([
        "RACE_CONDITION",
        "SQL_CONSTRAINT_BYPASS",
        "N_PLUS_ONE_BOTTLENECK",
        "MALFORMED_PAYLOAD",
        "DEADLOCK_RISK",
      ]),
      severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
      explanation: z.string().describe("Plain-English explanation of how it breaks"),
      simulatedPayload: z.string().describe("Exact JSON or concurrent request that breaks it"),
      recommendedFix: z.string().describe("Exact SQL constraint, index, or code fix"),
    })
  ),
});

const MODEL_FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

export async function generateChaosScenarios(sqlSchema, apiRoutes) {
  const prompt = `
    You are a Senior Chaos Engineer and Database Architect.
    Inspect the SQL schema and API route logic below.
    Find real concurrency bugs, missing constraints, slow query bottlenecks, and bad input loopholes.

    SQL SCHEMA:
    ${sqlSchema}

    API ROUTES:
    ${apiRoutes}
  `;

  let lastError;

  for (const modelName of MODEL_FALLBACK_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(ChaosReportSchema),
        },
      });

      return ChaosReportSchema.parse(JSON.parse(response.text));
    } catch (error) {
      lastError = error;
      const isTransient = error?.status === 503 || error?.status === 429;
      console.warn(`Model ${modelName} failed (status ${error?.status}). Retrying next fallback...`);
      if (!isTransient) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  throw lastError;
}