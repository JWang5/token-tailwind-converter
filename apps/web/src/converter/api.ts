const API_BASE = trimTrailingSlash(resolveApiBase());

export interface ApiConvertPayload {
  css: string;
  tailwindConfig: string;
  mappings: import("@ttc/core").TokenMapping[];
  error?: string;
}

export async function postConvert(payload: { tokens: unknown }): Promise<Response> {
  return fetch(`${API_BASE}/convert`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
}

export async function parseApiResponse(response: Response): Promise<ApiConvertPayload> {
  const text = await response.text();

  try {
    return JSON.parse(text) as ApiConvertPayload;
  } catch {
    const compact = text.replace(/\s+/g, " ").trim();

    if (!response.ok) {
      return {
        css: "",
        tailwindConfig: "",
        mappings: [],
        error: compact || `Conversion failed with HTTP ${response.status}.`
      };
    }

    throw new Error(
      compact
        ? `API returned non-JSON content: ${compact.slice(0, 160)}`
        : "API returned an empty response."
    );
  }
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function resolveApiBase(): string {
  const env = import.meta.env.VITE_API_URL?.trim();
  if (env) {
    return env;
  }

  return "/api";
}
