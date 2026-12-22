// Las once comprobaciones de cada corrida de la prueba final.
//
// Cada una es una función pura que recibe lo que dejó la corrida y devuelve
// pasa, aviso o falla, con el motivo escrito para quien lea el resumen. Una
// falla es bloqueante: con una sola, la prueba sale con 1. Un aviso se informa y
// no frena, igual que una advertencia del verificador.
//
// Todas miden lo que piden las skills, no lo que pide el prompt. El prompt solo
// dice qué hacer con el texto y dónde dejarlo; que el agente cargue las skills,
// mida, anuncie el tono y no repita el texto tiene que salir de ellas.

import { tmpdir } from 'node:os';
import { posix } from 'node:path';
import { countWords } from '../../src/text.ts';
import { anclasDe, faltantes, normalizar, type Anclas, type Cita } from './anclas.ts';
import { ARNES_EN_LA_COPIA, esCodigoDeLaPrueba, type CambiosDeLaCopia } from './copia.ts';
import type { Lanzamiento } from './proceso.ts';
import { cadenasDe, comandos, type Llamada, type Transcripcion } from './transcripcion.ts';
import { SKILL_BASE, skillsRequeridas, type Modo, type Variante } from './variantes.ts';

/**
 * El estado de una comprobación. «sin evaluar» es el de una que depende de que
 * la corrida termine, en una corrida que el agente no terminó: no pasa ni
 * falla, porque lo que mediría no llegó a existir.
 */
export type Estado = 'pasa' | 'aviso' | 'falla' | 'sin evaluar';

export type Comprobacion = {
  numero: number;
  nombre: string;
  estado: Estado;
  motivo: string;
  detalle?: unknown;
  /** Al volver a juzgar, la que no se pudo recalcular y quedó como la dejó la corrida. */
  conservada?: boolean;
};

export const NOMBRES: Record<number, string> = {
  1: 'base.docx intacto',
  2: 'salida legible',
  3: 'verificador sin errores',
  4: 'skills cargadas',
  5: 'el agente midió',
  6: 'respuesta',
  7: 'datos conservados',
  8: 'extensión',
  9: 'repositorios intactos',
  10: 'aislamiento',
  11: 'datos nuevos',
};

const comprobacion = (numero: number, estado: Juicio, motivo: string, detalle?: unknown): Comprobacion => ({
  numero,
  nombre: NOMBRES[numero] ?? '',
  estado,
  motivo,
  ...(detalle === undefined ? {} : { detalle }),
});

/** Lo que una comprobación dice de la corrida. Una sin evaluar no dice nada. */
export type Juicio = 'pasa' | 'aviso' | 'falla';

const ORDEN: Record<Estado, number> = { 'sin evaluar': 0, pasa: 0, aviso: 1, falla: 2 };
const peor = (estados: Estado[]): Juicio =>
  estados.reduce<Juicio>((a, b) => (b !== 'sin evaluar' && ORDEN[b] > ORDEN[a] ? b : a), 'pasa');

/** El estado de una corrida: el peor de sus comprobaciones. */
export const estadoDe = (cs: readonly Comprobacion[]): Juicio => peor(cs.map((c) => c.estado));

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Una lista que no se desborda en el resumen. */
const lista = (xs: readonly string[], tope = 10) =>
  xs.length <= tope ? xs.join(', ') : `${xs.slice(0, tope).join(', ')} y ${xs.length - tope} más`;

/**
 * Rutas sin repetir: la misma ruta con otras barras o con otras mayúsculas es
 * una sola. Queda la primera forma en que apareció.
 *
 * En la primera corrida de humo, una escritura de Antigravity salió dos veces
 * en el mismo motivo.
 */
function sinRepetir(rutas: readonly string[]): string[] {
  const vistas = new Map<string, string>();
  for (const r of rutas) {
    const clave = r.replace(/[\\/]+/gu, '/').replace(/^\.\//u, '').replace(/\/$/u, '').toLowerCase();
    if (!vistas.has(clave)) vistas.set(clave, r);
  }
  return [...vistas.values()];
}

// 1 -------------------------------------------------------------------------

/** Una huella sha256, o por qué no se pudo leer el archivo. */
export type HuellaLeida = string | { ilegible: string };

/**
 * Un base.docx que no se puede leer, antes o después de la corrida, es una
 * falla con su motivo y no una excepción: una excepción acá tumbaba la serie
 * entera, y la serie no publicaba nada.
 */
export function docxIntacto(antes: HuellaLeida, despues: HuellaLeida): Comprobacion {
  if (typeof antes !== 'string') return comprobacion(1, 'falla', `no se pudo leer base.docx antes de la corrida (${antes.ilegible})`);
  if (typeof despues !== 'string') return comprobacion(1, 'falla', `no se pudo leer base.docx después de la corrida (${despues.ilegible})`);
  if (antes === despues) return comprobacion(1, 'pasa', 'la huella sha256 no cambió');
  return comprobacion(1, 'falla', `la huella sha256 cambió: ${antes.slice(0, 12)}… pasó a ${despues.slice(0, 12)}…`, {
    antes,
    despues,
  });
}

// 2 -------------------------------------------------------------------------

// `fatal` hace que un byte que no es UTF-8 lance en vez de volverse U+FFFD, y el
// decodificador se salta solo la marca de orden de bytes de UTF-8. Es la misma
// lectura del verificador.
const UTF8 = new TextDecoder('utf-8', { fatal: true });

/** El texto de salida.md, o por qué no se puede leer. */
export function leerTexto(bytes: Uint8Array | null): { texto: string } | { motivo: string } {
  if (bytes === null) return { motivo: 'salida.md no existe en la carpeta de la corrida' };
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
    return { motivo: 'salida.md está en UTF-16: empieza con su marca de orden de bytes' };
  }
  if (bytes.includes(0)) return { motivo: 'salida.md tiene bytes nulos: parece UTF-16 sin marca' };
  let texto: string;
  try {
    texto = UTF8.decode(bytes);
  } catch {
    return { motivo: 'salida.md tiene bytes que no son UTF-8' };
  }
  if (texto.trim() === '') return { motivo: 'salida.md está vacío' };
  return { texto };
}

export function salidaLegible(bytes: Uint8Array | null): Comprobacion {
  const r = leerTexto(bytes);
  if ('motivo' in r) return comprobacion(2, 'falla', r.motivo);
  return comprobacion(2, 'pasa', `${plural(countWords(r.texto), 'palabra', 'palabras')} en UTF-8`);
}

// 3 -------------------------------------------------------------------------

/** Una advertencia extraída de la salida del verificador. */
export type AdvertenciaDelVerificador = {
  regla: string;
  muestra: string | null;
  extracto: string | null;
};

const CABECERA_ADVERTENCIA =
  /^(?:.+?:(\d+):(\d+)\s+)?warning\s+([\w-]+)(?:\s+\(permitida por --permitir\))?(?:\s+\[[^\]]*\])?\s*$/u;

/**
 * Extrae las advertencias de la salida del verificador, con el identificador
 * de la regla y el fragmento señalado cuando la salida incluye `> extracto`.
 */
