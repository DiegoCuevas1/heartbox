import getCSRF from "@/utils/cookie";

/**
 * Base URL for the Django API. Empty by default: the browser calls /api/* on
 * the same origin, and Next.js (dev) or the reverse proxy (prod) forwards it
 * to Django. Set NEXT_PUBLIC_API_URL only if the API lives on another origin.
 */
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/** Django returns both JSON strings and DRF detail objects. Never render proxy error pages. */
export async function apiError(
  res: Response,
  fallback = "Something went wrong. Please try again.",
) {
  if (res.status === 413)
    return "That file is too large. Choose a smaller file.";
  if (res.status >= 500)
    return "HeartBox is unavailable. Please try again in a moment.";
  const data = await res.json().catch(() => null);
  const message =
    typeof data === "string"
      ? data
      : (data?.detail ?? data?.message ?? data?.error);
  return typeof message === "string" && message.trim() ? message : fallback;
}

let csrfPromise: Promise<void> | null = null;

/** Make sure the csrftoken cookie exists (Django sets it on check-login). */
async function ensureCsrfCookie() {
  if (getCSRF()) return;
  if (!csrfPromise) {
    csrfPromise = fetch(`${API_BASE}/api/user/check-login`, {
      credentials: "include",
    })
      .then(() => undefined)
      .finally(() => {
        csrfPromise = null;
      });
  }
  await csrfPromise;
}

/**
 * fetch() for the HeartBox API: sends the session cookie and, for requests
 * that change data, the CSRF token Django requires.
 */
export async function apiFetch(path: string, init: RequestInit = {}) {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!SAFE_METHODS.includes(method)) {
    await ensureCsrfCookie();
    const token = getCSRF();
    if (token) headers.set("X-CSRFToken", token);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  });
  if (response.status === 403 && path !== "/api/user/check-login") {
    window.dispatchEvent(new Event("heartbox:session"));
  }
  return response;
}
