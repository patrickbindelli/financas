import type { TransactionKind } from "@/lib/transactions/transactions";

/** What a Reserve card's "Guardar" or "Resgatar" opens the form with. */
export type DraftPreset = { kind: TransactionKind; reserveId: string };

/**
 * `?reserva=<id>&tipo=guardar|resgatar`, as the Reserve cards link to
 * `/adicionar` and `/transacoes?novo=1`. Anything else presets nothing.
 */
export function presetFrom(
  reserva: string | string[] | null | undefined,
  tipo: string | string[] | null | undefined,
): DraftPreset | undefined {
  if (typeof reserva !== "string" || reserva === "") return undefined;
  return { kind: tipo === "resgatar" ? "withdrawal" : "contribution", reserveId: reserva };
}

/** The query string for a Reserve card's shortcut. */
export function presetQuery(reserveId: string, kind: "contribution" | "withdrawal") {
  return new URLSearchParams({
    reserva: reserveId,
    tipo: kind === "withdrawal" ? "resgatar" : "guardar",
  }).toString();
}
