import { fromStoredJson } from "./stored-json";

/** The server turned a request down (4xx) or broke (5xx). */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Each field's problems, from a failed Zod check, e.g. { text: ["Item text is required"] }. */
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiRequestError";
  }

  /** A turned-down request would fail the same way again; a broken server might not. */
  get isWorthRetrying() {
    return this.status >= 500;
  }
}

type Query = Record<string, string | number | boolean | undefined>;
type Send = (url: string, init?: RequestInit) => Promise<Response>;

/** Talks to the app's endpoints (`src/app/api/`, built with apiRoute). */
export class ApiClient {
  // Wrapped, not `fetch` itself: called as a method, fetch throws "Illegal invocation".
  constructor(private readonly send: Send = (url, init) => fetch(url, init)) {}

  get<Result>(path: string, query: Query = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const queryString = search.toString();
    return this.request<Result>("GET", queryString ? `${path}?${queryString}` : path);
  }

  post<Result>(path: string, body?: unknown) {
    return this.request<Result>("POST", path, body);
  }

  /** Replaces the whole thing, e.g. the pinned affirmation. */
  put<Result>(path: string, body?: unknown) {
    return this.request<Result>("PUT", path, body);
  }

  patch<Result>(path: string, body?: unknown) {
    return this.request<Result>("PATCH", path, body);
  }

  /** `body` for a choice about how to delete (e.g. a journal's past events). */
  delete<Result>(path: string, body?: unknown) {
    return this.request<Result>("DELETE", path, body);
  }

  private async request<Result>(method: string, url: string, body?: unknown): Promise<Result> {
    const response = await this.send(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const answer = readAnswer(await response.text());
    if (!response.ok) {
      const failure = (answer ?? {}) as { error?: string; fieldErrors?: Record<string, string[]> };
      throw new ApiRequestError(response.status, failure.error ?? "Something went wrong", failure.fieldErrors);
    }
    return answer as Result;
  }
}

/** The endpoint's JSON, with its dates as dates (see apiRoute); null when it isn't JSON. */
function readAnswer(text: string): unknown {
  try {
    return text ? fromStoredJson(text) : null;
  } catch {
    return null;
  }
}

/** The one client the app uses. */
export const api = new ApiClient();
