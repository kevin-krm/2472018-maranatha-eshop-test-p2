import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import {
  MEMBER_COOKIE,
  memberToken,
  memberIdFromCookie,
  setMemberCookie,
  clearMemberCookie,
} from "../../src/lib/member-session";
import type { Env } from "../../src/env";

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "member-test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("memberToken", () => {
  test("is consistent for same secret and memberId", () => {
    const t1 = memberToken("sec", 42);
    const t2 = memberToken("sec", 42);
    expect(t1).toBe(t2);
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  test("differs for different memberId or secret", () => {
    expect(memberToken("sec", 1)).not.toBe(memberToken("sec", 2));
    expect(memberToken("sec-a", 1)).not.toBe(memberToken("sec-b", 1));
  });
});

describe("memberIdFromCookie", () => {
  const app = new Hono();
  app.get("/me", (c) => c.json({ id: memberIdFromCookie(c, env) }));
  app.post("/set/:id", (c) => {
    setMemberCookie(c, env, Number(c.req.param("id")));
    return c.json({ ok: true });
  });
  app.post("/clear", (c) => {
    clearMemberCookie(c);
    return c.json({ ok: true });
  });

  test("returns matching member id for valid cookie", async () => {
    for (const id of [1, 42, 500]) {
      const token = memberToken(env.adminSessionSecret, id);
      const res = await app.request("/me", {
        headers: { cookie: `${MEMBER_COOKIE}=${token}` },
      });
      const body = (await res.json()) as { id: number | null };
      expect(body.id).toBe(id);
    }
  });

  test("returns null when cookie is missing", async () => {
    const res = await app.request("/me");
    const body = (await res.json()) as { id: number | null };
    expect(body.id).toBeNull();
  });

  test("returns null for invalid, wrong-secret, or out-of-range cookie", async () => {
    const badTokens = [
      "invalid-token",
      memberToken("wrong-secret", 1),
      memberToken(env.adminSessionSecret, 0),
      memberToken(env.adminSessionSecret, 10001),
    ];

    for (const token of badTokens) {
      const res = await app.request("/me", {
        headers: { cookie: `${MEMBER_COOKIE}=${token}` },
      });
      const body = (await res.json()) as { id: number | null };
      expect(body.id).toBeNull();
    }
  });

  test("setMemberCookie and clearMemberCookie manage cookie header", async () => {
    const setRes = await app.request("/set/7", { method: "POST" });
    const setHeader = setRes.headers.get("set-cookie") ?? "";
    expect(setHeader).toContain(`${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, 7)}`);

    const clearRes = await app.request("/clear", { method: "POST" });
    expect(clearRes.headers.get("set-cookie") ?? "").toContain(`${MEMBER_COOKIE}=;`);
  });
});