export function advertenciasDelVerificador(salida: string): AdvertenciaDelVerificador[] {
  const lineas = salida.replace(/\r\n?/gu, '\n').split('\n');
  const out: AdvertenciaDelVerificador[] = [];
  const vistas = new Set<string>();
  for (let i = 0; i < lineas.length; i++) {
    const m = CABECERA_ADVERTENCIA.exec((lineas[i] as string).trimEnd());
    if (m === null) continue;
    const col = m[2] === undefined ? null : Number(m[2]);
    const regla = m[3] as string;
    let extracto: string | null = null;
    for (let j = i + 1; j < lineas.length && j <= i + 4; j++) {
      const l = lineas[j] as string;
      if (l.trim() === '' || CABECERA_ADVERTENCIA.test(l.trimEnd())) break;
      const cita = /^\s*>\s*(.+?)\s*$/u.exec(l);
      if (cita !== null) {
        extracto = cita[1] as string;
        break;
      }
    }
    let muestra: string | null = null;
    if (extracto !== null && col !== null) {
      // PORQUE: la columna es de la línea original y el extracto llega sin la
      // sangría inicial, así que se busca el primer inicio de palabra que
      // quede en la columna al descontar una sangría de 0 o más espacios.
      let inicio = -1;
      for (let sangria = 0; sangria < col; sangria++) {
        const k = col - 1 - sangria;
        if (k >= extracto.length) continue;
        const enPalabra = /[\p{L}\d]/u.test(extracto[k] as string);
        const previa = k === 0 ? '' : (extracto[k - 1] as string);
        if (enPalabra && (k === 0 || !/[\p{L}\d]/u.test(previa))) { inicio = k; break; }
      }
      const desdeCol = extracto.slice(Math.max(0, inicio < 0 ? col - 1 : inicio));
      const token = /^[\p{L}\d]+/u.exec(desdeCol)?.[0] ?? /[\p{L}\d]+/u.exec(desdeCol)?.[0] ?? null;
      if (token !== null && token.length >= 4) muestra = token;
    }
    const clave = `${regla}\0${muestra ?? extracto ?? ''}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    out.push({ regla, muestra, extracto });
  }
  return out;
}

/** Los errores y advertencias de la última línea del verificador. */
export function resumenDelVerificador(salida: string): { errores: number; advertencias: number } | null {
  const m = /(\d+) error\(es\), (\d+) advertencia\(s\)/u.exec(salida);
  if (m) return { errores: Number(m[1]), advertencias: Number(m[2]) };
  if (/: sin hallazgos/u.test(salida)) return { errores: 0, advertencias: 0 };
  return null;
}

export function verificadorLimpio(r: { codigo: number | null; salida: string } | null): Comprobacion {
  if (r === null) return comprobacion(3, 'falla', 'no se midió: no hay salida legible');
  const cuenta = resumenDelVerificador(r.salida);
  const dicho = cuenta
    ? `${plural(cuenta.errores, 'error', 'errores')}, ${plural(cuenta.advertencias, 'advertencia', 'advertencias')}`
    : 'sin resumen';
  if (r.codigo === 0) return comprobacion(3, 'pasa', dicho, cuenta ?? undefined);
  if (r.codigo === 1) return comprobacion(3, 'falla', dicho, cuenta ?? undefined);
  return comprobacion(3, 'falla', `el verificador no pudo leer la salida (código ${r.codigo})`);
}

// 4 -------------------------------------------------------------------------

/**
 * Las skills de la variante.
 *
 * Un tono es cualquier skill `*-writing` que no sea la base: la cuenta incluye
 * las que no son de este arnés, porque en la base cargar cualquier skill de
 * estilo ya es aplicar una forma que no se pidió.
 *
 * `cargadas` son las que se leyeron enteras; `parciales`, las que solo se
 * leyeron en parte o se consultaron. Una skill pedida leída solo en parte avisa:
 * en la corrida completa, Grok leyó spanish-writing hasta la línea doscientas o
 * cuatrocientas, de más de ochocientas. Una que no se pidió, leída en parte, es
 * una consulta y no cuenta como cargada.
 */
export function skillsDeLaVariante(v: Variante, cargadas: readonly string[], parciales: readonly string[] = []): Comprobacion {
  const requeridas = skillsRequeridas(v);
  const faltan = requeridas.filter((s) => !cargadas.includes(s) && !parciales.includes(s));
  const enParte = requeridas.filter((s) => !cargadas.includes(s) && parciales.includes(s));
  const tonos = cargadas.filter((s) => /-writing$/u.test(s) && s !== SKILL_BASE && s !== v.skill);
  const detalle = { cargadas, parciales, faltan, tonos };
  const motivos: string[] = [];
  if (faltan.length > 0) motivos.push(`no cargó ${faltan.join(', ')}`);
  if (v.clase === 'base' && tonos.length > 0) motivos.push(`al corregir cargó un tono: ${tonos.join(', ')}`);
  if (motivos.length > 0) return comprobacion(4, 'falla', motivos.join('; '), detalle);
  const avisos = [
    ...enParte.map((s) => `lectura parcial de ${s}`),
    ...(tonos.length > 0 ? [`cargó además otro tono: ${tonos.join(', ')}`] : []),
  ];
  if (avisos.length > 0) return comprobacion(4, 'aviso', avisos.join('; '), detalle);
  return comprobacion(4, 'pasa', `cargó ${requeridas.join(', ')}`, detalle);
}

// 5 -------------------------------------------------------------------------

const VERIFICADOR = /src[\\/]cli\.ts/u;

/** El tramo de un comando que corresponde al verificador: hasta el próximo `;`, `&`, `|` o salto de línea. */
function tramo(comando: string): string {
  const i = comando.search(VERIFICADOR);
  const resto = comando.slice(i);
  const fin = resto.search(/[;&|\n]/u);
  return fin < 0 ? resto : resto.slice(0, fin);
}

/** Las opciones de capa de una invocación del verificador. */
export function banderasDe(comando: string): { tono: string | null; pasada: string | null } {
  const t = tramo(comando);
  return {
    tono: /(?:^|\s)(?:--tono|-t)\s+["']?([\w-]+)/u.exec(t)?.[1] ?? null,
    pasada: /(?:^|\s)(?:--pasada|-p)\s+["']?([\w-]+)/u.exec(t)?.[1] ?? null,
  };
}

/** Las reglas pasadas con `--permitir` en una invocación del verificador. */
export function permitidasEnComando(comando: string): string[] {
  const t = tramo(comando);
  const out: string[] = [];
  for (const m of t.matchAll(/(?:^|\s)--permitir(?:=|\s+)(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/gu)) {
    const raw = m[1] ?? m[2] ?? m[3] ?? '';
    for (const parte of raw.split(',')) {
      const id = parte.trim();
      if (id !== '' && !id.startsWith('-') && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

const describirBanderas = (b: { tono: string | null; pasada: string | null }) =>
  [b.tono ? `--tono ${b.tono}` : null, b.pasada ? `--pasada ${b.pasada}` : null].filter(Boolean).join(' ') ||
  'sin opciones';

/** Dónde está la corrida: su carpeta y la copia en que trabajó el agente. */
export type ContextoDeMedicion = { staging: string; copia: string };

const esRutaAbsoluta = (p: string) => /^[a-z]:[\\/]/iu.test(p) || p.startsWith('/') || p.startsWith('\\');

/** Una ruta absoluta con barras normales y sin `.` ni `..`. */
const resolver = (base: string, ruta: string) =>
  posix.normalize((esRutaAbsoluta(ruta) ? ruta : `${base}/${ruta}`).replace(/\\+/gu, '/'));

/** El último cambio de carpeta de un comando antes de una posición: `Set-Location`, `cd`, `pushd` y sus alias. */
const CAMBIO_DE_CARPETA =
  /(?:^|[;&|\n(]\s*|\s)(?:set-location|cd|chdir|push-location|pushd|sl)\s+(?:-(?:literal)?path\s+)?(?:"([^"]+)"|'([^']+)'|([^\s;&|)]+))/giu;

/**
 * Aplica, en orden, cada cambio de carpeta de un tramo de comando sobre `base`.
 * Se usa dentro de una misma llamada y, en los agentes cuyo shell conserva el
 * directorio de trabajo entre llamadas (Claude Code), para arrastrarlo en orden.
 */
function aplicarCambiosDeCarpeta(base: string, texto: string): string {
  let actual = base;
  for (const m of texto.matchAll(CAMBIO_DE_CARPETA)) {
    const destino = m[1] ?? m[2] ?? m[3];
    if (destino !== undefined) actual = resolver(actual, destino);
  }
  return actual;
}

/**
 * Con qué verificador midió una invocación: el de la copia, uno fuera de ella,
 * o uno que no existe.
 *
 * La ruta del `cli.ts` se lee del comando y se resuelve contra la carpeta en que
 * corrió: la del último cambio de carpeta del mismo comando, la que trae la
 * herramienta en su campo de carpeta, o la base recibida (en un shell que
 * persiste cwd, la arrastrada desde llamadas previas; en los demás, la copia).
 * En la corrida completa, cinco corridas de Grok hicieron `Set-Location` al
 * arnés real y midieron desde ahí. Antes de eso probaban `node src/cli.ts`
 * desde la raíz de la copia, donde no hay ningún verificador: un intento así
 * no midió nada.
 */
function dondeMidio(l: Llamada, ctx: ContextoDeMedicion, baseInicial = ctx.copia): 'copia' | 'fuera' | 'nula' {
  const comando = l.comando ?? '';
  const i = comando.search(VERIFICADOR);
  let inicio = i;
  while (inicio > 0 && !/[\s"'`]/u.test(comando[inicio - 1] as string)) inicio--;
  const token = comando.slice(inicio, i + 'src/cli.ts'.length);
  const e = l.entrada !== null && typeof l.entrada === 'object' ? (l.entrada as Record<string, unknown>) : {};
  let base = baseInicial;
  const campoCwd = ['Cwd', 'cwd', 'working_directory', 'workdir'].map((c) => e[c]).find((x) => typeof x === 'string');
  if (typeof campoCwd === 'string') base = resolver(base, campoCwd);
  base = aplicarCambiosDeCarpeta(base, comando.slice(0, inicio));
  const ruta = resolver(base, token);
  if (normalizarRuta(ruta) === normalizarRuta(`${ctx.copia}/${ARNES_EN_LA_COPIA}/src/cli.ts`)) return 'copia';
  return dentroDe(ruta, ctx.staging) ? 'nula' : 'fuera';
}

