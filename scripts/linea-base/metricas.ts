// Métricas en CPU para la línea base (T10, propuesta §7).
//
// Reutiliza en modo solo lectura el verificador (`src/check.ts`), la
// segmentación de texto (`src/text.ts`), el detector de bloques cercados
// (`src/apa.ts`), el inventario de conectores (`src/rules.ts`) y la
// comparación de fidelidad (`src/fidelidad.ts`). No modifica ninguna regla.

import { bloquesCercados } from '../../src/apa.ts';
import { check, conteos, type Finding } from '../../src/check.ts';
import { compararConOriginal } from '../../src/fidelidad.ts';
import { BASE_RULES, type DocumentFrequencyRule } from '../../src/rules.ts';
import { countWords, enNfc, splitParagraphs } from '../../src/text.ts';

/**
 * Método de percentil: interpolación lineal R-7 (Hyndman y Fan, 1996,
 * definición 7; por defecto en R, NumPy y Excel PERCENTILE.INC).
 * Para n valores ordenados v[0..n-1] y percentil p en [0, 100]:
 *   h = (p / 100) * (n - 1), lo = floor(h), hi = ceil(h)
 *   resultado = v[lo] + (h - lo) * (v[hi] - v[lo])
 */
export const METODO_PERCENTIL = 'interpolacion-lineal-r7' as const;

/** Umbral TTR estándar de MTLD (McCarthy y Jarvis, 2010). */
export const UMBRAL_MTLD = 0.72;

export const DEFINICIONES_METRICAS = {
  metodoPercentil:
    'Interpolación lineal R-7 (Hyndman y Fan, 1996): h = (p / 100) * (n - 1), valor = v[floor(h)] + (h - floor(h)) * (v[ceil(h)] - v[floor(h)]).',
  verificadorPorMil:
    'Hallazgos de check() (con el tono del manifiesto cuando el grupo es un tono o declara tono) por cada 1.000 palabras, total y por regla.',
  dispersionOraciones:
    'Longitud de oración en palabras según splitParagraphs/splitSentences/countWords de src/text.ts: media, desviación típica poblacional (idéntica a dispersion-de-oracion de src/check.ts), coeficiente de variación (DE / media), P10, mediana y P90.',
  conectoresPorMil:
    'Apariciones del inventario de densidad-de-conectores (CONECTORES_DE_MOLDE de src/rules.ts) fuera de zonas protegidas (bloques de código cercados, URLs y código en línea) por cada 1.000 palabras. En grupo, distribución P5 y P95 entre archivos con palabras > 0.',
  puntoYComaPorMil:
    'Apariciones de «;» fuera de zonas protegidas por cada 1.000 palabras. En grupo, distribución P5 y P95 entre archivos con palabras > 0.',
  dosPuntosPorMil:
    'Dos puntos contabilizados por conteos() de src/check.ts (regla dos-puntos-frecuentes: «:» seguido de espacio, cierre de negrita o fin de línea, fuera de zonas protegidas) por cada 1.000 palabras. En grupo, distribución P5 y P95 entre archivos con palabras > 0.',
  tamanoParrafo:
    'Palabras por párrafo según splitParagraphs y countWords de src/text.ts. En grupo, distribución P5 y P95 sobre todos los párrafos de los archivos del grupo.',
  conservacion:
    'Cambios no autorizados en cifras, cantidades con unidad, fechas, nombres propios y citas según compararConOriginal() de src/fidelidad.ts (hallazgos de fidelidad-de-datos). Criterio de aceptación C30: 0 cambios no autorizados.',
  mtld:
    'Measure of Textual Lexical Diversity (MTLD) bidireccional estándar con umbral TTR = 0,72 (McCarthy y Jarvis, 2010), sobre tokens léxicos Unicode en minúscula (/\\p{L}+/gu tras NFC). Si todos los tokens son distintos (factores = 0), toma la longitud en tokens.',
} as const;

