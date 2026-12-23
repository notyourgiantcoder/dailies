import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import desktop from "../desktop/package.json";
import { AGENT_PROMPT, DOWNLOADS, SITE_URL } from "@/lib/project";

describe("the agent prompt", () => {
  it("is the same in the README as on the landing page", () => {
    expect(readFileSync("README.md", "utf8")).toContain(AGENT_PROMPT);
  });

  it("downloads the files the release workflow makes", () => {
    const { nsis, mac, linux } = desktop.build;
    const made = [
      nsis.artifactName,
      mac.artifactName.replace("${arch}", "arm64").replace("${ext}", "dmg"),
      mac.artifactName.replace("${arch}", "x64").replace("${ext}", "dmg"),
      linux.artifactName,
    ];
    expect(Object.values(DOWNLOADS).map((url) => url.split("/").pop())).toEqual(made);
  });

  it("points the packaged app at the same site", () => {
    expect(readFileSync("desktop/main.mjs", "utf8")).toContain(`"${SITE_URL}"`);
  });
});
