import { describe, expect, it } from "vitest";
import { sortDoneLast, splitItemLines } from "./checklist";

const item = (id: string, done: boolean) => ({ id, text: id, done });

describe("sortDoneLast", () => {
  it("keeps open items in order and moves done items to the end", () => {
    const items = [item("a", true), item("b", false), item("c", true), item("d", false)];
    expect(sortDoneLast(items).map((i) => i.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("keeps an already sorted list unchanged and does not mutate the input", () => {
    const items = [item("a", false), item("b", false), item("c", true)];
    const next = sortDoneLast(items);
    expect(next.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(next).not.toBe(items);
    expect(items.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });
});

describe("splitItemLines", () => {
  it("splits pasted lines and trims blanks", () => {
    expect(splitItemLines(" milk \n\n eggs \nbread ")).toEqual(["milk", "eggs", "bread"]);
  });

  it("strips bullet, numbered and task markers", () => {
    expect(splitItemLines("- milk\n2. eggs\n- [ ] bread\n* [x] jam")).toEqual(["milk", "eggs", "bread", "jam"]);
  });

  it("keeps single-line text intact", () => {
    expect(splitItemLines("call the bank")).toEqual(["call the bank"]);
    expect(splitItemLines("   ")).toEqual([]);
  });
});
