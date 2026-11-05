const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1").replace(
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
  };
};

let accessToken: string | null = null;
let authenticatedUser: LoginResponse["user"] | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function responseMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  const message = payload.message;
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
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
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
  if (!response.ok || !isRecord(payload) || typeof payload.accessToken !== "string" ||
      typeof payload.expiresIn !== "number" || !isRecord(payload.user) ||
      typeof payload.user.id !== "string" || typeof payload.user.email !== "string" ||
      typeof payload.user.fullName !== "string") {
    throw new Error(responseMessage(payload) ?? "The account service returned an unexpected response.");
  }
  accessToken = payload.accessToken;
  authenticatedUser = {
    id: payload.user.id,
    email: payload.user.email,
    fullName: payload.user.fullName,
  };
  return { accessToken, expiresIn: payload.expiresIn, user: authenticatedUser };
}

export async function restoreAuthSession(): Promise<LoginResponse | null> {
  if (accessToken && authenticatedUser) {
    return { accessToken, expiresIn: 0, user: authenticatedUser };
  }
  return refreshAuthSession();
}

export async function logoutAuthUser(): Promise<void> {
  const token = accessToken;
  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
    }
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

  const result: LoginResponse = {
    accessToken: payload.accessToken,
    expiresIn: payload.expiresIn,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    },
  };
  accessToken = result.accessToken;
  authenticatedUser = result.user;
  return result;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getAuthenticatedUser(): LoginResponse["user"] | null {
  return authenticatedUser;
}

export function clearAuthSession(): void {
  accessToken = null;
  authenticatedUser = null;
}
