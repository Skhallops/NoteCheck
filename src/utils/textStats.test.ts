import { describe, expect, it } from "vitest";
import { textStats } from "./textStats";

describe("textStats", () => {
  it("counts whitespace-separated words", () => {
    expect(textStats("buy milk and eggs").words).toBe(4);
    expect(textStats("  spaced   out  ").words).toBe(2);
    expect(textStats("one\ntwo\tthree").words).toBe(3);
  });

  it("returns zero for empty or blank text", () => {
    expect(textStats("")).toEqual({ words: 0, characters: 0 });
    expect(textStats("   \n\t ")).toEqual({ words: 0, characters: 6 });
  });

  it("counts characters including spaces and Unicode code points", () => {
    expect(textStats("hello").characters).toBe(5);
    expect(textStats("hi there").characters).toBe(8);
    expect(textStats("📝 note").characters).toBe(6);
  });
});
