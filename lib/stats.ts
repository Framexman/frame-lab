export const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
export function median(a: number[]) {
  const b = [...a].sort((x, y) => x - y);
  return (b[Math.floor(b.length / 2)] + b[Math.floor((b.length - 1) / 2)]) / 2;
}
export function sd(a: number[]) {
  const m = mean(a);
  return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
}
export function mad(a: number[]) {
  const m = median(a);
  return median(a.map((v) => Math.abs(v - m)));
}
export const cv = (a: number[]) =>
  mean(a) ? (100 * sd(a)) / Math.abs(mean(a)) : NaN;
export const delta = (v: number, b: number) =>
  b ? ((v - b) * 100) / Math.abs(b) : NaN;
export const rolling = (a: number[], n = 5) =>
  a.map((_, i) => a.slice(Math.max(0, i - n + 1), i + 1));
