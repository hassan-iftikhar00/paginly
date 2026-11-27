// Single source of truth for product identity. Rename the product here only.
export const product = {
  name: "Paginly",
  tagline: "Answers from your documents, with the page to prove it.",
  // Shown in the widget footer. The parent company stays "Rouj".
  poweredBy: { label: "Rouj", url: "https://roujinc.com" },
  // Slug of the one permanent tenant that ships first (the demo business).
  demoTenantSlug: "brightside-dental",
} as const;
