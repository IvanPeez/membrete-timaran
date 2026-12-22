# Diseño final

Fuentes: `carta editable final.ai` (mesa 1 Carta, mesa 2 A4) y `example.jpg`. Donde difieren manda el `.ai`: el pie de `example.jpg` repite la dirección y está 7 pt más a la izquierda.

## Medidas

| Elemento | Carta | A4 | Letra |
|---|---|---|---|
| Cuerpo | x 180.5–528.5, y 155–678.6 pt | x 172.1–520.1, y 140.1–728.5 pt | Jost Regular 9/10.8, justificado, una línea entre párrafos |
| Fecha | alineada a la derecha en x 145.2 | x 136.8 | Regular 7, espaciado 0.2 em, dorado |
| Asunto | debajo de la fecha | igual | Bold 8, espaciado 0.2 em, dorado |
| Destinatario | primera línea del cuerpo | igual | Bold 8, espaciado 0.2 em, negro |
| Firma | 74 pt bajo el texto, línea de 179 pt | igual | Bold 8 y Light 8, espaciado 0.075 em, dorado |

Colores medidos en `example.jpg`: dorado `#C9A961`, marca de agua `#F4F4F4`. El `.ai` está en CMYK y el script los fija al exportar.

## Márgenes frente a la GTC 185

La guía colombiana de documentación organizacional pide: superior 3–4 cm, inferior 2–3 cm, izquierdo 3–4 cm y derecho 2–3 cm. Cifras tomadas de fuentes que citan la guía, no del original de ICONTEC.

| Margen | Carta | A4 | Lectura |
|---|---|---|---|
| Superior (logo / texto) | 2.3 / 5.5 cm | 1.8 / 4.9 cm | El texto empieza debajo del membrete |
| Inferior (pie / texto) | 2.2 / 4 cm | 2 / 4 cm | El pie cumple; el texto deja 5.6 mm (Carta) y 6.8 mm (A4) libres sobre él |
| Izquierdo (texto) | 6.4 cm | 6.1 cm | Mayor que la guía por la columna de fecha y asunto |
| Derecho (texto) | 2.9 cm | 2.7 cm | Cumple |

La fecha y el asunto quedan a unos 2 cm del borde izquierdo. Una palabra larga ("RECOMENDACIONES") puede llegar a 1.1 cm, dentro de la zona imprimible.

La barra dorada y el laurel llegan al borde de la hoja: una impresora de oficina deja ahí unos milímetros en blanco. Para imprenta, en el `.ai` el laurel tiene sangrado, pero la barra dorada termina justo en el borde y necesita 3 mm más.

## Decisiones

- **Lema:** el `.ai` dice "HECHO PARA BANDECIR". El script lo corrige a "BENDECIR" al exportar; el `.ai` y `example.jpg` conservan la errata.
- La fecha y el asunto se repiten en todas las hojas, porque la línea dorada está en todas. En Word van en el encabezado.
- Del destinatario, la primera línea va en negrita y mayúsculas; las demás, como texto normal.
- Se quitaron el campo Ciudad (el diseño no lo lleva junto a la fecha) y la opción de papel marfil o blanco.
- El Word lleva Jost incrustada, así que no hace falta instalarla.
- `word-spacing: -0.025em` iguala los cortes de línea de Illustrator, que encoge los espacios al justificar.

## Comprobación

Con el mismo texto de `example.jpg`, el PDF corta las líneas en los mismos puntos y queda a 0.5 pt o menos en vertical (la firma, a 1.4 pt). Ver `ejemplo-carta.png` y `ejemplo-a4.png`. El Word está validado en su estructura, sin abrirlo en Word.

## Regenerar

```bash
python scripts/exportar_membrete.py "carta editable final.ai" "<carpeta con Jost-*.ttf>"
node scripts/rasterizar-membrete.mjs
```
