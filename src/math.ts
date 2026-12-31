/* Small helpers shared by the player and the page. */

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}
