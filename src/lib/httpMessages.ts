import type { AxiosError } from 'axios';

/**
 * The only user-facing API error copy in the app.
 *
 * Backend/axios error text is never shown raw — internal artefacts (stack
 * traces, SQL errors, Prisma messages) are filtered out and every unreadable
 * failure is mapped to the generic sentence. Deliberate business messages that
 * the API returns with a 4xx status ("Not enough stock to release: …") are
 * passed through, because those sentences are written for the user and are the
 * only way to explain why an action was refused.
 */
export const GENERIC_ERROR_MESSAGE = 'Something went wrong please refresh';
export const UNAUTHORIZED_MESSAGE = 'Please refresh and login';
export const PERMISSION_DENIED_MESSAGE = "You don't have permission to carry out this action";

/** Backend permission-denial wording — always mapped to the friendly sentence. */
const PERMISSION_DENIED_PATTERN = /missing .* permission|insufficient role|^forbidden$/i;

/** Client errors whose `error` string is curated for the user. */
const CLIENT_MESSAGE_STATUSES = new Set([400, 403, 404, 409, 410, 412, 422]);

/** Anything that smells like an internal failure, never shown to a user. */
const INTERNAL_PATTERNS = [
  /prisma/i,
  /\bat async\b/,
  /\bTypeError\b/,
  /\bCannot read propert/i,
  /node_modules/,
  /Unknown argument/i,
  /Available options/i,
  /does not exist in the current database/i,
  /<[a-z!/]/i,
  /\{[\s\S]*"/,
  /\n/,
];

/** Pulls the curated sentence out of a JSON error body, if there is one. */
function serverMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const body = data as Record<string, unknown>;
  const candidate = typeof body.error === 'string' ? body.error : typeof body.message === 'string' ? body.message : null;
  if (!candidate) return null;

  const message = candidate.trim();
  if (message.length < 3 || message.length > 500) return null;
  if (INTERNAL_PATTERNS.some((pattern) => pattern.test(message))) return null;
  return message;
}

/** Maps any thrown request error to the sentence the user should see. */
export function toUserMessage(error: unknown): string {
  const axiosError = error as AxiosError | undefined;
  const status = axiosError?.response?.status;

  if (status === 401) return UNAUTHORIZED_MESSAGE;

  if (status && CLIENT_MESSAGE_STATUSES.has(status)) {
    const message = serverMessage(axiosError?.response?.data);
    if (status === 403 && message && PERMISSION_DENIED_PATTERN.test(message)) {
      return PERMISSION_DENIED_MESSAGE;
    }
    if (message) return message;
  }

  return GENERIC_ERROR_MESSAGE;
}