export type DispersionOraciones = {
  n: number;
  media: number | null;
  de: number | null;
  cv: number | null;
  p10: number | null;
  mediana: number | null;
  p90: number | null;
};

export type ResumenDistribucion = {
  n: number;
  media: number | null;
  p5: number | null;
  mediana: number | null;
  p95: number | null;
};

export type MetricasRegla = {
  errores: number;
  advertencias: number;
  total: number;
  erroresPorMil: number | null;
  advertenciasPorMil: number | null;
  porMil: number | null;
};

export type ResultadoVerificador = {
  errores: number;
  advertencias: number;
  erroresPorMil: number | null;
  advertenciasPorMil: number | null;
  porRegla: Record<string, MetricasRegla>;
};

export type RasgosDocumento = {
  conectores: number;
  conectoresPorMil: number | null;
  puntoYComa: number;
  puntoYComaPorMil: number | null;
  dosPuntos: number;
  dosPuntosPorMil: number | null;
  conteosBrutos: { regla: string; texto: string }[];
};

export type ResultadoMtld = {
  mtld: number | null;
  adelante: number | null;
  atras: number | null;
  tokens: number;
  umbral: number;
};

export type CategoriasConservacion = {
  cifras: number;
  fechas: number;
  unidades: number;
  nombres: number;
  citas: number;
  otros: number;
};

export type ResultadoConservacion = {
  cambiosNoAutorizados: number;
  porCategoria: CategoriasConservacion;
  dudosos: number;
  parrafosCambiados: number;
  acepta: boolean;
};

export type MetricasArchivo = {
  palabras: number;
  parrafos: number;
  largosOracion: number[];
  tamanosParrafo: number[];
  verificador: ResultadoVerificador;
  oraciones: DispersionOraciones;
  tamanoParrafo: ResumenDistribucion;
  rasgos: RasgosDocumento;
  mtld: ResultadoMtld;
  conservacion: ResultadoConservacion | null;
};

const REGLA_CONECTORES = BASE_RULES.find(
  (r): r is DocumentFrequencyRule => r.id === 'densidad-de-conectores' && r.kind === 'document-frequency',
);
if (REGLA_CONECTORES === undefined || REGLA_CONECTORES.inventario === undefined) {
  throw new Error('no se encontró la regla densidad-de-conectores con su inventario en BASE_RULES');
}
const INVENTARIO_CONECTORES = REGLA_CONECTORES.inventario;

/** Percentil con interpolación lineal R-7 (Hyndman y Fan, 1996). */
export function percentil(valores: readonly number[], p: number): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  if (ordenados.length === 1) return ordenados[0] as number;
  const h = (p / 100) * (ordenados.length - 1);
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  const vLo = ordenados[lo] as number;
  const vHi = ordenados[hi] as number;
  return vLo + (h - lo) * (vHi - vLo);
}

