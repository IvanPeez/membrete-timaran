/**
 * Cuerpo de POST /api/pdf y POST /api/docx. La app lo arma con el HTML ya
 * sanitizado; el servidor lo valida igual (no confía en el cliente) y no guarda nada.
 */
import { z } from "zod";

const color = z.string().regex(/^#[0-9a-f]{3,8}$/i, "Color no válido");
const texto = (max: number) => z.string().max(max);

export const PeticionCarta = z.object({
  bodyHtml: texto(2_000_000),
  fields: z.object({
    ciudad: texto(120),
    fecha: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
    destinatario: texto(1000),
    asunto: texto(300),
    firma: texto(200),
    cargo: texto(200),
  }),
  size: z.enum(["carta", "a4"]),
  paper: z.enum(["marfil", "blanco"]),
  fontSize: z.enum(["s", "m", "l"]),
  tokens: z.object({
    paper: color,
    paperWhite: color,
    paperGold: color,
    paperInk: color,
    paperMuted: color,
  }),
});

export type PeticionCarta = z.infer<typeof PeticionCarta>;

/** Lee y valida el cuerpo JSON; devuelve la petición o una respuesta 400. */
export async function leerPeticion(req: Request): Promise<PeticionCarta | Response> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "El cuerpo no es JSON." }, { status: 400 });
  }
  const r = PeticionCarta.safeParse(json);
  if (!r.success) return Response.json({ error: "Datos de la carta no válidos." }, { status: 400 });
  return r.data;
}

/** Content-Disposition con nombre ASCII y su versión UTF-8 (RFC 6266). */
export function adjunto(nombre: string): string {
  return `attachment; filename="${nombre.replace(/[^\x20-\x7e]|"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(nombre)}`;
}
