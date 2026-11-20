import { test } from "node:test";
import assert from "node:assert/strict";
import { hasVideo, storyOutline, withHeadingIds } from "./toc";

const html = `<p>Intro</p><h2>First part</h2><figure><img src="a.jpg"></figure><p>The <strong>opening</strong> paragraph.</p><h3>Sub</h3><p>x</p>
<h2>Second part</h2><h2>Third</h2><p>Third text that is quite long ${"word ".repeat(40)}</p>`;

test("storyOutline lists H2s with the first following paragraph", () => {
  const o = storyOutline(html);
  assert.deepEqual(o.map((x) => x.title), ["First part", "Second part", "Third"]);
  assert.equal(o[0].text, "The opening paragraph.");
  assert.equal(o[1].text, "", "no paragraph before the next H2");
  assert.ok(o[2].text.endsWith("…") && o[2].text.length <= 120);
  // ids match the ones the article page adds
  assert.deepEqual(o.map((x) => x.id), withHeadingIds(html).toc.filter((t) => t.level === 2).map((t) => t.id));
});

test("storyOutline respects max", () => assert.equal(storyOutline(html, 2).length, 2));

test("hasVideo", () => {
  assert.ok(hasVideo(`<div data-youtube-video=""><iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe></div>`));
  assert.ok(!hasVideo(`<p>youtube is great</p>`));
});
