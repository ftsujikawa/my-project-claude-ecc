import { setTimeout as sleep } from "node:timers/promises";
import { auth } from "./auth";
import { logAuthEvent } from "./auth-logger";
import { limitBody } from "./limit-body";

const BASE_PATH = "/api/auth";
const SIGN_UP_PATH = `${BASE_PATH}/sign-up/email`;
const RESET_REQUEST_PATH = `${BASE_PATH}/request-password-reset`;

// Better Auth serves many more endpoints. Refusing them here also keeps
// requests for random paths from filling the rate limit table.
const GET_PATHS = [`${BASE_PATH}/verify-email`];
const RESET_LINK_PREFIX = `${BASE_PATH}/reset-password/`;
const POST_PATHS = [
  SIGN_UP_PATH,
  RESET_REQUEST_PATH,
  `${BASE_PATH}/sign-in/email`,
  `${BASE_PATH}/sign-out`,
  `${BASE_PATH}/change-password`,
  `${BASE_PATH}/reset-password`,
];

/** These do more database work for some emails than for others. */
const EVEN_TIME_PATHS = [SIGN_UP_PATH, RESET_REQUEST_PATH];
/** Well above the usual time, most of which is spent hashing passwords. */
const MIN_DURATION_MS = 500;
/** Far more than the longest valid input needs. */
const MAX_BODY_BYTES = 16 * 1024;
const NOT_FOUND = 404;
const TOO_LARGE = 413;
const UNPROCESSABLE = 422;
const SERVER_ERROR = 500;

type Answer = (request: Request) => Promise<Response>;

/**
 * Better Auth throws unexpected errors because of onAPIError.throw. They hold
 * SQL values, such as emails, so Next.js must not get to print them either.
 */
async function answerSafely(
  answer: Answer,
  request: Request,
): Promise<Response> {
  try {
    const limited = await limitBody(request, MAX_BODY_BYTES);
    return limited
      ? await answer(limited)
      : new Response(null, { status: TOO_LARGE });
  } catch (error) {
    logAuthEvent("error", "Request failed", error);
    return new Response(null, { status: SERVER_ERROR });
  }
}

/** Better Auth accepts both formats for signing up. */
async function parseBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  return contentType.toLowerCase().includes("x-www-form-urlencoded")
    ? Object.fromEntries(await request.formData())
    : request.json();
}

/**
 * Two simultaneous sign-ups with a free email make one of them fail, which
 * never happens with a registered one. By the second attempt the email is
 * registered, so the answer is the usual one.
 */
async function signUp(request: Request): Promise<Response> {
  const retry = request.clone();
  const response = await auth.handler(request);
  if (response.status !== UNPROCESSABLE) return response;
  // Called directly, because the rate limit already counted this request.
  return auth.api.signUpEmail({
    body: await parseBody(retry),
    headers: retry.headers,
    asResponse: true,
  });
}

export async function handleAuthGet(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  const isServed =
    GET_PATHS.includes(pathname) || pathname.startsWith(RESET_LINK_PREFIX);
  return isServed
    ? answerSafely(auth.handler, request)
    : new Response(null, { status: NOT_FOUND });
}

/** Hides what Better Auth's answers would reveal about registered emails. */
export async function handleAuthPost(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (!POST_PATHS.includes(pathname)) {
    return new Response(null, { status: NOT_FOUND });
  }
  if (!EVEN_TIME_PATHS.includes(pathname)) {
    return answerSafely(auth.handler, request);
  }

  const answer = pathname === SIGN_UP_PATH ? signUp : auth.handler;
  const [response] = await Promise.all([
    answerSafely(answer, request),
    sleep(MIN_DURATION_MS),
  ]);
  return response;
}
