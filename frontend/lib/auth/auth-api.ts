const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1").replace(
    /\/+$/,
    "",
  );

type AuthMessage = {
  message: string;
};

type LoginResponse = {
  accessToken: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    fullName: string;
    photoURL?: string;
  };
};

const STORAGE_KEY = "invoicestudio_session";
const SESSION_MARKER_COOKIE = "invoicestudio_session_marker";
const SESSION_MARKER_MAX_AGE = 60 * 60 * 24 * 30;

let accessToken: string | null = null;
let authenticatedUser: LoginResponse["user"] | null = null;
let refreshPromise: Promise<LoginResponse | null> | null = null;
let restorePromise: Promise<LoginResponse | null> | null = null;

type AuthLockManager = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
};

async function withRefreshLock<T>(callback: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined") return callback();
  const locks = (navigator as unknown as { locks?: AuthLockManager }).locks;
  return locks
    ? await locks.request("invoice-studio-auth-refresh", callback)
    : callback();
}

function setSessionMarker(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_MARKER_COOKIE}=1; Path=/; Max-Age=${SESSION_MARKER_MAX_AGE}; SameSite=Lax${secure}`;
}

function clearSessionMarker(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_MARKER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const parsed = JSON.parse(jsonPayload);
    if (typeof parsed.exp === "number") {
      return Date.now() >= (parsed.exp - 30) * 1000;
    }
    return false;
  } catch {
    return false;
  }
}

// Keep only display data in localStorage. Legacy access tokens are discarded.
if (typeof window !== "undefined") {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.user && typeof parsed.user.id === "string") {
        authenticatedUser = parsed.user;
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: parsed.user }));
      }
      else window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage parse issues
  }
}

function persistSession(token: string, user: LoginResponse["user"]): void {
  accessToken = token;
  authenticatedUser = user;
  setSessionMarker();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ user }));
    } catch {
      // Ignore quota errors
    }
  }
}

export function clearAuthSession(): void {
  accessToken = null;
  authenticatedUser = null;
  clearSessionMarker();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
}

export function getCachedAuthUser(): LoginResponse["user"] | null {
  return authenticatedUser;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function responseMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  let message = payload.message;
  if (isRecord(message) && "message" in message) {
    message = message.message;
  }
  if (typeof message === "string") return message;
  if (
    Array.isArray(message) &&
    message.every((item) => typeof item === "string")
  ) {
    return message.join(" ");
  }
  return undefined;
}

async function postAuth(
  action: string,
  body: Record<string, string>,
  signal?: AbortSignal,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new Error(
      "Could not reach the account service. Check your connection and try again.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The account service returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(
      responseMessage(payload) ?? `Request failed (${response.status}).`,
    );
  }
  return payload;
}

async function refreshAuthSession(): Promise<LoginResponse | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = withRefreshLock(async () => {
    let csrfToken: string;
    try {
      const csrfResponse = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
        method: "GET",
        credentials: "include",
      });
      const csrfPayload: unknown = await csrfResponse.json();
      if (!csrfResponse.ok || !isRecord(csrfPayload) || typeof csrfPayload.csrfToken !== "string") {
        throw new Error("Could not establish a secure session refresh.");
      }
      csrfToken = csrfPayload.csrfToken;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new Error("Could not establish a secure session refresh.");
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        credentials: "include",
      });
      for (let retry = 0; response.status === 409 && retry < 4; retry += 1) {
        await new Promise((resolve) => setTimeout(resolve, 120));
        response = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "X-CSRF-Token": csrfToken },
          credentials: "include",
        });
      }
    } catch {
      throw new Error("Could not reach the account service. Check your connection and try again.");
    }

    if (response.status === 401) {
      clearAuthSession();
      return null;
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new Error("The account service returned an unreadable response.");
    }

    if (
      !response.ok ||
      !isRecord(payload) ||
      typeof payload.accessToken !== "string" ||
      typeof payload.expiresIn !== "number" ||
      !isRecord(payload.user) ||
      typeof payload.user.id !== "string" ||
      typeof payload.user.email !== "string" ||
      typeof payload.user.fullName !== "string"
    ) {
      throw new Error(responseMessage(payload) ?? "The account service returned an unexpected response.");
    }

    const user = {
      id: payload.user.id,
      email: payload.user.email,
      fullName: payload.user.fullName,
      ...(authenticatedUser?.id === payload.user.id && authenticatedUser.photoURL
        ? { photoURL: authenticatedUser.photoURL }
        : {}),
    };
    persistSession(payload.accessToken, user);
    return { accessToken: payload.accessToken, expiresIn: payload.expiresIn, user };
  });

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function restoreAuthSession(): Promise<LoginResponse | null> {
  const curToken = accessToken;
  const curUser = authenticatedUser;
  if (curToken && curUser && !isJwtExpired(curToken)) {
    setSessionMarker();
    return { accessToken: curToken, expiresIn: 0, user: curUser };
  }
  if (restorePromise) return restorePromise;

  restorePromise = (async () => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.user && typeof parsed.user.id === "string") {
            authenticatedUser = parsed.user;
          } else if (raw) {
            window.localStorage.removeItem(STORAGE_KEY);
          }
        }
      } catch {
        // Ignore
      }
    }
    return refreshAuthSession();
  })();

  try {
    return await restorePromise;
  } finally {
    restorePromise = null;
  }
}

export async function logoutAuthUser(): Promise<void> {
  const token = accessToken;
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: "include",
    });
  } catch {
    // Clear the local session and let the user leave even when the API is offline.
  } finally {
    clearAuthSession();
  }
}

export async function postAuthAction(
  action: string,
  body: Record<string, string>,
  signal?: AbortSignal,
): Promise<AuthMessage> {
  const payload = await postAuth(action, body, signal);
  const message = responseMessage(payload);
  if (!message) {
    throw new Error("The account service returned an unexpected response.");
  }
  return { message };
}

export async function loginAuthUser(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const payload = await postAuth("login", { email, password });
  if (
    !isRecord(payload) ||
    typeof payload.accessToken !== "string" ||
    typeof payload.expiresIn !== "number"
  ) {
    throw new Error("The account service returned an unexpected response.");
  }

  const user = payload.user;
  if (
    !isRecord(user) ||
    typeof user.id !== "string" ||
    typeof user.email !== "string" ||
    typeof user.fullName !== "string"
  ) {
    throw new Error("The account service returned an unexpected response.");
  }

  const userData = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
  };
  persistSession(payload.accessToken, userData);

  return {
    accessToken: payload.accessToken,
    expiresIn: payload.expiresIn,
    user: userData,
  };
}

export async function socialLoginAuthUser(
  idToken: string,
  providerProfile?: {
    email: string | null;
    name: string | null;
    photoURL: string | null;
  },
): Promise<LoginResponse> {
  const payload = await postAuth("social-login", { idToken });
  if (
    !isRecord(payload) ||
    typeof payload.accessToken !== "string" ||
    typeof payload.expiresIn !== "number"
  ) {
    throw new Error("The account service returned an unexpected response.");
  }

  const user = payload.user;
  if (
    !isRecord(user) ||
    typeof user.id !== "string" ||
    typeof user.email !== "string" ||
    typeof user.fullName !== "string"
  ) {
    throw new Error("The account service returned an unexpected response.");
  }

  if (
    providerProfile?.email &&
    user.email.toLowerCase() !== providerProfile.email.trim().toLowerCase()
  ) {
    throw new Error("The Google account did not match the verified account response.");
  }

  let photoURL: string | undefined =
    providerProfile?.photoURL?.startsWith("https://")
      ? providerProfile.photoURL
      : undefined;
  try {
    if (!photoURL) {
      const encodedPayload = idToken.split(".")[1];
      const payloadText = atob(encodedPayload.replace(/-/g, "+").replace(/_/g, "/"));
      const claims: unknown = JSON.parse(payloadText);
      if (
        isRecord(claims) &&
        typeof claims.picture === "string" &&
        claims.picture.startsWith("https://")
      ) {
        photoURL = claims.picture;
      }
    }
  } catch {
    // Profile initials are used when the identity provider has no photo.
  }

  const userData = {
    id: user.id,
    email: user.email,
    fullName:
      user.fullName.trim() ||
      providerProfile?.name?.trim() ||
      user.email.split("@")[0] ||
      "User",
    photoURL,
  };
  persistSession(payload.accessToken, userData);

  return {
    accessToken: payload.accessToken,
    expiresIn: payload.expiresIn,
    user: userData,
  };
}

export function getAccessToken(): string | null {
  if (accessToken && isJwtExpired(accessToken)) {
    clearAuthSession();
    return null;
  }
  return accessToken;
}

export async function getValidAccessToken(): Promise<string | null> {
  const token = getAccessToken();
  if (token) return token;
  const session = await restoreAuthSession();
  return session?.accessToken ?? null;
}

export function getAuthenticatedUser(): LoginResponse["user"] | null {
  if (!authenticatedUser && typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.user && typeof parsed.user.id === "string") {
          authenticatedUser = parsed.user;
        }
      }
    } catch {
      // Ignore
    }
  }
  return authenticatedUser;
}

export function getPostLoginRedirect(): string {
  if (typeof window !== "undefined") {
    const next = new URLSearchParams(window.location.search).get("next");
    if (
      next?.startsWith("/") &&
      !next.startsWith("//") &&
      !next.includes("\\")
    ) {
      return next;
    }
  }
  return "/dashboard";
}
