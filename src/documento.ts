// Comprobaciones APA de nivel de documento para `.docx` y `.tex` (U9, D15).
//
// Solo corren con `--pasada apa`. Sin pedir APA, ningún documento pasa por acá.
// Todas las reglas de documento son advertencias provisionales (D13): la edición
// en español de El Manual Moderno no se verificó y cada institución puede pedir
// ajustes locales. Nunca producen un `error` por sí solas.

import { check, type CheckOptions, type Finding } from './check.ts';
import { analizarDocx, type DocumentoDocx, type ParrafoDocx } from './docx.ts';
import { PERFILES, type ApaDocumentoRule, type ComprobacionApaDocumento } from './rules.ts';
import { analizarTex, type DocumentoTex } from './tex.ts';

export type FormatoDocumentoApa = 'docx' | 'tex';

/** Identifica si una ruta corresponde a un documento `.docx` o `.tex`. */
export function esDocumentoApa(ruta: string): FormatoDocumentoApa | null {
  const lower = ruta.toLowerCase();
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.tex')) return 'tex';
  return null;
}

/** Fuentes aceptadas por APA 7 y su tamaño esperado en puntos. */
const FUENTES_APA: Record<string, number> = {
  'times new roman': 12,
  calibri: 11,
  arial: 11,
  georgia: 11,
  'lucida sans unicode': 10,
  'computer modern': 10,
  'latin modern': 10,
  'lm roman 10': 10,
};

const LISTA_FUENTES =
  'Times New Roman 12, Calibri 11, Arial 11, Georgia 11, Lucida Sans Unicode 10 o Computer Modern 10';

const TWIPS_POR_CM = 1440 / 2.54;
const MARGEN_TWIPS = 1440;
const TOLERANCIA_TWIPS = 15;
const SANGRIA_TWIPS = 720;
const INTERLINEADO_DOBLE_AUTO = 480;
const TOLERANCIA_INTERLINEADO = 20;

const cm = (n: number) => n.toFixed(2).replace('.', ',');
const twipsACm = (twips: number) => cm(twips / TWIPS_POR_CM);

