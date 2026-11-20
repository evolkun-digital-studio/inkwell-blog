import { test } from "node:test";
import assert from "node:assert/strict";
import { countImageUses, setImageAlt } from "./media";

const url = "https://images.unsplash.com/photo-1?w=1200&q=80";

test("replaces an existing alt only on images with that src", () => {
  const html = `<figure><img src="https://images.unsplash.com/photo-1?w=1200&amp;q=80" alt="old"></figure><p>x</p><img src="/other.png" alt="keep">`;
  const r = setImageAlt(html, url, "A fox in the snow");
  assert.equal(r.changed, 1);
  assert.match(r.html, /alt="A fox in the snow"/);
  assert.match(r.html, /alt="keep"/);
  assert.doesNotMatch(r.html, /alt="old"/);
});

test("adds alt when the tag has none, and escapes quotes", () => {
  const r = setImageAlt(`<img src="/api/uploads/a.png">`, "/api/uploads/a.png", `A "quoted" <title>`);
  assert.equal(r.html, `<img alt="A &quot;quoted&quot; &lt;title>" src="/api/uploads/a.png">`);
});

test("counts uses", () => {
  assert.equal(countImageUses(`<img src="/a.png"><img src="/b.png"><img src="/a.png" alt="">`, "/a.png"), 2);
});
