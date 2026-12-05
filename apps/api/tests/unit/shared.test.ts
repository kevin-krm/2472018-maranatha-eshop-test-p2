import { describe, test, expect } from "bun:test";
import { createOrderSchema } from "shared";

const validPayload = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "081234567890",
  shippingAddress: "Jl. Surya Sumantri No. 65, Bandung",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("accepts valid order payload", () => {
    const parsed = createOrderSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual(validPayload);
    }
  });

  test("rejects invalid customerEmail", () => {
    for (const badEmail of ["bukan-email", "budi@", "@example.com", ""]) {
      const parsed = createOrderSchema.safeParse({
        ...validPayload,
        customerEmail: badEmail,
      });
      expect(parsed.success).toBe(false);
    }
  });

  test("rejects item qty > 99 and qty < 1", () => {
    const overMax = createOrderSchema.safeParse({
      ...validPayload,
      items: [{ productId: 1, qty: 100 }],
    });
    expect(overMax.success).toBe(false);

    const underMin = createOrderSchema.safeParse({
      ...validPayload,
      items: [{ productId: 1, qty: 0 }],
    });
    expect(underMin.success).toBe(false);

    const atMax = createOrderSchema.safeParse({
      ...validPayload,
      items: [{ productId: 1, qty: 99 }],
    });
    expect(atMax.success).toBe(true);
  });

  test("rejects shippingAddress shorter than 10 characters", () => {
    const tooShort = createOrderSchema.safeParse({
      ...validPayload,
      shippingAddress: "Jl. 12345", // 9 chars
    });
    expect(tooShort.success).toBe(false);

    const exactMin = createOrderSchema.safeParse({
      ...validPayload,
      shippingAddress: "Jl. 123456", // 10 chars
    });
    expect(exactMin.success).toBe(true);
  });

  test("strips client-supplied price fields", () => {
    const parsed = createOrderSchema.safeParse({
      ...validPayload,
      subtotal: 1,
      shippingFee: 0,
      total: 1,
      price: 100,
      items: [
        {
          productId: 1,
          qty: 2,
          unitPrice: 1,
          price: 1,
          lineTotal: 2,
        },
      ],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const dataRecord = parsed.data as Record<string, unknown>;
      expect("subtotal" in dataRecord).toBe(false);
      expect("shippingFee" in dataRecord).toBe(false);
      expect("total" in dataRecord).toBe(false);
      expect("price" in dataRecord).toBe(false);

      const firstItem = parsed.data.items[0] as Record<string, unknown>;
      expect("unitPrice" in firstItem).toBe(false);
      expect("price" in firstItem).toBe(false);
      expect("lineTotal" in firstItem).toBe(false);
      expect(parsed.data).toEqual(validPayload);
    }
  });
});
