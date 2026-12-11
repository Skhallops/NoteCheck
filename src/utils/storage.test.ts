import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { load, save } from "./storage";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe("storage", () => {
  let store: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    store = memoryStorage();
    vi.stubGlobal("window", { localStorage: store });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the fallback when nothing is stored", () => {
    expect(load("missing", { a: 1 })).toEqual({ a: 1 });
  });

  it("round-trips a value", () => {
    expect(save("notes", [{ id: "1" }])).toBe(true);
    expect(load("notes", [])).toEqual([{ id: "1" }]);
    expect(store.getItem("notecheck:notes")).toBe('[{"id":"1"}]');
  });

  it("keeps corrupt data aside and falls back", () => {
    store.setItem("notecheck:notes", "{not json");
    expect(load("notes", ["seed"])).toEqual(["seed"]);
    expect(store.getItem("notecheck:notes.corrupt-backup")).toBe("{not json");
  });

  it("reports a failed save instead of throwing", () => {
    vi.stubGlobal("window", {
      localStorage: {
        ...store,
        setItem: () => {
          throw new Error("quota");
        },
      },
    });
    expect(save("notes", [])).toBe(false);
  });
});
