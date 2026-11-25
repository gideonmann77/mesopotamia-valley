import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sha256Hex, sha256Bytes, utf8Encode } from "../../../src/back-to-ur/engine/hash.ts";

const nodeSha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

describe("engine/hash: pure SHA-256 (§4)", () => {
  it("matches the FIPS 180-2 vectors", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  it("matches Node's crypto on fixed inputs, including multi-block and non-ASCII text", () => {
    const inputs = [
      "0|heaven",
      "1|weather/0",
      "x".repeat(55),
      "x".repeat(56),
      "x".repeat(64),
      "y".repeat(1000),
      "Šamaš, Sîn-muštal, 𒆬 kù",
      "{\"a\":1,\"b\":[1,2,3]}",
    ];
    for (const s of inputs) expect(sha256Hex(s)).toBe(nodeSha(s));
  });

  it("returns 32 raw bytes", () => {
    const b = sha256Bytes(utf8Encode("abc"));
    expect(b.length).toBe(32);
    expect(b[0]).toBe(0xba);
  });

  it("encodes UTF-8 like Node", () => {
    for (const s of ["", "abc", "Šamaš", "𒆬", "ṭ ḫ ā"]) {
      expect(Array.from(utf8Encode(s))).toEqual(Array.from(Buffer.from(s, "utf8")));
    }
  });
});
