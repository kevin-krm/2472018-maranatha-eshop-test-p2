import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { envFromProcess } from "../../src/env";

const ENV_KEYS = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "SHIPPING_FLAT_FEE",
  "BANK_NAME",
  "BANK_ACCOUNT_NUMBER",
  "BANK_ACCOUNT_HOLDER",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ENDPOINT",
  "S3_PUBLIC_BASE_URL",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const REQUIRED_KEYS = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "BANK_NAME",
  "BANK_ACCOUNT_NUMBER",
  "BANK_ACCOUNT_HOLDER",
  "S3_BUCKET",
  "S3_PUBLIC_BASE_URL",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const FULL_ENV: Record<string, string> = {
  ADMIN_PASSWORD: "admin-pass",
  ADMIN_SESSION_SECRET: "session-secret",
  SHIPPING_FLAT_FEE: "15000",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "PT Maranatha",
  S3_BUCKET: "maranatha-uploads",
  S3_REGION: "ap-southeast-1",
  S3_ENDPOINT: "http://localhost:9000",
  S3_PUBLIC_BASE_URL: "http://localhost:9000/maranatha-uploads",
  S3_ACCESS_KEY_ID: "minio-key",
  S3_SECRET_ACCESS_KEY: "minio-secret",
};

let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const prev = savedEnv[key];
    if (prev === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = prev;
    }
  }
});

function setFullEnv() {
  for (const [k, v] of Object.entries(FULL_ENV)) {
    process.env[k] = v;
  }
}

describe("envFromProcess", () => {
  test("returns valid Env object when all env vars are set", () => {
    setFullEnv();
    const env = envFromProcess();

    expect(env).toEqual({
      adminPassword: "admin-pass",
      adminSessionSecret: "session-secret",
      shippingFlatFee: 15000,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "PT Maranatha",
      s3Bucket: "maranatha-uploads",
      s3Region: "ap-southeast-1",
      s3Endpoint: "http://localhost:9000",
      s3PublicBaseUrl: "http://localhost:9000/maranatha-uploads",
      awsAccessKeyId: "minio-key",
      awsSecretAccessKey: "minio-secret",
    });
  });

  test("applies defaults when optional env vars are omitted", () => {
    setFullEnv();
    delete process.env.SHIPPING_FLAT_FEE;
    delete process.env.S3_REGION;
    delete process.env.S3_ENDPOINT;

    const env = envFromProcess();
    expect(env.shippingFlatFee).toBe(0);
    expect(env.s3Region).toBe("us-east-1");
    expect(env.s3Endpoint).toBeUndefined();
  });

  test.each(REQUIRED_KEYS)("throws 'env %s is required' when missing", (missingKey) => {
    setFullEnv();
    delete process.env[missingKey];

    expect(() => envFromProcess()).toThrow(`env ${missingKey} is required`);
  });

  test("throws when a required env var is empty string", () => {
    setFullEnv();
    process.env.ADMIN_PASSWORD = "";

    expect(() => envFromProcess()).toThrow("env ADMIN_PASSWORD is required");
  });
});
