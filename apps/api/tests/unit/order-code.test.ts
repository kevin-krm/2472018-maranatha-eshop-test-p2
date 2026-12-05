import { describe, test, expect } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

const ALLOWED_REGEX = /^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const FORBIDDEN_CHARS = /[IO01]/;

describe("generateOrderCode", () => {
  test("matches ORD- + 8 allowed characters across many samples", () => {
    const samples = new Set<string>();
    const count = 1000;

    for (let i = 0; i < count; i++) {
      const code = generateOrderCode();
      expect(code).toHaveLength(12);
      expect(code).toMatch(ALLOWED_REGEX);

      const suffix = code.slice(4);
      expect(suffix).not.toMatch(FORBIDDEN_CHARS);

      samples.add(code);
    }

    // Pastikan tidak menghasilkan nilai konstan
    expect(samples.size).toBeGreaterThan(990);
  });
});
