import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  formatKeyHint,
} from "@/lib/vault/crypto";

describe("WebCrypto Encrypted Vault", () => {
  it("encrypts and decrypts an API key with the matching passphrase", async () => {
    const secret = "sk-test-architect-1234567890abcdef";
    const encrypted = await encryptSecret(secret, "my-strong-passphrase");

    expect(encrypted.encryptedBase64).not.toContain(secret);
    expect(encrypted.keyHint).toBe("sk-t••••cdef");

    const decrypted = await decryptSecret(encrypted, "my-strong-passphrase");
    expect(decrypted).toBe(secret);
  });

  it("rejects decryption with the wrong passphrase", async () => {
    const encrypted = await encryptSecret("AIzaSyDemoKey987654", "correct-pw");
    await expect(decryptSecret(encrypted, "wrong-pw")).rejects.toThrow(
      /incorrect vault passphrase/i
    );
  });

  it("masks short keys safely", () => {
    expect(formatKeyHint("abc")).toBe("••••");
    expect(formatKeyHint("1234567890")).toBe("1234••••7890");
  });
});
