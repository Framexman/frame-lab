export const tiers = [
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Ascendant",
  "Immortal",
  "Radiant",
  "Frame",
];
export function rank(scores: number[]) {
  const start = scores.find((x) => x > 0);
  if (!start) return null;
  const best = scores.reduce((a, b) => Math.max(a, b), start);
  const targets = tiers.map((_, i) => (start * (100 + 5 * i)) / 100);
  const index = targets.filter((t) => best >= t).length - 1;
  return { index, best, next: targets[index + 1], targets };
}
