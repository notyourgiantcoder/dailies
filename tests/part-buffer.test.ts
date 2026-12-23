import { describe, expect, it } from "vitest";
import { PartBuffer } from "@/recorder/part-buffer";

const feed = (chunks: string[], partSize: number) => {
  const buffer = new PartBuffer(partSize);
  const parts = chunks.flatMap((chunk) => buffer.push(new Blob([chunk])));
  const last = buffer.flush();
  return Promise.all([...parts, ...(last ? [last] : [])].map((part) => part.text()));
};

describe("PartBuffer", () => {
  it("cuts uneven chunks into parts of one size, with a shorter last part", async () => {
    expect(await feed(["ab", "cdefg", "h", "ij"], 4)).toEqual(["abcd", "efgh", "ij"]);
  });
  it("splits one large chunk into several parts", async () => {
    expect(await feed(["abcdefghi"], 3)).toEqual(["abc", "def", "ghi"]);
  });
  it("adds no empty part when the video ends exactly on a boundary", async () => {
    expect(await feed(["abcd"], 4)).toEqual(["abcd"]);
  });
});
