import { describe, test, expect } from "bun:test";
import { createS3Presigner } from "../../src/lib/s3";
import type { Env } from "../../src/env";

const minioEnv: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha-bucket",
  s3Region: "us-east-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "http://localhost:9000/maranatha-bucket",
  awsAccessKeyId: "minioadmin",
  awsSecretAccessKey: "minioadmin",
};

const awsEnv: Env = {
  ...minioEnv,
  s3Endpoint: undefined,
  s3Region: "ap-southeast-1",
  s3PublicBaseUrl: "https://cdn.example.com",
};

describe("createS3Presigner", () => {
  test("rejects non-image or unsupported content types with INVALID_CONTENT_TYPE", async () => {
    const presigner = createS3Presigner(minioEnv);
    const disallowed = [
      "text/plain",
      "text/html",
      "application/pdf",
      "application/octet-stream",
      "image/svg+xml",
      "image/gif",
      "",
    ];

    for (const contentType of disallowed) {
      await expect(
        presigner.createPresignedUpload({ filename: "file.txt", contentType })
      ).rejects.toThrow("INVALID_CONTENT_TYPE");
    }
  });

  test("accepts allowed image types and generates products/<uuid>-<filename> key", async () => {
    const presigner = createS3Presigner(minioEnv);
    const allowed = [
      { filename: "baju.jpg", contentType: "image/jpeg" },
      { filename: "kaos.png", contentType: "image/png" },
      { filename: "banner.webp", contentType: "image/webp" },
    ];

    for (const item of allowed) {
      const result = await presigner.createPresignedUpload(item);
      const escapedName = item.filename.replace(".", "\\.");
      const keyPattern = new RegExp(
        `^products/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-${escapedName}$`
      );

      expect(result.fields.key).toMatch(keyPattern);
      expect(result.publicUrl).toBe(`${minioEnv.s3PublicBaseUrl}/${result.fields.key}`);
      expect(result.uploadUrl).toBe("http://localhost:9000/maranatha-bucket");
      expect(result.fields["Content-Type"]).toBe(item.contentType);

      const policyJson = Buffer.from(result.fields.Policy ?? "", "base64").toString("utf8");
      expect(policyJson).toContain("content-length-range");
      expect(policyJson).toContain(String(5 * 1024 * 1024));
    }
  });

  test("uses virtual-hosted style URL when s3Endpoint is undefined", async () => {
    const presigner = createS3Presigner(awsEnv);
    const result = await presigner.createPresignedUpload({
      filename: "produk.png",
      contentType: "image/png",
    });

    expect(result.uploadUrl).toBe(
      "https://maranatha-bucket.s3.ap-southeast-1.amazonaws.com/"
    );
    expect(result.publicUrl).toMatch(
      /^https:\/\/cdn\.example\.com\/products\/[0-9a-f-]{36}-produk\.png$/
    );
  });
});
