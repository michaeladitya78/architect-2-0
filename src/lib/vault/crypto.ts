const PBKDF2_ITERATIONS = 120_000;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export interface EncryptedPayload {
  encryptedBase64: string;
  ivBase64: string;
  saltBase64: string;
  keyHint: string;
}

export function formatKeyHint(secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length <= 8) return "••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export async function encryptSecret(
  plaintext: string,
  passphrase: string
): Promise<EncryptedPayload> {
  if (!passphrase.trim()) {
    throw new Error("Vault passphrase cannot be empty.");
  }
  const encoder = new TextEncoder();
  const saltBuffer = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuffer);
  crypto.getRandomValues(salt);

  const ivBuffer = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuffer);
  crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );

  return {
    encryptedBase64: toBase64(new Uint8Array(ciphertext)),
    ivBase64: toBase64(iv),
    saltBase64: toBase64(salt),
    keyHint: formatKeyHint(plaintext),
  };
}

export async function decryptSecret(
  payload: Pick<
    EncryptedPayload,
    "encryptedBase64" | "ivBase64" | "saltBase64"
  >,
  passphrase: string
): Promise<string> {
  if (!passphrase.trim()) {
    throw new Error("Enter your vault passphrase to unlock saved keys.");
  }

  const salt = fromBase64(payload.saltBase64);
  const iv = fromBase64(payload.ivBase64);
  const ciphertext = fromBase64(payload.encryptedBase64);
  const key = await deriveAesKey(passphrase, salt);

  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error("Incorrect vault passphrase or corrupted key entry.");
  }
}
