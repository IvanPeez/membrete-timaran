import { adjunto, leerPeticion } from "@/lib/carta/peticion";
import { nombreArchivo } from "@/lib/fecha";
import { generarPdf } from "@/lib/servidor/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** POST /api/pdf: datos de la carta → PDF. No guarda nada. */
export async function POST(req: Request) {
  const p = await leerPeticion(req);
  if (p instanceof Response) return p;
  try {
    const { pdf, paginas } = await generarPdf(p);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": adjunto(`${nombreArchivo(p.fields.asunto)}.pdf`),
        "Cache-Control": "no-store",
        "X-Paginas": String(paginas),
      },
    });
  } catch (e) {
    console.error("[api/pdf]", e);
    return Response.json({ error: "No se pudo generar el PDF." }, { status: 500 });
  }
}
