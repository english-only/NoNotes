import { describe, expect, it } from "vitest";

import {
  ALLOWED_UPLOAD_MIME_TYPES,
  buildUploadAssetPath,
  detectMagicMime,
  FREE_TRIAL_MAX_UPLOAD_BYTES,
  PAID_MAX_UPLOAD_BYTES,
  sanitizeUploadFilename,
  UploadCompleteBodySchema,
  UploadSignBodySchema,
  verifyUploadPathOwnership,
} from "./uploads";

describe("upload constants", () => {
  it("uses the SPEC allowlist and size limits", () => {
    expect(ALLOWED_UPLOAD_MIME_TYPES).toEqual([
      "application/pdf",
      "image/png",
      "image/jpeg",
    ]);
    expect(PAID_MAX_UPLOAD_BYTES).toBe(25 * 1024 * 1024);
    expect(FREE_TRIAL_MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024);
    expect(ALLOWED_UPLOAD_MIME_TYPES).not.toContain("image/svg+xml");
    expect(ALLOWED_UPLOAD_MIME_TYPES).not.toContain("text/html");
  });
});

describe("detectMagicMime", () => {
  it("detects PDF, PNG and JPEG magic bytes", () => {
    expect(detectMagicMime(new TextEncoder().encode("%PDF-1.7\n"))).toBe(
      "application/pdf",
    );
    expect(
      detectMagicMime(
        new Uint8Array([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
      ),
    ).toBe("image/png");
    expect(
      detectMagicMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00])),
    ).toBe("image/jpeg");
  });

  it("returns null for empty, truncated, HTML and unknown bytes", () => {
    expect(detectMagicMime(new Uint8Array())).toBeNull();
    expect(detectMagicMime(new TextEncoder().encode("%PDF"))).toBeNull();
    expect(
      detectMagicMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])),
    ).toBeNull();
    expect(detectMagicMime(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(
      detectMagicMime(new TextEncoder().encode("<html><script></script></html>")),
    ).toBeNull();
    expect(
      detectMagicMime(new TextEncoder().encode("<svg xmlns='x'></svg>")),
    ).toBeNull();
  });
});

describe("sanitizeUploadFilename", () => {
  it("keeps safe names and strips directory traversal", () => {
    expect(sanitizeUploadFilename("notes.pdf")).toBe("notes.pdf");
    expect(sanitizeUploadFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeUploadFilename("..\\..\\secret.png")).toBe("secret.png");
    expect(sanitizeUploadFilename("../.env")).toBe("env");
    expect(sanitizeUploadFilename("...")).toBe("file");
    expect(sanitizeUploadFilename("")).toBe("file");
  });

  it("replaces unsafe characters and control bytes", () => {
    expect(sanitizeUploadFilename("My Notes (1).PDF")).toBe("My-Notes-1.PDF");
    expect(sanitizeUploadFilename("a\u0000b<script>.html")).toBe(
      "ab-script.html",
    );
    expect(sanitizeUploadFilename("photo..png")).toBe("photo.png");
  });

  it("bounds length while keeping a short extension", () => {
    const long = sanitizeUploadFilename(`${"a".repeat(300)}.pdf`);
    expect(long.length).toBeLessThanOrEqual(128);
    expect(long.endsWith(".pdf")).toBe(true);
    expect(sanitizeUploadFilename(long)).toBe(long);
  });
});

describe("asset path helpers", () => {
  it("builds {userId}/{assetId}/{safeName}", () => {
    expect(
      buildUploadAssetPath("user-1", "asset-1", "My Notes.pdf"),
    ).toBe("user-1/asset-1/My-Notes.pdf");
    expect(
      buildUploadAssetPath(
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
        "photo.png",
      ),
    ).toBe(
      "00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/photo.png",
    );
  });

  it("rejects unsafe path segments", () => {
    expect(() => buildUploadAssetPath("user/other", "asset-1", "a.pdf")).toThrow();
    expect(() => buildUploadAssetPath("..", "asset-1", "a.pdf")).toThrow();
    expect(() => buildUploadAssetPath("user-1", "asset/1", "a.pdf")).toThrow();
    expect(() => buildUploadAssetPath("user-1", "asset-1", "file.pdf")).not.toThrow();
  });

  it("verifies path ownership and exact safe filename", () => {
    const path = "user-1/asset-1/My-Notes.pdf";
    expect(verifyUploadPathOwnership("user-1", path, "asset-1")).toBe(true);
    expect(verifyUploadPathOwnership("other-user", path, "asset-1")).toBe(false);
    expect(verifyUploadPathOwnership("user-1", path, "other-asset")).toBe(false);
    expect(
      verifyUploadPathOwnership("user-1", "user-1/asset-1/My Notes.pdf", "asset-1"),
    ).toBe(false);
    expect(
      verifyUploadPathOwnership("user-1", "user-1/asset-1/../x.pdf", "asset-1"),
    ).toBe(false);
    expect(
      verifyUploadPathOwnership("user-1", "user-1/asset-1/x/extra.pdf", "asset-1"),
    ).toBe(false);
    expect(
      verifyUploadPathOwnership("user-1", "user-1/asset-1/..\\x.pdf", "asset-1"),
    ).toBe(false);
    expect(verifyUploadPathOwnership("../..", path, "asset-1")).toBe(false);
  });
});

describe("upload request schemas", () => {
  it("accepts valid sign bodies and rejects MIME/size/extra fields", () => {
    const valid = {
      fileName: "notes.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    };
    expect(UploadSignBodySchema.safeParse(valid).success).toBe(true);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, fileName: "  " }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, mimeType: "image/svg+xml" })
        .success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, mimeType: "text/html" }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, sizeBytes: 0 }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, sizeBytes: -1 }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({
        ...valid,
        sizeBytes: PAID_MAX_UPLOAD_BYTES + 1,
      }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, sizeBytes: 1.5 }).success,
    ).toBe(false);
    expect(
      UploadSignBodySchema.safeParse({ ...valid, userId: "forged" }).success,
    ).toBe(false);
  });

  it("accepts valid complete bodies with optional metadata and rejects bad values", () => {
    const valid = {
      assetId: "asset-1",
      path: "user-1/asset-1/notes.pdf",
      fileName: "My Notes.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      width: 800,
      height: 600,
      sha256: "a".repeat(64),
    };
    expect(UploadCompleteBodySchema.safeParse(valid).success).toBe(true);
    expect(
      UploadCompleteBodySchema.safeParse({
        assetId: "asset-1",
        path: "user-1/asset-1/notes.pdf",
        fileName: "My Notes.pdf",
        mimeType: "image/jpeg",
        sizeBytes: 1024,
      }).success,
    ).toBe(true);
    expect(
      UploadCompleteBodySchema.safeParse({ ...valid, sha256: "not-hex" }).success,
    ).toBe(false);
    expect(
      UploadCompleteBodySchema.safeParse({ ...valid, width: 0 }).success,
    ).toBe(false);
    expect(
      UploadCompleteBodySchema.safeParse({ ...valid, mimeType: "text/html" })
        .success,
    ).toBe(false);
    expect(
      UploadCompleteBodySchema.safeParse({ ...valid, userId: "forged" }).success,
    ).toBe(false);
    expect(
      UploadCompleteBodySchema.safeParse({
        ...valid,
        sizeBytes: PAID_MAX_UPLOAD_BYTES + 1,
      }).success,
    ).toBe(false);
  });
});
