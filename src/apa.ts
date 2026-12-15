// Las comprobaciones de APA que miran el texto como cita, referencia o bloque.
//
// Solo corren con el perfil `apa` (D14): sin pedirlo, ninguna regla de este
// archivo se evalúa. Trabajan sobre texto plano y Markdown. Lo que exige leer
// estilos de un documento, como márgenes o sangría, no está acá.
//
// Casi todas cruzan el cuerpo con la lista de referencias o cuentan palabras
// dentro de una cita, y por eso no caben en un patrón. Cada una devuelve
// posiciones y, cuando ayuda, un detalle que el verificador agrega al mensaje.
//
// La severidad la decide la regla que declara `src/rules.ts`, no este archivo.
// El criterio es el de la política: solo bloquea lo que el programa puede
// afirmar con certeza y no depende del texto de El Manual Moderno (D13), que no
// se verificó. Lo que depende de él, o lo que una persona tiene que decidir
// (una cita secundaria, una comunicación personal), solo avisa.

import type { ComprobacionApa } from './rules.ts';
import { countWords } from './text.ts';

export type Hallazgo = { offset: number; detalle?: string };

type Protegido = (i: number) => boolean;

// ---------------------------------------------------------------------------
// Piezas de patrón

const APELLIDO = String.raw`\p{Lu}[\p{L}'’-]*`;
const PARTICULA = String.raw`(?:de|del|la|las|los|van|von|der|den|da|do|di|le)`;
const NOMBRE = String.raw`${APELLIDO}(?:\s+(?:${PARTICULA}\s+)*${APELLIDO})*`;
/** Un nombre con al menos dos palabras en mayúscula: el de una organización. */
const ORGANIZACION = String.raw`${APELLIDO}(?:\s+(?:(?:de|del|la|las|los|y|e|para)\s+)*${APELLIDO})+`;
/** El año de una cita o de una referencia, o cualquiera de las formas de «sin fecha». */
const ANIO = String.raw`(?:\d{4}[a-z]?|s\.\s?f\.|n\.\s?d\.|s\/f|S\.\s?F\.)`;
const SEPARADOR_DE_AUTORES = String.raw`(?:,\s*|\s+y\s+|\s+e\s+|\s+&\s+)`;
const ET_AL = String.raw`(?:et\s+al\.|\*et\s+al\.\*|_et\s+al\._)`;
const AUTORES_AL_FINAL = new RegExp(
  `${NOMBRE}(?:${SEPARADOR_DE_AUTORES}${NOMBRE})*(?:,?\\s+${ET_AL})?\\s*$`,
  'u',
);
const LOCALIZADOR = /(?:\bpp?\.|\bpárrs?\.|\bsecc?\.|\bcap\.|\bfig\.|\bdiap\.|\bmin\.|\d{1,2}:\d{2}|§)/iu;
const MESES = /^(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)$/iu;

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[.,;:()[\]]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

/** El año como clave: los cuatro dígitos, o `sf` para cualquier forma de «sin fecha». */
function claveDeAnio(anio: string): { anio: string; sufijo: string } {
  const m = /^(\d{4})([a-z]?)$/u.exec(anio);
  return m === null ? { anio: 'sf', sufijo: '' } : { anio: m[1] as string, sufijo: m[2] as string };
}

// ---------------------------------------------------------------------------
// Estructura del documento

type Seccion = { linea: number; desde: number; hasta: number };

/**
 * La sección «Referencias»: desde la línea siguiente a su título hasta el
 * siguiente encabezado de Markdown, o el final. Si hay varias, la última, que
 * es donde va una lista de referencias.
 */
function seccionDeReferencias(text: string): Seccion | null {
  const titulo = /^[ \t]{0,3}(?:#{1,6}[ \t]+)?(?:\*\*|\*|_)?(?:Lista de referencias|Referencias)(?:\*\*|\*|_)?[ \t]*:?[ \t]*$/gimu;
  let ultimo: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = titulo.exec(text)) !== null) ultimo = m;
  if (ultimo === null) return null;
  const desde = ultimo.index + ultimo[0].length;
  const esEncabezado = ultimo[0].trimStart().startsWith('#');
  let hasta = text.length;
  if (esEncabezado) {
    const siguiente = /^#{1,6}[ \t]+/gmu;
    siguiente.lastIndex = desde;
    const s = siguiente.exec(text);
    if (s !== null) hasta = s.index;
  }
  return { linea: ultimo.index, desde, hasta };
}

