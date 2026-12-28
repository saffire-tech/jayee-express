import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LEGAL_PAGES } from "./legal";

const flat = (text: string) => text.replace(/<[^>]+>/g, "").replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");

describe.each([
  ["privacy", "src/pages/PrivacyPolicy.tsx"],
  ["terms", "src/pages/Terms.tsx"],
] as const)("%s text shown in the phone app", (page, file) => {
  const website = flat(readFileSync(file, "utf8"));
  it("matches the website page word for word", () => {
    for (const block of LEGAL_PAGES[page].blocks) {
      for (const text of block.kind === "bullets" ? block.items : [block.text]) expect(website).toContain(text);
    }
  });
  it("covers every numbered section of the website page", () => {
    const sections = readFileSync(file, "utf8").match(/<h2\b/g)?.length ?? 0;
    expect(LEGAL_PAGES[page].blocks.filter((block) => block.kind === "heading")).toHaveLength(sections);
  });
});
