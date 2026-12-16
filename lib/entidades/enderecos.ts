/** Endereços de um médico: um por linha no campo "local"; o primeiro é o principal. */
export function enderecos(local: unknown): string[] {
  if (typeof local !== "string") return [];
  return local
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