type Referencia = {
  offset: number;
  texto: string;
  /** Dígitos del año, o `sf`. */
  anio: string;
  /** Lo que va antes de la fecha, sin el punto final. */
  autores: string;
  /** El apellido del primer autor, o el nombre de la organización. */
  primero: string;
  primeroNormal: string;
  /** Apellidos normalizados de los autores individuales; vacío si es corporativo. */
  apellidos: string[];
  /** Cuántos autores individuales declara; 0 si es una organización o no se pudo leer. */
  n: number;
  /** Autores antes y después de los puntos suspensivos, si los trae. */
  elipsis: { antes: number; despues: number } | null;
};

const INICIALES = /,\s*\p{Lu}\.(?:[\s-]*\p{Lu}\.)*/gu;
const FECHA_DE_REFERENCIA = /\(\s*(\d{4}[a-z]?|s\.\s?f\.|n\.\s?d\.|s\/f)\s*(?:,[^)]*)?\)/u;
const INICIO_DE_ENTRADA = /^\s*(?:[-*+]\s+|\d+\.\s+)?\p{L}/u;

function apellidosDeReferencia(autores: string): string[] {
  const out: string[] = [];
  let desde = 0;
  for (const m of autores.matchAll(INICIALES)) {
    const trozo = autores.slice(desde, m.index).replace(/^[\s,.…&]+/u, '').replace(/^(?:y|e)\s+/iu, '').trim();
    if (trozo !== '') out.push(normalizar(trozo));
    desde = (m.index as number) + m[0].length;
  }
  return out;
}

function leerReferencia(offset: number, texto: string): Referencia {
  const f = FECHA_DE_REFERENCIA.exec(texto);
  const autores = (f === null ? texto : texto.slice(0, f.index)).trim();
  const corte = /,?\s*(?:\.\s?\.\s?\.|…)\s*/u.exec(autores);
  const cuenta = (s: string) => [...s.matchAll(INICIALES)].length;
  const n1 = cuenta(corte === null ? autores : autores.slice(0, corte.index));
  const n2 = corte === null ? 0 : cuenta(autores.slice(corte.index + corte[0].length));
  const n = n1 + n2;
  const primero = n > 0 ? (autores.split(',')[0] as string).trim() : autores.replace(/\.$/u, '').trim();
  const anio = f === null ? '' : claveDeAnio((f[1] as string).replace(/\s+/gu, ' ')).anio;
  return {
    offset,
    texto,
    anio,
    autores,
    primero,
    primeroNormal: normalizar(primero),
    apellidos: n > 0 ? apellidosDeReferencia(autores) : [],
    n,
    elipsis: corte === null ? null : { antes: n1, despues: n2 },
  };
}

function leerReferencias(text: string, sec: Seccion | null): Referencia[] {
  if (sec === null) return [];
  const out: { offset: number; texto: string }[] = [];
  const lineas = [...text.slice(sec.desde, sec.hasta).matchAll(/[^\n]*(?:\n|$)/gu)].filter((m) => m[0] !== '');
  for (const l of lineas) {
    const offset = sec.desde + (l.index as number);
    const linea = l[0].replace(/\r?\n$/u, '');
    if (linea.trim() === '') {
      out.push({ offset: -1, texto: '' });
      continue;
    }
    const esItem = /^\s*(?:[-*+]|\d+\.)\s+/u.test(linea);
    const previa = out.at(-1);
    const previaSinFecha = previa !== undefined && previa.offset !== -1 && !FECHA_DE_REFERENCIA.test(previa.texto);
    const abre = INICIO_DE_ENTRADA.test(linea) && FECHA_DE_REFERENCIA.test(linea) && (!previaSinFecha || esItem);
    if (!abre && previa !== undefined && previa.offset !== -1) {
      previa.texto += ` ${linea.trim()}`;
    } else {
      out.push({ offset: offset + (linea.length - linea.trimStart().length), texto: linea.trim().replace(/^(?:[-*+]|\d+\.)\s+/u, '') });
    }
  }
  return out.filter((e) => e.offset !== -1 && e.texto !== '').map((e) => leerReferencia(e.offset, e.texto));
}

type Cita = {
  offset: number;
  forma: 'parentetica' | 'narrativa';
  autores: string[];
  etAl: boolean;
  /** El nombre completo de los autores de la cita, normalizado. */
  primero: string;
  /** La sigla, si el autor es una. */
  sigla: string | null;
  anio: string;
  sufijo: string;
  /** La parte tal como está en el texto. */
  crudo: string;
  /** La coma entre autor y año. */
  conComa: boolean;
  /** Si los autores se unen con «&». */
  conAmpersand: boolean;
  /**
   * Una cita narrativa con varios autores separados solo por comas, sin «y»:
   * «Para Gómez, Pérez (2020)» no dice cuántos autores tiene la obra, y el
   * programa no puede saberlo. No se compara su número de autores.
   */
  numeroIncierto: boolean;
  /** Dónde termina la cita. */
  fin: number;
  /** Una cita secundaria o una comunicación personal no tiene entrada propia. */
  sinEntrada: boolean;
};

