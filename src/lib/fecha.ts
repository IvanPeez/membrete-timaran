/** Cali usa la zona horaria de Bogotá (UTC−5, sin horario de verano). */
export const ZONA_CALI = "America/Bogota";

/** AAAA-MM-DD en hora de Cali: valor de <input type="date"> y nombre de archivo. */
export function fechaISO(fecha: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_CALI }).format(fecha);
}

/** "dom 20 dic · 21:05" para la barra superior. */
export function fechaHoraCorta(fecha: Date): string {
  const dia = new Intl.DateTimeFormat("es-CO", {
    timeZone: ZONA_CALI,
    weekday: "short",
    day: "numeric",
    month: "short",
  })
    .format(fecha)
    .replaceAll(".", "")
    .replace(",", "");
  const hora = new Intl.DateTimeFormat("es-CO", {
    timeZone: ZONA_CALI,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
  return `${dia} · ${hora}`;
}

/** "2026-12-21" → "21 diciembre 2026", como en el diseño (fecha de calendario, sin zona horaria). */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  if (!a || !m || !d) return "";
  const mes = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long" }).format(new Date(Date.UTC(a, m - 1, d)));
  return `${d} ${mes} ${a}`;
}

/** Timaran_[asunto o comunicado]_[AAAA-MM-DD] (brief, MVP punto 8). */
export function nombreArchivo(asunto: string, fecha: Date = new Date()): string {
  const base =
    asunto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "comunicado";
  return `Timaran_${base}_${fechaISO(fecha)}`;
}
