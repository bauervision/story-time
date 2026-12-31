const DEFAULT_TEXT_MODEL = "gemini-flash-latest";

let cachedResolvedTextModel: { model: string; expiresAt: number } | null = null;

export function getConfiguredTextModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_TEXT_MODEL;
}

/**
 * Discovers the best active text+vision `generateContent` Flash model on the caller's
 * Gemini API key via `/v1beta/models` so retired model IDs never break analysis or checks.
 */
async function discoverLiveTextModel(apiKey: string): Promise<string | null> {
  if (cachedResolvedTextModel && Date.now() < cachedResolvedTextModel.expiresAt) {
    return cachedResolvedTextModel.model;
  }

  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
      {
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      models?: Array<{
        name?: unknown;
        supportedGenerationMethods?: unknown;
      }>;
    };

    const candidates = (data.models ?? [])
      .filter((m) => {
        const methods = Array.isArray(m.supportedGenerationMethods)
          ? (m.supportedGenerationMethods as unknown[])
          : [];
        return methods.includes("generateContent");
      })
      .map((m) => (typeof m.name === "string" ? m.name.replace(/^models\//, "") : ""))
      .filter((id) => {
        const lower = id.toLowerCase();
        return (
          lower.startsWith("gemini-") &&
          !lower.includes("-image") &&
          !lower.includes("embedding") &&
          !lower.includes("tts") &&
          !lower.includes("live") &&
          !lower.includes("audio") &&
          !lower.includes("robotics") &&
          !lower.includes("computer-use")
        );
      });

    if (candidates.length === 0) return null;

    // Prefer newest stable Flash model (e.g. gemini-flash-latest or highest gemini-3.x-flash)
    const preferredOrder = [
      (id: string) => id === "gemini-flash-latest",
      (id: string) =>
        /^gemini-3(\.\d+)?-flash$/.test(id) && !id.includes("lite") && !id.includes("preview"),
      (id: string) => id.includes("flash") && !id.includes("lite") && !id.includes("exp"),
      (id: string) => id.includes("flash"),
      (id: string) => id.includes("pro"),
    ];

    for (const matcher of preferredOrder) {
      const matches = candidates.filter(matcher).sort().reverse();
      if (matches[0]) {
        cachedResolvedTextModel = {
          model: matches[0],
          expiresAt: Date.now() + 30 * 60 * 1000,
        };
        return matches[0];
      }
    }

    const fallback = candidates.sort().reverse()[0]!;
    cachedResolvedTextModel = {
      model: fallback,
      expiresAt: Date.now() + 30 * 60 * 1000,
    };
    return fallback;
  } catch {
    return null;
  }
}

export async function callGeminiTextGenerateContent(params: {
  apiKey: string;
  body: Record<string, unknown>;
  preferredModel?: string;
}): Promise<{ response: Response; modelUsed: string }> {
  const initialModel = params.preferredModel?.trim() || getConfiguredTextModel();

  const invoke = (modelId: string) =>
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify(params.body),
      },
    );

  const firstResponse = await invoke(initialModel);
  if (firstResponse.status !== 404) {
    return { response: firstResponse, modelUsed: initialModel };
  }

  // If the configured/default model was retired (404), auto-discover a live Flash model on this key
  const discovered = await discoverLiveTextModel(params.apiKey);
  if (discovered && discovered !== initialModel) {
    const retryResponse = await invoke(discovered);
    return { response: retryResponse, modelUsed: discovered };
  }

  // Secondary rolling alias fallback
  if (initialModel !== DEFAULT_TEXT_MODEL) {
    const aliasResponse = await invoke(DEFAULT_TEXT_MODEL);
    return { response: aliasResponse, modelUsed: DEFAULT_TEXT_MODEL };
  }

  return { response: firstResponse, modelUsed: initialModel };
}
