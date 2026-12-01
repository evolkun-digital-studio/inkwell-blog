import assert from "node:assert/strict";
import test from "node:test";
import { detectImageType, isPrivateAddress, validateRemoteImageUrl } from "./image-security";

test("image types are identified from signatures, not claimed MIME types", () => {
  assert.deepEqual(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), { ext: "png", mime: "image/png" });
  assert.equal(detectImageType(Buffer.from("<svg onload=alert(1)>")), null);
});

test("private, loopback and metadata addresses are blocked", () => {
  for (const ip of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "172.16.0.1", "192.168.1.2", "::1", "fc00::1"]) assert.equal(isPrivateAddress(ip), true, ip);
  assert.equal(isPrivateAddress("203.0.113.10"), false);
});

test("remote image URLs require HTTPS and an explicit media hostname", () => {
  assert.equal(validateRemoteImageUrl("https://images.unsplash.com/photo.jpg", new Set(["images.unsplash.com"])).hostname, "images.unsplash.com");
  assert.throws(() => validateRemoteImageUrl("http://images.unsplash.com/photo.jpg", new Set(["images.unsplash.com"])), /https/i);
  assert.throws(() => validateRemoteImageUrl("https://127.0.0.1/a.png", new Set(["127.0.0.1"])), /private/i);
  assert.throws(() => validateRemoteImageUrl("https://evil.example/a.png", new Set(["images.unsplash.com"])), /host/i);
});
