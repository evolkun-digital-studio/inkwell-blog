import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeRichHtml } from "./sanitize-html";

test("preserves the supported TipTap article vocabulary and multilingual text", () => {
  const input = [
    '<h2 style="text-align:center">مرحبا بالعالم</h2>',
    '<p><strong>Bold</strong> <em>italic</em> <u>underline</u> <s>strike</s> <mark style="background-color:#fff3b0">mark</mark> <span style="color:#2f3a2c;font-size:18px">styled</span></p>',
    '<blockquote><p>Quote</p></blockquote><pre><code>const safe = true;</code></pre>',
    '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked><span></span></label><div><p>Done</p></div></li></ul>',
    '<table class="article-table"><tbody><tr><th colspan="2">Head</th></tr><tr><td>One</td><td>Two</td></tr></tbody></table>',
    '<figure><img src="https://images.unsplash.com/photo.jpg" alt="وصف الصورة" title="Title" loading="lazy"><figcaption>Caption</figcaption></figure>',
    '<div data-youtube-video=""><iframe class="video-embed" src="https://www.youtube-nocookie.com/embed/abc123" width="720" height="405" allowfullscreen></iframe></div>',
  ].join("");

  const clean = sanitizeRichHtml(input);

  assert.match(clean, /مرحبا بالعالم/);
  assert.match(clean, /<table class="article-table">/);
  assert.match(clean, /<figure><img src="https:\/\/images\.unsplash\.com\/photo\.jpg" alt="وصف الصورة" title="Title" loading="lazy" \/><figcaption>Caption<\/figcaption><\/figure>/);
  assert.match(clean, /youtube-nocookie\.com\/embed\/abc123/);
  assert.match(clean, /data-type="taskList"/);
  assert.match(clean, /text-align:center/);
});

test("removes executable markup, event handlers, unsafe protocols and untrusted embeds", () => {
  const input = [
    '<script>alert(1)</script><style>body{display:none}</style>',
    '<p onclick="alert(1)" style="background-image:url(javascript:alert(1));position:fixed;color:#123456">Text</p>',
    '<a href="javascript:alert(1)" onmouseover="alert(2)">bad link</a>',
    '<a href="//evil.example/path">protocol relative</a>',
    '<img src="data:image/svg+xml,<svg onload=alert(1)>" onerror="alert(1)">',
    '<svg><script>alert(3)</script><a xlink:href="javascript:alert(4)">svg</a></svg>',
    '<object data="https://evil.example/payload"></object><form action="https://evil.example"><input name="secret"></form>',
    '<iframe src="https://evil.example/embed" srcdoc="<script>alert(5)</script>"></iframe>',
  ].join("");

  const clean = sanitizeRichHtml(input);

  assert.doesNotMatch(clean, /<script|<style|onclick|onmouseover|onerror|javascript:|srcdoc|xlink|<svg|<object|<form|evil\.example|data:image/i);
  assert.doesNotMatch(clean, /<img\s*\/>|<input\s*\/>/i);
  assert.match(clean, /<p style="color:#123456">Text<\/p>/);
  assert.match(clean, />bad link<\/a>/);
  assert.doesNotMatch(clean, /<iframe/);
});

test("keeps safe relative and HTTPS links but rejects dangerous schemes", () => {
  const clean = sanitizeRichHtml('<p><a href="/en/about">About</a> <a href="https://example.com" target="_blank">External</a> <a href="mailto:team@example.com">Mail</a> <a href="vbscript:msgbox(1)">Bad</a></p>');

  assert.match(clean, /href="\/en\/about"/);
  assert.match(clean, /href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer"/);
  assert.match(clean, /href="mailto:team@example\.com"/);
  assert.doesNotMatch(clean, /vbscript:/i);
});
