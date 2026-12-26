export const brand = {
  name: "Nihongoin",
  url: "https://nihongoin.example",
  contactEmail: "halo@nihongoin.example",
} as const;

export function hasUsableContactEmail(value: string): boolean {
  const email = value.trim();
  return email.length > 0 && !email.toLocaleLowerCase("en-US").endsWith(".example");
}

export const contactEmailAvailable = hasUsableContactEmail(brand.contactEmail);