const ENCABEZADO_NUMERADO = /^(?:\d{1,2}(?:\.\d{1,2})*[.)]|\d{1,2}\.\d{1,2}\.?|[IVXLCDM]+\.)\s+\S/u;
const TITULO_REFS_EXACTO = /^Referencias$/iu;
const TITULO_REFS_ALTERNO = /^(?:Lista de referencias|Referencias bibliográficas|Bibliografía|Obras citadas|Fuentes(?: consultadas)?|References)$/iu;
const ROTULO_TABLA = /^Tabla\s+(\d+)\b(.*)$/iu;
const ROTULO_FIGURA = /^Figura\s+(\d+)\b(.*)$/iu;
const TIENE_CITA = /\(\s*\p{Lu}[\p{L}'’.\-\s,&]+,\s*(?:\d{4}[a-z]?|s\.\s?f\.)/u;

function reglaDe(comprobacion: ComprobacionApaDocumento): ApaDocumentoRule {
  const r = PERFILES.apa?.documento?.find((x) => x.comprobacion === comprobacion);
  if (r === undefined) throw new Error(`falta la regla de documento APA para ${comprobacion}`);
  return r;
}

function hallazgo(
  comprobacion: ComprobacionApaDocumento,
  line: number,
  excerpt: string,
  detalle: string,
): Finding {
  const r = reglaDe(comprobacion);
  return {
    rule: r.id,
    severity: r.severity,
    line: Math.max(1, line),
    column: 1,
    excerpt,
    message: `${r.message} ${detalle}`,
    fix: r.fix,
    source: r.source,
  };
}

/** Clave de ordenación alfabética del primer autor de una entrada de referencias. */
function autorDeEntrada(entrada: string): { visible: string; clave: string } | null {
  const limpia = entrada.replace(/[*_]/gu, '').trim();
  if (limpia === '') return null;
  const fecha = /\(\s*(?:\d{4}[a-z]?|s\.\s?f\.|n\.\s?d\.|s\/f)/u.exec(limpia);
  const cabecera = (fecha ? limpia.slice(0, fecha.index) : limpia).trim();
  const visible = (cabecera.includes(',') ? cabecera.split(',')[0]! : cabecera).replace(/\.$/u, '').trim();
  if (visible === '') return null;
  const clave = visible
    .toLowerCase()
    .replace(/^(?:el|la|los|las)\s+/u, '')
    .replace(/[.,;:()[\]]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  return { visible, clave };
}

function fueraDeOrden(a: string, b: string): boolean {
  return a.localeCompare(b, 'es', { sensitivity: 'base' }) > 0;
}

// ---------------------------------------------------------------------------
// Comprobaciones sobre `.docx`

function comprobarDocx(doc: DocumentoDocx): Finding[] {
  const out: Finding[] = [];

  // 1. R72 Maquetación: márgenes
  if (doc.margenes.length === 0) {
    out.push(
      hallazgo(
        'maquetacion',
        1,
        'Márgenes del documento',
        'El documento no declara márgenes (<w:pgMar>); APA pide 2,54 cm (1 pulgada) en los cuatro lados.',
      ),
    );
  } else {
    const lados: [keyof DocumentoDocx['margenes'][number], string][] = [
      ['top', 'superior'],
      ['bottom', 'inferior'],
      ['left', 'izquierdo'],
      ['right', 'derecho'],
    ];
    const malos: string[] = [];
    for (const m of doc.margenes) {
      for (const [k, nombre] of lados) {
        const val = m[k];
        if (val !== undefined && Math.abs(val - MARGEN_TWIPS) > TOLERANCIA_TWIPS) {
          malos.push(`${nombre} ${twipsACm(val)} cm`);
        }
      }
    }
    if (malos.length > 0) {
      out.push(
        hallazgo(
          'maquetacion',
          1,
          'Márgenes del documento',
          `Márgenes observados: ${[...new Set(malos)].join(', ')}; APA pide 2,54 cm (1 pulgada) en los cuatro lados.`,
        ),
      );
    }
  }

  // Identificar qué párrafos pertenecen a Resumen/Abstract, Referencias y títulos de tablas/figuras.
  let seccionActual: 'cuerpo' | 'resumen' | 'referencias' = 'cuerpo';
  let refTitulo: { texto: string; parrafo: number; nivel: number | null } | null = null;
  const entradasRef: ParrafoDocx[] = [];
  const parrafosCuerpo: ParrafoDocx[] = [];

  for (let i = 0; i < doc.parrafos.length; i++) {
    const p = doc.parrafos[i]!;
    const prev = i > 0 ? doc.parrafos[i - 1] : undefined;
    const esTituloRefExacto = TITULO_REFS_EXACTO.test(p.texto);
    const esTituloRefAlterno = TITULO_REFS_ALTERNO.test(p.texto);
    if ((esTituloRefExacto || esTituloRefAlterno) && (p.nivelExplicito !== null || countWordsSimple(p.texto) <= 4)) {
      seccionActual = 'referencias';
      refTitulo = { texto: p.texto, parrafo: p.numero, nivel: p.nivelExplicito };
      continue;
    }
    if (p.nivelExplicito !== null) {
      if (/^(?:Resumen|Abstract)$/iu.test(p.texto)) seccionActual = 'resumen';
      else if (seccionActual === 'referencias' && (refTitulo?.nivel === null || p.nivelExplicito <= refTitulo.nivel)) {
        seccionActual = 'cuerpo';
      } else if (seccionActual === 'resumen') {
        seccionActual = 'cuerpo';
      }
      continue;
    }
    if (seccionActual === 'referencias') {
      entradasRef.push(p);
      continue;
    }
    if (seccionActual === 'resumen') continue;
    const esRotuloObjeto = ROTULO_TABLA.test(p.texto) || ROTULO_FIGURA.test(p.texto);
    const esTituloObjeto =
      prev !== undefined && (ROTULO_TABLA.test(prev.texto) || ROTULO_FIGURA.test(prev.texto)) && p.todoEnCursiva;
    const esTituloDoc = /^(?:title|t[ií]tulo|subtitle|subt[ií]tulo)$/iu.test(p.estilo ?? '');
    if (!esRotuloObjeto && !esTituloObjeto && !esTituloDoc && !p.esBloqueCita) {
      parrafosCuerpo.push(p);
    }
  }

  // R72: interlineado, sangría de primera línea, alineación y fuente en el cuerpo
  const sinDoble: { p: ParrafoDocx; desc: string }[] = [];
  const malaSangria: { p: ParrafoDocx; desc: string }[] = [];
  const malaAlineacion: { p: ParrafoDocx; desc: string }[] = [];
  const malaFuente: { p: ParrafoDocx; desc: string }[] = [];

  for (const p of parrafosCuerpo) {
    // Interlineado
    if (p.interlineado === null) {
      sinDoble.push({ p, desc: 'sin interlineado doble declarado (por defecto 1,0)' });
    } else if (p.interlineado.lineRule === 'auto') {
      if (Math.abs(p.interlineado.line - INTERLINEADO_DOBLE_AUTO) > TOLERANCIA_INTERLINEADO) {
        const mult = (p.interlineado.line / 240).toFixed(1).replace('.', ',');
        sinDoble.push({ p, desc: `interlineado ${mult} en vez de doble (2,0)` });
      }
    } else {
      const esperadoTwips = (p.tamanoPt ?? 12) * 2 * 20;
      if (Math.abs(p.interlineado.line - esperadoTwips) > 40) {
        const pts = (p.interlineado.line / 20).toFixed(1).replace('.', ',');
        sinDoble.push({ p, desc: `interlineado ${p.interlineado.lineRule} de ${pts} pt en vez de doble` });
      }
    }

    // Sangría de primera línea (1,27 cm = 720 twips)
    const fl = p.sangria.firstLine ?? 0;
    if (p.sangria.hanging !== undefined && p.sangria.hanging > 0) {
      malaSangria.push({ p, desc: `sangría francesa de ${twipsACm(p.sangria.hanging)} cm en un párrafo de cuerpo; APA pide sangría de primera línea de 1,27 cm` });
    } else if (Math.abs(fl - SANGRIA_TWIPS) > TOLERANCIA_TWIPS) {
      malaSangria.push({ p, desc: `sangría de primera línea de ${twipsACm(fl)} cm; APA pide 1,27 cm` });
    }

    // Alineación izquierda (no justificada)
    if (p.alineacion !== null && p.alineacion !== 'left' && p.alineacion !== 'start') {
      const nombre = p.alineacion === 'both' || p.alineacion === 'distribute' ? `justificada (${p.alineacion})` : p.alineacion;
      malaAlineacion.push({ p, desc: `alineación ${nombre}; APA pide alineación a la izquierda` });
    }

    // Fuente y tamaño
    if (p.fuente !== null) {
      const clave = p.fuente.trim().toLowerCase();
      const tamanoEsperado = FUENTES_APA[clave];
      if (tamanoEsperado === undefined) {
        const tam = p.tamanoPt !== null ? ` (${p.tamanoPt} pt)` : '';
        malaFuente.push({ p, desc: `fuente «${p.fuente}»${tam}; APA acepta ${LISTA_FUENTES}` });
      } else if (p.tamanoPt !== null && Math.abs(p.tamanoPt - tamanoEsperado) > 0.1) {
        malaFuente.push({
          p,
          desc: `fuente «${p.fuente}» en ${p.tamanoPt} pt; APA pide ${tamanoEsperado} pt para esa fuente`,
        });
      }
    }
  }

  for (const grupo of [sinDoble, malaSangria, malaAlineacion, malaFuente]) {
    const primero = grupo[0];
    if (primero === undefined) continue;
    const extra = grupo.length > 1 ? ` (observado en ${grupo.length} párrafos)` : '';
    out.push(hallazgo('maquetacion', primero.p.numero, primero.p.texto, `${primero.desc}${extra}.`));
  }

  // 2. R73 Encabezados: hasta 5 niveles, sin saltos y sin numerar
  let prevNivel = 0;
  for (const p of doc.parrafos) {
    if (p.nivelExplicito === null) continue;
    if (p.nivelExplicito > 5) {
      out.push(
        hallazgo(
          'encabezados',
          p.numero,
          p.texto,
          `Encabezado de nivel ${p.nivelExplicito} («${p.texto}»); APA admite hasta cinco niveles.`,
        ),
      );
    }
    if (p.nivelExplicito > prevNivel + 1) {
      const desde = prevNivel === 0 ? 'el inicio' : `nivel ${prevNivel}`;
      out.push(
        hallazgo(
          'encabezados',
          p.numero,
          p.texto,
          `Salto de nivel de encabezado (de ${desde} a nivel ${p.nivelExplicito}: «${p.texto}»).`,
        ),
      );
    }
    if (ENCABEZADO_NUMERADO.test(p.texto) || p.numerado) {
      const motivo = p.numerado && !ENCABEZADO_NUMERADO.test(p.texto) ? 'con numeración automática de Word' : `«${p.texto}»`;
      out.push(
        hallazgo(
          'encabezados',
          p.numero,
          p.texto,
          `Encabezado numerado (${motivo}); APA no numera los encabezados.`,
        ),
      );
    }
    prevNivel = p.nivelExplicito;
  }

  // 3. R68 Estructura de la lista de referencias
  if (refTitulo !== null) {
    if (!TITULO_REFS_EXACTO.test(refTitulo.texto)) {
      out.push(
        hallazgo(
          'referencias-estructura',
          refTitulo.parrafo,
          refTitulo.texto,
          `La sección se titula «${refTitulo.texto}»; APA pide el título «Referencias».`,
        ),
      );
    }
    // Orden alfabético
    let prevAutor: { visible: string; clave: string } | null = null;
    const sinFrancesa: { p: ParrafoDocx; desc: string }[] = [];
    for (const e of entradasRef) {
      const actualAutor = autorDeEntrada(e.texto);
      if (actualAutor !== null) {
        if (prevAutor !== null && fueraDeOrden(prevAutor.clave, actualAutor.clave)) {
          out.push(
            hallazgo(
              'referencias-estructura',
              e.numero,
              e.texto,
              `«${actualAutor.visible}» aparece después de «${prevAutor.visible}», fuera de orden alfabético.`,
            ),
          );
        }
        prevAutor = actualAutor;
      }
      const hang = e.sangria.hanging ?? 0;
      if (hang === 0) {
        sinFrancesa.push({ p: e, desc: 'entrada sin sangría francesa de 1,27 cm' });
      } else if (Math.abs(hang - SANGRIA_TWIPS) > TOLERANCIA_TWIPS) {
        sinFrancesa.push({ p: e, desc: `sangría francesa de ${twipsACm(hang)} cm en referencias; APA pide 1,27 cm` });
      }
    }
    if (sinFrancesa.length > 0) {
      const primero = sinFrancesa[0]!;
      const extra = sinFrancesa.length > 1 ? ` (observado en ${sinFrancesa.length} entradas)` : '';
      out.push(hallazgo('referencias-estructura', primero.p.numero, primero.p.texto, `${primero.desc}${extra}.`));
    }
  } else if (TIENE_CITA.test(doc.prosa)) {
    out.push(
      hallazgo(
        'referencias-estructura',
        1,
        'Referencias',
        'El documento incluye citas en el texto pero no tiene una sección titulada «Referencias».',
      ),
    );
  }

  // 4. R74 Tablas y figuras numeradas y tituladas
  let esperadoTabla = 1;
  for (const t of doc.tablas) {
    const etiqueta = t.previos.find((x) => ROTULO_TABLA.test(x));
    if (etiqueta === undefined) {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          t.parrafo,
          t.previos.at(-1) ?? 'Tabla',
          'Tabla sin rótulo numerado («Tabla N») encima.',
        ),
      );
      esperadoTabla++;
      continue;
    }
    const m = ROTULO_TABLA.exec(etiqueta)!;
    const n = Number(m[1]);
    const resto = (m[2] ?? '').replace(/^[.:\s]+/u, '').trim();
    const idx = t.previos.indexOf(etiqueta);
    const tituloSeparado = idx < t.previos.length - 1 ? t.previos[idx + 1]!.trim() : '';
    if (n !== esperadoTabla) {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          t.parrafo,
          etiqueta,
          `Numeración de tablas no secuencial: se encontró «Tabla ${n}» donde correspondía «Tabla ${esperadoTabla}».`,
        ),
      );
    }
    if (resto === '' && tituloSeparado === '') {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          t.parrafo,
          etiqueta,
          `«Tabla ${n}» no tiene título descriptivo antes de la tabla.`,
        ),
      );
    }
    esperadoTabla = n + 1;
  }

  let esperadoFigura = 1;
  for (const f of doc.figuras) {
    const candidatos = f.textoMismoParrafo ? [...f.previos, f.textoMismoParrafo] : f.previos;
    const etiqueta = candidatos.find((x) => ROTULO_FIGURA.test(x));
    if (etiqueta === undefined) {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          f.parrafo,
          candidatos.at(-1) ?? 'Figura',
          'Figura sin rótulo numerado («Figura N») encima.',
        ),
      );
      esperadoFigura++;
      continue;
    }
    const m = ROTULO_FIGURA.exec(etiqueta)!;
    const n = Number(m[1]);
    const resto = (m[2] ?? '').replace(/^[.:\s]+/u, '').trim();
    const idx = candidatos.indexOf(etiqueta);
    const tituloSeparado = idx < candidatos.length - 1 ? candidatos[idx + 1]!.trim() : '';
    if (n !== esperadoFigura) {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          f.parrafo,
          etiqueta,
          `Numeración de figuras no secuencial: se encontró «Figura ${n}» donde correspondía «Figura ${esperadoFigura}».`,
        ),
      );
    }
    if (resto === '' && tituloSeparado === '') {
      out.push(
        hallazgo(
          'tablas-y-figuras',
          f.parrafo,
          etiqueta,
          `«Figura ${n}» no tiene título descriptivo antes de la figura.`,
        ),
      );
    }
    esperadoFigura = n + 1;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Comprobaciones sobre `.tex`

