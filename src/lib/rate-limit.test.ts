import assert from "node:assert/strict";
import test from "node:test";
import { consumeRateLimit, type AtomicRateLimitCollection } from "./rate-limit";

class FakeCollection implements AtomicRateLimitCollection {
  private counts = new Map<string, number>();
  async findOneAndUpdate(filter: { _id: string }, update: { $inc: { count: number } }) {
    const count = (this.counts.get(filter._id) ?? 0) + update.$inc.count;
    this.counts.set(filter._id, count);
    return { _id: filter._id, count, expiresAt: new Date(Date.now() + 60_000) };
  }
}

test("atomic shared limits reject concurrent requests above the configured window", async () => {
  const collection = new FakeCollection();
  const results = await Promise.all(Array.from({ length: 8 }, () => consumeRateLimit(collection, { namespace: "login", actors: ["account:a"], limit: 5, windowMs: 60_000, now: 120_000 })));
  assert.equal(results.filter((result) => result.limited).length, 3);
  assert.ok(results.every((result) => result.retryAfter === 60));
});
