import { test } from "node:test";
import assert from "node:assert/strict";
import { findLink } from "./noLinks";

const blocked = [
  "http://example.com", "https://example.com", "ftp://example.com", "ws://example.com", "wss://example.com",
  "file://example.com/file", "mailto:reader@example.com", "tel:+15551234567", "javascript:alert(1)", "data:text/plain,hello",
  "www.example.com", "www . example . com", "example.com", "sub.example.com", "example.com/abc", "example.co.uk",
  "example.nl", "example.fr", "example.de", "example.io", "example.in", "example.ai", "example.app", "example.dev",
  "example.xyz", "example.info", "example.shop", "example.online", "example.com:8080", "192.168.0.1", "192.168.0.1:8080",
  "2001:db8::1", "example dot com", "example[.]com", "example(.)com", "example . com", "example．com",
  "example。com", "example｡com", "exa\u200bmple.com", "example\u200b.com", "h t t p", "hxxp://example.com",
  "[read this](https://example.com)", "<a href=\"https://example.com\">story</a>", "href=example.com", "src='example.com/image.png'",
  "reader@example.com", "bit.ly/a", "t.me/channel", "wa.me/123", "discord.gg/invite", "tinyurl.com/x", "youtu.be/abc",
  "https : // example . com",
];

test(`findLink blocks all ${blocked.length} link formats`, () => {
  for (const text of blocked) assert.ok(findLink(text), `Expected a link in: ${text}`);
});

const allowed = [
  "e.g. this is a useful example", "i.e. that is what I meant", "U.S. readers may enjoy this",
  "Mr.Smith wrote a thoughtful reply", "A result of 3.5 is fine", "Let's meet at 10.30",
  "great.Thanks for your comment", "Node.js is useful", "Next.js is our framework",
  "React.js and Vue.js are common", "Use TypeScript.ts in this example", "Run python.py locally",
  "This is a cheerful comment 😊", "The dot in my sentence is punctuation",
  "A website is a broad topic without an address", "Please share your thoughts.",
];

test(`findLink allows all ${allowed.length} ordinary look-alikes`, () => {
  for (const text of allowed) assert.equal(findLink(text), null, `Unexpected link in: ${text}`);
});
