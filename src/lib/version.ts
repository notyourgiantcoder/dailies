import { REPO_URL } from "./project";

/** Whether version `a`, such as "0.1.10", is newer than `b`. */
export function isNewer(a: string, b: string) {
  const numbers = (version: string) => version.replace(/^v/, "").split(".").map(Number);
  const [first, second] = [numbers(a), numbers(b)];
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    const difference = (first[i] ?? 0) - (second[i] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

/** The newest released version of the desktop app, from GitHub. */
export async function latestVersion() {
  const { pathname } = new URL(REPO_URL);
  const response = await fetch(`https://api.github.com/repos${pathname}/releases/latest`);
  if (!response.ok) throw new Error(String(response.status));
  const { tag_name: tag } = (await response.json()) as { tag_name: string };
  return tag.replace(/^v/, "");
}

const LONGEST_REPORT = 3500;

/** A new GitHub issue with the report already written in it, for the person to read and send. */
export function issueUrl(report: string) {
  const body = `What happened?\n\n\n---\n\`\`\`\n${report.slice(-LONGEST_REPORT)}\n\`\`\``;
  const query = new URLSearchParams({ title: "Something went wrong in the desktop app", body });
  return `${REPO_URL}/issues/new?${query}`;
}
