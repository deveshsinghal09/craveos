const seg = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
export function frameAt(s: number, intro: number) {
  if (!s) return ["a", intro] as const;
  if (s < 0.55)
    return ["b", s < 0.3 ? (s / 0.3) * 50 : 105 - 55 * (1 - seg(s, 0.3, 0.4)) ** 3] as const;
  return ["c", 82 * seg(s, 0.55, 0.75)] as const;
}