function comprobarTex(doc: DocumentoTex): Finding[] {
  const out: Finding[] = [];
  const esApa7 = doc.clase?.nombre === 'apa7';
  const apa7Man = esApa7 && !doc.clase!.opciones.includes('jou') && !doc.clase!.opciones.includes('doc');

  // 1. R72 Maquetación desde el preámbulo
  // Márgenes (2,54 cm = 1 in)
  if (doc.margenes !== null) {
    const lados: [keyof typeof doc.margenes, string][] = [
      ['top', 'superior'],
      ['bottom', 'inferior'],
      ['left', 'izquierdo'],
      ['right', 'derecho'],
    ];
    const malos: string[] = [];
    for (const [k, nombre] of lados) {
      const val = doc.margenes[k];
      if (typeof val === 'number' && Math.abs(val - 2.54) > 0.04) {
        malos.push(`${nombre} ${cm(val)} cm`);
      }
    }
    if (malos.length > 0) {
      out.push(
        hallazgo(
          'maquetacion',
          doc.margenes.linea,
          `geometry[${doc.margenes.crudo}]`,
          `Márgenes observados: ${malos.join(', ')}; APA pide 2,54 cm (1 in) en los cuatro lados.`,
        ),
      );
    }
  } else if (!esApa7) {
    out.push(
      hallazgo(
        'maquetacion',
        doc.clase?.linea ?? 1,
        doc.clase ? `\\documentclass{${doc.clase.nombre}}` : 'Preámbulo',
        'El preámbulo no fija márgenes de 2,54 cm (1 in) con geometry.',
      ),
    );
  }

  // Interlineado doble
  if (doc.interlineado !== null) {
    if (doc.interlineado.tipo === 'sencillo') {
      out.push(
        hallazgo(
          'maquetacion',
          doc.interlineado.linea,
          doc.interlineado.crudo,
          `Interlineado sencillo observado (${doc.interlineado.crudo}); APA pide interlineado doble (\\doublespacing).`,
        ),
      );
    } else if (doc.interlineado.tipo === 'medio') {
      out.push(
        hallazgo(
          'maquetacion',
          doc.interlineado.linea,
          doc.interlineado.crudo,
          `Interlineado 1,5 observado (${doc.interlineado.crudo}); APA pide interlineado doble (\\doublespacing).`,
        ),
      );
    } else if (doc.interlineado.tipo === 'linespread' && doc.interlineado.valor !== undefined) {
      if (doc.interlineado.valor < 1.55 || doc.interlineado.valor > 2.1) {
        out.push(
          hallazgo(
            'maquetacion',
            doc.interlineado.linea,
            doc.interlineado.crudo,
            `Factor de interlineado observado (${doc.interlineado.valor}); APA pide interlineado doble (\\doublespacing o \\linespread{1.6}).`,
          ),
        );
      }
    }
  } else if (!apa7Man) {
    out.push(
      hallazgo(
        'maquetacion',
        doc.clase?.linea ?? 1,
        doc.clase ? `\\documentclass{${doc.clase.nombre}}` : 'Preámbulo',
        'El preámbulo no activa el interlineado doble (\\doublespacing o \\linespread).',
      ),
    );
  }

  // Sangría de primera línea (1,27 cm = 0.5in)
  if (doc.sangria !== null) {
    if (doc.sangria.cm !== null && Math.abs(doc.sangria.cm - 1.27) > 0.05) {
      out.push(
        hallazgo(
          'maquetacion',
          doc.sangria.linea,
          doc.sangria.crudo,
          `Sangría de primera línea observada de ${cm(doc.sangria.cm)} cm (${doc.sangria.crudo}); APA pide 1,27 cm (0.5in).`,
        ),
      );
    }
  } else if (!esApa7) {
    out.push(
      hallazgo(
        'maquetacion',
        doc.clase?.linea ?? 1,
        doc.clase ? `\\documentclass{${doc.clase.nombre}}` : 'Preámbulo',
        'El preámbulo no fija la sangría de primera línea de 1,27 cm (\\setlength{\\parindent}{0.5in}).',
      ),
    );
  }

  // Alineación a la izquierda (no justificada)
  if (doc.alineacion !== null) {
    if (doc.alineacion.tipo === 'justificada') {
      out.push(
        hallazgo(
          'maquetacion',
          doc.alineacion.linea,
          doc.alineacion.crudo,
          `Alineación justificada (${doc.alineacion.crudo}); APA pide alineación a la izquierda (\\raggedright o \\RaggedRight).`,
        ),
      );
    }
  } else if (!apa7Man) {
    out.push(
      hallazgo(
        'maquetacion',
        doc.clase?.linea ?? 1,
        doc.clase ? `\\documentclass{${doc.clase.nombre}}` : 'Preámbulo',
        'LaTeX justifica por defecto y el preámbulo no activa alineación a la izquierda (\\raggedright o \\RaggedRight).',
      ),
    );
  }

  // Fuente y tamaño
  if (doc.fuente !== null) {
    const clave = doc.fuente.nombre.trim().toLowerCase();
    const esperadoPt = FUENTES_APA[clave];
    if (esperadoPt === undefined) {
      out.push(
        hallazgo(
          'maquetacion',
          doc.fuente.linea,
          doc.fuente.crudo,
          `Fuente «${doc.fuente.nombre}» (${doc.fuente.crudo}); APA acepta ${LISTA_FUENTES}.`,
        ),
      );
    } else if (doc.tamanoClasePt !== null && doc.tamanoClasePt.valor !== esperadoPt) {
      out.push(
        hallazgo(
          'maquetacion',
          doc.tamanoClasePt.linea,
          doc.fuente.crudo,
          `Fuente «${doc.fuente.nombre}» en ${doc.tamanoClasePt.valor} pt; APA pide ${esperadoPt} pt para esa fuente.`,
        ),
      );
    }
  } else if (!esApa7 && doc.tamanoClasePt !== null && doc.tamanoClasePt.valor !== 10) {
    out.push(
      hallazgo(
        'maquetacion',
        doc.tamanoClasePt.linea,
        `\\documentclass[${doc.tamanoClasePt.valor}pt]{${doc.clase?.nombre ?? 'article'}}`,
        `Computer Modern por defecto en ${doc.tamanoClasePt.valor} pt; APA acepta Computer Modern en 10 pt (o Times New Roman 12, Calibri 11, Arial 11, Georgia 11).`,
      ),
    );
  }

  // 2. R73 Encabezados: máximo 5 niveles, sin saltos y sin numerar
  const numeracionDesactivada = esApa7 || (doc.secnumdepth !== null && doc.secnumdepth <= 0);
  let prevNivel = 0;
  for (const e of doc.encabezados) {
    if (e.nivel > 5) {
      out.push(
        hallazgo(
          'encabezados',
          e.linea,
          `\\${e.comando}${e.estrellado ? '*' : ''}{${e.texto}}`,
          `Encabezado de nivel ${e.nivel} («${e.texto}»); APA admite hasta cinco niveles.`,
        ),
      );
    }
    if (e.nivel > prevNivel + 1) {
      const desde = prevNivel === 0 ? 'el inicio' : `nivel ${prevNivel}`;
      out.push(
        hallazgo(
          'encabezados',
          e.linea,
          `\\${e.comando}${e.estrellado ? '*' : ''}{${e.texto}}`,
          `Salto de nivel de encabezado (de ${desde} a nivel ${e.nivel}: «${e.texto}»).`,
        ),
      );
    }
    if (ENCABEZADO_NUMERADO.test(e.texto)) {
      out.push(
        hallazgo(
          'encabezados',
          e.linea,
          `\\${e.comando}${e.estrellado ? '*' : ''}{${e.texto}}`,
          `Encabezado numerado («${e.texto}»); APA no numera los encabezados.`,
        ),
      );
    } else if (!e.estrellado && !numeracionDesactivada && e.nivel <= 3) {
      out.push(
        hallazgo(
          'encabezados',
          e.linea,
          `\\${e.comando}{${e.texto}}`,
          `Encabezado numerado por LaTeX (\\${e.comando}{${e.texto}}); usar \\${e.comando}* o \\setcounter{secnumdepth}{0}.`,
        ),
      );
    }
    prevNivel = e.nivel;
  }

  // 3. R68 Estructura de la lista de referencias
  if (doc.seccionReferencias !== null) {
    const sec = doc.seccionReferencias;
    if (!TITULO_REFS_EXACTO.test(sec.titulo)) {
      out.push(
        hallazgo(
          'referencias-estructura',
          sec.linea,
          sec.titulo,
          `La sección se titula «${sec.titulo}»; APA pide el título «Referencias».`,
        ),
      );
    }
    let prevAutor: { visible: string; clave: string } | null = null;
    for (const e of sec.entradas) {
      const actual = autorDeEntrada(e.texto);
      if (actual === null) continue;
      if (prevAutor !== null && fueraDeOrden(prevAutor.clave, actual.clave)) {
        out.push(
          hallazgo(
            'referencias-estructura',
            e.linea,
            e.texto,
            `«${actual.visible}» aparece después de «${prevAutor.visible}», fuera de orden alfabético.`,
          ),
        );
      }
      prevAutor = actual;
    }
  } else if (TIENE_CITA.test(doc.prosa)) {
    out.push(
      hallazgo(
        'referencias-estructura',
        1,
        'Referencias',
        'El documento incluye citas en el texto pero no tiene una sección titulada «Referencias».',
      ),
    );
  }

  // 4. R74 Tablas y figuras con \caption
  for (const obj of [...doc.tablas, ...doc.figuras]) {
    const nombre = obj.tipo === 'table' ? 'Tabla' : 'Figura';
    if (!obj.tieneCaption || obj.captionVacio) {
      const razon = obj.captionVacio ? '\\caption{} vacío' : 'sin \\caption{...}';
      out.push(
        hallazgo(
          'tablas-y-figuras',
          obj.linea,
          `\\begin{${obj.tipo}}`,
          `${nombre} en LaTeX ${razon}; APA exige número y título en toda tabla y figura.`,
        ),
      );
    }
  }

  return out;
}