type Definicion = { sigla: string; nombre: string; offset: number };

type Analisis = {
  text: string;
  seccion: Seccion | null;
  /** Hasta dónde llega el cuerpo: el título de la sección de referencias, o el final. */
  cuerpo: number;
  referencias: Referencia[];
  citas: Cita[];
  definiciones: Definicion[];
};

function leerAutores(crudo: string): { autores: string[]; completo: string; etAl: boolean; sigla: string | null; definida: string | null } {
  // Las marcas de cursiva de Markdown no son parte del nombre: `Pérez *et al.*`.
  let t = crudo.replace(/[*_]/gu, '').trim();
  const corchete = /\[([^\]]+)\]/u.exec(t);
  const definida = corchete === null ? null : (corchete[1] as string);
  t = t.replace(/\s*\[[^\]]+\]/gu, '');
  let etAl = false;
  const resto = t.replace(/,?\s+(?:et\s+al\.?|et\s+ál\.?|y\s+otros)$/iu, () => {
    etAl = true;
    return '';
  });
  const autores = resto.split(/\s*(?:,|\s+y\s+|\s+e\s+|\s+&\s+)\s*/u).map((s) => s.trim()).filter(Boolean);
  const sigla = autores.length === 1 && /^[A-ZÁÉÍÓÚÑ0-9]{2,10}$/u.test(autores[0] as string) ? (autores[0] as string) : null;
  return { autores, completo: resto.trim(), etAl, sigla, definida };
}