/** Media aritmética, o null si no hay valores. */
export function media(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

/** Resumen de distribución para calibración (n, media, P5, mediana, P95). */
export function resumenDistribucion(valores: readonly number[]): ResumenDistribucion {
  return {
    n: valores.length,
    media: media(valores),
    p5: percentil(valores, 5),
    mediana: percentil(valores, 50),
    p95: percentil(valores, 95),
  };
}

/** Dispersión de longitudes de oración (poblacional, alineada con `src/check.ts`). */
export function dispersionOraciones(largos: readonly number[]): DispersionOraciones {
  if (largos.length === 0) {
    return { n: 0, media: null, de: null, cv: null, p10: null, mediana: null, p90: null };
  }
  const m = largos.reduce((a, b) => a + b, 0) / largos.length;
  const de = Math.sqrt(largos.reduce((a, b) => a + (b - m) ** 2, 0) / largos.length);
  const cv = m > 0 ? de / m : 0;
  return {
    n: largos.length,
    media: m,
    de,
    cv,
    p10: percentil(largos, 10),
    mediana: percentil(largos, 50),
    p90: percentil(largos, 90),
  };
}

/** Zonas protegidas idénticas a `src/check.ts`: bloques cercados, URLs y código en línea. */
function zonasProtegidas(text: string): [number, number][] {
  const rangosBloque = bloquesCercados(text);
  const out: [number, number][] = [...rangosBloque];
  let bIdx = 0;
  const re = /(?:https?:\/\/|www\.)\S+|`[^`\n]+`/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const i = m.index;
    while (bIdx < rangosBloque.length && (rangosBloque[bIdx] as [number, number])[1] <= i) bIdx++;
    const b = rangosBloque[bIdx];
    if (b !== undefined && i >= b[0] && i < b[1]) continue;
    out.push([i, i + m[0].length]);
  }
  return out;
}

function tasaPorMil(conteo: number, palabras: number): number | null {
  return palabras > 0 ? (conteo * 1000) / palabras : null;
}

/** Extrae el conteo exacto de dos puntos de `conteos()` de `src/check.ts`. */
function dosPuntosDesdeConteos(lista: readonly { regla: string; texto: string }[]): number {
  const entrada = lista.find((c) => c.regla === 'dos-puntos-frecuentes');
  if (entrada === undefined) {
    throw new Error('conteos() no devolvió la entrada dos-puntos-frecuentes');
  }
  if (entrada.texto === 'muestra insuficiente') return 0;
  const m = /^Hay (\d+) dos puntos en (\d+) palabras/u.exec(entrada.texto);
  if (m === null) {
    throw new Error(`formato inesperado en conteos() para dos-puntos-frecuentes: ${entrada.texto}`);
  }
  return Number(m[1]);
}

/** Extrae tokens léxicos alfabéticos en minúscula tras normalizar a NFC. */
export function tokenizarLexico(rawText: string): string[] {
  const { text } = enNfc(rawText);
  return text.toLowerCase().match(/\p{L}+/gu) ?? [];
}

/** Una dirección de MTLD según McCarthy y Jarvis (2010), con factor parcial final. */
function mtldUnaDireccion(tokens: readonly string[], umbral: number): number {
  let factores = 0;
  let conteo = 0;
  const tipos = new Set<string>();
  for (const tok of tokens) {
    conteo++;
    tipos.add(tok);
    if (tipos.size / conteo <= umbral) {
      factores++;
      tipos.clear();
      conteo = 0;
    }
  }
  if (conteo > 0) {
    const ttr = tipos.size / conteo;
    factores += (1 - ttr) / (1 - umbral);
  }
  if (factores === 0) return tokens.length;
  return tokens.length / factores;
}

/** MTLD bidireccional estándar con umbral TTR = 0,72 (McCarthy y Jarvis, 2010). */
export function calcularMtld(rawText: string, umbral = UMBRAL_MTLD): ResultadoMtld {
  const tokens = tokenizarLexico(rawText);
  if (tokens.length === 0) {
    return { mtld: null, adelante: null, atras: null, tokens: 0, umbral };
  }
  const adelante = mtldUnaDireccion(tokens, umbral);
  const atras = mtldUnaDireccion([...tokens].reverse(), umbral);
  return {
    mtld: (adelante + atras) / 2,
    adelante,
    atras,
    tokens: tokens.length,
    umbral,
  };
}

function resumirHallazgos(findings: readonly Finding[], palabras: number): ResultadoVerificador {
  let errores = 0;
  let advertencias = 0;
  const mapa = new Map<string, { errores: number; advertencias: number }>();

  for (const f of findings) {
    const prev = mapa.get(f.rule) ?? { errores: 0, advertencias: 0 };
    if (f.severity === 'error') {
      errores++;
      prev.errores++;
    } else {
      advertencias++;
      prev.advertencias++;
    }
    mapa.set(f.rule, prev);
  }

  const porRegla: Record<string, MetricasRegla> = {};
  for (const id of [...mapa.keys()].sort()) {
    const c = mapa.get(id)!;
    const total = c.errores + c.advertencias;
    porRegla[id] = {
      errores: c.errores,
      advertencias: c.advertencias,
      total,
      erroresPorMil: tasaPorMil(c.errores, palabras),
      advertenciasPorMil: tasaPorMil(c.advertencias, palabras),
      porMil: tasaPorMil(total, palabras),
    };
  }

  return {
    errores,
    advertencias,
    erroresPorMil: tasaPorMil(errores, palabras),
    advertenciasPorMil: tasaPorMil(advertencias, palabras),
    porRegla,
  };
}

function clasificarConservacion(findings: readonly Finding[]): ResultadoConservacion {
  const porCategoria: CategoriasConservacion = {
    cifras: 0,
    fechas: 0,
    unidades: 0,
    nombres: 0,
    citas: 0,
    otros: 0,
  };
  let cambiosNoAutorizados = 0;
  let dudosos = 0;
  let parrafosCambiados = 0;

  for (const f of findings) {
    if (f.rule === 'fidelidad-de-datos') {
      cambiosNoAutorizados++;
      if (f.message.includes('la cifra «')) porCategoria.cifras++;
      else if (f.message.includes('la fecha «')) porCategoria.fechas++;
      else if (f.message.includes('la cantidad con unidad «')) porCategoria.unidades++;
      else if (f.message.includes('el nombre propio «')) porCategoria.nombres++;
      else if (f.message.includes('la cita «')) porCategoria.citas++;
      else porCategoria.otros++;
    } else if (f.rule === 'fidelidad-dudosa') {
      dudosos++;
    } else if (f.rule === 'parrafos-conservados') {
      parrafosCambiados++;
    }
  }

  return {
    cambiosNoAutorizados,
    porCategoria,
    dudosos,
    parrafosCambiados,
    acepta: cambiosNoAutorizados === 0,
  };
}

/** Mide un archivo completo en CPU reutilizando las funciones públicas del arnés. */
export function medirTexto(
  rawText: string,
  opciones: { tone?: string; originalText?: string },
): MetricasArchivo {
  const { text } = enNfc(rawText);
  const palabras = countWords(text);
  const parrafos = splitParagraphs(text);
  const largosOracion = parrafos.flatMap((p) => p.sentences.map((s) => s.words));
  const tamanosParrafo = parrafos.map((p) => countWords(p.text));

  const findings = rawText.trim() === '' ? [] : check(rawText, opciones.tone !== undefined ? { tone: opciones.tone } : {});
  const verificador = resumirHallazgos(findings, palabras);

  const conteosBrutos = conteos(rawText);
  const dosPuntos = dosPuntosDesdeConteos(conteosBrutos);

  const protegidas = zonasProtegidas(text);
  const protegido = (i: number) => protegidas.some(([a, b]) => i >= a && i < b);

  const reConectores = new RegExp(INVENTARIO_CONECTORES.source, INVENTARIO_CONECTORES.flags);
  const conectores = [...text.matchAll(reConectores)].filter((m) => !protegido(m.index)).length;
  const puntoYComa = [...text.matchAll(/;/gu)].filter((m) => !protegido(m.index)).length;

  const conservacion =
    opciones.originalText !== undefined
      ? clasificarConservacion(compararConOriginal(opciones.originalText, rawText))
      : null;

  return {
    palabras,
    parrafos: parrafos.length,
    largosOracion,
    tamanosParrafo,
    verificador,
    oraciones: dispersionOraciones(largosOracion),
    tamanoParrafo: resumenDistribucion(tamanosParrafo),
    rasgos: {
      conectores,
      conectoresPorMil: tasaPorMil(conectores, palabras),
      puntoYComa,
      puntoYComaPorMil: tasaPorMil(puntoYComa, palabras),
      dosPuntos,
      dosPuntosPorMil: tasaPorMil(dosPuntos, palabras),
      conteosBrutos,
    },
    mtld: calcularMtld(rawText),
    conservacion,
  };
}