function countWordsSimple(s: string): number {
  const t = s.trim();
  return t === '' ? 0 : t.split(/\s+/u).length;
}

/** Corre las comprobaciones de documento APA sobre un `.docx` o un `.tex` ya analizado. */
export function comprobarDocumentoApa(doc: DocumentoDocx | DocumentoTex): Finding[] {
  return doc.formato === 'docx' ? comprobarDocx(doc) : comprobarTex(doc);
}

/**
 * Analiza un documento `.docx` o `.tex`, extrae su prosa y corre juntas las
 * reglas de texto (base, anti-slop, tono, APA de texto) y las de documento APA.
 * Solo debe llamarse cuando `--pasada apa` está activo.
 */
export function verificarDocumentoApa(
  formato: FormatoDocumentoApa,
  entrada: Uint8Array | string,
  options: CheckOptions,
): { findings: Finding[]; prose: string } {
  if (formato === 'docx') {
    const doc = analizarDocx(entrada as Uint8Array);
    const textoHallazgos = doc.prosa.trim() === '' ? [] : check(doc.prosa, options);
    // En `.docx`, el número de línea del hallazgo remite al número de párrafo (base 1).
    const remapeados = textoHallazgos.map((f) => ({
      ...f,
      line: doc.lineaAParrafo[f.line - 1] ?? f.line,
    }));
    const docHallazgos = comprobarDocumentoApa(doc);
    const todos = [...remapeados, ...docHallazgos].sort((a, b) => a.line - b.line || a.column - b.column);
    return { findings: todos, prose: doc.prosa };
  }

  const doc = analizarTex(entrada as string);
  const textoHallazgos = doc.prosa.trim() === '' ? [] : check(doc.prosa, options);
  const docHallazgos = comprobarDocumentoApa(doc);
  const todos = [...textoHallazgos, ...docHallazgos].sort((a, b) => a.line - b.line || a.column - b.column);
  return { findings: todos, prose: doc.prosa };
}
