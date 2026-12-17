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
const NOMBRE_TRAS_SEP = String.raw`(?:${PARTICULA}\s+)*${NOMBRE}`;
/** Un nombre con al menos dos palabras en mayúscula: el de una organización. */
const ORGANIZACION = String.raw`${APELLIDO}(?:\s+(?:(?:de|del|la|las|los|y|e|para)\s+)*${APELLIDO})+`;
/** El año de una cita o de una referencia, o cualquiera de las formas de «sin fecha». */
const ANIO = String.raw`(?:\d{4}[a-z]?|s\.\s?f\.|n\.\s?d\.|s\/f|S\.\s?F\.)`;
const SEPARADOR_DE_AUTORES = String.raw`(?:,\s*|\s+y\s+|\s+e\s+|\s+&\s+)`;
// La negrita no es la forma correcta, pero la cita se sigue leyendo: su falta
// la marca apa-et-al-tipografia, no la correspondencia.
const ET_AL = String.raw`(?:et\s+al\.|\*\*et\s+al\.\*\*|__et\s+al\.__|\*et\s+al\.\*|_et\s+al\._)`;
const AUTORES_AL_FINAL = new RegExp(
  `${NOMBRE}(?:${SEPARADOR_DE_AUTORES}${NOMBRE_TRAS_SEP})*(?:,?\\s+${ET_AL})?\\s*$`,
  'u',
);
const PARTICULAS_AL_FINAL = new RegExp(`(?:^|[^\\p{L}])((?:${PARTICULA}\\s+)+)$`, 'iu');
const EMPIEZA_CON_PARTICULA = new RegExp(`^${PARTICULA} `, 'u');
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

const sinArticulo = (s: string) => s.replace(/^(?:el|la|los|las) /u, '');

const mostrarAnio = (anio: string, sufijo: string) => (anio === 'sf' ? 's. f.' : `${anio}${sufijo}`);

/**
 * Bloques de código cercados en Markdown (con acentos graves o virgulillas),
 * analizados línea a línea en tiempo lineal. Una cerca sin cerrar no protege
 * nada, para que un descuido no deje el resto del documento sin medir.
 */
