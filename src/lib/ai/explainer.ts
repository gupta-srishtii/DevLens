import "server-only";
import { z } from "zod";
import type { AiExplanationResult, IntelligenceSnapshot } from "../intelligence/types";

const aiResponseSchema = z.object({
  beginnerSummary: z.string().min(10).max(1500),
  technicalSummary: z.string().min(10).max(1500),
  architectureWalkthrough: z.string().min(10).max(2000),
  keyFlows: z.array(z.string().max(300)).max(8),
  citations: z
    .array(
      z.object({
        path: z.string().min(1).max(300),
        lineRange: z.string().max(40).optional(),
        claim: z.string().min(3).max(300),
      }),
    )
    .max(12),
});

export type AiConfig = {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl?: string;
};

export function readAiConfig(): AiConfig | null {
  const provider = process.env.DEVLENS_AI_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.DEVLENS_AI_API_KEY?.trim();
  if (!provider || !apiKey) return null;
  const model =
    process.env.DEVLENS_AI_MODEL?.trim() ||
    (provider === "openai"
      ? "gpt-4o-mini"
      : provider === "anthropic"
        ? "claude-3-5-haiku-latest"
        : provider === "gemini"
          ? "gemini-2.0-flash"
          : "gpt-4o-mini");
  return {
    provider,
    apiKey,
    model,
    baseUrl: process.env.DEVLENS_AI_BASE_URL?.trim() || undefined,
  };
}

/**
 * Generates schema-validated AI explanations grounded strictly in inspected repository evidence.
 * Never transmits private repository data without explicit consent and never fabricates unverified paths.
 */
export async function generateAiExplanation(
  snapshot: IntelligenceSnapshot,
  options: { allowPrivateAi?: boolean } = {},
): Promise<AiExplanationResult> {
  if (snapshot.isPrivate && !options.allowPrivateAi) {
    return {
      status: "skipped-private",
      reason: "Private repository source metadata was not sent to any external AI provider.",
      guidance:
        "Deterministic AST and architecture analysis is active. Explicitly grant external AI consent for this repository if you want LLM summaries.",
    };
  }

  const config = readAiConfig();
  if (!config) {
    return {
      status: "unconfigured",
      reason: "No server-side AI provider is configured.",
      guidance:
        "Deterministic analysis is running locally. Configure DEVLENS_AI_PROVIDER and DEVLENS_AI_API_KEY in .env.local (server-only) to enable optional AI explanations.",
    };
  }

  const analyzed = snapshot.files.filter((f) => f.status === "analyzed").slice(0, 30);
  const evidenceContext = {
    repository: snapshot.repository,
    frameworks: snapshot.frameworks,
    entryPoints: snapshot.entryPoints,
    apiRoutes: snapshot.apiRoutes,
    architecture: snapshot.architecture.summary,
    files: analyzed.map((f) => ({
      path: f.path,
      role: f.role,
      symbols: f.symbols.slice(0, 6).map((s) => `${s.kind}:${s.name}@L${s.line}`),
      imports: f.imports.filter((i) => i.target).map((i) => i.target),
    })),
  };

  const prompt = [
    "You are DevLens, a factual codebase explainer. Use ONLY the inspected JSON evidence below.",
    "Do NOT invent files, routes, databases, or libraries. Cite only paths present in files[].path.",
    "Return valid JSON matching: { beginnerSummary, technicalSummary, architectureWalkthrough, keyFlows: string[], citations: [{ path, lineRange, claim }] }.",
    JSON.stringify(evidenceContext),
  ].join("\n\n");

  try {
    const endpoint =
      config.baseUrl ??
      (config.provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : config.provider === "gemini"
          ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`
          : "");

    if (!endpoint) {
      return {
        status: "unavailable",
        reason: `Unsupported AI provider "${config.provider}". Set DEVLENS_AI_BASE_URL for OpenAI-compatible endpoints.`,
        guidance: "Deterministic analysis remains active.",
      };
    }

    const response =
      config.provider === "gemini"
        ? await fetch(`${endpoint}?key=${encodeURIComponent(config.apiKey)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(15_000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json" },
            }),
          })
        : await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${config.apiKey}`,
            },
            signal: AbortSignal.timeout(15_000),
            body: JSON.stringify({
              model: config.model,
              response_format: { type: "json_object" },
              messages: [{ role: "user", content: prompt }],
            }),
          });

    if (!response.ok) {
      return {
        status: "unavailable",
        reason: `AI provider returned HTTP ${response.status}.`,
        guidance: "Deterministic analysis remains active.",
      };
    }

    const rawJson = (await response.json()) as Record<string, unknown>;
    const textContent =
      config.provider === "gemini"
        ? ((rawJson.candidates as { content?: { parts?: { text?: string }[] } }[] | undefined)?.[0]
            ?.content?.parts?.[0]?.text ?? "")
        : ((rawJson.choices as { message?: { content?: string } }[] | undefined)?.[0]?.message
            ?.content ?? "");

    const parsed = aiResponseSchema.parse(JSON.parse(textContent));
    const validPaths = new Set(snapshot.files.map((f) => f.path));

    return {
      status: "ready",
      provider: config.provider,
      model: config.model,
      ...parsed,
      citations: parsed.citations.filter((c) => validPaths.has(c.path)),
    };
  } catch {
    return {
      status: "unavailable",
      reason: "AI explanation failed schema validation or timed out.",
      guidance: "Deterministic file and architecture explanations remain unaffected.",
    };
  }
}