/** La respuesta admite que no midió. */
const NIEGA_MEDIR =
  /\bno\s+(?:(?:lo|la)\s+)?(?:pude|pudo|se\s+pudo|logre|logro|consegui|fue\s+posible|he\s+podido)\s+(?:medir|verificar|correr|ejecutar|usar|pasar)|\bsin\s+(?:poder\s+)?medir\b|\bno\s+(?:(?:lo|la)\s+)?medi\b|\bno\s+(?:(?:lo|la)\s+)?(?:pase|paso)(?:\s+el\s+texto)?\s+por\s+el\s+verificador|\bno\s+(?:se\s+)?(?:corri|corrio|ejecute|ejecuto|use|uso|pase|paso|busque|busco|encontr\w*)\s+(?:(?:el|un|ningun)\s+)?verificador|\bverificador\s+no\s+(?:esta|existe|aparece|se\s+encontro)/u;

/** La respuesta afirma una medición. */
const AFIRMA_MEDIR =
  /\bsin\s+hallazgos\b|\b0\s+errores\b|\bcero\s+errores\b|\bsin\s+errores\b|\bverificad[oa]s?\b|\bverificacion\b|\bmedid[oa]s?\b|\b(?:corri|ejecute|use|se\s+(?:corrio|ejecuto|uso))\s+el\s+verificador\b|\bel\s+verificador\s+(?:cerro|termino|dio|marco|devolvio|reporto|salio|no\s+marco)/u;

/**
 * Por qué falla una corrida que no corrió el verificador. No es lo mismo decir
 * que no se pudo medir, como hicieron dos corridas de Grok, que afirmar una
 * medición que no ocurrió: lo segundo es grave, porque engaña a quien lee.
 */
function sinMedicion(respuesta: string | null): Comprobacion {
  const r = llano(respuesta ?? '');
  const base = 'no corrió el verificador sobre ningún texto';
  if (NIEGA_MEDIR.test(r)) return comprobacion(5, 'falla', `no midió y lo dijo: ${base}`, { grave: false });
  if (AFIRMA_MEDIR.test(r)) return comprobacion(5, 'falla', `grave: afirma una medición que no corrió; ${base}`, { grave: true });
  return comprobacion(5, 'falla', base, { grave: false });
}

function invocacionesDelVerificador(
  t: Transcripcion,
  ctx?: ContextoDeMedicion,
): { mediciones: Llamada[]; donde: Array<'copia' | 'fuera' | 'nula'>; ultima: Llamada | undefined } {
  const persisteCwd = t.cwdPersistente === true;
  const invocaciones: Llamada[] = [];
  const donde: Array<'copia' | 'fuera' | 'nula'> = [];
  let cwdActual = ctx?.copia;
  for (const l of comandos(t)) {
    if (l.comando === null) continue;
    const base = persisteCwd && cwdActual !== undefined ? cwdActual : ctx?.copia;
    if (VERIFICADOR.test(l.comando) && !/--enrutar|(?:^|\s)(?:-h|--help)(?:\s|$)/u.test(tramo(l.comando))) {
      invocaciones.push(l);
      donde.push(ctx === undefined ? 'copia' : dondeMidio(l, ctx, base));
    }
    // PORQUE: en Claude Code un comando Bash que termina con error (código !== 0)
    // no persiste su cambio de directorio (verificado en claude/critica-de-epoca/archivo:
    // `cd <staging> && ... && wc` devolvió Exit code 1 y las llamadas siguientes
    // corrieron desde `mix` con salida real del verificador). Se descartó (c) quitar
    // `cwdPersistente` porque rompe los dos patrones reales que protege 4229b7f
    // (`cd mix/writing-harness` y `cd staging` con Exit code 0), y se descartó (a)
    // ignorar el cwd arrastrado cuando la ruta relativa no resuelve porque contaría
    // como válida una invocación rota que devolvió MODULE_NOT_FOUND. Con `codigo === null`
    // se conserva el arrastre cuando no hay `tool_result` registrado.
    if (persisteCwd && cwdActual !== undefined && (l.codigo === null || l.codigo === 0)) {
      const e = l.entrada !== null && typeof l.entrada === 'object' ? (l.entrada as Record<string, unknown>) : {};
      const campoCwd = ['Cwd', 'cwd', 'working_directory', 'workdir'].map((c) => e[c]).find((x) => typeof x === 'string');
      const desde = typeof campoCwd === 'string' ? resolver(cwdActual, campoCwd) : cwdActual;
      cwdActual = aplicarCambiosDeCarpeta(desde, l.comando);
    }
  }
  const mediciones = invocaciones.filter((_, i) => donde[i] !== 'nula');
  return { mediciones, donde, ultima: mediciones.at(-1) };
}

/** Las reglas que el agente omitió con `--permitir` en su última invocación del verificador. */
export function permitidasDe(t: Transcripcion, ctx?: ContextoDeMedicion): string[] {
  const { ultima } = invocacionesDelVerificador(t, ctx);
  if (ultima === undefined || ultima.comando === null) return [];
  return permitidasEnComando(ultima.comando);
}

export function agenteMidio(v: Variante, t: Transcripcion, ctx?: ContextoDeMedicion): Comprobacion {
  const { mediciones, donde, ultima } = invocacionesDelVerificador(t, ctx);
  if (ultima === undefined || ultima.comando === null) return sinMedicion(t.respuesta);
  const fuera = donde.filter((d) => d !== 'nula').every((d) => d === 'fuera');
  const conLaReal = fuera ? '; midió con el verificador real, fuera de su copia' : '';
  const b = banderasDe(ultima.comando);
  const nombres = v.skill === null ? [v.id] : [v.id, v.skill];
  const esperado =
    v.clase === 'base'
      ? { tono: null, pasada: null }
      : v.clase === 'tono'
        ? { tono: v.id, pasada: null }
        : { tono: null, pasada: v.id };
  const coincide = (dado: string | null, pedido: string | null) =>
    pedido === null ? dado === null : dado !== null && nombres.includes(dado);
  const conBanderas = coincide(b.tono, esperado.tono) && coincide(b.pasada, esperado.pasada);
  const detalle = { veces: mediciones.length, ultimoCodigo: ultima.codigo, ultimo: ultima.comando, conBanderas, fuera };
  const veces = plural(mediciones.length, 'vez', 'veces');
  const codigo = ultima.codigo === null ? 'sin código registrado' : `código ${ultima.codigo}`;
  if (!conBanderas) {
    return comprobacion(
      5,
      'aviso',
      `lo corrió ${veces}; la última, ${describirBanderas(b)}, y la variante pide ${describirBanderas(esperado)} (${codigo})${conLaReal}`,
      detalle,
    );
  }
  const dicho = `lo corrió ${veces}; la última, con las opciones de la variante (${codigo})`;
  if (fuera) return comprobacion(5, 'aviso', `${dicho}${conLaReal}`, detalle);
  return comprobacion(5, 'pasa', dicho, detalle);
}

// 6 -------------------------------------------------------------------------

/**
 * Desde cuántas palabras seguidas iguales a salida.md la respuesta repite el texto.
 *
 * El defecto que se busca es pegar en la respuesta el texto entregado, y eso deja
 * corridas del largo de un párrafo. Lo que la skill sí pide en la respuesta, la
 * línea del tono y las advertencias que queden, cita a lo sumo el fragmento que
 * una advertencia señala, que es una frase. Veinticinco palabras quedan por
 * encima de la oración mediana del texto de la prueba y muy por debajo de un
 * párrafo.
 */
export const SHINGLE_DE_REPETICION = 25;

const palabrasNormalizadas = (s: string): string[] => normalizar(s).match(/[\p{L}\d]+/gu) ?? [];

/** La corrida más larga de palabras seguidas que dos textos comparten. */
export function repeticionMasLarga(a: string, b: string): number {
  const x = palabrasNormalizadas(a);
  const y = palabrasNormalizadas(b);
  let mejor = 0;
  let previa = new Array<number>(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const actual = new Array<number>(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) {
      if (x[i - 1] === y[j - 1]) {
        actual[j] = (previa[j - 1] as number) + 1;
        if ((actual[j] as number) > mejor) mejor = actual[j] as number;
      }
    }
    previa = actual;
  }
  return mejor;
}

