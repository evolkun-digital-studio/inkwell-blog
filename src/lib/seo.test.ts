import assert from "node:assert/strict";
import test from "node:test";
import { articleMetadataFields } from "./seo";

test("article metadata keeps custom title and description", () => {
  assert.deepEqual(articleMetadataFields({
    title: "Article title",
    subtitle: "Article summary",
    content: "<p>Article body</p>",
    metaTitle: " Custom SEO title ",
    metaDescription: " Custom SEO description ",
  }), { title: "Custom SEO title", description: "Custom SEO description" });
});

test("article metadata falls back to the article title and summary", () => {
  assert.deepEqual(articleMetadataFields({
    title: "Article title",
    subtitle: "Article summary",
    content: "<p>Article body</p>",
    metaTitle: " ",
    metaDescription: " ",
  }), { title: "Article title", description: "Article summary" });
});

test("article metadata is never empty", () => {
  const metadata = articleMetadataFields({ title: "Article title", content: "" });
  assert.equal(metadata.title, "Article title");
  assert.match(metadata.description, /Article title/);
});
