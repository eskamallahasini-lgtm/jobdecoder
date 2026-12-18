const AUTH_KEY_PREFIX = "jobdecoder_auth_";
const SESSION_STORAGE_KEY = "jobdecoder_auth_session_v1";

let shimInstalled = false;
const memoryFallback = new Map<string, string>();

let nativeGetItem: ((key: string) => string | null) | null = null;
let nativeSetItem: ((key: string, value: string) => void) | null = null;
let nativeRemoveItem: ((key: string) => void) | null = null;
let nativeKey: ((index: number) => string | null) | null = null;

function readRawAuthSessionUserId(): string | null {
  try {
    const raw = nativeGetItem
      ? nativeGetItem.call(window.localStorage, SESSION_STORAGE_KEY)
      : window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: unknown };
    return typeof parsed?.userId === "string" && parsed.userId.trim()
      ? parsed.userId
      : null;
  } catch {
    const memRaw = memoryFallback.get(SESSION_STORAGE_KEY);
    if (!memRaw) return null;
    try {
      const parsed = JSON.parse(memRaw) as { userId?: unknown };
      return typeof parsed?.userId === "string" ? parsed.userId : null;
    } catch {
      return null;
    }
  }
}

export function isAuthKey(key: string): boolean {
  return key.startsWith(AUTH_KEY_PREFIX) || key.startsWith("user:");
}

export function getScopedStorageKey(originalKey: string): string {
  if (isAuthKey(originalKey)) {
    return originalKey;
  }
  const userId = readRawAuthSessionUserId() || "__guest__";
  return `user:${userId}:${originalKey}`;
}

export function installUserStorageShim(): void {
  if (shimInstalled || typeof window === "undefined") {
    return;
  }
  shimInstalled = true;

  try {
    const proto = Storage.prototype;
    nativeGetItem = proto.getItem;
    nativeSetItem = proto.setItem;
    nativeRemoveItem = proto.removeItem;
    nativeKey = proto.key;

    proto.getItem = function (key: string): string | null {
      const targetKey =
        this === window.localStorage ? getScopedStorageKey(String(key)) : String(key);
      try {
        return nativeGetItem ? nativeGetItem.call(this, targetKey) : null;
      } catch {
        return memoryFallback.get(targetKey) ?? null;
      }
    };

    proto.setItem = function (key: string, value: string): void {
      const targetKey =
        this === window.localStorage ? getScopedStorageKey(String(key)) : String(key);
      const stringVal = String(value);
      memoryFallback.set(targetKey, stringVal);
      try {
        nativeSetItem?.call(this, targetKey, stringVal);
      } catch {
        // Fallback already populated in memoryFallback
      }
    };

    proto.removeItem = function (key: string): void {
      const targetKey =
        this === window.localStorage ? getScopedStorageKey(String(key)) : String(key);
      memoryFallback.delete(targetKey);
      try {
        nativeRemoveItem?.call(this, targetKey);
      } catch {
        // Ignore storage errors safely
      }
    };
  } catch {
    // If Storage.prototype is frozen/unavailable, keep running without crashing
  }
}

export function clearUserScopedData(userId: string): void {
  if (!userId) return;
  const prefix = `user:${userId}:`;

  for (const key of Array.from(memoryFallback.keys())) {
    if (key.startsWith(prefix)) {
      memoryFallback.delete(key);
    }
  }

  try {
    const keysToDelete: string[] = [];
    const len = window.localStorage.length;
    for (let i = 0; i < len; i++) {
      const k = nativeKey
        ? nativeKey.call(window.localStorage, i)
        : window.localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      nativeRemoveItem
        ? nativeRemoveItem.call(window.localStorage, k)
        : window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage access errors
  }
}
