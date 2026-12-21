/**
 * Documentos de prueba (brief §8: corto, largo de 3 páginas y con tabla).
 * Solo en desarrollo, con ?muestra=corta|larga|tabla. Texto de ejemplo, no
 * es contenido comercial real.
 */
import type { LetterFields } from "./tipos";

export type Muestra = { fields: Partial<LetterFields>; html: string };

const FIRMA = { firma: "Nombre de ejemplo", cargo: "Cargo de ejemplo" };

const parrafos = [
  "Por medio de la presente les compartimos la información solicitada sobre el portafolio de insumos para perfumería fina. Este texto es de ejemplo y sirve para revisar la composición de la hoja.",
  "Los pedidos se despachan desde Cali a todo el país. El tiempo de entrega depende de la ciudad de destino y de la disponibilidad de cada referencia en bodega al momento de confirmar la orden.",
  "Cada referencia se entrega con su ficha técnica y la hoja de seguridad correspondiente. Si necesitan documentación adicional para un proceso de compra, pueden solicitarla con la cotización.",
  "Las condiciones comerciales se acuerdan según el volumen y la frecuencia de compra. Para clientes nuevos se pide la documentación de registro habitual antes del primer despacho.",
  "Quedamos atentos a sus comentarios y a cualquier ajuste que consideren necesario en la propuesta. Con gusto programamos una visita o una llamada para revisar los detalles.",
];

const corta: Muestra = {
  fields: { destinatario: "Señores\nEmpresa de ejemplo S.A.S.\nBogotá", asunto: "Envío de portafolio", ...FIRMA },
  html: `<p>Cordial saludo.</p>${parrafos.slice(0, 2).map((p) => `<p>${p}</p>`).join("")}<p>Atentamente,</p>`,
};

const larga: Muestra = {
  fields: { destinatario: "Señores\nEmpresa de ejemplo S.A.S.\nMedellín", asunto: "Propuesta comercial", ...FIRMA },
  html:
    `<p>Cordial saludo.</p>` +
    ["Contexto", "Alcance", "Condiciones", "Siguientes pasos"]
      .map(
        (titulo, i) =>
          `<h2>${i + 1}. ${titulo}</h2>` +
          parrafos.map((p) => `<p>${p}</p>`).join("") +
          (i === 1
            ? `<ul><li>Fichas técnicas por referencia.</li><li>Hojas de seguridad actualizadas.</li><li>Muestras bajo solicitud.</li></ul>`
            : ""),
      )
      .join("") +
    `<p>Atentamente,</p>`,
};

const filas = [
  ["Referencia A", "Frasco 30 ml", "120", "Disponible"],
  ["Referencia B", "Frasco 50 ml", "80", "Disponible"],
  ["Referencia C", "Atomizador", "200", "Bajo pedido"],
  ["Referencia D", "Tapa metálica", "150", "Disponible"],
  ["Referencia E", "Caja de presentación", "60", "Bajo pedido"],
];

const tabla: Muestra = {
  fields: { destinatario: "Señores\nEmpresa de ejemplo S.A.S.\nCali", asunto: "Cotización de referencias", ...FIRMA },
  html:
    `<p>Cordial saludo.</p><p>${parrafos[0]}</p>` +
    `<table><thead><tr><th>Referencia</th><th>Descripción</th><th>Unidades</th><th>Estado</th></tr></thead><tbody>` +
    filas.map((f) => `<tr>${f.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") +
    `</tbody></table><p>${parrafos[3]}</p><p>Atentamente,</p>`,
};

export const MUESTRAS: Record<string, Muestra> = { corta, larga, tabla };
