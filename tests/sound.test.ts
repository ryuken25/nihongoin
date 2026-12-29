import { describe, expect, it } from "vitest";

import { createDefaultGuestState, normalizeGuestState } from "@/lib/guest";
import {
  isSoundEnabled,
  playSound,
  resetSoundForTests,
  setSoundEnabled,
} from "@/lib/sound";

describe("pengaturan suara", () => {
  it("menyalakan suara secara bawaan dan membaca data lama", () => {
    expect(createDefaultGuestState().settings.sound).toBe(true);
    const legacy = {
      ...createDefaultGuestState(),
      settings: { furigana: false, theme: "dark", story: false },
    } as unknown as ReturnType<typeof createDefaultGuestState>;
    const migrated = normalizeGuestState(legacy);
    expect(migrated.settings).toEqual({
      autoRead: false,
      furigana: false,
      theme: "dark",
      story: false,
      sound: true,
      world: "langit",
    });
  });

  it("mempertahankan pilihan suara yang sudah dimatikan", () => {
    const state = createDefaultGuestState();
    state.settings.sound = false;
    const migrated = normalizeGuestState(state);
    expect(migrated.settings.sound).toBe(false);
  });

  it("tidak membuat AudioContext sebelum sentuhan dan diam tanpa error", () => {
    resetSoundForTests();
    expect(isSoundEnabled()).toBe(true);
    expect(() => playSound("select")).not.toThrow();
    expect(() => playSound("correct")).not.toThrow();
    expect(() => playSound("wrong")).not.toThrow();
    expect(() => playSound("place")).not.toThrow();
    expect(() => playSound("stamp")).not.toThrow();
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
    expect(() => playSound("stamp")).not.toThrow();
    resetSoundForTests();
  });
});
