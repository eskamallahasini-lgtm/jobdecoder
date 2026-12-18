// NOTE: This local demo authentication uses browser localStorage and Web Crypto PBKDF2 hashing.
// It is intended strictly for local/demo use and is NOT secure for production applications.

import { PROGRESS_UPDATED_EVENT } from "./progressStore";

const USERS_STORAGE_KEY = "jobdecoder_auth_users_v1";
const SESSION_STORAGE_KEY = "jobdecoder_auth_session_v1";
const TAB_ALIVE_KEY = "jobdecoder_auth_tab_alive_v1";

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  memberSince: string;
  rememberMe: boolean;
}

const memoryAuthFallback = new Map<string, string>();

function safeGetAuthItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memoryAuthFallback.get(key) ?? null;
  } catch {
    return memoryAuthFallback.get(key) ?? null;
  }
}

function safeSetAuthItem(key: string, value: string): void {
  memoryAuthFallback.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/access errors; in-memory fallback remains active
  }
}

function safeRemoveAuthItem(key: string): void {
  memoryAuthFallback.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

function safeSetTabToken(token: string): void {
  try {
    window.sessionStorage.setItem(TAB_ALIVE_KEY, token);
  } catch {
    // ignore
  }
}

function safeGetTabToken(): string | null {
  try {
    return window.sessionStorage.getItem(TAB_ALIVE_KEY);
  } catch {
    return null;
  }
}

function safeClearTabToken(): void {
  try {
    window.sessionStorage.removeItem(TAB_ALIVE_KEY);
  } catch {
    // ignore
  }
}

function loadUsers(): StoredUserRecord[] {
  try {
    const raw = safeGetAuthItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUserRecord[]): void {
  safeSetAuthItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function generateUserId(): string {
  if (typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  return `usr_${bytesToHex(bytes)}`;
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  if (!window.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable in this browser.");
  }
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const saltBytes = hexToBytes(saltHex);
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getCurrentSession(): AuthSession | null {
  try {
    const raw = safeGetAuthItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed.userId !== "string" || typeof parsed.name !== "string") {
      return null;
    }

    // When "Remember me" was unchecked, expire session once browser tab session ends
    if (parsed.rememberMe === false && !safeGetTabToken()) {
      safeRemoveAuthItem(SESSION_STORAGE_KEY);
      return null;
    }

    return {
      userId: parsed.userId,
      name: parsed.name,
      email: typeof parsed.email === "string" ? parsed.email : "",
      memberSince:
        typeof parsed.memberSince === "string"
          ? parsed.memberSince
          : new Date().toISOString(),
      rememberMe: Boolean(parsed.rememberMe),
    };
  } catch {
    return null;
  }
}

function persistSession(user: StoredUserRecord, rememberMe: boolean): AuthSession {
  const session: AuthSession = {
    userId: user.id,
    name: user.name,
    email: user.email,
    memberSince: user.createdAt,
    rememberMe,
  };
  safeSetAuthItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  if (!rememberMe) {
    safeSetTabToken(user.id);
  } else {
    safeClearTabToken();
  }
  window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT));
  return session;
}

export async function signUpUser(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const confirmPassword = params.confirmPassword;

  if (name.length < 2) {
    throw new Error("Please enter your full name (at least 2 characters).");
  }
  if (!isValidEmail(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  if (password !== confirmPassword) {
    throw new Error("Passwords do not match. Please check and try again.");
  }

  const users = loadUsers();
  if (users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error("An account with this email already exists. Try logging in instead.");
  }

  const salt = generateSaltHex();
  const passwordHash = await hashPassword(password, salt);

  const newUser: StoredUserRecord = {
    id: generateUserId(),
    name,
    email,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  saveUsers([...users, newUser]);
  return persistSession(newUser, params.rememberMe);
}

export async function loginUser(params: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<AuthSession> {
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (!isValidEmail(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (!password) {
    throw new Error("Please enter your password.");
  }

  const users = loadUsers();
  const found = users.find((u) => u.email.toLowerCase() === email);
  if (!found) {
    throw new Error("Invalid email or password.");
  }

  const computedHash = await hashPassword(password, found.salt);
  if (!constantTimeEqual(computedHash, found.passwordHash)) {
    throw new Error("Invalid email or password.");
  }

  return persistSession(found, params.rememberMe);
}

export function logoutUser(): void {
  safeRemoveAuthItem(SESSION_STORAGE_KEY);
  safeClearTabToken();
  window.dispatchEvent(new CustomEvent(PROGRESS_UPDATED_EVENT));
}