export function bloquesCercados(text: string): [number, number][] {
  const lineas = text.split('\n');
  let pos = 0;
  let apertura: { inicio: number; marca: '`' | '~'; largo: number } | null = null;
  const rangosBloque: [number, number][] = [];

  for (let idx = 0; idx < lineas.length; idx++) {
    const raw = lineas[idx] as string;
    const linea = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const fin = pos + raw.length;
    if (apertura === null) {
      const m = /^ {0,3}(`{3,}|~{3,})([^\n]*)$/u.exec(linea);
      if (m !== null) {
        const marca = (m[1] as string)[0] as '`' | '~';
        const info = m[2] as string;
        if (marca === '~' || !info.includes('`')) {
          apertura = { inicio: pos, marca, largo: (m[1] as string).length };
        }
      }
    } else {
      const m = /^ {0,3}(`{3,}|~{3,})[ \t]*$/u.exec(linea);
      if (m !== null && (m[1] as string)[0] === apertura.marca && (m[1] as string).length >= apertura.largo) {
        rangosBloque.push([apertura.inicio, fin]);
        apertura = null;
      }
    }
    pos = fin + 1;
  }
  return rangosBloque;
}

/** Tramos de código en Markdown (bloques cercados y código en línea), sin URLs. */
function zonasDeCodigo(text: string): [number, number][] {
  const rangosBloque = bloquesCercados(text);
  const out: [number, number][] = [...rangosBloque];

  let bIdx = 0;
  const enLinea = /`[^`\n]+`/gu;
  let m: RegExpExecArray | null;
  while ((m = enLinea.exec(text)) !== null) {
    const i = m.index;
    while (bIdx < rangosBloque.length && (rangosBloque[bIdx] as [number, number])[1] <= i) bIdx++;
    const b = rangosBloque[bIdx];
    if (b !== undefined && i >= b[0] && i < b[1]) continue;
    out.push([i, i + m[0].length]);
  }
  return out;
}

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
  /** Letra de desambiguación tras el año (`a`, `b`), o vacío. */
  sufijo: string;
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
  const { anio, sufijo } =
    f === null ? { anio: '', sufijo: '' } : claveDeAnio((f[1] as string).replace(/\s+/gu, ' '));
  return {
    offset,
    texto,
    anio,
    sufijo,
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
  /** Separadores entre autores consecutivos (`,`, `y`, `e`, `&`). */
  separadores: string[];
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
  /** Referencias que coinciden exactamente con la cita (sin recortes narrativos). */
  exactas: Referencia[];
  /** Referencias que corresponden a la cita (incluidos ajustes narrativos). */
  entradas: Referencia[];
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
  /** Apellidos compuestos de la lista de referencias que llevan «y» o «e». */
  apellidosConConector: Set<string>;
};

function leerAutores(
  crudo: string,
  apellidosConConector: ReadonlySet<string>,
): { autores: string[]; separadores: string[]; completo: string; etAl: boolean; sigla: string | null; definida: string | null } {
  // Las marcas de cursiva de Markdown no son parte del nombre: `Pérez *et al.*`.
  // Se colapsan corridas de espacios antes de separar para evitar retrocesos.
  let t = crudo.replace(/[*_]/gu, '').replace(/\s+/gu, ' ').trim();
  const corchete = /\[([^\]]+)\]/u.exec(t);
  const definida = corchete === null ? null : (corchete[1] as string);
  t = t.replace(/\s*\[[^\]]+\]/gu, '').trim();
  let etAl = false;
  const resto = t.replace(/,?\s+(?:et\s+al\.?|et\s+ál\.?|y\s+otros)$/iu, () => {
    etAl = true;
    return '';
  });
  const piezas = resto.split(/(,|\s(?:y|e|&)\s)/u);
  const crudos: string[] = [];
  const sepsCrudos: string[] = [];
  for (let i = 0; i < piezas.length; i += 2) {
    const autor = (piezas[i] ?? '').trim();
    const sep = (piezas[i + 1] ?? '').trim().toLowerCase();
    if (autor !== '') {
      crudos.push(autor);
      if (i + 1 < piezas.length) sepsCrudos.push(sep);
    }
  }
  // Reúne apellidos compuestos con «y» o «e» conocidos en la lista (p. ej. «Ortega y Gasset»).
  // En citas narrativas a inicio de oración el primer tramo puede arrastrar una
  // palabra previa («Según Vega y de la Cruz»), que también se comprueba sin ella.
  const coincideCompuesto = (izq: string, sep: string, der: string, esPrimero: boolean): boolean => {
    const completo = normalizar(`${izq} ${sep} ${der}`);
    if (apellidosConConector.has(completo)) return true;
    if (!esPrimero) return false;
    const esp = completo.indexOf(' ');
    return esp !== -1 && apellidosConConector.has(completo.slice(esp + 1));
  };
  const autores: string[] = [];
  const separadores: string[] = [];
  for (let i = 0; i < crudos.length; i++) {
    let actual = crudos[i] as string;
    const esPrimero = i === 0;
    while (i + 1 < crudos.length) {
      const sep = sepsCrudos[i];
      const sig = crudos[i + 1] as string;
      if ((sep === 'y' || sep === 'e') && coincideCompuesto(actual, sep, sig, esPrimero)) {
        actual = `${actual} ${sep} ${sig}`;
        i++;
      } else {
        break;
      }
    }
    autores.push(actual);
    if (i < sepsCrudos.length && i + 1 < crudos.length) separadores.push(sepsCrudos[i] as string);
  }
  const sigla = autores.length === 1 && /^[A-ZÁÉÍÓÚÑ0-9]{2,10}$/u.test(autores[0] as string) ? (autores[0] as string) : null;
  return { autores, separadores, completo: resto.trim(), etAl, sigla, definida };
}

const PREFIJO = /^(?:véase|ver|cf\.|p\.\s?ej\.|por\s+ejemplo|e\.\s?g\.|como\s+se\s+cit[óo]\s+en|citado\s+en)\s+/iu;
const CONTIENE_ANIO = new RegExp(ANIO, 'u');
const ANIO_SOLO = new RegExp(`^\\s*(${ANIO})\\s*$`, 'u');
const PARTE = new RegExp(
  `^(?<autores>(?:${PARTICULA}\\s+)*\\p{Lu}[^;]*?)(?<sep>,\\s*|\\s+)(?<anio>${ANIO})(?:\\s*,(?<resto>.*))?$`,
  'u',
);
const SOLO_LETRAS = /^[\p{L}'’\-\s,.&*_[\]]+$/u;
const SIGLA_TRAS_PALABRAS = /^(?:\p{Lu}[\p{Ll}'’-]*\s+)+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9]{1,9})$/u;
const SIN_APELLIDOS_CON_CONECTOR: ReadonlySet<string> = new Set();

function aniosExtra(resto: string | undefined): string[] {
  if (resto === undefined || resto.trim() === '') return [];
  const out: string[] = [];
  for (const trozo of resto.split(',')) {
    const m = ANIO_SOLO.exec(trozo);
    if (m === null) break;
    out.push(m[1] as string);
  }
  return out;
}

const apellidoCoincide = (citado: string, ref: string) =>
  citado === ref ||
  (!citado.includes(' ') && ref.split(' ').includes(citado)) ||
  ref.startsWith(`${citado} `);

function coincideAutores(lista: string[], r: Referencia, sufijo: boolean): boolean {
  if (r.n === 0 || lista.length === 0 || lista.length > r.apellidos.length) return false;
  const [p, refP] = [lista[0] as string, r.apellidos[0] as string];
  const ok0 = sufijo ? p.endsWith(` ${refP}`) && !p.slice(0, -(refP.length + 1)).includes(' ') : apellidoCoincide(p, refP);
  return ok0 && lista.slice(1).every((a, i) => apellidoCoincide(a, r.apellidos[i + 1] as string));
}

function analizar(text: string, protegido: Protegido): Analisis {
  const seccion = seccionDeReferencias(text);
  const cuerpo = seccion === null ? text.length : seccion.linea;
  const referencias = leerReferencias(text, seccion);
  const apellidosConConector = new Set<string>();
  const apellidosConConectorPorAnio = new Map<string, Set<string>>();
  const apellidosConParticulaInicial = new Set<string>();
  for (const r of referencias) {
    const ka = `${r.anio}|${r.sufijo}`;
    for (const ap of r.apellidos) {
      if (EMPIEZA_CON_PARTICULA.test(ap)) apellidosConParticulaInicial.add(ap);
      if (/ (?:y|e) /u.test(ap)) {
        apellidosConConector.add(ap);
        let delAnio = apellidosConConectorPorAnio.get(ka);
        if (delAnio === undefined) {
          delAnio = new Set<string>();
          apellidosConConectorPorAnio.set(ka, delAnio);
        }
        delAnio.add(ap);
      }
    }
  }
  const citas: Cita[] = [];
  const definiciones: Definicion[] = [];

  const registrar = (c: {
    offset: number;
    fin: number;
    forma: Cita['forma'];
    autores: string;
    conComa: boolean;
    anios: string[];
    crudo: string;
    nombreDeLaSigla: string | null;
  }) => {
    if (!SOLO_LETRAS.test(c.autores)) return;
    const sinEntrada = /cit[óo]\s+en|citado\s+en|comunicaci[óo]n\s+personal/iu.test(c.crudo);
    for (let idx = 0; idx < c.anios.length; idx++) {
      const { anio, sufijo } = claveDeAnio((c.anios[idx] as string).replace(/\s+/gu, ' '));
      const conConector = apellidosConConectorPorAnio.get(`${anio}|${sufijo}`) ?? SIN_APELLIDOS_CON_CONECTOR;
      const a = leerAutores(c.autores, conConector);
      if (a.autores.length === 0) return;
      let autores = a.autores;
      let completo = a.completo;
      let sigla = a.sigla;
      if (a.definida !== null) {
        if (idx === 0) definiciones.push({ sigla: a.definida, nombre: completo, offset: c.offset });
      } else if (sigla !== null && c.nombreDeLaSigla !== null) {
        if (idx === 0) definiciones.push({ sigla, nombre: c.nombreDeLaSigla, offset: c.offset });
        autores = [c.nombreDeLaSigla];
        completo = c.nombreDeLaSigla;
        sigla = null;
      }
      citas.push({
        offset: c.offset,
        forma: c.forma,
        autores,
        separadores: a.separadores,
        etAl: a.etAl,
        primero: normalizar(completo),
        sigla,
        anio,
        sufijo,
        crudo: c.crudo,
        conComa: idx === 0 ? c.conComa : true,
        conAmpersand: idx === 0 && (a.separadores.includes('&') || /\s&\s/u.test(c.autores)),
        numeroIncierto:
          c.forma === 'narrativa' && !a.etAl && autores.length > 1 && !a.separadores.some((s) => s === 'y' || s === 'e' || s === '&'),
        fin: c.fin,
        sinEntrada,
        exactas: [],
        entradas: [],
      });
    }
  };

  for (const g of text.slice(0, cuerpo).matchAll(/\(([^()\n]*(?:\n[^()\n]+)*)\)/gu)) {
    const inicio = g.index as number;
    if (protegido(inicio)) continue;
    const contenido = g[1] as string;
    const finGrupo = inicio + g[0].length;

    // Narrativa: «Pérez y López (2020)» o «Rojas (2021a, 2021b)». El paréntesis abre con el año.
    const narrativa = new RegExp(`^\\s*(${ANIO})(?:\\s*,(.*))?$`, 'su').exec(contenido);
    if (narrativa !== null) {
      const antes = text.slice(Math.max(0, inicio - 160), inicio);
      const m = AUTORES_AL_FINAL.exec(antes);
      if (m !== null) {
        let capturado = m[0];
        // Si antes del primer apellido hay partículas («Según de la Fuente (2017)»),
        // se incorporan solo cuando la lista declara ese apellido con partículas,
        // para no absorber preposiciones de la prosa («Los datos de Pérez (2020)»).
        if (apellidosConParticulaInicial.size > 0 && m.index > 0) {
          const prev = PARTICULAS_AL_FINAL.exec(antes.slice(0, m.index));
          if (prev !== null) {
            const cadena = prev[1] as string;
            const primero = capturado
              .trim()
              .split(/(?:,|\s+(?:y|e|&)\s+|\s+(?:[*_])?et\s+al\.)/iu)[0]!
              .trim();
            const partes = [...cadena.matchAll(/\S+\s+/gu)];
            for (let k = 0; k < partes.length; k++) {
              const pref = cadena.slice(partes[k]!.index as number);
              const cand = normalizar(`${pref}${primero}`);
              if (
                apellidosConParticulaInicial.has(cand) ||
                [...apellidosConParticulaInicial].some((ap) => ap.startsWith(`${cand} `))
              ) {
                capturado = `${pref}${capturado}`;
                break;
              }
            }
          }
        }
        registrar({
          offset: inicio - capturado.length,
          fin: finGrupo,
          forma: 'narrativa',
          autores: capturado.trim(),
          conComa: true,
          anios: [narrativa[1] as string, ...aniosExtra(narrativa[2])],
          crudo: contenido,
          nombreDeLaSigla: null,
        });
      }
      continue;
    }

    for (const parte of contenido.split(';')) {
      const limpia = parte.trim().replace(PREFIJO, '');
      if (!CONTIENE_ANIO.test(limpia)) continue;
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
        anios: [p.groups?.anio as string, ...aniosExtra(p.groups?.resto)],
        crudo: limpia,
        nombreDeLaSigla: nombre,
      });
    }
  }

  // Índices por año+sufijo y por clave principal para resolver cada cita una sola vez.
  const porAnio = new Map<string, Referencia[]>();
  const porClave = new Map<string, Referencia[]>();
  const agregaClave = (clave: string, r: Referencia) => {
    const lista = porClave.get(clave);
    if (lista === undefined) porClave.set(clave, [r]);
    else if (!lista.includes(r)) lista.push(r);
  };
  for (const r of referencias) {
    const ka = `${r.anio}|${r.sufijo}`;
    const delAnio = porAnio.get(ka);
    if (delAnio === undefined) porAnio.set(ka, [r]);
    else delAnio.push(r);
    agregaClave(`${ka}|${sinArticulo(r.primeroNormal)}`, r);
    agregaClave(`${ka}|${r.primeroNormal}`, r);
    if (r.n > 0 && r.apellidos[0] !== undefined) {
      agregaClave(`${ka}|${r.apellidos[0]}`, r);
      for (const palabra of r.apellidos[0].split(' ')) agregaClave(`${ka}|${palabra}`, r);
    }
  }

  const defPorSigla = new Map<string, string>();
  for (const d of definiciones) {
    if (!defPorSigla.has(d.sigla)) defPorSigla.set(d.sigla, normalizar(d.nombre));
  }

  const buscarExactas = (autoresNorm: string[], completoSinArt: string, ka: string): Referencia[] => {
    const vistos = new Set<Referencia>();
    const ultima = autoresNorm[0]?.includes(' ') ? autoresNorm[0].split(' ').at(-1) : undefined;
    for (const k of [autoresNorm[0], completoSinArt, ultima]) {
      if (k === undefined || k === '') continue;
      for (const r of porClave.get(`${ka}|${k}`) ?? []) vistos.add(r);
    }
    const out: Referencia[] = [];
    for (const r of vistos) {
      if (r.n === 0 ? sinArticulo(r.primeroNormal) === completoSinArt : coincideAutores(autoresNorm, r, false)) {
        out.push(r);
      }
    }
    return out;
  };

  const buscarPorSigla = (sigla: string, ka: string): Referencia[] => {
    const sigNorm = normalizar(sigla);
    const nomDef = defPorSigla.get(sigla);
    const nomSinArt = nomDef === undefined ? '' : sinArticulo(nomDef);
    const vistos = new Set<Referencia>();
    for (const r of porClave.get(`${ka}|${sigNorm}`) ?? []) vistos.add(r);
    if (nomSinArt !== '') {
      for (const r of porClave.get(`${ka}|${nomSinArt}`) ?? []) vistos.add(r);
    }
    return [...vistos].filter(
      (r) => r.primeroNormal === sigNorm || (nomSinArt !== '' && sinArticulo(r.primeroNormal) === nomSinArt),
    );
  };

  for (const c of citas) {
    const ka = `${c.anio}|${c.sufijo}`;
    if (c.sigla !== null) {
      const halladas = buscarPorSigla(c.sigla, ka);
      c.exactas = halladas;
      c.entradas = halladas;
      continue;
    }

    const autoresNorm = c.autores.map(normalizar);
    const primeroSinArt = sinArticulo(c.primero);
    const exactas = buscarExactas(autoresNorm, primeroSinArt, ka);
    c.exactas = exactas;
    if (exactas.length > 0 || c.forma !== 'narrativa') {
      c.entradas = exactas;
      continue;
    }

    const mismoAnio = porAnio.get(ka) ?? [];
    const narr = mismoAnio.filter((r) =>
      r.n === 0 ? primeroSinArt.endsWith(` ${sinArticulo(r.primeroNormal)}`) : coincideAutores(autoresNorm, r, true),
    );
    if (narr.length > 0) {
      if (narr.length === 1) {
        c.entradas = narr;
      } else {
        const max = Math.max(...narr.map((r) => r.primeroNormal.length));
        c.entradas = narr.filter((r) => r.primeroNormal.length === max);
      }
      continue;
    }

    // Solo si el nombre completo no casó con ninguna referencia, se prueba una sigla final («El INA (2024)»).
    if (!c.etAl && c.autores.length === 1) {
      const mSigla = SIGLA_TRAS_PALABRAS.exec(c.autores[0] as string);
      if (mSigla !== null) {
        const sig = mSigla[1] as string;
        const halladas = buscarPorSigla(sig, ka);
        if (halladas.length > 0 || defPorSigla.has(sig) || primeroSinArt === normalizar(sig)) {
          c.sigla = sig;
          c.exactas = halladas;
          c.entradas = halladas;
          continue;
        }
      }
    }

    // Solo si hay prosa en minúscula antes de la cita y el tramo restante une dos autores sin «et al.»
    // («A diferencia de Rojas, Gil y Mejía (2022)»), se descarta el nombre previo a la coma.
    const prefijo = text.slice(Math.max(0, c.offset - 120), c.offset).split(/[.!?\n]/u).at(-1) ?? '';
    if (!c.etAl && /(?<!\p{L})\p{Ll}+/u.test(prefijo)) {
      for (let k = 1; k < autoresNorm.length; k++) {
        if (c.separadores[k - 1] !== ',') continue;
        const cola = c.separadores.slice(k);
        if (cola.length !== 1 || (cola[0] !== 'y' && cola[0] !== 'e' && cola[0] !== '&')) continue;
        const sub = autoresNorm.slice(k);
        const halladas = buscarExactas(sub, sinArticulo(sub.join(' ')), ka);
        if (halladas.length > 0) {
          c.entradas = halladas;
          break;
        }
      }
    }
  }

  return { text, seccion, cuerpo, referencias, citas, definiciones, apellidosConConector };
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

/** El paréntesis de cita o localizador con que cierra un bloque, si lo hay. */
const CITA_FINAL = new RegExp(
  `\\(([^()]*(?:\\d{4}|s\\.\\s?f\\.|${LOCALIZADOR.source})[^()]*)\\)\\s*(\\.?)\\s*$`,
  'iu',
);

// ---------------------------------------------------------------------------
// Las comprobaciones

function etAlEscritura(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const reglas: [RegExp, string][] = [
    [/(?<!\p{L})et\.\s*al(?!\p{L})\.?/giu, 'Se escribe «et al.», sin punto tras «et».'],
    [/(?<!\p{L})et\s+al(?![\p{L}.])/giu, 'Falta el punto de «et al.».'],
  ];
  for (const [re, detalle] of reglas) {
    for (const m of text.matchAll(re)) {
      if (!protegido(m.index as number)) out.push({ offset: m.index as number, detalle });
    }
  }
  const dosConEtAl = new RegExp(`(${APELLIDO})\\s+(y|e|&)\\s+(${APELLIDO})\\s+${ET_AL}`, 'gu');
  for (const m of text.matchAll(dosConEtAl)) {
    const i = m.index as number;
    if (protegido(i)) continue;
    const sep = (m[2] as string).toLowerCase();
    if ((sep === 'y' || sep === 'e') && a.apellidosConConector.has(normalizar(`${m[1]} ${sep} ${m[3]}`))) continue;
    out.push({
      offset: i,
      detalle: '«et al.» sustituye a dos o más autores: con dos autores van los dos apellidos y sin «et al.».',
    });
  }
  return out;
}

function forma(c: Cita): string {
  return c.etAl ? 'et al.' : c.autores.length >= 3 ? 'tres o más apellidos' : c.autores.length === 2 ? 'dos apellidos' : 'un apellido';
}

function esperado(n: number): string {
  return n >= 3 ? 'et al.' : n === 2 ? 'dos apellidos' : 'un apellido';
}

function citasNumeroDeAutores(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  for (const c of a.citas) {
    if (c.sinEntrada || c.sigla !== null || c.numeroIncierto) continue;
    const con = c.exactas;
    // Dos obras que se abrevian igual se citan con más apellidos (R59), y esa
    // forma es correcta aunque no sea la más corta: no es de esta comprobación.
    if (con.length !== 1 || con[0]!.n === 0) continue;
    const ref = con[0]!;
    const debe = esperado(ref.n);
    if (c.etAl) {
      if (ref.n >= 3) {
        const restantes = ref.n - c.autores.length;
        if (restantes < 2) {
          const cola = restantes === 0 ? 'no queda ninguno por abreviar' : 'solo queda uno por abreviar';
          out.push({
            offset: c.offset,
            detalle: `«et al.» sustituye al menos a dos autores: esta obra tiene ${ref.n} y la cita nombra ${c.autores.length}, así que ${cola}.`,
          });
        }
        continue;
      }
    }
    if (forma(c) === debe) continue;
    out.push({
      offset: c.offset,
      detalle: `La lista de referencias da ${ref.n} ${ref.n === 1 ? 'autor' : 'autores'} para esta obra y la cita usa ${forma(c)}; corresponde ${debe}.`,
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
    if (m === null) continue;
    if (m[2] === '.') {
      out.push({ offset: b.fin, detalle: 'El punto final va antes del paréntesis de la cita, y después de él no se pone ninguno.' });
    } else {
      const antes = b.contenido.slice(0, m.index).trimEnd();
      if (antes !== '' && !/[.!?…]$/u.test(antes)) {
        out.push({
          offset: Math.max(b.offset, b.fin - m[0].length),
          detalle: 'Falta el punto final antes del paréntesis de la cita.',
        });
      }
    }
  }
  return out;
}

function doiFormato(text: string, protegido: Protegido): Hallazgo[] {
  const out: Hallazgo[] = [];
  const codigos = zonasDeCodigo(text);
  const enCodigo = (i: number) => codigos.some(([a, b]) => i >= a && i < b);
  const empuja = (re: RegExp, detalle: string) => {
    for (const m of text.matchAll(re)) {
      const i = m.index as number;
      if (!enCodigo(i)) out.push({ offset: i, detalle });
    }
  };
  empuja(/(?<![\p{L}\d])doi:\s*(?=https?:\/\/|10\.\d)/giu, 'El DOI se escribe como enlace, https://doi.org/..., sin el prefijo «doi:».');
  empuja(/https?:\/\/dx\.doi\.org\//giu, 'El DOI usa https://doi.org/, no dx.doi.org.');
  empuja(/http:\/\/doi\.org\//giu, 'El DOI usa https://doi.org/, no http.');
  empuja(
    /https:\/\/doi\.org\/(?!10\.\d{4,9}\/[^\s"<>)]+)[^\s"<>)]*/giu,
    'Un DOI empieza con «10.» seguido de la barra y el sufijo: https://doi.org/10.xxxx/yyyy.',
  );
  // Un DOI suelto, sin el enlace ni el prefijo. Precedido de «/» es parte de un enlace.
  for (const m of text.matchAll(/(?<![\w/.])10\.\d{4,9}\/[^\s"<>)]+/gu)) {
    const i = m.index as number;
    if (enCodigo(i)) continue;
    if (!/doi:\s*$/iu.test(text.slice(Math.max(0, i - 8), i))) {
      out.push({ offset: i, detalle: 'El DOI se escribe como enlace: https://doi.org/10....' });
    }
  }
  // El punto final solo se mira en la lista, donde el enlace cierra la entrada.
  for (const r of de(text, protegido).referencias) {
    if (/https?:\/\/\S*[^\s.]\.\s*$/u.test(r.texto)) {
      const pos = r.offset + r.texto.length - 1;
      if (!enCodigo(pos)) out.push({ offset: pos, detalle: 'Tras el DOI o la URL no va punto final.' });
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
  const out: Hallazgo[] = [];
  for (const m of text.matchAll(new RegExp(`${APELLIDO}\\s+(?:y\\s+otros|et\\s+ál\\.)(?=\\s*(?:\\(|,\\s*\\d{4}))`, 'gu'))) {
    if (!protegido(m.index as number)) out.push({ offset: m.index as number, detalle: 'El perfil escribe «et al.», no «y otros» ni «et ál.».' });
  }
  const usos = [...text.matchAll(/(?<!\p{L})et\s+al\./giu)].filter((m) => !protegido(m.index as number));
  const enNegrita = (i: number, largo: number) =>
    (text[i - 1] === '*' && text[i - 2] === '*' && text[i + largo] === '*' && text[i + largo + 1] === '*') ||
    (text[i - 1] === '_' && text[i - 2] === '_' && text[i + largo] === '_' && text[i + largo + 1] === '_');
  const cursiva = (i: number, largo: number) =>
    (text[i - 1] === '*' && text[i - 2] !== '*' && text[i + largo] === '*' && text[i + largo + 1] !== '*') ||
    (text[i - 1] === '_' && text[i - 2] !== '_' && text[i + largo] === '_' && text[i + largo + 1] !== '_');
  const enCursiva: RegExpMatchArray[] = [];
  const enRedonda: RegExpMatchArray[] = [];
  for (const m of usos) {
    const i = m.index as number;
    if (enNegrita(i, m[0].length)) {
      out.push({ offset: i, detalle: '«et al.» va en cursiva (*et al.*), no en negrita.' });
    } else if (cursiva(i, m[0].length)) {
      enCursiva.push(m);
    } else {
      enRedonda.push(m);
    }
  }
  const hayCursiva =
    enCursiva.length > 0 ||
    [...text.matchAll(/(?<![*\w])\*[^*\s][^*\n]*\*(?!\*)|(?<![_\w])_[^_\s][^_\n]*_(?!_)/gu)].some(
      (m) => !protegido(m.index as number),
    );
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
  const citadas = new Set<Referencia>();
  for (const c of citables) {
    if (c.entradas.length === 0) {
      const nombre = c.sigla ?? c.autores[0];
      out.push({
        offset: c.offset,
        detalle: `La cita de ${nombre} (${mostrarAnio(c.anio, c.sufijo)}) no tiene entrada en la lista de referencias.`,
      });
    } else {
      for (const r of c.entradas) citadas.add(r);
    }
  }
  for (const r of a.referencias) {
    if (r.anio === '') continue;
    if (!citadas.has(r)) {
      out.push({
        offset: r.offset,
        detalle: `La entrada de ${r.primero} (${mostrarAnio(r.anio, r.sufijo)}) no se cita en el texto.`,
      });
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

/** Devuelve el tramo hasta el primer fin de oración fuera de paréntesis completos. */
function hastaFinDeOracion(s: string): string {
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '(') {
      const cierre = s.indexOf(')', i + 1);
      if (cierre !== -1) {
        const dentro = s.slice(i + 1, cierre);
        if (!dentro.includes('(') && !dentro.includes('\n')) {
          i = cierre + 1;
          continue;
        }
      }
    }
    if (c === '.' || c === '!' || c === '?' || c === '\n') return s.slice(0, i);
    i++;
  }
  return s;
}

function localizadorAusente(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const out: Hallazgo[] = [];
  const detalle = 'Una cita textual lleva localizador: «p.», «pp.», «párr.», sección o marca de tiempo.';
  const bloquesDeCita = bloques(text);
  const narrativas = a.citas.filter((c) => c.forma === 'narrativa');
  for (const p of paresDeComillas(text, a.cuerpo, protegido)) {
    if (bloquesDeCita.some((b) => p.abre >= b.offset && p.abre <= b.fin)) continue;
    const resto = /^\s*\(([^()]*)\)/u.exec(text.slice(p.cierra + 1, p.cierra + 200));
    if (resto !== null) {
      const dentro = resto[1] as string;
      if (/\d{4}|s\.\s?f\./u.test(dentro)) {
        if (!LOCALIZADOR.test(dentro)) out.push({ offset: p.abre, detalle });
        continue;
      }
      if (LOCALIZADOR.test(dentro)) continue;
    }
    // Cita textual introducida por una cita narrativa en la misma oración sin localizador.
    let previa: Cita | undefined;
    for (const c of narrativas) {
      if (c.fin <= p.abre) previa = c;
      else break;
    }
    if (previa === undefined) continue;
    const entre = text.slice(previa.fin, p.abre);
    if (hastaFinDeOracion(entre).length < entre.length) continue;
    if (LOCALIZADOR.test(previa.crudo)) continue;
    const cola = text.slice(p.cierra + 1, Math.min(a.cuerpo, p.cierra + 200));
    const despues = hastaFinDeOracion(cola);
    const tieneLocDespues = [...despues.matchAll(/\(([^()]*)\)/gu)].some((m) => LOCALIZADOR.test(m[1] as string));
    if (!tieneLocDespues) out.push({ offset: p.abre, detalle });
  }
  for (const b of bloquesDeCita) {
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
    const k = `${r.primeroNormal}|${r.anio}${r.sufijo}`;
    grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  for (const c of a.citas) {
    if (!c.etAl || c.sigla !== null || c.autores.length !== 1) continue;
    const grupo = grupos.get(`${normalizar(c.autores[0] ?? '')}|${c.anio}${c.sufijo}`) ?? [];
    const distintas = new Set(grupo.map((r) => normalizar(r.autores)));
    if (grupo.length >= 2 && distintas.size >= 2) {
      out.push({
        offset: c.offset,
        detalle: `Dos obras de la lista se abrevian igual, «${c.autores[0]} et al., ${mostrarAnio(c.anio, c.sufijo)}»: se añaden apellidos hasta distinguirlas.`,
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
  const conComa = [...cuerpo.matchAll(/(?<![\d.,])\d+,\d+(?!\d|,|\.\d)/gu)].some((m) => !protegido(m.index as number));
  for (const m of cuerpo.matchAll(/(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d+)\.\d+(?!\d|\.\d)/gu)) {
    const i = m.index as number;
    if (protegido(i)) continue;
    const [entero, frac] = m[0].split('.') as [string, string];
    // Tres cifras tras punto con parte entera no nula y sin coma de millar es separador de millares («1.200»).
    if (!entero.includes(',') && frac.length === 3 && entero.length <= 3 && !/^0+$/u.test(entero)) continue;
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

const INICIO_LISTA = String.raw`^[ \t]*(?:[-*+][ \t]+|\d+\.[ \t]+)?`;
const APELLIDO_DE_REF = String.raw`(?:${PARTICULA}\s+)*${APELLIDO}(?:\s+(?:(?:${PARTICULA}|y|e)\s+)*${APELLIDO})*`;
const INICIO_AUTOR_REF = new RegExp(`${INICIO_LISTA}${APELLIDO_DE_REF},[ \\t]*\\p{Lu}\\.`, 'u');
const FECHA_REF_PUNTO = new RegExp(`\\(\\s*${ANIO}(?:\\s*,[^)]*)?\\)\\.`, 'u');
const INICIO_CORP_REF = new RegExp(
  `${INICIO_LISTA}${APELLIDO}(?:(?:,[ \\t]+|[ \\t]+(?:(?:de|del|la|las|los|el|en|y|e|para|por)[ \\t]+)*)${APELLIDO})*\\.[ \\t]*${FECHA_REF_PUNTO.source}`,
  'u',
);
const CURSIVA_MD =
  /(?<!\*)\*([^*\s](?:(?:[^*\r\n]|\r?\n(?![ \t]*\r?\n))*[^*\s])?)\*(?!\*)|(?<![_\w])_([^_\s](?:(?:[^_\r\n]|\r?\n(?![ \t]*\r?\n))*[^_\s])?)_(?![_\w])/gu;
const NEGRITA_GUION_BAJO = /(?<![\p{L}\d_])__[^\s_](?:[^_\r\n]*[^\s_])?__(?![\p{L}\d_])/gu;

function tramosEnNegrita(linea: string, lineaInicio: number): [number, number][] {
  const rangos: [number, number][] = [];
  let abierto = -1;
  for (let i = 0; i < linea.length - 1; i++) {
    if (linea[i] === '*' && linea[i + 1] === '*') {
      if (abierto === -1) abierto = i;
      else {
        rangos.push([lineaInicio + abierto, lineaInicio + i + 2]);
        abierto = -1;
      }
      i++;
    }
  }
  for (const m of linea.matchAll(NEGRITA_GUION_BAJO)) {
    rangos.push([lineaInicio + (m.index as number), lineaInicio + (m.index as number) + m[0].length]);
  }
  return rangos;
}

function tramoExentoDeLinea(linea: string, lineaInicio: number): [number, number] {
  const fin = lineaInicio + linea.length;
  if (/^[ \t]{0,3}#{1,6}[ \t]+/u.test(linea)) return [lineaInicio, fin];
  const autor = INICIO_AUTOR_REF.exec(linea);
  if (autor !== null) {
    const fecha = FECHA_REF_PUNTO.exec(linea.slice(autor[0].length));
    return fecha === null ? [-1, -1] : [lineaInicio + autor[0].length + fecha.index + fecha[0].length, fin];
  }
  const corp = INICIO_CORP_REF.exec(linea);
  return corp === null ? [-1, -1] : [lineaInicio + corp[0].length, fin];
}

function esTituloEnCuerpo(
  texto: string,
  inicio: number,
  fin: number,
  contenido: string,
  titulosDeRefs: ReadonlySet<string>,
): boolean {
  const norm = normalizar(contenido);
  if (norm !== '' && titulosDeRefs.has(norm)) return true;
  if (!/^\p{Lu}/u.test(contenido)) return false;
  const antes = texto.slice(Math.max(0, inicio - 40), inicio).trimEnd();
  const alInicioDeOracion = antes === '' || /[.!?:\n]$/u.test(antes);
  if (!alInicioDeOracion) return true;
  return /^\s*\([^()\n]*(?:\d{4}|s\.\s?f\.)/u.test(texto.slice(fin, fin + 60));
}

function cursivaEnProsa(text: string, protegido: Protegido): Hallazgo[] {
  const a = de(text, protegido);
  const titulosDeRefs = new Set<string>();
  if (a.seccion !== null) {
    for (const m of text.slice(a.seccion.desde, a.seccion.hasta).matchAll(CURSIVA_MD)) {
      const n = normalizar((m[1] ?? m[2] ?? '').trim());
      if (n !== '') titulosDeRefs.add(n);
    }
  }
  const out: Hallazgo[] = [];
  let lineaInicio = 0;
  let lineaFin = -1;
  let exentoDesde = -1;
  let exentoHasta = -1;
  let negritasLinea: [number, number][] = [];
  for (const m of text.matchAll(CURSIVA_MD)) {
    const inicio = m.index as number;
    if (a.seccion !== null && inicio >= a.seccion.linea && inicio < a.seccion.hasta) continue;
    if (protegido(inicio)) continue;
    const contenido = (m[1] ?? m[2] ?? '').trim();
    if (/^et\.?\s+al\.?$/iu.test(contenido)) continue;
    if (inicio > lineaFin) {
      lineaInicio = text.lastIndexOf('\n', inicio) + 1;
      const salto = text.indexOf('\n', inicio);
      lineaFin = salto === -1 ? text.length : salto;
      const linea = text.slice(lineaInicio, lineaFin);
      [exentoDesde, exentoHasta] = tramoExentoDeLinea(linea, lineaInicio);
      negritasLinea = tramosEnNegrita(linea, lineaInicio);
    }
    if (inicio >= exentoDesde && inicio < exentoHasta) continue;
    const fin = inicio + m[0].length;
    // Una cursiva anidada dentro de negrita ya bloquea como `markdown-en-entrega`;
    // avisar además aquí duplicaría el hallazgo sobre el mismo tramo.
    if (negritasLinea.some(([desde, hasta]) => inicio >= desde && fin <= hasta)) continue;
    if (esTituloEnCuerpo(text, inicio, fin, contenido, titulosDeRefs)) continue;
    out.push({
      offset: inicio,
      detalle: `«${contenido.replace(/\s+/gu, ' ')}» va en cursiva en la prosa y no parece un título ni «et al.».`,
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
    case 'cursiva-en-prosa':
      return cursivaEnProsa(text, protegido);
  }
}
