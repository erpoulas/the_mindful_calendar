import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { findCurrentUserId } from "./auth";
import { toStoredJson } from "./stored-json";
import { forgetStoredFromRoute, type StoredArea } from "./stored-results";

/** A failure an endpoint means to report, such as "not found", with its HTTP status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** For a `src/lib/` function that answered null: missing, or another user's. */
  static notFound(what: string) {
    return new ApiError(404, `${what} wasn't found`);
  }
}

/** Passes a `src/lib/` function's answer through, or throws ApiError.notFound when it found nothing. */
export function orNotFound<Found>(value: Found | null, what: string): Found {
  if (value === null) throw ApiError.notFound(what);
  return value;
}

type RouteContext = { params: Promise<Record<string, string | string[]>> };

type ApiRouteOptions<Input, Output> = {
  /** Checks the input: a GET's query string, or any other request's JSON body, plus the address's [folder] parts. */
  input?: z.ZodType<Input>;
  /** The areas a save changes, forgotten once it worked (see "Stored results" in AGENTS.md). */
  forgets?: StoredArea[];
  /** Does the work, usually by calling a `src/lib/` function. Its result is sent back as JSON. */
  handle: (request: { userId: string; input: Input }) => Promise<Output>;
};

/**
 * Builds a Route Handler (one of a route.ts file's GET, POST, PATCH or DELETE)
 * that checks who is signed in and the input before running `handle`. How to
 * use it is in AGENTS.md, "Endpoints".
 */
export function apiRoute<Input = undefined, Output = unknown>(options: ApiRouteOptions<Input, Output>) {
  return async function handler(request: NextRequest, context: RouteContext): Promise<Response> {
    try {
      const userId = await findCurrentUserId();
      if (!userId) return errorResponse(401, "Please sign in again");

      const raw = await readInput(request, context);
      if (raw === INVALID_JSON) return errorResponse(400, "The request wasn't valid JSON");

      let input = undefined as Input;
      if (options.input) {
        const checked = options.input.safeParse(raw);
        if (!checked.success) {
          return NextResponse.json(
            { error: "Check the highlighted fields", fieldErrors: z.flattenError(checked.error).fieldErrors },
            { status: 400 },
          );
        }
        input = checked.data;
      }

      const result = await options.handle({ userId, input });
      if (options.forgets) forgetStoredFromRoute(userId, options.forgets);
      // Marked so the browser's ApiClient turns dates back into dates.
      return new Response(toStoredJson(result), { headers: { "Content-Type": "application/json" } });
    } catch (error) {
      if (error instanceof ApiError) return errorResponse(error.status, error.message);
      console.error(error);
      return errorResponse(500, "Something went wrong");
    }
  };
}

const INVALID_JSON = Symbol("invalid JSON");

async function readInput(request: NextRequest, context: RouteContext) {
  const params = await context.params;
  if (request.method === "GET" || request.method === "HEAD") {
    return { ...Object.fromEntries(new URL(request.url).searchParams), ...params };
  }
  const text = await request.text();
  if (!text) return { ...params };
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body) ? { ...body, ...params } : body;
  } catch {
    return INVALID_JSON;
  }
}

function errorResponse(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}
