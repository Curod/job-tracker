import { HttpError } from "../errors.js";

/**
 * Client for the Python AI service. The AI service is internal: only this API talks to it,
 * authenticated with a shared token, so the browser never sees the token or the LLM key.
 */

const REQUEST_TIMEOUT_MS = 90_000;
const STATUS_TIMEOUT_MS = 3_000;

type AiResponse<T> = { result: T; model: string };

function config() {
  const url = process.env.AI_SERVICE_URL?.replace(/\/+$/, "");
  const token = process.env.AI_SERVICE_TOKEN ?? "";
  return { url, token };
}

export async function aiStatus(): Promise<{ enabled: boolean; model: string | null }> {
  const { url, token } = config();
  if (!url) return { enabled: false, model: null };

  try {
    const res = await fetch(`${url}/health`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
    });
    if (!res.ok) return { enabled: false, model: null };
    const body = (await res.json()) as { llmEnabled?: boolean; model?: string | null };
    return { enabled: body.llmEnabled === true, model: body.model ?? null };
  } catch {
    return { enabled: false, model: null };
  }
}

export async function callAi<T>(path: string, payload: unknown): Promise<AiResponse<T>> {
  const { url, token } = config();
  if (!url) throw new HttpError(503, "AI features are not configured");

  let res: Response;
  try {
    res = await fetch(`${url}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new HttpError(504, "The AI service took too long to answer. Please try again.");
    }
    console.error("AI service unreachable:", err);
    throw new HttpError(502, "The AI service is unavailable. Please try again later.");
  }

  if (res.status === 503) throw new HttpError(503, "AI features are not configured");
  if (!res.ok) {
    console.error(`AI service returned ${res.status} for ${path}:`, await res.text().catch(() => ""));
    throw new HttpError(502, "The AI service could not complete the request. Please try again.");
  }

  return (await res.json()) as AiResponse<T>;
}