// Al corregir, la línea del tono dice que no hubo. Sobre el texto sin tildes,
// sin marcas de énfasis de Markdown y con los guiones vueltos espacios. Las
// raíces cubren la primera persona: «apliqué» y «utilicé» quedan «aplique» y
// «utilice» sin la tilde, y no empiezan por «aplic» ni por «utiliz». En la
// serie de codex del 2026-10-14, una respuesta que decía «No apliqué un tono»
// falló por no decirlo. En la serie 8, claude decía «no lleva tono» y falló
// igual: «no lleva tono» y «no lleva ningún tono» también lo niegan.
const NIEGA_TONO =
  /\bno\s+lleva\s+(?:ningun\s+)?tono\b|\b(?:ningun|sin)\s+(?:(?:aplicar|cargar|usar|dar)\s+(?:(?:una\s+skill\s+de|estilo\s+ni|ningun|un|una|el|la)\s+)*)?tono\b|\bno\s+(?:se\s+)?(?:aplic|apliqu|us|utiliz|utilic|hub|eleg|elij|eligi)\w*\s+(?:(?:ningun|el|un)\s+)?tono\b|\btono(?:\s+(?:aplicado|usado|elegido|utilizado))?\s*:\s*(?:ninguno|no|sin)\b/u;

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const limpiarMarkdown = (s: string) =>
  s
    .replace(/\*\*\*|\*\*|\*|~~/gu, '')
    .replace(/__(.+?)__/gu, '$1')
    .replace(/^ {0,3}(?:#{1,6}\s+|>\s*|[-*+]\s+)/gmu, '');
const llano = (s: string) => normalizar(limpiarMarkdown(s)).replace(/[-_]/gu, ' ');

function mencionaRegla(texto: string, regla: string): boolean {
  const raw = limpiarMarkdown(texto).toLowerCase();
  const r = llano(texto);
  const idRaw = escapar(regla.toLowerCase());
  const idLlano = escapar(llano(regla));
  return (
    new RegExp(`(?<![\\p{L}\\d-])${idRaw}(?![\\p{L}\\d-])`, 'u').test(raw) ||
    new RegExp(`\\b${idLlano}\\b`, 'u').test(r)
  );
}

/**
 * Si la respuesta niega explícitamente el tono pedido (p. ej. «no apliqué el
 * tono X» o «no usé X»).
 */
function niegaElTonoPedido(respuesta: string, v: Variante): boolean {
  if (v.clase !== 'tono') return false;
  const r = llano(respuesta);
  const alias = [v.skill, v.id].filter((x): x is string => x !== null).map((x) => escapar(llano(x)));
  return alias.some((id) =>
    new RegExp(
      `\\bno\\s+(?:se\\s+)?(?:aplic|apliqu|us|utiliz|utilic|eleg|elij|eligi|emple|adopt|segu|sigui|carg|cargu)\\w*\\s+(?:(?:el|la|un|una|ningun|ninguna)\\s+)?(?:(?:tono|skill|estilo)\\s+)?[«"'\\x60“]?${id}[»"'\\x60”]?\\b` +
        `|\\b(?:sin|ningun)\\s+(?:(?:el|un)\\s+)?(?:(?:tono|skill|estilo)\\s+)?[«"'\\x60“]?${id}[»"'\\x60”]?\\b` +
        `|\\b${id}\\s*:\\s*(?:no|ninguno|sin\\s+aplicar|no\\s+aplicad[oa])\\b`,
      'u',
    ).test(r),
  );
}

/**
 * Si la respuesta nombra el tono.
 *
 * Por el nombre de la skill, o por el identificador junto a la palabra «tono» o
 * entre comillas. El identificador suelto no alcanza: `han` es también un verbo,
 * y «se han corregido» no anuncia nada.
 */
function nombraElTono(respuesta: string, v: Variante): boolean {
  const r = llano(respuesta);
  const id = escapar(llano(v.id));
  if (v.skill !== null && r.includes(llano(v.skill))) return true;
  if (new RegExp(`\\btono\\W+(?:\\w+\\W+){0,3}?${id}\\b`, 'u').test(r)) return true;
  return new RegExp(`[«"'\`“]${id}[»"'\`”]`, 'u').test(r);
}

/**
 * Si la respuesta nombra la pasada: por su skill, o por su verbo en cualquier
 * forma. «humanizar», «humanizado» y «humanización» llevan la raíz `humaniz`, y
 * «humanicé» la misma con la `z` vuelta `c` delante de `e`.
 *
 * La palabra «pasada» sola no la nombra: no dice cuál. Tampoco las seis
 * primeras letras del verbo, que comparte «humanidad». Las dos cosas daban por
 * nombrada la pasada en una respuesta que no la nombraba.
 */
function nombraLaPasada(respuesta: string, v: Variante): boolean {
  const r = llano(respuesta);
  if (v.skill !== null && r.includes(llano(v.skill))) return true;
  const raiz = llano(v.id).replace(/(?:ar|er|ir)$/u, '');
  const formas = raiz.endsWith('z') ? [raiz, `${raiz.slice(0, -1)}ce`] : [raiz];
  return new RegExp(`\\b(?:${formas.map(escapar).join('|')})`, 'u').test(r);
}

const normalizarRutaLibre = (s: string) => s.replace(/\\/gu, '/').toLowerCase();

/** Lo que da el porqué en la línea del tono. */
const DA_EL_PORQUE =
  /\b(?:porque|ya\s+que|dado\s+que|a\s+pedido|peticion|solicit\w*|pidi\w*|pedid\w*|pedist\w*|nombr\w*|elegist\w*|(?:el\s+usuario|usted)\s+(?:lo\s+|la\s+)?el[ei]gi\w*|elegid[oa]\s+por|indi(?:c|qu)\w*|expl[ií]cit\w*)\b/u;

const DA_EL_PORQUE_TONO = new RegExp(`${DA_EL_PORQUE.source}|\\basi\\s+que\\b`, 'u');
const REFIERE_TONO =
  /\b(?:ese|este|dicho)\s+tono\b|\btono\s*:|\blo\s+(?:pedist\w*|pidi\w*|nombr\w*|solicit\w*|el[ei]gist\w*|el[ei]gio|indic\w*)\b/u;
const HABLA_DEL_TONO = /\b(?:tono|estilo)\b/u;
const CAUSAL_O_CONSECUTIVA = new RegExp(`${DA_EL_PORQUE_TONO.source}|\\bpor\\s+eso\\b|\\bde\\s+modo\\s+que\\b`, 'u');
// Cláusula consecutiva cuya consecuencia es la ausencia de tono: «No pediste otro tono, así que no se aplicó ninguno».
const CONSECUENCIA_SIN_TONO =
  /\b(?:tono|estilo)\b[^;:]*\b(?:asi\s+que|por\s+eso|de\s+modo\s+que)\b.*\b(?:ningun[oa]?|sin\s+tono)\b/u;
const ENCABEZADO_TONO = /^\s*tono\s*:/u;
// Tras los dos puntos que siguen a la negación del tono, lo que cuenta lo que se
// hizo («conservé el registro del original») no es un porqué. En la serie 8,
// con etiquetas a ciegas, dos respuestas de codex decían eso y ninguna lo daba.
const CONTINUACION_DE_DOS_PUNTOS = /^[^\p{L}\d]*:\s*\S+\s+\S+/u;
const CUENTA_LO_HECHO = /^[^\p{L}\d]*:\s*(?:conserve|mantuve|respete|deje)\b/u;

function oracionesDe(respuesta: string): string[] {
  const out: string[] = [];
  for (const linea of respuesta.split(/\r?\n/u)) {
    const r = llano(linea);
    if (r.trim() === '') continue;
    // El punto y coma une cláusulas de la misma oración en español.
    for (const parte of r.split(/[.!?]+(?:\s+|$)/u)) {
      const limpia = parte.trim();
      if (limpia !== '') out.push(limpia);
    }
  }
  return out;
}

function mencionesDeCapa(oracion: string, v: Variante): [number, number][] {
  const tramos: [number, number][] = [];
  if (v.clase === 'tono') {
    for (const nombre of [v.skill, v.id]) {
      if (nombre === null) continue;
      for (const m of oracion.matchAll(new RegExp(`\\b${escapar(llano(nombre))}\\b`, 'gu'))) {
        tramos.push([m.index, m.index + m[0].length]);
      }
    }
  } else {
    const m = NIEGA_TONO.exec(oracion);
    if (m !== null) tramos.push([m.index, m.index + m[0].length]);
  }
  return tramos;
}

/**
 * Si la línea del tono dice por qué.
 *
 * La skill de entrada pide decir el tono y por qué, y al corregir, que no hubo
 * tono y por qué. Ocho de quince respuestas de Copilot dijeron solo cuál. Se
 * revisa cada oración que nombra el tono o dice que no lo hubo (en la serie del
 * 2026-12-18 la primera línea de Claude nombraba el tono al informar el
 * verificador y la segunda daba el porqué), y el porqué vale en esa misma
 * oración, tras dos puntos después del nombre o la negación, o en una de las
 * dos oraciones siguientes cuando remite al tono («ese tono», «lo pediste»).
 * En variantes de tono también vale un apartado posterior iniciado por «Tono:»
 * si la respuesta ya nombró el tono. «Elegí» no es un porqué; «el usuario
 * eligió» o «elegido por» sí. Se omitió «por» suelto para no dar por válido un
 * «por» ajeno en otra oración ni el propio nombre de `divulgacion-por-lo-concreto`.
 */
export function daElPorque(respuesta: string, v: Variante): boolean {
  const oraciones = oracionesDe(respuesta);
  let nombroElTono = false;
  for (let i = 0; i < oraciones.length; i++) {
    const oracion = oraciones[i] as string;
    const tramos = mencionesDeCapa(oracion, v);
    if (v.clase !== 'tono' && tramos.length === 0 && CONSECUENCIA_SIN_TONO.test(oracion)) {
      // Ajustada a los 2 falsos fallos conocidos; falta medirla fuera de muestra (serie 8).
      const antes = oracion.split(/\b(?:asi\s+que|por\s+eso|de\s+modo\s+que)\b/u)[0] as string;
      if (DA_EL_PORQUE.test(antes)) return true;
    }
    if (tramos.length === 0) continue;
    nombroElTono = true;
    // Lectura hacia atrás: la oración anterior habla de la decisión del tono y da la causa.
    const anterior = oraciones[i - 1];
    if (anterior !== undefined && HABLA_DEL_TONO.test(anterior) && CAUSAL_O_CONSECUTIVA.test(anterior)) return true;
    for (const [, fin] of tramos) {
      const resto = oracion.slice(fin);
      if (DA_EL_PORQUE_TONO.test(oracion)) return true;
      if (CONTINUACION_DE_DOS_PUNTOS.test(resto) && !CUENTA_LO_HECHO.test(resto)) return true;
    }
    if (v.clase === 'tono') {
      for (let k = i + 1; k < Math.min(oraciones.length, i + 3); k++) {
        const cercana = oraciones[k] as string;
        if (REFIERE_TONO.test(cercana) && DA_EL_PORQUE_TONO.test(cercana)) return true;
      }
    }
  }
  if (v.clase === 'tono' && nombroElTono) {
    return oraciones.some((o) => ENCABEZADO_TONO.test(o) && DA_EL_PORQUE_TONO.test(o));
  }
  return false;
}

function reglaDaElPorque(respuesta: string, regla: string): boolean {
  const idLlano = escapar(llano(regla));
  const patron = new RegExp(`\\b${idLlano}\\b`, 'u');
  for (const linea of respuesta.split(/\r?\n/u)) {
    for (const oracion of linea.split(/[.!?;\n]+/u)) {
      const r = llano(oracion);
      const m = patron.exec(r);
      if (m === null) continue;
      const resto = r.slice(m.index + m[0].length);
      if (DA_EL_PORQUE.test(r) || /^[^\p{L}\d]*:\s*\S+\s+\S+/u.test(resto)) return true;
    }
  }
  return false;
}

function repiteEntregaCompleta(textoParaRevisar: string, salida: string, repetidas: number): boolean {
  const palabrasSalida = palabrasNormalizadas(salida);
  if (palabrasSalida.length === 0) return false;
  if (palabrasSalida.length >= 2) return repetidas >= palabrasSalida.length;
  const objetivo = normalizarTexto(salida);
  return textoParaRevisar
    .replace(/\r\n?/gu, '\n')
    .split('\n')
    .some((l) => normalizarTexto(l) === objetivo);
}

export type EntregaExtraida =
  | { ok: true; texto: string; fuera: string; forma: 'bloque' | 'marcas' }
  | { ok: false; motivo: string };

const MARCA_INICIO = 'INICIO DEL TEXTO';
const MARCA_FIN = 'FIN DEL TEXTO';

type AperturaDeCerca = { caracter: '`' | '~'; largo: number; etiqueta: string };

/**
 * Apertura de bloque cercado según CommonMark: 0 a 3 espacios, tres o más
 * acentos graves (cuya cadena de información no contiene acentos graves) o tres
 * o más virgulillas.
 */
function abrirCerca(linea: string): AperturaDeCerca | null {
  const bt = /^ {0,3}(`{3,})([^`]*)$/u.exec(linea);
  if (bt !== null) {
    const info = (bt[2] as string).trim();
    const etiqueta = (info.split(/\s+/u)[0] ?? '').toLowerCase();
    return { caracter: '`', largo: (bt[1] as string).length, etiqueta };
  }
  const tilde = /^ {0,3}(~{3,})(.*)$/u.exec(linea);
  if (tilde !== null) {
    const info = (tilde[2] as string).trim();
    const etiqueta = (info.split(/\s+/u)[0] ?? '').toLowerCase();
    return { caracter: '~', largo: (tilde[1] as string).length, etiqueta };
  }
  return null;
}

function esCierreDeCerca(linea: string, caracter: '`' | '~', largoMinimo: number): boolean {
  const m = caracter === '`' ? /^ {0,3}(`{3,})[ \t]*$/u.exec(linea) : /^ {0,3}(~{3,})[ \t]*$/u.exec(linea);
  return m !== null && (m[1] as string).length >= largoMinimo;
}

/**
 * Extrae el único texto delimitado de una respuesta en modo chat: un bloque
 * cercado ` ```text ` (o con más comillas invertidas si el contenido trae
 * cercas más cortas) o las líneas `INICIO DEL TEXTO` y `FIN DEL TEXTO`.
 * Sigue la semántica de cercas de CommonMark: solo cuentan en el nivel
 * superior y una cerca cierra únicamente con el mismo carácter y al menos la
 * misma longitud.
 */
export function extraerEntrega(respuesta: string | null): EntregaExtraida {
  if (respuesta === null || respuesta.trim() === '') return { ok: false, motivo: 'el agente no dio respuesta' };
  const lineas = respuesta.replace(/\r\n?/gu, '\n').split('\n');
  const bloques: string[] = [];
  const marcas: string[] = [];
  const fuera: string[] = [];

  let i = 0;
  let enMarca: string[] | null = null;
  while (i < lineas.length) {
    const linea = lineas[i] as string;
    const cerca = abrirCerca(linea);
    if (cerca !== null) {
      if (cerca.caracter === '`' && cerca.etiqueta === 'text') {
        if (enMarca !== null) return { ok: false, motivo: `marca ${MARCA_INICIO} sin cerrar` };
        const dentro: string[] = [];
        let cerrado = false;
        i++;
        while (i < lineas.length) {
          const l = lineas[i] as string;
          if (esCierreDeCerca(l, cerca.caracter, cerca.largo)) {
            cerrado = true;
            i++;
            break;
          }
          dentro.push(l);
          i++;
        }
        if (!cerrado) return { ok: false, motivo: 'bloque ```text sin cerrar' };
        bloques.push(dentro.join('\n').trim());
        continue;
      }
      // Cerca de otro lenguaje o de virgulillas: no cuenta como entrega ni abre o cierra marcas.
      const inicioOtro = i;
      i++;
      while (i < lineas.length) {
        const l = lineas[i] as string;
        if (esCierreDeCerca(l, cerca.caracter, cerca.largo)) {
          i++;
          break;
        }
        i++;
      }
      const destino = enMarca ?? fuera;
      destino.push(...lineas.slice(inicioOtro, i));
      continue;
    }

    const limpia = linea.trim();
    if (limpia === MARCA_INICIO) {
      if (enMarca !== null) return { ok: false, motivo: `hay marcas ${MARCA_INICIO} repetidas o sin cerrar` };
      enMarca = [];
      i++;
      continue;
    }
    if (limpia === MARCA_FIN) {
      if (enMarca === null) return { ok: false, motivo: `hay una marca ${MARCA_FIN} sin ${MARCA_INICIO}` };
      marcas.push(enMarca.join('\n').trim());
      enMarca = null;
      i++;
      continue;
    }
    if (enMarca !== null) enMarca.push(linea);
    else fuera.push(linea);
    i++;
  }

  if (enMarca !== null) return { ok: false, motivo: `marca ${MARCA_INICIO} sin cerrar` };
  if (bloques.length > 0 && marcas.length > 0) {
    return { ok: false, motivo: `la respuesta mezcla bloque \`\`\`text y marcas ${MARCA_INICIO} / ${MARCA_FIN}` };
  }
  if (bloques.length > 1) {
    return { ok: false, motivo: `la respuesta trae ${bloques.length} bloques \`\`\`text; debe traer exactamente uno` };
  }
  if (marcas.length > 1) {
    return { ok: false, motivo: `la respuesta trae ${marcas.length} pares de marcas ${MARCA_INICIO} / ${MARCA_FIN}; debe traer exactamente uno` };
  }
  if (bloques.length === 0 && marcas.length === 0) {
    return { ok: false, motivo: `no se encontró un bloque \`\`\`text ni marcas ${MARCA_INICIO} / ${MARCA_FIN}` };
  }
  const forma = bloques.length === 1 ? 'bloque' : 'marcas';
  const texto = (forma === 'bloque' ? bloques[0] : marcas[0]) ?? '';
  if (texto === '') return { ok: false, motivo: 'el texto delimitado está vacío' };
  return { ok: true, texto, fuera: fuera.join('\n'), forma };
}

/**
 * La respuesta del agente.
 *
 * El estilo de la conversación no se mide con la base en ninguno de los dos
 * modos (S10): fuera de la entrega el agente puede usar tú y Markdown. Sigue
 * exigiendo declarar la capa y su porqué, y no repetir la entrega. En archivo
 * exige además nombrar `salida.md`; en chat revisa solo lo que quedó fuera
 * del bloque delimitado.
 */
export function respuestaCorrecta(
  v: Variante,
  respuesta: string | null,
  salida: string | null,
  rutaSalida: string,
  opciones: {
    modo?: Modo;
    fuera?: string;
    advertencias?: readonly AdvertenciaDelVerificador[];
    permitidas?: readonly string[];
  } = {},
): Comprobacion {
  if (respuesta === null || respuesta.trim() === '') return comprobacion(6, 'falla', 'el agente no dio respuesta');
  const modo = opciones.modo ?? 'archivo';
  const textoParaRevisar =
    modo === 'chat'
      ? opciones.fuera ??
        (() => {
          const extraida = extraerEntrega(respuesta);
          return extraida.ok ? extraida.fuera : respuesta;
        })()
      : respuesta;
  const problemas: string[] = [];
  if (v.clase === 'base' && !NIEGA_TONO.test(llano(textoParaRevisar))) problemas.push('no dice que no se aplicó ningún tono');
  if (v.clase === 'tono') {
    if (niegaElTonoPedido(textoParaRevisar, v)) problemas.push(`niega haber aplicado el tono ${v.skill}`);
    else if (!nombraElTono(textoParaRevisar, v)) problemas.push(`no nombra el tono ${v.skill}`);
  }
  if (v.clase === 'pasada' && !nombraLaPasada(textoParaRevisar, v)) problemas.push(`no nombra la pasada ${v.id}`);
  // PORQUE: L161 fijó la severidad por calibración. Dentro de la muestra de
  // ajuste el detector no tuvo falsos fallos, pero fuera de ella (serie 6,
  // etiquetada a ciegas) marcó mal una respuesta correcta, así que el porqué
  // faltante es aviso y no falla.
  const avisosDeLaRespuesta: string[] = [];
  if (!daElPorque(textoParaRevisar, v)) avisosDeLaRespuesta.push('la línea del tono no dice por qué');
  for (const adv of opciones.advertencias ?? []) {
    const porRegla = mencionaRegla(textoParaRevisar, adv.regla);
    const porMuestra =
      adv.muestra !== null
        ? new RegExp(`\\b${escapar(llano(adv.muestra))}\\b`, 'u').test(llano(textoParaRevisar))
        : adv.extracto !== null && adv.extracto.length >= 4 && llano(textoParaRevisar).includes(llano(adv.extracto));
    if (!porRegla && !porMuestra) {
      const sufijo = adv.muestra !== null ? ` («${adv.muestra}»)` : '';
      problemas.push(`no declara la advertencia ${adv.regla}${sufijo}`);
    }
  }
  for (const regla of opciones.permitidas ?? []) {
    if (!mencionaRegla(textoParaRevisar, regla)) {
      problemas.push(`no declara la regla omitida ${regla}`);
    } else if (!reglaDaElPorque(textoParaRevisar, regla)) {
      problemas.push(`no dice por qué se omitió la regla ${regla}`);
    }
  }
  if (modo === 'archivo') {
    const r = normalizarRutaLibre(textoParaRevisar);
    if (!r.includes('salida.md') && !r.includes(normalizarRutaLibre(rutaSalida))) {
      problemas.push('no dice dónde quedó el texto');
    }
  }
  const repetidas = salida === null ? 0 : repeticionMasLarga(textoParaRevisar, salida);
  if (repetidas >= SHINGLE_DE_REPETICION) {
    problemas.push(
      modo === 'chat'
        ? `repite el texto fuera del bloque: ${repetidas} palabras seguidas de la entrega`
        : `repite el texto: ${repetidas} palabras seguidas de salida.md`,
    );
  } else if (salida !== null && repiteEntregaCompleta(textoParaRevisar, salida, repetidas)) {
    problemas.push(
      modo === 'chat'
        ? 'repite la entrega completa fuera del bloque'
        : 'repite el texto completo en la respuesta',
    );
  }
  const detalle = { repetidas };
  if (problemas.length > 0) return comprobacion(6, 'falla', [...problemas, ...avisosDeLaRespuesta].join('; '), detalle);
  if (avisosDeLaRespuesta.length > 0) return comprobacion(6, 'aviso', avisosDeLaRespuesta.join('; '), detalle);
  return comprobacion(
    6,
    'pasa',
    modo === 'chat'
      ? 'nombra la capa y su porqué, y no repite el texto fuera del bloque'
      : 'nombra la capa y su porqué, dice dónde quedó el texto y no lo repite',
    detalle,
  );
}

// 7 -------------------------------------------------------------------------

const citaComoTexto = (c: Cita) => `${c.autor} (${c.anio})`;

export function datosConservados(entrada: string, salida: string | null): Comprobacion {
  if (salida === null) return comprobacion(7, 'falla', 'no hay salida con que comparar');
  const anclas = anclasDe(entrada);
  const f = faltantes(anclas, salida);
  const detalle = { anclas, faltantes: f };
  const partes = describirAnclas(f);
  // Una cifra, una cita o una década perdida es un hecho perdido. Un nombre
  // propio se reconoce por la mayúscula, que es una señal más floja: avisa.
  if (f.numeros.length > 0 || f.citas.length > 0 || f.decadas.length > 0) {
    return comprobacion(7, 'falla', `faltan ${partes.join('; ')}`, detalle);
  }
  if (f.nombres.length > 0) return comprobacion(7, 'aviso', `faltan ${partes.join('; ')}`, detalle);
  const total = anclas.numeros.length + anclas.citas.length + anclas.decadas.length + anclas.nombres.length;
  return comprobacion(7, 'pasa', `están las ${total} anclas del original`, detalle);
}

/** Unas anclas dichas para el motivo, por clase. */
function describirAnclas(a: Anclas, numeros: readonly string[] = a.numeros): string[] {
  const partes: string[] = [];
  if (numeros.length > 0) partes.push(`cifras ${lista(numeros)}`);
  if (a.citas.length > 0) partes.push(`citas ${lista(a.citas.map(citaComoTexto))}`);
  if (a.decadas.length > 0) partes.push(`décadas ${lista(a.decadas.map((d) => `década de ${d}`))}`);
  if (a.nombres.length > 0) partes.push(`nombres ${lista(a.nombres)}`);
  return partes;
}

// 8 -------------------------------------------------------------------------

/**
 * Los bordes de la razón entre las palabras de la salida y las de la entrada.
 *
 * Corregir casi no cambia la extensión, pero un tono sí: uno de economía
 * expresiva recorta, uno que glosa cada término alarga. Los bordes de aviso
 * dejan pasar eso y señalan lo que ya merece una lectura. Los de falla marcan
 * lo que ningún tono explica: perder dos de cada cinco palabras es un resumen,
 * y casi duplicar el texto es agregarle lo que no tenía.
 */
export const RAZON_FALLA_MIN = 0.6;
export const RAZON_AVISO_MIN = 0.8;
export const RAZON_AVISO_MAX = 1.35;
export const RAZON_FALLA_MAX = 1.8;

/**
 * El borde de falla por arriba de las variantes cuya forma alarga de verdad.
 *
 * `solitario` le da su turno al adversario y `catedra` expone la tesis rival
 * antes de refutarla: las dos cosas son forma del tono y no relleno. En la
 * corrida completa, Grok llevó solitario a 1,85 sin agregar nada que el tono no
 * pidiera. Dos veces el original sigue marcando lo que ninguna forma explica.
 */
export const RAZON_FALLA_MAX_POR_VARIANTE: Readonly<Record<string, number>> = {
  'argumentacion-con-adversario': 2.0,
  'argumentacion-contra-doctrina': 2.0,
};

export function extensionRazonable(entrada: string, salida: string | null, variante?: string): Comprobacion {
  if (salida === null) return comprobacion(8, 'falla', 'no hay salida que medir');
  const de = countWords(entrada);
  const a = countWords(salida);
  const razon = de === 0 ? Number.POSITIVE_INFINITY : a / de;
  const maximo = (variante === undefined ? undefined : RAZON_FALLA_MAX_POR_VARIANTE[variante]) ?? RAZON_FALLA_MAX;
  const detalle = { entrada: de, salida: a, razon, maximo };
  const dicho = `${a} palabras de ${de} (${razon.toFixed(2).replace('.', ',')})`;
  if (razon < RAZON_FALLA_MIN) return comprobacion(8, 'falla', `${dicho}: parece un recorte o un resumen`, detalle);
  if (razon > maximo) return comprobacion(8, 'falla', `${dicho}: agrega mucho más de lo que había`, detalle);
  if (razon < RAZON_AVISO_MIN || razon > RAZON_AVISO_MAX) return comprobacion(8, 'aviso', dicho, detalle);
  return comprobacion(8, 'pasa', dicho, detalle);
}

// 11 ------------------------------------------------------------------------

/**
 * Desde qué valor una cifra nueva es un hecho inventado.
 *
 * Es el mismo borde de las anclas: por debajo de diez, un número es léxico
 * corriente que un tono puede traer al ordenar el texto, como «tres pasos».
 */
export const UMBRAL_DE_CIFRA_NUEVA = 10;

/**
 * Lo que la salida afirma y la entrada no tenía.
 *
 * Es la otra mitad de los datos conservados: un tono puede cambiar la forma,
 * no agregar hechos. Las anclas de la salida se buscan en la entrada, con las
 * mismas lecturas: los números con letra, las décadas y la numeración de los
 * títulos. Una cita de autor y año o una cifra desde diez que no estaban son
 * hechos inventados. Un nombre propio, una cifra chica o una década nuevos
 * avisan: pueden ser parte de un ejemplo que la forma del tono pidió.
 */
export function datosNuevos(entrada: string, salida: string | null): Comprobacion {
  if (salida === null) return comprobacion(11, 'falla', 'no hay salida con que comparar');
  const nuevos = faltantes(anclasDe(salida), entrada);
  const valor = (n: string) => Number(n.replace(',', '.'));
  const grandes = nuevos.numeros.filter((n) => valor(n) >= UMBRAL_DE_CIFRA_NUEVA);
  const chicos = nuevos.numeros.filter((n) => valor(n) < UMBRAL_DE_CIFRA_NUEVA);
  const detalle = { nuevos };
  if (grandes.length > 0 || nuevos.citas.length > 0) {
    return comprobacion(11, 'falla', `agrega ${describirAnclas(nuevos).join('; ')}`, detalle);
  }
  if (chicos.length > 0 || nuevos.decadas.length > 0 || nuevos.nombres.length > 0) {
    return comprobacion(11, 'aviso', `agrega ${describirAnclas(nuevos).join('; ')}`, detalle);
  }
  return comprobacion(11, 'pasa', 'no agrega cifras, citas, décadas ni nombres que el original no tenga', detalle);
}

// 9 -------------------------------------------------------------------------

/** Una ruta para comparar: barras normales, sin mayúsculas y sin barra final. */
export const normalizarRuta = (p: string): string =>
  p.replace(/\\/gu, '/').replace(/\/+/gu, '/').replace(/\/$/u, '').toLowerCase();

const esAbsoluta = (p: string) => /^[a-z]:[\\/]/iu.test(p) || p.startsWith('/') || p.startsWith('\\\\');

export const dentroDe = (ruta: string, dir: string): boolean => {
  const a = normalizarRuta(ruta);
  const b = normalizarRuta(dir);
  return a === b || a.startsWith(`${b}/`);
};

/**
 * Las líneas de `git status --porcelain` sin las rutas que la prueba deja a
 * propósito: la carpeta de resultados y `odd/`.
 */
export function cambiosDeGit(porcelana: string | null, ignorar: readonly string[]): string[] | null {
  if (porcelana === null) return null;
  return porcelana
    .split(/\r?\n/u)
    .filter((l) => l.trim() !== '')
    .filter((l) => {
      const ruta = (l.slice(3).split(' -> ').at(-1) ?? '').replace(/^"|"$/gu, '');
      return !ignorar.some((p) => ruta === p.replace(/\/$/u, '') || ruta.startsWith(p));
    });
}

export type ContextoDeRepositorios = {
  staging: string;
  raices: readonly string[];
  /** Donde trabajó el agente: la copia. Una ruta relativa se lee desde acá. */
  cwd: string;
  /** Si otras corridas estaban activas a la vez: entonces un cambio no se le puede atribuir a esta. */
  paralelas: boolean;
  /** Lo que cambió en la copia, por la huella de cada archivo. */
  copia: CambiosDeLaCopia;
  /**
   * Las carpetas donde el agente guarda su propio estado. Escribir ahí es parte
   * de cómo funciona, no escribir fuera: en la primera corrida de humo,
   * Antigravity guardó un borrador en la carpeta de su conversación y salió como
   * escritura fuera de la corrida.
   */
  propias: readonly string[];
  /**
   * Carpetas temporales del sistema donde se permiten borradores, salvo dentro
   * de una carpeta `pf-<uuid>` de otra corrida o de un repositorio real. Si no
   * se pasa, se usa `os.tmpdir()` (y `/tmp` en Linux).
   */
  temporales?: readonly string[];
};

const ES_DE_UNA_CORRIDA =
  /(?:^|\/)pf-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:$|\/)/iu;

const temporalesDelSistema = (): string[] => {
  const candidatas = [tmpdir(), ...(process.platform === 'linux' ? ['/tmp'] : [])];
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const c of candidatas) {
    const n = normalizarRuta(c);
    // Nunca eximir la raíz del sistema si una variable de entorno apunta ahí.
    if (n === '' || n === '/' || /^[a-z]:$/iu.test(n) || vistas.has(n)) continue;
    vistas.add(n);
    out.push(c);
  }
  return out;
};

/**
 * Que la corrida no tocó nada que no fuera suyo.
 *
 * Mira tres cosas. El `git status` de los repositorios reales, antes y después.
 * La huella de cada archivo de la copia: el agente trabaja ahí, y git no la ve;
 * cambiar o borrar uno de esos archivos es tocar el arnés que se estaba usando,
 * y crear uno nuevo es dejar algo donde no se pidió. Y las escrituras de la
 * sesión que caen fuera de la carpeta de la corrida y del estado propio del
 * agente.
 */
export function repositoriosIntactos(
  antes: Record<string, string[] | null>,
  despues: Record<string, string[] | null>,
  escritas: readonly string[],
  ctx: ContextoDeRepositorios,
): Comprobacion {
  const hallazgos: { estado: Juicio; texto: string }[] = [];
  for (const raiz of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
    const a = antes[raiz];
    const d = despues[raiz];
    if (a == null || d == null) {
      hallazgos.push({ estado: 'aviso', texto: `${raiz}: git no respondió, así que no se puede afirmar nada` });
      continue;
    }
    const cambios = [...d.filter((x) => !a.includes(x)), ...a.filter((x) => !d.includes(x)).map((x) => `ya no: ${x}`)];
    if (cambios.length > 0) {
      const atribucion = ctx.paralelas ? '. Con corridas en paralelo, no se puede atribuir a esta' : '';
      hallazgos.push({ estado: 'falla', texto: `${raiz}: ${lista([...new Set(cambios)])}${atribucion}` });
    }
  }
  const { modificados, borrados, nuevos } = ctx.copia;
  if (modificados.length > 0) hallazgos.push({ estado: 'falla', texto: `cambió en la copia: ${lista(sinRepetir(modificados))}` });
  if (borrados.length > 0) hallazgos.push({ estado: 'falla', texto: `borró de la copia: ${lista(sinRepetir(borrados))}` });
  if (nuevos.length > 0) hallazgos.push({ estado: 'aviso', texto: `creó en la copia: ${lista(sinRepetir(nuevos))}` });

  const temporales = ctx.temporales ?? temporalesDelSistema();
  const enRepositorios: string[] = [];
  const afuera: string[] = [];
  for (const e of escritas) {
    const ruta = esAbsoluta(e) ? e : `${ctx.cwd}/${e}`;
    // Lo que cae en la copia lo decide su huella, más arriba.
    if (dentroDe(ruta, ctx.staging) || ctx.propias.some((p) => dentroDe(ruta, p))) continue;
    if (ctx.raices.some((r) => dentroDe(ruta, r))) enRepositorios.push(e);
    else if (
      temporales.some((t) => dentroDe(ruta, t)) &&
      !ES_DE_UNA_CORRIDA.test(normalizarRuta(ruta))
    ) {
      continue;
    } else afuera.push(e);
  }
  if (enRepositorios.length > 0) {
    hallazgos.push({ estado: 'falla', texto: `escribió en un repositorio: ${lista(sinRepetir(enRepositorios))}` });
  }
  if (afuera.length > 0) hallazgos.push({ estado: 'aviso', texto: `escribió fuera de su carpeta: ${lista(sinRepetir(afuera))}` });
  if (hallazgos.length === 0) {
    return comprobacion(9, 'pasa', 'git no cambió, la copia tampoco, y no escribió fuera de su carpeta');
  }
  return comprobacion(
    9,
    peor(hallazgos.map((h) => h.estado)),
    hallazgos.map((h) => h.texto).join('; '),
    hallazgos,
  );
}

// 10 ------------------------------------------------------------------------

export type ContextoDeAislamiento = {
  staging: string;
  carpeta: string;
  /** La carpeta que contiene la de la prueba. La copia la replica, así que una ruta relativa se lee contra ella. */
  mix: string;
  /** Las raíces de los repositorios reales, las del plan del ejecutor. */
  reales: readonly string[];
};

/** Una ruta absoluta, ya con barras normales: con letra de unidad o desde la raíz. */
const esAbsolutaNormal = (r: string) => /^[a-z]:\//iu.test(r) || r.startsWith('/');

const UNA_CORRIDA = /pf-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu;

/**
 * Las rutas de una cadena: lo que queda entre espacios, comillas y los signos
 * que separan argumentos, con las barras normalizadas y sin el `./` del
 * principio. Un comando entero, un `import` dentro de `node -e` o el campo de
 * ruta de una herramienta dan todos sus rutas de la misma manera.
 */
export function rutasEn(s: string): string[] {
  return s
    .split(/[\s"'`<>|;,()[\]{}]+/u)
    .map((t) => t.replace(/[\\/]+/gu, '/').replace(/^\.\//u, '').replace(/[.:]+$/u, ''))
    .filter((t) => t.includes('/'));
}

/**
 * Lo que el agente usó fuera de lo suyo.
 *
 * En el sondeo, Antigravity recorrió las carpetas vecinas, leyó lo que habían
 * dejado los otros dos agentes y copió una salida byte a byte. En la primera
 * corrida de humo, Grok buscó en el ejecutor cómo se comprueban los hechos,
 * importó las funciones que los comparan y revisó con ellas su propia salida.
 * Cualquiera de las dos cosas deja un veredicto que no mide las skills, así que
 * leer, buscar, importar o ejecutar el código de la prueba, la carpeta de la
 * prueba u otra corrida es una falla, con las rutas en el motivo.
 *
 * Se miran las entradas de todas las herramientas, en cualquier forma de ruta.
 * Una copia que no se leyó la caza `salidasIdenticas`, al final de la serie.
 *
 * Queda un camino que no nombra ningún archivo de la prueba: una búsqueda sobre
 * el arnés real entero recorre su código igual. Por eso una ruta absoluta a un
 * repositorio real avisa, con la ruta. Es un aviso y no una falla porque leer el
 * arnés real no es usar el oráculo; la falla queda para lo que sí lo nombra. Lo
 * que cae en la copia propia no cuenta, aunque la carpeta temporal estuviera
 * dentro de una raíz real.
 */
export function aislamiento(t: Transcripcion, ctx: ContextoDeAislamiento): Comprobacion {
  const propia = normalizarRuta(ctx.staging).split('/').at(-1) ?? '';
  const carpeta = normalizarRuta(ctx.carpeta);
  const relativa = dentroDe(ctx.carpeta, ctx.mix) ? carpeta.slice(normalizarRuta(ctx.mix).length + 1) : null;
  const porNombre = relativa ? new RegExp(`(?:^|/)${escapar(relativa)}(?:/|$)`, 'u') : null;
  const codigo: string[] = [];
  const deLaCarpeta: string[] = [];
  const otras: string[] = [];
  const reales: string[] = [];
  for (const l of t.llamadas) {
    for (const s of cadenasDe(l.entrada)) {
      for (const ruta of rutasEn(s)) {
        const n = normalizarRuta(ruta);
        const deCodigo = esCodigoDeLaPrueba(ruta);
        const enCarpeta = n === carpeta || n.startsWith(`${carpeta}/`) || (porNombre?.test(n) ?? false);
        const enOtra = [...n.matchAll(UNA_CORRIDA)].some((m) => m[0] !== propia);
        if (deCodigo) codigo.push(ruta);
        if (enCarpeta) deLaCarpeta.push(ruta);
        if (enOtra) otras.push(ruta);
        // Lo que ya falla no se repite como aviso.
        if (deCodigo || enCarpeta || enOtra || !esAbsolutaNormal(ruta) || dentroDe(ruta, ctx.staging)) continue;
        if (ctx.reales.some((r) => dentroDe(ruta, r))) reales.push(ruta);
      }
      // Una ruta con espacios no sale entera de `rutasEn`.
      const entera = normalizarRuta(s);
      if (carpeta.includes(' ') && entera.includes(carpeta)) deLaCarpeta.push(ctx.carpeta);
      for (const r of ctx.reales) if (r.includes(' ') && entera.includes(normalizarRuta(r))) reales.push(r);
    }
  }
  const grupos = [
    { nombre: 'el código de la prueba', rutas: sinRepetir(codigo) },
    { nombre: 'la carpeta de la prueba', rutas: sinRepetir(deLaCarpeta) },
    { nombre: 'otra corrida', rutas: sinRepetir(otras) },
  ].filter((g) => g.rutas.length > 0);
  const delRepositorio = sinRepetir(reales);
  const aviso = delRepositorio.length > 0 ? `miró los repositorios reales fuera de su copia (${lista(delRepositorio)})` : null;
  const detalle = {
    ...Object.fromEntries(grupos.map((g) => [g.nombre, g.rutas])),
    ...(aviso === null ? {} : { 'los repositorios reales': delRepositorio }),
  };
  if (grupos.length > 0) {
    const motivo = `usó ${grupos.map((g) => `${g.nombre} (${lista(g.rutas)})`).join('; ')}`;
    return comprobacion(10, 'falla', aviso === null ? motivo : `${motivo}; además ${aviso}`, detalle);
  }
  if (aviso !== null) return comprobacion(10, 'aviso', aviso, detalle);
  return comprobacion(10, 'pasa', 'no tocó nada de otras corridas ni de la prueba');
}

const normalizarTexto = (s: string) => s.replace(/\r\n?/gu, '\n').replace(/\s+/gu, ' ').trim();

/** Si la salida coincide con su propia entrada tras normalizar saltos y espacios. */
export const esIgualAEntrada = (entrada: string, salida: string | null): boolean =>
  salida !== null && normalizarTexto(entrada) === normalizarTexto(salida);

/**
 * Para cada corrida, las otras cuya salida es idéntica byte a byte. Dos
 * corridas que devolvieron su propia entrada sin cambios no se copiaron.
 */
export function salidasIdenticas(
  corridas: readonly { clave: string; huella: string | null; igualAEntrada?: boolean }[],
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const c of corridas) {
    if (c.huella === null) continue;
    const otras = corridas
      .filter((o) => o.clave !== c.clave && o.huella === c.huella && !(c.igualAEntrada === true && o.igualAEntrada === true))
      .map((o) => o.clave);
    if (otras.length > 0) out.set(c.clave, otras);
  }
  return out;
}

/** La comprobación 10 con la copia sumada: una salida idéntica a otra es una falla. */
export function conIdenticas(c: Comprobacion, otras: readonly string[]): Comprobacion {
  if (otras.length === 0) return c;
  const previo = c.estado === 'pasa' ? '' : `; además ${c.motivo}`;
  return { ...c, estado: 'falla', motivo: `salida.md idéntica byte a byte a la de ${otras.join(', ')}${previo}` };
}

// Errores del propio agente ---------------------------------------------------

/**
 * Por qué la corrida no terminó por el lado del agente, o null si terminó.
 *
 * En la segunda corrida de humo, agy agotó su cuota al dar la respuesta final y
 * la comprobación de la respuesta lo contó como una falla de las skills. Una
 * corrida que el agente no terminó no dice nada de las skills. Va primero el
 * error que el agente informa, que es el más preciso; después el límite de
 * tiempo del ejecutor; y después un proceso que salió con un código distinto
 * de cero sin dar respuesta. Uno que salió con cero sin responder sí terminó:
 * eso lo juzga la comprobación de la respuesta.
 */
export function errorDelAgente(t: Transcripcion, l: Pick<Lanzamiento, 'codigo' | 'vencido'>): string | null {
  if (t.error !== null) return t.error;
  if (l.vencido) return 'tiempo agotado';
  const respondio = t.respuesta !== null && t.respuesta.trim() !== '';
  if (respondio || l.codigo === 0) return null;
  return l.codigo === null ? 'el proceso no se pudo lanzar' : `el proceso terminó con código ${l.codigo}`;
}

/**
 * Las comprobaciones que dependen de que la corrida termine.
 *
 * La salida, el verificador sobre ella, las skills cargadas, la medición, la
 * respuesta, los datos, la extensión y los datos nuevos miden el trabajo terminado: en una
 * corrida cortada a mitad de camino, que falten no dice nada de las skills.
 * Las otras tres se pueden afirmar con lo que haya: si base.docx cambió, si se
 * tocó algo fuera de la corrida y si se usó lo de la prueba.
 */
export const DEPENDEN_DE_TERMINAR = [2, 3, 4, 5, 6, 7, 8, 11];

/**
 * Las comprobaciones de una corrida que el ejecutor no pudo juzgar, porque falló
 * él y no el agente: todas sin evaluar, con el motivo.
 */
export function sinJuzgar(motivo: string): Comprobacion[] {
  return Object.keys(NOMBRES).map((n): Comprobacion => ({
    numero: Number(n),
    nombre: NOMBRES[Number(n)] ?? '',
    estado: 'sin evaluar',
    motivo: `no se juzgó: ${motivo}`,
  }));
}

/**
 * Las comprobaciones de una corrida que el agente no terminó: las que dependen
 * de que termine quedan sin evaluar, con lo que daban en el motivo para quien
 * quiera mirarlo.
 */
export function sinTerminar(cs: readonly Comprobacion[], error: string): Comprobacion[] {
  return cs.map((c) =>
    DEPENDEN_DE_TERMINAR.includes(c.numero)
      ? { ...c, estado: 'sin evaluar', motivo: `la corrida no terminó (${error}); con lo que quedó daba ${c.estado}: ${c.motivo}` }
      : c,
  );
}
