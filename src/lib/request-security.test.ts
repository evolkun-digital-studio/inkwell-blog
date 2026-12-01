import assert from "node:assert/strict";
import test from "node:test";
import { assertSameOrigin, clientIdentity } from "./request-security";

test("forwarded IP headers are ignored unless a trusted proxy contract is explicit", () => {
  const req = new Request("https://news.example.com/api/test", { headers: { "x-forwarded-for": "203.0.113.9", "x-real-ip": "203.0.113.8" } });
  assert.equal(clientIdentity(req, {}), "unknown");
  assert.equal(clientIdentity(req, { TRUST_PROXY: "true", TRUSTED_PROXY_HEADER: "x-forwarded-for" }), "203.0.113.9");
  assert.equal(clientIdentity(new Request(req.url, { headers: { "x-forwarded-for": "not-an-ip" } }), { TRUST_PROXY: "true", TRUSTED_PROXY_HEADER: "x-forwarded-for" }), "unknown");
});

test("state-changing browser requests require a same-origin Origin", () => {
  assert.doesNotThrow(() => assertSameOrigin(new Request("https://news.example.com/api/admin/posts", { method: "POST", headers: { origin: "https://news.example.com" } })));
  assert.throws(() => assertSameOrigin(new Request("https://news.example.com/api/admin/posts", { method: "POST", headers: { origin: "https://evil.example" } })), /origin/i);
  assert.throws(() => assertSameOrigin(new Request("https://news.example.com/api/admin/posts", { method: "POST" })), /origin/i);
});
