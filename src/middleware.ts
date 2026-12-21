/**
 * Protección con contraseña (brief §8): Basic Auth sobre toda la app y las API.
 * Se activa solo si existen MEMBRETE_USUARIO y MEMBRETE_CLAVE; en local, sin
 * esas variables, la app abre directo. En Vercel se puede usar esto o la
 * Password Protection del proyecto.
 */
import { NextResponse, type NextRequest } from "next/server";

/** Compara sin cortar en el primer carácter distinto (no filtra la longitud del acierto). */
function iguales(a: string, b: string): boolean {
  let diferencia = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diferencia |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diferencia === 0;
}

export function middleware(req: NextRequest) {
  const usuario = process.env.MEMBRETE_USUARIO;
  const clave = process.env.MEMBRETE_CLAVE;
  if (!usuario || !clave) return NextResponse.next();

  const cabecera = req.headers.get("authorization") ?? "";
  if (cabecera.startsWith("Basic ")) {
    try {
      const [u, ...resto] = atob(cabecera.slice(6)).split(":");
      if (iguales(u, usuario) && iguales(resto.join(":"), clave)) return NextResponse.next();
    } catch {
      // cabecera mal formada: se pide de nuevo
    }
  }
  return new NextResponse("Acceso restringido.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Membrete Timaran", charset="UTF-8"', "Cache-Control": "no-store" },
  });
}

export const config = {
  // Todo menos los archivos internos de Next.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
