/** Sorteia um índice diferente do atual (quando há mais de uma opção). */
export function pickAnother(length: number, current: number, random = Math.random): number {
  if (length <= 1) return 0
  const next = Math.floor(random() * (length - 1))
  return next >= current ? next + 1 : next
}
