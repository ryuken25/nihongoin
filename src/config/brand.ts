export const brand = {
  name: "Nihongoin",
  shortName: "Nihongoin",
  url: "https://nihongoin.vercel.app",
  contactEmail: "halo@nihongoin.example",
  // Sama dengan --c-action dan --c-paper pada tema terang di globals.css.
  themeColor: "#1f4fb0",
  backgroundColor: "#f7f8fa",
} as const;

export function hasUsableContactEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && !email.toLocaleLowerCase("en-US").endsWith(".example");
}

export const contactEmailAvailable = hasUsableContactEmail(brand.contactEmail);
