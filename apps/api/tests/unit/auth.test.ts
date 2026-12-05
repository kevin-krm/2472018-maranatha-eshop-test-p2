import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import {
  ADMIN_COOKIE,
  adminToken,
  adminPasswordMatches,
  requireAdmin,
  setAdminCookie,
  clearAdminCookie,
} from "../../src/lib/auth";
import type { Env } from "../../src/env";

const baseEnv: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "secret-one",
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

describe("adminToken", () => {
  test("is deterministic for the same secret", () => {
    const a = adminToken("my-secret");
    const b = adminToken("my-secret");
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  test("differs for different secrets", () => {
    expect(adminToken("secret-1")).not.toBe(adminToken("secret-2"));
  });
});

describe("adminPasswordMatches", () => {
  test("returns true when input matches expected", () => {
    expect(adminPasswordMatches("rahasia-123", "rahasia-123")).toBe(true);
    expect(adminPasswordMatches("", "")).toBe(true);
  });

  test("returns false for same-length wrong password", () => {
    expect(adminPasswordMatches("rahasia-124", "rahasia-123")).toBe(false);
  });

  test("returns false without throwing when lengths differ", () => {
    expect(adminPasswordMatches("short", "much-longer-password")).toBe(false);
    expect(adminPasswordMatches("much-longer-password", "short")).toBe(false);
    expect(adminPasswordMatches("", "non-empty")).toBe(false);
    expect(adminPasswordMatches("non-empty", "")).toBe(false);
  });
});

describe("requireAdmin / admin cookies (in-memory Hono)", () => {
  test("rejects missing or invalid cookie and allows valid cookie", async () => {
    const app = new Hono();
    app.post("/login", (c) => {
      setAdminCookie(c, baseEnv);
      return c.json({ ok: true });
    });
    app.post("/logout", (c) => {
      clearAdminCookie(c);
      return c.json({ ok: true });
    });
    app.use("/protected/*", requireAdmin(baseEnv));
    app.get("/protected/check", (c) => c.json({ ok: true }));

    const unauth = await app.request("/protected/check");
    expect(unauth.status).toBe(401);

    const wrongSecret = await app.request("/protected/check", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken("wrong-secret")}` },
    });
    expect(wrongSecret.status).toBe(401);

    const loginRes = await app.request("/login", { method: "POST" });
    const setCookieHeader = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain(`${ADMIN_COOKIE}=${adminToken(baseEnv.adminSessionSecret)}`);

    const authed = await app.request("/protected/check", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(baseEnv.adminSessionSecret)}` },
    });
    expect(authed.status).toBe(200);

    const logoutRes = await app.request("/logout", { method: "POST" });
    expect(logoutRes.headers.get("set-cookie") ?? "").toContain(`${ADMIN_COOKIE}=;`);
  });
});
