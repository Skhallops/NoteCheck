import { describe, expect, it } from "vitest";
import { toggleAllIds, toggleId } from "./selection";

describe("selection helpers", () => {
  it("toggles one id without mutating the input", () => {
    const input = ["a"];
    expect(toggleId(input, "b")).toEqual(["a", "b"]);
    expect(toggleId(input, "a")).toEqual([]);
    expect(input).toEqual(["a"]);
  });

  it("selects all visible ids and de-dupes", () => {
    expect(toggleAllIds(["a"], ["a", "b", "b", "c"])).toEqual(["a", "b", "c"]);
  });

  it("clears only visible ids when everything visible is already selected", () => {
    expect(toggleAllIds(["a", "b", "hidden"], ["a", "b"])).toEqual(["hidden"]);
  });

  it("handles an empty visible set", () => {
    expect(toggleAllIds(["a"], [])).toEqual(["a"]);
  });
});
