// Picks white or near-black text, whichever has the higher contrast on the given #rrggbb colour.
// Tenants choose their own brand colour, so text on it can never be hard-coded.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readableOn(hex: string): "#ffffff" | "#0b1f1d" {
  const L = luminance(hex);
  const withWhite = 1.05 / (L + 0.05);
  const withDark = (L + 0.05) / (luminance("#0b1f1d") + 0.05);
  return withWhite >= withDark ? "#ffffff" : "#0b1f1d";
}
