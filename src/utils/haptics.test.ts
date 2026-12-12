import { afterEach, describe, expect, it, vi } from "vitest";
import { setHapticsEnabled, vibrate } from "./haptics";

afterEach(() => {
  setHapticsEnabled(true);
  vi.unstubAllGlobals();
});

describe("vibrate", () => {
  it("calls navigator.vibrate when available", () => {
    const fn = vi.fn();
    vi.stubGlobal("navigator", { vibrate: fn });
    vibrate(12);
    expect(fn).toHaveBeenCalledWith(12);
    vi.unstubAllGlobals();
  });

  it("is a silent no-op without vibrate support", () => {
    vi.stubGlobal("navigator", {});
    expect(() => vibrate()).not.toThrow();
    vi.unstubAllGlobals();
  });

  it("swallows platform errors", () => {
    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("unsupported");
      },
    });
    expect(() => vibrate([5, 5])).not.toThrow();
    vi.unstubAllGlobals();
  });

  it("honors the haptics preference", () => {
    const fn = vi.fn();
    vi.stubGlobal("navigator", { vibrate: fn });
    setHapticsEnabled(false);
    vibrate(12);
    expect(fn).not.toHaveBeenCalled();
    setHapticsEnabled(true);
    vibrate(12);
    expect(fn).toHaveBeenCalledWith(12);
  });
});
