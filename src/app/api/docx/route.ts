import { adjunto, leerPeticion } from "@/lib/carta/peticion";
import { nombreArchivo } from "@/lib/fecha";
import { generarDocx } from "@/lib/servidor/docx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/docx: datos de la carta → Word con el membrete detrás. No guarda nada. */
export async function POST(req: Request) {
  const p = await leerPeticion(req);
  if (p instanceof Response) return p;
  try {
    const docx = await generarDocx(p);
    return new Response(new Uint8Array(docx), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": adjunto(`${nombreArchivo(p.fields.asunto)}.docx`),
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[api/docx]", e);
    return Response.json({ error: "No se pudo generar el Word." }, { status: 500 });
  }
}
