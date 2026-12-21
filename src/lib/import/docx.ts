/**
 * DOCX → HTML semántico con mammoth: conserva títulos, párrafos, negrita,
 * cursiva, listas y tablas, y descarta los estilos visuales de Word.
 */
const STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Título'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
  "p[style-name='Subtítulo'] => h2:fresh",
  "p[style-name='Heading 1'] => h1:fresh",
  "p[style-name='Título 1'] => h1:fresh",
  "p[style-name='Heading 2'] => h2:fresh",
  "p[style-name='Título 2'] => h2:fresh",
  "p[style-name='Heading 3'] => h3:fresh",
  "p[style-name='Título 3'] => h3:fresh",
  "u => u",
];

export async function docxAHtml(buffer: ArrayBuffer): Promise<{ html: string; avisos: string[] }> {
  const mammoth = (await import("mammoth")).default;
  const resultado = await mammoth.convertToHtml(
    { arrayBuffer: buffer },
    {
      styleMap: STYLE_MAP,
      // Las imágenes quedan fuera del MVP: no se incrustan en la carta.
      convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
    },
  );
  const html = resultado.value.replace(/<img[^>]*>/g, "");
  const conImagenes = resultado.value !== html;
  return {
    html,
    avisos: conImagenes ? ["Las imágenes del documento no se pasan a la carta."] : [],
  };
}
