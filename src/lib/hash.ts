export function hashString(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/** Deterministic dark gradient used as a placeholder while a card image is not mounted/loaded. */
export function gradientFor(seed: string): string {
  const h = hashString(seed);
  const hue = h % 360;
  const hue2 = (hue + 40) % 360;
  return `linear-gradient(160deg, hsl(${hue} 46% 20%), hsl(${hue2} 52% 8%))`;
}
