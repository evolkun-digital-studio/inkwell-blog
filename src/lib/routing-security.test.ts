import assert from "node:assert/strict";
import test from "node:test";
import { classifySpecialPath, legacyArticleRedirect, safeAdminRedirect } from "./routing-security";

test("removed and unknown localized sections terminate instead of redirecting", () => {
  assert.equal(classifySpecialPath("/studio"), 410);
  for (const locale of ["en", "nl", "fr", "ar", "pt"]) {
    assert.equal(classifySpecialPath(`/${locale}/admin`), 404, locale);
    assert.equal(classifySpecialPath(`/${locale}/_gone`), 404, locale);
    assert.equal(classifySpecialPath(`/${locale}/blog`), null, locale);
  }
  assert.equal(classifySpecialPath("/en/@writer/story"), null);
  assert.equal(classifySpecialPath("/en/blog/story-slug"), null);
  assert.equal(classifySpecialPath("/api/health/live"), null);
});

test("post-login redirects stay inside the admin application", () => {
  assert.equal(safeAdminRedirect("/admin/articles?tab=draft"), "/admin/articles?tab=draft");
  assert.equal(safeAdminRedirect("https://evil.example/admin"), "/admin");
  assert.equal(safeAdminRedirect("//evil.example/admin"), "/admin");
  assert.equal(safeAdminRedirect("/admin/login?next=/admin"), "/admin");
});

test("legacy author article URLs map to the canonical blog route", () => {
  assert.equal(legacyArticleRedirect("/en/@admin/my-story"), "/en/blog/my-story");
  assert.equal(legacyArticleRedirect("/fr/%40writer/mon-article"), "/fr/blog/mon-article");
  assert.equal(legacyArticleRedirect("/en/@writer"), null);
  assert.equal(legacyArticleRedirect("/en/blog/my-story"), null);
});
