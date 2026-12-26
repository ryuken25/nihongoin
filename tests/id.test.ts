import { afterEach, describe, expect, it, vi } from "vitest";

import { createId } from "@/lib/id";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createId", () => {
  it("memakai randomUUID jika tersedia", () => {
    const randomUUID = vi.fn(() => "123e4567-e89b-42d3-a456-426614174000");
    const getRandomValues = vi.fn();
    vi.stubGlobal("crypto", { randomUUID, getRandomValues });

    expect(createId()).toBe("123e4567-e89b-42d3-a456-426614174000");
    expect(randomUUID).toHaveBeenCalledOnce();
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it("membuat UUID v4 dari getRandomValues jika randomUUID tidak ada", () => {
    const getRandomValues = vi.fn((values: Uint8Array) => {
      values.set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
      return values;
    });
    vi.stubGlobal("crypto", { getRandomValues });

    const id = createId();

    expect(id).toBe("00010203-0405-4607-8809-0a0b0c0d0e0f");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(getRandomValues).toHaveBeenCalledOnce();
  });
});
