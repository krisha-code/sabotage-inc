export function seconds(deadline: number | null, now: number) {
  return deadline === null
    ? null
    : Math.max(0, Math.ceil((deadline - now) / 1000));
}
export function newer(rev: number, previous?: number) {
  return previous === undefined || rev >= previous;
}
