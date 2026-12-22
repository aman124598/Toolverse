/** One-based pages. Reject the entire selection if any part is invalid. */
export function selectedPages(
  input: string,
  count: number,
  allowParity = false
): number[] {
  const result = new Set<number>();
  for (const token of input.toLowerCase().split(',')) {
    const part = token.trim();
    if (allowParity && (part === 'odd' || part === 'even')) {
      for (let i = part === 'odd' ? 1 : 2; i <= count; i += 2) result.add(i);
      continue;
    }
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+|end))?$/);
    if (!match) return [];
    const first = Number(match[1]);
    const last = match[2] === 'end' ? count : Number(match[2] ?? first);
    if (first < 1 || last < first || last > count) return [];
    for (let i = first; i <= last; i++) result.add(i);
  }
  return [...result];
}
