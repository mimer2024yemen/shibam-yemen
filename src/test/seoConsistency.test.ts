import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../..");

function read(relPath: string) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

describe("SEO and sharing consistency", () => {
  it("renders twitter:url before React for bot article HTML", () => {
    const serverArticle = read("api/article.js");
    expect(serverArticle).toContain('<meta name="twitter:url" content="${encodedCanonical}" />');
  });

  it("keeps a single share buttons instance in article page", () => {
    const articlePage = read("src/pages/ArticlePage.tsx");
    const matches = articlePage.match(/<ShareButtons article=\{shareArticle\} ?\/>/g) || [];
    expect(matches).toHaveLength(1);
  });

  it("redirects non-canonical hosts to the canonical origin in index.html", () => {
    const indexHtml = read("index.html");
    expect(indexHtml).toContain("https://mimer2024yemen.github.io/shibam-yemen");
    expect(indexHtml).toContain("window.location.replace(target)");
    expect(indexHtml).toContain('<meta name="twitter:url" content="https://mimer2024yemen.github.io/shibam-yemen/" />');
  });
});