const PREFIJO = /^(?:véase|ver|cf\.|p\.\s?ej\.|por\s+ejemplo|e\.\s?g\.|como\s+se\s+cit[óo]\s+en|citado\s+en)\s+/iu;
const PARTE = new RegExp(
  `^(?<autores>\\p{Lu}[^;]*?)(?<sep>,\\s*|\\s+)(?<anio>${ANIO})(?<resto>(?:\\s*,.*)?)$`,
  'u',
);
const SOLO_LETRAS = /^[\p{L}'’\-\s,.&*_[\]]+$/u;

function analizar(text: string, protegido: Protegido): Analisis {
  const seccion = seccionDeReferencias(text);
  const cuerpo = seccion === null ? text.length : seccion.linea;
  const referencias = leerReferencias(text, seccion);
  const citas: Cita[] = [];
  const definiciones: Definicion[] = [];

  const registrar = (c: {
    offset: number;
    fin: number;
    forma: Cita['forma'];
    autores: string;
    conComa: boolean;
    anio: string;
    crudo: string;
    nombreDeLaSigla: string | null;
  }) => {
    if (!SOLO_LETRAS.test(c.autores)) return;
    const a = leerAutores(c.autores);
    if (a.autores.length === 0) return;
    const { anio, sufijo } = claveDeAnio(c.anio.replace(/\s+/gu, ' '));
    let autores = a.autores;
    let completo = a.completo;
    let sigla = a.sigla;
    if (a.definida !== null) {
      definiciones.push({ sigla: a.definida, nombre: completo, offset: c.offset });
    } else if (sigla !== null && c.nombreDeLaSigla !== null) {
      definiciones.push({ sigla, nombre: c.nombreDeLaSigla, offset: c.offset });
      autores = [c.nombreDeLaSigla];
      completo = c.nombreDeLaSigla;
      sigla = null;
    }
    citas.push({
      offset: c.offset,
      forma: c.forma,
      autores,
      etAl: a.etAl,
      primero: normalizar(completo),
      sigla,
      anio,
      sufijo,
      crudo: c.crudo,
      conComa: c.conComa,
      conAmpersand: /\s&\s/u.test(c.autores),
      numeroIncierto: c.forma === 'narrativa' && a.autores.length > 1 && !/\s(?:y|e|&)\s/u.test(c.autores),
      fin: c.fin,
      sinEntrada: /cit[óo]\s+en|citado\s+en|comunicaci[óo]n\s+personal/iu.test(c.crudo),
    });
  };

  for (const g of text.slice(0, cuerpo).matchAll(/\(([^()\n]*(?:\n[^()\n]+)*)\)/gu)) {
    const inicio = g.index as number;
    if (protegido(inicio)) continue;
    const contenido = g[1] as string;
    const finGrupo = inicio + g[0].length;

    // Narrativa: «Pérez y López (2020)». El paréntesis abre con el año.
    const narrativa = new RegExp(`^\\s*(${ANIO})(?:\\s*,(.*))?$`, 'su').exec(contenido);
    if (narrativa !== null) {
      const antes = text.slice(Math.max(0, inicio - 160), inicio);
      const m = AUTORES_AL_FINAL.exec(antes);
      if (m !== null) {
        registrar({
          offset: inicio - m[0].length,
          fin: finGrupo,
          forma: 'narrativa',
          autores: m[0].trim(),
          conComa: true,
          anio: narrativa[1] as string,
          crudo: contenido,
          nombreDeLaSigla: null,
        });
      }
      continue;
    }

    for (const parte of contenido.split(';')) {
      const limpia = parte.trim().replace(PREFIJO, '');
      const p = PARTE.exec(limpia);
      if (p === null) continue;
      const dentro = (g.index as number) + 1 + contenido.indexOf(parte);
      // «Organización Mundial de la Salud (OMS, 2020)»: el nombre va fuera del paréntesis.
      let nombre: string | null = null;
      let desde = dentro;
      const autor = (p.groups?.autores as string).trim();
      if (/^[A-ZÁÉÍÓÚÑ0-9]{2,10}$/u.test(autor)) {
        const org = new RegExp(`${ORGANIZACION}\\s*$`, 'u').exec(text.slice(Math.max(0, inicio - 120), inicio));
        if (org !== null) {
          nombre = org[0].trim();
          desde = inicio - org[0].length;
        }
      }
      registrar({
        offset: desde,
        fin: finGrupo,
        forma: nombre === null ? 'parentetica' : 'narrativa',
        autores: autor,
        conComa: (p.groups?.sep as string).includes(','),
        anio: p.groups?.anio as string,
        crudo: limpia,
        nombreDeLaSigla: nombre,
      });
    }
  }

  return { text, seccion, cuerpo, referencias, citas, definiciones };
}

let ultimo: { text: string; analisis: Analisis } | null = null;
function de(text: string, protegido: Protegido): Analisis {
  if (ultimo === null || ultimo.text !== text) ultimo = { text, analisis: analizar(text, protegido) };
  return ultimo.analisis;
}

// ---------------------------------------------------------------------------
// Comillas y bloques

type Par = { abre: number; cierra: number };

/**
 * Los pares de comillas de primer nivel del cuerpo. Las angulares abren un
 * nivel, y las inglesas que quedan dentro son segundo nivel y no cuentan aparte.
 */
function paresDeComillas(text: string, hasta: number, protegido: Protegido): Par[] {
  const out: Par[] = [];
  let nivel = 0;
  let abre = -1;
  let inglesa = -1;
  for (let i = 0; i < hasta; i++) {
    const c = text[i];
    if (c !== '«' && c !== '»' && c !== '“' && c !== '”') continue;
    if (protegido(i)) continue;
    if (c === '«') {
      if (nivel === 0) abre = i;
      nivel++;
    } else if (c === '»') {
      if (nivel === 0) continue;
      nivel--;
      if (nivel === 0) out.push({ abre, cierra: i });
    } else if (nivel === 0) {
      if (c === '“' && inglesa === -1) inglesa = i;
      else if (c === '”' && inglesa !== -1) {
        out.push({ abre: inglesa, cierra: i });
        inglesa = -1;
      }
    }
  }
  return out;
}

type Bloque = { offset: number; fin: number; contenido: string; ultimaLinea: string };

/** Los bloques de cita de Markdown: líneas consecutivas que abren con `>`. */
function bloques(text: string): Bloque[] {
  const out: Bloque[] = [];
  let actual: { offset: number; fin: number; lineas: string[] } | null = null;
  let pos = 0;
  for (const linea of text.split('\n')) {
    const esCita = /^[ \t]{0,3}>/u.test(linea);
    if (esCita) {
      const limpia = linea.replace(/^[ \t]{0,3}>[ \t]?/u, '').trimEnd();
      if (actual === null) actual = { offset: pos, fin: pos + linea.length, lineas: [limpia] };
      else {
        actual.fin = pos + linea.length;
        actual.lineas.push(limpia);
      }
    } else if (actual !== null) {
      out.push({ offset: actual.offset, fin: actual.fin, contenido: actual.lineas.join(' ').trim(), ultimaLinea: (actual.lineas.at(-1) as string).trim() });
      actual = null;
    }
    pos += linea.length + 1;
  }
  if (actual !== null) {
    out.push({ offset: actual.offset, fin: actual.fin, contenido: actual.lineas.join(' ').trim(), ultimaLinea: (actual.lineas.at(-1) as string).trim() });
  }
  return out.filter((b) => b.contenido !== '');
}

/** El paréntesis de cita con que cierra un texto, si lo hay. */
const CITA_FINAL = /\(([^()]*(?:\d{4}|s\.\s?f\.)[^()]*)\)\s*(\.?)\s*$/u;

// ---------------------------------------------------------------------------
// Las comprobaciones

function etAlEscritura(text: string, protegido: Protegido): Hallazgo[] {
  const out: Hallazgo[] = [];
  const reglas: [RegExp, string][] = [
    [/(?<!\p{L})et\.\s*al(?!\p{L})\.?/giu, 'Se escribe «et al.», sin punto tras «et».'],
    [/(?<!\p{L})et\s+al(?![\p{L}.])/giu, 'Falta el punto de «et al.».'],
    [
      new RegExp(`${APELLIDO}\\s+(?:y|e|&)\\s+${APELLIDO}\\s+${ET_AL}`, 'gu'),
      '«et al.» sustituye a dos o más autores: con dos autores van los dos apellidos y sin «et al.».',
    ],
  ];
  for (const [re, detalle] of reglas) {
    for (const m of text.matchAll(re)) {
      if (!protegido(m.index as number)) out.push({ offset: m.index as number, detalle });
    }
  }
  return out;
}

function forma(c: Cita): string {
  return c.etAl ? 'et al.' : c.autores.length >= 3 ? 'tres o más apellidos' : c.autores.length === 2 ? 'dos apellidos' : 'un apellido';
}

function esperado(n: number): string {
  return n >= 3 ? 'et al.' : n === 2 ? 'dos apellidos' : 'un apellido';
}

const apellidoCoincide = (citado: string, ref: string) =>
  citado === ref || (!citado.includes(' ') && ref.split(' ').includes(citado));

function coincideIndividual(c: Cita, r: Referencia, sufijo: boolean): boolean {
  const lista = c.autores.map(normalizar);
  if (r.n === 0 || lista.length === 0 || lista.length > r.apellidos.length) return false;
  const [p, refP] = [lista[0] as string, r.apellidos[0] as string];
  const ok0 = sufijo ? p.endsWith(` ${refP}`) && !p.slice(0, -(refP.length + 1)).includes(' ') : apellidoCoincide(p, refP);
  return ok0 && lista.slice(1).every((a, i) => apellidoCoincide(a, r.apellidos[i + 1] as string));
}

/** Las entradas que corresponden a una cita: identidad completa y mismo año. */
function entradasDe(c: Cita, a: Analisis, soloExactas = false): Referencia[] {
  const mismoAnio = a.referencias.filter((r) => r.anio === c.anio);
  if (c.sigla !== null) {
    const nombre = normalizar(a.definiciones.find((d) => d.sigla === c.sigla)?.nombre ?? '');
    return mismoAnio.filter((r) => r.primeroNormal === normalizar(c.sigla as string) || (nombre !== '' && r.primeroNormal === nombre));
  }
  const exactas = mismoAnio.filter((r) => (r.n === 0 ? r.primeroNormal === c.primero : coincideIndividual(c, r, false)));
  if (exactas.length > 0 || soloExactas || c.forma !== 'narrativa') return exactas;
  const narr = mismoAnio.filter((r) => (r.n === 0 ? c.primero.endsWith(` ${r.primeroNormal}`) : coincideIndividual(c, r, true)));
  if (narr.length <= 1) return narr;
  const max = Math.max(...narr.map((r) => r.primeroNormal.length));
  return narr.filter((r) => r.primeroNormal.length === max);
}

function citasNumeroDeAutores(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  for (const c of a.citas) {
    if (c.sinEntrada || c.sigla !== null || c.numeroIncierto) continue;
    const con = entradasDe(c, a, true);
    // Dos obras que se abrevian igual se citan con más apellidos (R59), y esa
    // forma es correcta aunque no sea la más corta: no es de esta comprobación.
    if (con.length !== 1 || con[0]!.n === 0) continue;
    const formas = new Set(con.map((r) => esperado(r.n)));
    if (formas.size !== 1) continue;
    const debe = [...formas][0] as string;
    if (forma(c) === debe || (debe === 'et al.' && c.etAl)) continue;
    out.push({
      offset: c.offset,
      detalle: `La lista de referencias da ${con[0]?.n} ${con[0]?.n === 1 ? 'autor' : 'autores'} para esta obra y la cita usa ${forma(c)}; corresponde ${debe}.`,
    });
  }
  return out;
}

function citaLargaEnLinea(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const bloquesDeCita = bloques(text);
  const out: Hallazgo[] = [];
  for (const p of paresDeComillas(text, a.cuerpo, protegido)) {
    if (bloquesDeCita.some((b) => p.abre >= b.offset && p.abre <= b.fin)) continue;
    const palabras = countWords(text.slice(p.abre + 1, p.cierra));
    if (palabras >= 40) out.push({ offset: p.abre, detalle: `Tiene ${palabras} palabras: a partir de 40 va en bloque aparte, sin comillas.` });
  }
  return out;
}

function bloquePuntoFinal(text: string): Hallazgo[] {
  const out: Hallazgo[] = [];
  for (const b of bloques(text)) {
    const m = CITA_FINAL.exec(b.contenido);
    if (m !== null && m[2] === '.') {
      out.push({ offset: b.fin, detalle: 'El punto final va antes del paréntesis de la cita, y después de él no se pone ninguno.' });
    }
  }
  return out;
}

function doiFormato(text: string, protegido: Protegido): Hallazgo[] {
  const out: Hallazgo[] = [];
  const empuja = (re: RegExp, detalle: string) => {
    for (const m of text.matchAll(re)) out.push({ offset: m.index as number, detalle });
  };
  empuja(/(?<![\p{L}\d])doi:\s*(?=https?:\/\/|10\.\d)/giu, 'El DOI se escribe como enlace, https://doi.org/..., sin el prefijo «doi:».');
  empuja(/https?:\/\/dx\.doi\.org\//giu, 'El DOI usa https://doi.org/, no dx.doi.org.');
  empuja(/http:\/\/doi\.org\//giu, 'El DOI usa https://doi.org/, no http.');
  // Un DOI suelto, sin el enlace ni el prefijo. Precedido de «/» es parte de un enlace.
  for (const m of text.matchAll(/(?<![\w/.])10\.\d{4,9}\/[^\s"<>)]+/gu)) {
    const i = m.index as number;
    if (!/doi:\s*$/iu.test(text.slice(Math.max(0, i - 8), i))) {
      out.push({ offset: i, detalle: 'El DOI se escribe como enlace: https://doi.org/10....' });
    }
  }
  // El punto final solo se mira en la lista, donde el enlace cierra la entrada.
  for (const r of de(text, protegido).referencias) {
    if (/https?:\/\/\S*[^\s.]\.\s*$/u.test(r.texto)) {
      out.push({ offset: r.offset + r.texto.length - 1, detalle: 'Tras el DOI o la URL no va punto final.' });
    }
  }
  return out;
}

function autoresEnReferencia(text: string, protegido: Protegido): Hallazgo[] {
  const out: Hallazgo[] = [];
  for (const r of de(text, protegido).referencias) {
    if (r.anio === '') continue;
    if (/(?<!\p{L})et\s*\.?\s*al\b/iu.test(r.autores)) {
      out.push({ offset: r.offset, detalle: 'En la lista no se usa «et al.»: se escriben los autores, hasta 20.' });
      continue;
    }
    if (r.n === 0) continue;
    if (r.elipsis === null && r.n > 20) {
      out.push({ offset: r.offset, detalle: `Trae ${r.n} autores: hasta 20 van completos, y con 21 o más van los 19 primeros, puntos suspensivos y el último.` });
    } else if (r.elipsis !== null && (r.elipsis.antes !== 19 || r.elipsis.despues !== 1)) {
      out.push({
        offset: r.offset,
        detalle: `Con puntos suspensivos van 19 autores, los puntos y el último; esta entrada trae ${r.elipsis.antes} antes y ${r.elipsis.despues} después.`,
      });
    }
  }
  return out;
}

function etAlTipografia(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  for (const m of text.matchAll(new RegExp(`${APELLIDO}\\s+(?:y\\s+otros|et\\s+ál\\.)(?=\\s*(?:\\(|,\\s*\\d{4}))`, 'gu'))) {
    if (!protegido(m.index as number)) out.push({ offset: m.index as number, detalle: 'El perfil escribe «et al.», no «y otros» ni «et ál.».' });
  }
  const usos = [...text.matchAll(/(?<!\p{L})et\s+al\./giu)].filter((m) => !protegido(m.index as number));
  const cursiva = (i: number, largo: number) =>
    (text[i - 1] === '*' && text[i + largo] === '*') || (text[i - 1] === '_' && text[i + largo] === '_');
  const enCursiva = usos.filter((m) => cursiva(m.index as number, m[0].length));
  const enRedonda = usos.filter((m) => !cursiva(m.index as number, m[0].length));
  const hayCursiva = /(?<![*\w])\*[^*\s][^*\n]*\*(?!\*)|(?<![_\w])_[^_\s][^_\n]*_(?!_)/u.test(text.slice(0, a.cuerpo)) || enCursiva.length > 0;
  if (enCursiva.length > 0 && enRedonda.length > 0) {
    for (const m of enRedonda) out.push({ offset: m.index as number, detalle: '«et al.» aparece en cursiva y en redonda: una sola tipografía en todo el documento.' });
  } else if (enRedonda.length > 0 && hayCursiva) {
    out.push({ offset: enRedonda[0]?.index as number, detalle: 'El perfil escribe «et al.» en cursiva, y en este documento la cursiva sí se usa.' });
  }
  return out;
}

function conectorDeAutores(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const detalle = 'El perfil une los autores con «y», no con «&».';
  for (const c of a.citas) {
    const i = c.conAmpersand ? text.indexOf('&', c.offset) : -1;
    if (i !== -1) out.push({ offset: i, detalle });
  }
  for (const r of a.referencias) {
    const i = r.autores.indexOf('&');
    if (i !== -1 && r.n > 0) out.push({ offset: r.offset + i, detalle });
  }
  return out;
}

function sinFecha(text: string, protegido: Protegido): Hallazgo[] {
  const out: Hallazgo[] = [];
  const mal = /(?:\(|,\s*)(n\.\s?d\.?|nd\.|s\/f|S\.\s?F\.?|s\.f\.?|s\.\s?f(?![.\p{L}]))(?=\s*[,)])/gu;
  for (const m of text.matchAll(mal)) {
    if (protegido(m.index as number)) continue;
    out.push({
      offset: (m.index as number) + m[0].length - (m[1] as string).length,
      detalle: 'Una obra sin fecha lleva «s. f.», con espacio, y no «n.d.», «s/f» ni «s.f.».',
    });
  }
  return out;
}

/** Si una cita y una entrada del mismo autor y año se corresponden. */
function seCorresponden(c: Cita, r: Referencia, a: Analisis): boolean {
  return entradasDe(c, a).includes(r);
}

function correspondencia(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const citables = a.citas.filter((c) => !c.sinEntrada);
  if (a.seccion === null) {
    if (citables.length > 0) {
      out.push({
        offset: citables[0]?.offset as number,
        detalle: `El texto trae ${citables.length} ${citables.length === 1 ? 'cita' : 'citas'} y ninguna sección «Referencias»: toda cita tiene su entrada en la lista.`,
      });
    }
    return out;
  }
  for (const c of citables) {
    if (entradasDe(c, a).length === 0) {
      const nombre = c.sigla ?? c.autores[0];
      out.push({ offset: c.offset, detalle: `La cita de ${nombre} (${c.anio === 'sf' ? 's. f.' : c.anio}) no tiene entrada en la lista de referencias.` });
    }
  }
  for (const r of a.referencias) {
    if (r.anio === '') continue;
    if (!a.citas.some((c) => !c.sinEntrada && seCorresponden(c, r, a))) {
      out.push({ offset: r.offset, detalle: `La entrada de ${r.primero} (${r.anio === 'sf' ? 's. f.' : r.anio}) no se cita en el texto.` });
    }
  }
  return out;
}

function siglaCorporativa(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const vistas = new Set<string>();
  for (const c of a.citas) {
    if (c.sigla === null || vistas.has(c.sigla)) continue;
    vistas.add(c.sigla);
    const definida = a.definiciones.some((d) => d.sigla === c.sigla && d.offset <= c.offset);
    const enLista = a.referencias.some((r) => r.primeroNormal === normalizar(c.sigla as string));
    if (!definida && !enLista) {
      out.push({ offset: c.offset, detalle: `La sigla ${c.sigla} se usa sin definirla: la primera cita escribe el nombre completo y la sigla, «Nombre [${c.sigla}]».` });
    }
  }
  for (const r of a.referencias) {
    if (/^[A-ZÁÉÍÓÚÑ0-9]{2,10}$/u.test(r.primero) && r.n === 0) {
      out.push({ offset: r.offset, detalle: `La lista lleva la sigla ${r.primero} como autor: debería llevar el nombre completo.` });
    }
  }
  return out;
}

function localizadorAusente(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const detalle = 'Una cita textual lleva localizador: «p.», «pp.», «párr.», sección o marca de tiempo.';
  for (const p of paresDeComillas(text, a.cuerpo, protegido)) {
    const resto = /^\s*\(([^()]*)\)/u.exec(text.slice(p.cierra + 1, p.cierra + 200));
    if (resto === null) continue;
    const dentro = resto[1] as string;
    if (!/\d{4}|s\.\s?f\./u.test(dentro) || LOCALIZADOR.test(dentro)) continue;
    out.push({ offset: p.abre, detalle });
  }
  for (const b of bloques(text)) {
    const m = CITA_FINAL.exec(b.contenido);
    if (m !== null && !LOCALIZADOR.test(m[1] as string)) out.push({ offset: b.offset, detalle });
  }
  return out;
}

function bloqueDeCita(text: string): Hallazgo[] {
  const out: Hallazgo[] = [];
  for (const b of bloques(text)) {
    const m = CITA_FINAL.exec(b.contenido);
    const cuerpo = (m === null ? b.contenido : b.contenido.slice(0, m.index)).trim();
    const palabras = countWords(cuerpo);
    if (palabras < 40) {
      out.push({ offset: b.offset, detalle: `El bloque tiene ${palabras} palabras: una cita de menos de 40 va en el párrafo, entre comillas.` });
    }
    if (/^["«“]/u.test(cuerpo) && /["»”][.]?$/u.test(cuerpo)) {
      out.push({ offset: b.offset, detalle: 'Un bloque de cita no lleva comillas.' });
    }
  }
  return out;
}

function desambiguacion(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const grupos = new Map<string, Referencia[]>();
  for (const r of a.referencias.filter((x) => x.n >= 3)) {
    const k = `${r.primeroNormal}|${r.anio}`;
    grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  for (const c of a.citas) {
    if (!c.etAl || c.sigla !== null || c.autores.length !== 1) continue;
    const grupo = grupos.get(`${normalizar(c.autores[0] ?? '')}|${c.anio}`) ?? [];
    const distintas = new Set(grupo.map((r) => normalizar(r.autores)));
    if (grupo.length >= 2 && distintas.size >= 2) {
      out.push({
        offset: c.offset,
        detalle: `Dos obras de la lista se abrevian igual, «${c.autores[0]} et al., ${c.anio}»: se añaden apellidos hasta distinguirlas.`,
      });
    }
  }
  return out;
}

function citaSinComa(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  for (const c of a.citas) {
    if (c.forma !== 'parentetica' || c.conComa) continue;
    if (c.autores.some((x) => MESES.test(x) || /^(?:versión|figura|tabla|edición|capítulo)\b/iu.test(x))) continue;
    out.push({ offset: c.offset, detalle: 'Autor y año van separados por coma: «(Pérez, 2020)».' });
  }
  return out;
}

function separadorDecimal(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const cuerpo = text.slice(0, a.cuerpo);
  const out: Hallazgo[] = [];
  const conComa = /(?<![\d.,])\d+,\d+(?![\d,])/u.test(cuerpo);
  for (const m of cuerpo.matchAll(/(?<![\d.])\d+\.\d{1,2}(?![\d.])/gu)) {
    const i = m.index as number;
    if (protegido(i)) continue;
    // Un número de sección, de tabla o de versión no es un decimal.
    if (/(?:tabla|figura|secci[óo]n|apartado|cap[ií]tulo|cap\.|versi[óo]n|fig\.|ecuaci[óo]n|ec\.|v\.?)\s*$/iu.test(cuerpo.slice(Math.max(0, i - 14), i))) continue;
    out.push({
      offset: i,
      detalle: conComa
        ? 'El perfil usa coma decimal, y este documento mezcla las dos formas.'
        : 'El perfil usa coma decimal: «3,14» y no «3.14».',
    });
  }
  return out;
}

/** Corre una comprobación de APA sobre un texto y devuelve dónde falla. */
export function comprobarApa(id: ComprobacionApa, text: string, protegido: Protegido): Hallazgo[] {
  switch (id) {
    case 'et-al-escritura':
      return etAlEscritura(text, protegido);
    case 'citas-numero-de-autores':
      return citasNumeroDeAutores(text, protegido);
    case 'cita-larga-en-linea':
      return citaLargaEnLinea(text, protegido);
    case 'bloque-punto-final':
      return bloquePuntoFinal(text);
    case 'doi-formato':
      return doiFormato(text, protegido);
    case 'autores-en-referencia':
      return autoresEnReferencia(text, protegido);
    case 'et-al-tipografia':
      return etAlTipografia(text, protegido);
    case 'conector-de-autores':
      return conectorDeAutores(text, protegido);
    case 'sin-fecha':
      return sinFecha(text, protegido);
    case 'correspondencia':
      return correspondencia(text, protegido);
    case 'sigla-corporativa':
      return siglaCorporativa(text, protegido);
    case 'localizador-ausente':
      return localizadorAusente(text, protegido);
    case 'bloque-de-cita':
      return bloqueDeCita(text);
    case 'desambiguacion':
      return desambiguacion(text, protegido);
    case 'cita-sin-coma':
      return citaSinComa(text, protegido);
    case 'separador-decimal':
      return separadorDecimal(text, protegido);
  }
}
