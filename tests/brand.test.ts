import { describe, expect, it } from "vitest";

import { brand, contactEmailAvailable, hasUsableContactEmail } from "@/config/brand";

describe("alamat kontak", () => {
  it("menyembunyikan alamat kosong dan domain contoh", () => {
    expect(hasUsableContactEmail("")).toBe(false);
    expect(hasUsableContactEmail("   ")).toBe(false);
    expect(hasUsableContactEmail("halo@nihongoin.example")).toBe(false);
    expect(hasUsableContactEmail(" HALO@NIHONGOIN.EXAMPLE ")).toBe(false);
    expect(hasUsableContactEmail("halo@nihongoin.id")).toBe(true);
    expect(hasUsableContactEmail("halo@example.com")).toBe(true);
  });

  it("menampilkan alamat kontak asli di halaman privasi dan hapus akun", () => {
    expect(hasUsableContactEmail(brand.contactEmail)).toBe(true);
    expect(contactEmailAvailable).toBe(true);
  });
});
