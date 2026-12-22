// Lectura de documentos `.docx`, sin dependencias.
//
// Un docx es un zip con archivos XML adentro. El zip se abre leyendo su
// directorio central y descomprimiendo cada entrada con el `zlib` de Node, que
// trae deflate. El XML se recorre etiqueta por etiqueta, con una pila, porque
// lo que importa es dónde está cada texto: un párrafo del cuerpo, una celda de
// tabla o un cuadro de texto dentro de un dibujo.
//
// Esa distinción es la razón de que esto no sea una expresión regular sobre
// `<w:t>`. En un documento real, un diagrama puede estar hecho de tablas, y
// Word guarda cada cuadro de texto dos veces, en la versión moderna y en la de
// respaldo. Juntar todos los `<w:t>` metería el diagrama en el texto, y lo que
// estuviera en un cuadro, repetido.
//
// Este módulo sirve a dos consumidores: la prueba final con agentes
// (`parrafosDelDocx`, que solo necesita el texto plano y los títulos) y el
// perfil de APA (`analizarDocx`, que además lee márgenes, estilos, interlineado,
// sangría, alineación, fuente, encabezados, tablas y figuras). Un hecho vive
// una sola vez.

import { inflateRawSync } from 'node:zlib';
import { countWords } from './text.ts';

export type EntradaZip = {
  nombre: string;
  /** 0 es guardada sin comprimir y 8 es deflate. Son los dos que trae un docx. */
  metodo: number;
  comprimido: number;
  tamano: number;
  desplazamiento: number;
};

const FIRMA_CIERRE = 0x06054b50;
const FIRMA_CENTRAL = 0x02014b50;
const FIRMA_LOCAL = 0x04034b50;
const LARGO_CIERRE = 22;

const vista = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Las entradas del zip, leídas del directorio central. */
export function entradasDelZip(bytes: Uint8Array): EntradaZip[] {
  const v = vista(bytes);
  // El cierre va al final, seguido de un comentario de hasta 65.535 bytes.
  const minimo = Math.max(0, bytes.length - LARGO_CIERRE - 0xffff);
  let cierre = -1;
  for (let i = bytes.length - LARGO_CIERRE; i >= minimo; i--) {
    if (v.getUint32(i, true) === FIRMA_CIERRE) {
      cierre = i;
      break;
    }
  }
  if (cierre < 0) throw new Error('no es un zip: no tiene el cierre del directorio central');
  const total = v.getUint16(cierre + 10, true);
  let pos = v.getUint32(cierre + 16, true);
  if (total === 0xffff || pos === 0xffffffff) throw new Error('es un zip64, y este lector no los abre');

  const out: EntradaZip[] = [];
  for (let n = 0; n < total; n++) {
    if (pos + 46 > bytes.length || v.getUint32(pos, true) !== FIRMA_CENTRAL) {
      throw new Error(`zip dañado: la entrada ${n + 1} del directorio central no está donde dice`);
    }
    const largoNombre = v.getUint16(pos + 28, true);
    const largoExtra = v.getUint16(pos + 30, true);
    const largoComentario = v.getUint16(pos + 32, true);
    out.push({
      nombre: new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + largoNombre)),
      metodo: v.getUint16(pos + 10, true),
      comprimido: v.getUint32(pos + 20, true),
      tamano: v.getUint32(pos + 24, true),
      desplazamiento: v.getUint32(pos + 42, true),
    });
    pos += 46 + largoNombre + largoExtra + largoComentario;
  }
  return out;
}

/** Los bytes de una entrada, descomprimidos. */
export function extraerDelZip(bytes: Uint8Array, nombre: string): Uint8Array {
  const entrada = entradasDelZip(bytes).find((e) => e.nombre === nombre);
  if (entrada === undefined) throw new Error(`el zip no tiene la entrada ${nombre}`);
  const v = vista(bytes);
  const local = entrada.desplazamiento;
  if (v.getUint32(local, true) !== FIRMA_LOCAL) throw new Error(`zip dañado: la cabecera de ${nombre} no está`);
  // El nombre y el campo extra de la cabecera local pueden medir distinto que
  // los del directorio central, así que se leen de acá.
  const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
  const datos = bytes.subarray(inicio, inicio + entrada.comprimido);
  if (entrada.metodo === 0) return Uint8Array.from(datos);
  if (entrada.metodo === 8) return new Uint8Array(inflateRawSync(datos));
  throw new Error(`${nombre} usa el método de compresión ${entrada.metodo}, que este lector no abre`);
}

function extraerDelZipOpcional(bytes: Uint8Array, nombre: string): Uint8Array | null {
  const existe = entradasDelZip(bytes).some((e) => e.nombre === nombre);
  return existe ? extraerDelZip(bytes, nombre) : null;
}

export type Parrafo = {
  texto: string;
  /** 0 es un párrafo del cuerpo; 1, 2 y siguientes, un título de ese nivel. */
  nivel: number;
  estilo: string | null;
  /** Viene de una celda de tabla. En el documento de la prueba, eso es el diagrama. */
  enTabla: boolean;
};

/**
 * Cuántas palabras puede tener un rótulo en negrita para contar como título.
 *
 * El «Resumen» del documento real no tiene estilo de título: es un párrafo
 * normal, entero en negrita. Sin esta regla no se lo podía encontrar como
 * título, y elegirlo solo por el texto lo confundiría con cualquier párrafo que
 * dijera esa palabra. Ocho alcanza para un título de apartado y deja fuera el
 * título del documento, que también va en negrita y pasa de quince.
 */
export const PALABRAS_DE_ROTULO = 8;

/** Lo que guarda un dibujo: su texto no es del cuerpo, y Word lo guarda dos veces. */
const DIBUJO = new Set(['w:drawing', 'w:pict', 'w:object', 'mc:AlternateContent', 'w:txbxContent', 'v:textbox']);

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

export function desescaparXml(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/giu, (todo, hex?: string, dec?: string, nombre?: string) => {
    if (hex !== undefined) return String.fromCodePoint(Number.parseInt(hex, 16));
    if (dec !== undefined) return String.fromCodePoint(Number.parseInt(dec, 10));
    return ENTIDADES[nombre ?? ''] ?? todo;
  });
}

const atributo = (atributos: string, nombre: string): string | null => {
  const m = new RegExp(`\\s${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'u').exec(atributos);
  return m ? (m[1] ?? m[2] ?? '') : null;
};

const numeroAtributo = (atributos: string, nombre: string): number | undefined => {
  const v = atributo(atributos, nombre);
  if (v === null || v.trim() === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const boolAtributo = (atributos: string): boolean => !['0', 'false', 'off'].includes(atributo(atributos, 'w:val') ?? '');

/** El nivel que declara un estilo por su identificador o nombre: `Heading2`, `heading 2`, `Ttulo11`, `Título1`. */
function nivelDeEstilo(estilo: string | null): number | null {
  const m = /^(?:heading|t[ií]?tulo)\s*(\d)/iu.exec(estilo ?? '');
  return m ? Number(m[1]) : null;
}

type Trozo = { texto: string; negrita: boolean };

type EnCurso = {
  trozos: Trozo[];
  estilo: string | null;
  esquema: number | null;
  enTabla: boolean;
};

function cerrar(p: EnCurso): Parrafo | null {
  const texto = p.trozos.map((t) => t.texto).join('').trim();
  if (texto === '') return null;
  let nivel = nivelDeEstilo(p.estilo);
  if (nivel === null && p.esquema !== null && p.esquema < 9) nivel = p.esquema + 1;
  if (nivel === null) {
    const conTexto = p.trozos.filter((t) => t.texto.trim() !== '');
    const rotulo =
      conTexto.every((t) => t.negrita) && countWords(texto) <= PALABRAS_DE_ROTULO && !/[.:;,]$/u.test(texto);
    nivel = rotulo ? 1 : 0;
  }
  return { texto, nivel, estilo: p.estilo, enTabla: p.enTabla };
}

/**
 * Los párrafos del cuerpo, en orden.
 *
 * Un párrafo es un `<w:p>` que no está dentro de otro ni dentro de un dibujo.
 * Los de una tabla salen marcados con `enTabla`, para que quien los use decida;
 * los de un cuadro de texto no salen. Los vacíos tampoco.
 */
export function parrafosDelXml(xml: string): Parrafo[] {
  const desde = xml.indexOf('<w:body');
  const cuerpo = desde >= 0 ? xml.slice(desde) : xml;
  const out: Parrafo[] = [];
  const pila: string[] = [];
  let actual: EnCurso | null = null;
  let profundidadDelParrafo = -1;
  let dibujos = 0;
  let negrita = false;
  let enTexto = false;

  const re = /<(\/?)([^\s/>!?]+)([^>]*?)(\/?)>|([^<]+)/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cuerpo)) !== null) {
    const [, cierra, nombre, atributos = '', solo, texto] = m;
    if (texto !== undefined) {
      if (enTexto && actual !== null && dibujos === 0) actual.trozos.push({ texto: desescaparXml(texto), negrita });
      continue;
    }
    if (nombre === undefined) continue;

    if (cierra === '/') {
      const i = pila.lastIndexOf(nombre);
      if (i < 0) continue;
      for (const quitado of pila.splice(i)) if (DIBUJO.has(quitado)) dibujos--;
      if (nombre === 'w:t') enTexto = false;
      if (nombre === 'w:p' && actual !== null && pila.length === profundidadDelParrafo) {
        const p = cerrar(actual);
        if (p !== null) out.push(p);
        actual = null;
      }
      continue;
    }

    const dentroDeUnRun = pila.at(-1) === 'w:r';
    if (actual !== null && dibujos === 0) {
      if (nombre === 'w:pStyle' && pila.includes('w:pPr')) actual.estilo = atributo(atributos, 'w:val');
      if (nombre === 'w:outlineLvl' && pila.includes('w:pPr')) actual.esquema = Number(atributo(atributos, 'w:val'));
      if (nombre === 'w:b' && pila.at(-1) === 'w:rPr' && pila.at(-2) === 'w:r') {
        negrita = boolAtributo(atributos);
      }
      if (dentroDeUnRun && nombre === 'w:tab') actual.trozos.push({ texto: ' ', negrita });
      if (dentroDeUnRun && nombre === 'w:noBreakHyphen') actual.trozos.push({ texto: '-', negrita });
      if (dentroDeUnRun && (nombre === 'w:br' || nombre === 'w:cr')) {
        // Un salto de página o de columna no separa nada dentro del párrafo.
        const tipo = atributo(atributos, 'w:type');
        if (tipo === null || tipo === 'textWrapping') actual.trozos.push({ texto: '\n', negrita });
      }
    }
    if (solo === '/') continue;

    if (nombre === 'w:p' && actual === null && dibujos === 0 && !pila.includes('w:p')) {
      actual = { trozos: [], estilo: null, esquema: null, enTabla: pila.includes('w:tbl') };
      profundidadDelParrafo = pila.length;
    }
    if (nombre === 'w:r') negrita = false;
    if (nombre === 'w:t') enTexto = true;
    if (DIBUJO.has(nombre)) dibujos++;
    pila.push(nombre);
  }
  return out;
}

/** Los párrafos de un docx: abre el zip y recorre `word/document.xml`. */
export function parrafosDelDocx(bytes: Uint8Array): Parrafo[] {
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(extraerDelZip(bytes, 'word/document.xml'));
  return parrafosDelXml(xml);
}

// ---------------------------------------------------------------------------
// Análisis de estructura y estilos de `.docx` para el perfil APA (D15)

export type MargenesDocx = {
  /** Márgenes en twips (1 pulgada = 2,54 cm = 1440 twips). */
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
};

export type InterlineadoDocx = {
  line: number;
  lineRule: string;
};

export type SangriaDocx = {
  left?: number;
  firstLine?: number;
  hanging?: number;
};

export type ParrafoDocx = {
  /** Número de párrafo base 1 entre los párrafos no vacíos fuera de tablas. */
  numero: number;
  texto: string;
  /** Texto con cursiva marcada como `*...*`, salvo si el párrafo entero es título de tabla/figura. */
  textoConCursiva: string;
  estilo: string | null;
  nombreEstilo: string | null;
  /** Nivel de encabezado explícito (de estilo Heading/Título o outlineLvl), o null si no es encabezado. */
  nivelExplicito: number | null;
  /** Si el párrafo o su estilo declara numeración automática (`<w:numPr>`). */
  numerado: boolean;
  interlineado: InterlineadoDocx | null;
  sangria: SangriaDocx;
  alineacion: string | null;
  fuente: string | null;
  tamanoPt: number | null;
  esBloqueCita: boolean;
  todoEnCursiva: boolean;
};

export type ObjetoDocx = {
  /** Número de párrafo del objeto o del párrafo inmediatamente anterior (base 1). */
  parrafo: number;
  /** Hasta dos párrafos no vacíos anteriores al objeto, en orden. */
  previos: string[];
  /** Texto dentro del mismo párrafo del dibujo, si lo hay. */
  textoMismoParrafo?: string;
};

export type DocumentoDocx = {
  formato: 'docx';
  margenes: MargenesDocx[];
  parrafos: ParrafoDocx[];
  tablas: ObjetoDocx[];
  figuras: ObjetoDocx[];
  /** Prosa extraída lista para pasar por `check()`, con párrafos separados por línea en blanco. */
  prosa: string;
  /** Mapa de número de línea base 1 en `prosa` a número de párrafo base 1 del `.docx`. */
  lineaAParrafo: number[];
};

type PropsEstilo = {
  interlineado?: InterlineadoDocx;
  sangria?: SangriaDocx;
  alineacion?: string;
  outlineLvl?: number;
  numerado?: boolean;
  fuente?: string;
  tamanoPt?: number;
  cursiva?: boolean;
};

type EstiloDeclarado = PropsEstilo & {
  id: string;
  nombre: string | null;
  basedOn: string | null;
  esDefecto: boolean;
};

type MapaEstilos = {
  defaults: PropsEstilo;
  defectoParrafo: string | null;
  porId: Map<string, EstiloDeclarado>;
};

function mezclarSangria(base: SangriaDocx | undefined, encima: SangriaDocx | undefined): SangriaDocx {
  if (base === undefined && encima === undefined) return {};
  if (encima === undefined) return { ...base };
  const res: SangriaDocx = { ...base };
  if (encima.left !== undefined) res.left = encima.left;
  if (encima.firstLine !== undefined) {
    res.firstLine = encima.firstLine;
    if (encima.hanging === undefined) delete res.hanging;
  }
  if (encima.hanging !== undefined) {
    res.hanging = encima.hanging;
    if (encima.firstLine === undefined) delete res.firstLine;
  }
  return res;
}

function mezclarProps(base: PropsEstilo, encima: PropsEstilo): PropsEstilo {
  return {
    interlineado: encima.interlineado ?? base.interlineado,
    sangria: mezclarSangria(base.sangria, encima.sangria),
    alineacion: encima.alineacion ?? base.alineacion,
    outlineLvl: encima.outlineLvl ?? base.outlineLvl,
    numerado: encima.numerado ?? base.numerado,
    fuente: encima.fuente ?? base.fuente,
    tamanoPt: encima.tamanoPt ?? base.tamanoPt,
    cursiva: encima.cursiva ?? base.cursiva,
  };
}

function leerPropsDeXml(fragmento: string): PropsEstilo {
  const out: PropsEstilo = {};
  const sp = /<w:spacing\b([^>]*?)\/?>/u.exec(fragmento);
  if (sp) {
    const line = numeroAtributo(sp[1] ?? '', 'w:line');
    if (line !== undefined) {
      out.interlineado = { line, lineRule: atributo(sp[1] ?? '', 'w:lineRule') ?? 'auto' };
    }
  }
  const ind = /<w:ind\b([^>]*?)\/?>/u.exec(fragmento);
  if (ind) {
    const s: SangriaDocx = {};
    const left = numeroAtributo(ind[1] ?? '', 'w:left') ?? numeroAtributo(ind[1] ?? '', 'w:start');
    const firstLine = numeroAtributo(ind[1] ?? '', 'w:firstLine');
    const hanging = numeroAtributo(ind[1] ?? '', 'w:hanging');
    if (left !== undefined) s.left = left;
    if (firstLine !== undefined) s.firstLine = firstLine;
    if (hanging !== undefined) s.hanging = hanging;
    if (Object.keys(s).length > 0) out.sangria = s;
  }
  const jc = /<w:jc\b([^>]*?)\/?>/u.exec(fragmento);
  if (jc) {
    const v = atributo(jc[1] ?? '', 'w:val');
    if (v) out.alineacion = v;
  }
  const ol = /<w:outlineLvl\b([^>]*?)\/?>/u.exec(fragmento);
  if (ol) {
    const n = numeroAtributo(ol[1] ?? '', 'w:val');
    if (n !== undefined) out.outlineLvl = n;
  }
  if (/<w:numPr\b/u.test(fragmento)) {
    const numId = /<w:numId\b([^>]*?)\/?>/u.exec(fragmento);
    const id = numId ? numeroAtributo(numId[1] ?? '', 'w:val') : undefined;
    if (id === undefined || id > 0) out.numerado = true;
  }
  const rf = /<w:rFonts\b([^>]*?)\/?>/u.exec(fragmento);
  if (rf) {
    const f =
      atributo(rf[1] ?? '', 'w:ascii') ??
      atributo(rf[1] ?? '', 'w:hAnsi') ??
      atributo(rf[1] ?? '', 'w:cs') ??
      atributo(rf[1] ?? '', 'w:eastAsia');
    if (f) out.fuente = f;
  }
  const sz = /<w:sz\b([^>]*?)\/?>/u.exec(fragmento);
  if (sz) {
    const halfPts = numeroAtributo(sz[1] ?? '', 'w:val');
    if (halfPts !== undefined && halfPts > 0) out.tamanoPt = halfPts / 2;
  }
  const it = /<w:i\b([^>]*?)\/?>/u.exec(fragmento);
  if (it) out.cursiva = boolAtributo(it[1] ?? '');
  return out;
}

function leerEstilosXml(xml: string | null): MapaEstilos {
  const mapa: MapaEstilos = { defaults: {}, defectoParrafo: null, porId: new Map() };
  if (xml === null) return mapa;

  const docDef = /<w:docDefaults\b[^>]*>([\s\S]*?)<\/w:docDefaults>/u.exec(xml);
  if (docDef) mapa.defaults = leerPropsDeXml(docDef[1] ?? '');

  const reEstilo = /<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/gu;
  let m: RegExpExecArray | null;
  while ((m = reEstilo.exec(xml)) !== null) {
    const attrs = m[1] ?? '';
    const cuerpo = m[2] ?? '';
    const tipo = atributo(attrs, 'w:type');
    const id = atributo(attrs, 'w:styleId');
    if (tipo !== 'paragraph' || !id) continue;
    const esDefecto = ['1', 'true', 'on'].includes(atributo(attrs, 'w:default') ?? '');
    const nombre = /<w:name\b([^>]*?)\/?>/u.exec(cuerpo);
    const basedOn = /<w:basedOn\b([^>]*?)\/?>/u.exec(cuerpo);
    const props = leerPropsDeXml(cuerpo);
    mapa.porId.set(id, {
      ...props,
      id,
      nombre: nombre ? atributo(nombre[1] ?? '', 'w:val') : null,
      basedOn: basedOn ? atributo(basedOn[1] ?? '', 'w:val') : null,
      esDefecto,
    });
    if (esDefecto) mapa.defectoParrafo = id;
  }
  return mapa;
}

function resolverEstilo(mapa: MapaEstilos, styleId: string | null): { props: PropsEstilo; nombre: string | null } {
  const objetivo = styleId ?? mapa.defectoParrafo;
  if (objetivo === null) return { props: { ...mapa.defaults }, nombre: null };
  const cadena: EstiloDeclarado[] = [];
  const vistos = new Set<string>();
  let actualId: string | null = objetivo;
  while (actualId !== null && !vistos.has(actualId)) {
    vistos.add(actualId);
    const est = mapa.porId.get(actualId);
    if (est === undefined) break;
    cadena.push(est);
    actualId = est.basedOn;
  }
  let acc: PropsEstilo = { ...mapa.defaults };
  for (let i = cadena.length - 1; i >= 0; i--) {
    acc = mezclarProps(acc, cadena[i]!);
  }
  return { props: acc, nombre: cadena[0]?.nombre ?? null };
}

function extraerMargenes(documentXml: string): MargenesDocx[] {
  const out: MargenesDocx[] = [];
  const re = /<w:pgMar\b([^>]*?)\/?>/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(documentXml)) !== null) {
    const attrs = m[1] ?? '';
    out.push({
      top: numeroAtributo(attrs, 'w:top'),
      bottom: numeroAtributo(attrs, 'w:bottom'),
      left: numeroAtributo(attrs, 'w:left'),
      right: numeroAtributo(attrs, 'w:right'),
    });
  }
  return out;
}

type TrozoRico = { texto: string; cursiva: boolean; fuente?: string; tamanoPt?: number };

function formatearConCursiva(trozos: readonly TrozoRico[]): string {
  // Se unen corridas contiguas con el mismo estado de cursiva para que `*et al.*`
  // dividido en dos `<w:r>` no salga como `*et* *al.*`.
  const grupos: { texto: string; cursiva: boolean }[] = [];
  for (const t of trozos) {
    if (t.texto === '') continue;
    const prev = grupos.at(-1);
    if (prev && prev.cursiva === t.cursiva) prev.texto += t.texto;
    else grupos.push({ texto: t.texto, cursiva: t.cursiva });
  }
  return grupos
    .map((g) => {
      if (!g.cursiva || g.texto.trim() === '') return g.texto;
      const izq = g.texto.length - g.texto.trimStart().length;
      const der = g.texto.length - g.texto.trimEnd().length;
      const medio = g.texto.trim();
      return `${g.texto.slice(0, izq)}*${medio}*${der > 0 ? g.texto.slice(g.texto.length - der) : ''}`;
    })
    .join('')
    .trim();
}

const ROTULO_TABLA_O_FIGURA = /^(?:Tabla|Figura)\s+\d+/iu;

/**
 * Analiza un `.docx` completo para el verificador APA: márgenes, estilos,
 * párrafos con sus propiedades resueltas, tablas, figuras y prosa extraída.
 */
export function analizarDocx(bytes: Uint8Array): DocumentoDocx {
  const dec = new TextDecoder('utf-8', { fatal: true });
  const documentXml = dec.decode(extraerDelZip(bytes, 'word/document.xml'));
  const stylesBytes = extraerDelZipOpcional(bytes, 'word/styles.xml');
  const stylesXml = stylesBytes === null ? null : dec.decode(stylesBytes);
  const estilos = leerEstilosXml(stylesXml);
  const margenes = extraerMargenes(documentXml);

  const desde = documentXml.indexOf('<w:body');
  const cuerpo = desde >= 0 ? documentXml.slice(desde) : documentXml;

  const parrafos: ParrafoDocx[] = [];
  const tablas: ObjetoDocx[] = [];
  const figuras: ObjetoDocx[] = [];
  const pila: string[] = [];

  type ParrafoEnCurso = {
    estilo: string | null;
    pPr: PropsEstilo;
    trozos: TrozoRico[];
    tieneDibujo: boolean;
    enTabla: boolean;
  };

  let actual: ParrafoEnCurso | null = null;
  let profundidadParrafo = -1;
  let dibujos = 0;
  let enTexto = false;
  let enPPr = false;
  let enRPr = false;
  let runCursiva: boolean | undefined;
  let runFuente: string | undefined;
  let runTamanoPt: number | undefined;
  let tablaNivel = 0;

  const ultimosDosTextos = (): string[] => parrafos.slice(-2).map((p) => p.texto);

  const re = /<(\/?)([^\s/>!?]+)([^>]*?)(\/?)>|([^<]+)/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cuerpo)) !== null) {
    const [, cierra, nombre, atributos = '', solo, texto] = m;
    if (texto !== undefined) {
      if (enTexto && actual !== null && dibujos === 0) {
        const res = resolverEstilo(estilos, actual.estilo);
        actual.trozos.push({
          texto: desescaparXml(texto),
          cursiva: runCursiva ?? res.props.cursiva ?? false,
          fuente: runFuente,
          tamanoPt: runTamanoPt,
        });
      }
      continue;
    }
    if (nombre === undefined) continue;

    if (cierra === '/') {
      const i = pila.lastIndexOf(nombre);
      if (i < 0) continue;
      for (const quitado of pila.splice(i)) {
        if (DIBUJO.has(quitado)) dibujos--;
        if (quitado === 'w:tbl') tablaNivel--;
      }
      if (nombre === 'w:t') enTexto = false;
      if (nombre === 'w:pPr') enPPr = false;
      if (nombre === 'w:rPr') enRPr = false;
      if (nombre === 'w:p' && actual !== null && pila.length === profundidadParrafo) {
        if (!actual.enTabla) {
          const textoPlano = actual.trozos.map((t) => t.texto).join('').trim();
          if (actual.tieneDibujo) {
            figuras.push({
              parrafo: Math.max(1, parrafos.length + (textoPlano !== '' ? 1 : 0)),
              previos: ultimosDosTextos(),
              textoMismoParrafo: textoPlano !== '' ? textoPlano : undefined,
            });
          }
          if (textoPlano !== '') {
            const { props: deEstilo, nombre: nombreEstilo } = resolverEstilo(estilos, actual.estilo);
            const resuelto = mezclarProps(deEstilo, actual.pPr);
            let nivelExplicito: number | null = null;
            if (resuelto.outlineLvl !== undefined && resuelto.outlineLvl < 9) {
              nivelExplicito = resuelto.outlineLvl + 1;
            } else {
              nivelExplicito = nivelDeEstilo(actual.estilo) ?? nivelDeEstilo(nombreEstilo);
            }
            const conTexto = actual.trozos.filter((t) => t.texto.trim() !== '');
            const fuenteRun = conTexto.find((t) => t.fuente !== undefined)?.fuente;
            const tamanoRun = conTexto.find((t) => t.tamanoPt !== undefined)?.tamanoPt;
            const sangria = resuelto.sangria ?? {};
            const esBloqueCita =
              nivelExplicito === null &&
              (/^(?:quote|block\s*text|cita)/iu.test(actual.estilo ?? '') ||
                /^(?:quote|block\s*text|cita)/iu.test(nombreEstilo ?? '') ||
                ((sangria.left ?? 0) >= 680 && (sangria.firstLine ?? 0) === 0 && (sangria.hanging ?? 0) === 0));
            const todoEnCursiva = conTexto.length > 0 && conTexto.every((t) => t.cursiva);
            parrafos.push({
              numero: parrafos.length + 1,
              texto: textoPlano,
              textoConCursiva: formatearConCursiva(actual.trozos),
              estilo: actual.estilo,
              nombreEstilo,
              nivelExplicito,
              numerado: resuelto.numerado === true,
              interlineado: resuelto.interlineado ?? null,
              sangria,
              alineacion: resuelto.alineacion ?? null,
              fuente: fuenteRun ?? resuelto.fuente ?? null,
              tamanoPt: tamanoRun ?? resuelto.tamanoPt ?? null,
              esBloqueCita,
              todoEnCursiva,
            });
          }
        }
        actual = null;
      }
      continue;
    }

    const dentroDeUnRun = pila.at(-1) === 'w:r';
    if (nombre === 'w:tbl' && dibujos === 0) {
      if (tablaNivel === 0) {
        tablas.push({ parrafo: Math.max(1, parrafos.length), previos: ultimosDosTextos() });
      }
      if (solo !== '/') tablaNivel++;
    }

    if (actual !== null && dibujos === 0) {
      if (nombre === 'w:drawing' || nombre === 'w:pict') {
        actual.tieneDibujo = true;
      }
      if (enPPr && !enRPr) {
        if (nombre === 'w:pStyle') actual.estilo = atributo(atributos, 'w:val');
        if (nombre === 'w:outlineLvl') {
          const n = numeroAtributo(atributos, 'w:val');
          if (n !== undefined) actual.pPr.outlineLvl = n;
        }
        if (nombre === 'w:spacing') {
          const line = numeroAtributo(atributos, 'w:line');
          if (line !== undefined) {
            actual.pPr.interlineado = { line, lineRule: atributo(atributos, 'w:lineRule') ?? 'auto' };
          }
        }
        if (nombre === 'w:ind') {
          const s: SangriaDocx = {};
          const left = numeroAtributo(atributos, 'w:left') ?? numeroAtributo(atributos, 'w:start');
          const firstLine = numeroAtributo(atributos, 'w:firstLine');
          const hanging = numeroAtributo(atributos, 'w:hanging');
          if (left !== undefined) s.left = left;
          if (firstLine !== undefined) s.firstLine = firstLine;
          if (hanging !== undefined) s.hanging = hanging;
          actual.pPr.sangria = mezclarSangria(actual.pPr.sangria, s);
        }
        if (nombre === 'w:jc') {
          const v = atributo(atributos, 'w:val');
          if (v) actual.pPr.alineacion = v;
        }
        if (nombre === 'w:numPr') actual.pPr.numerado = true;
        if (nombre === 'w:numId' && pila.includes('w:numPr')) {
          const id = numeroAtributo(atributos, 'w:val');
          if (id === 0) actual.pPr.numerado = false;
        }
      }
      if (enRPr) {
        const esRunDirecto = pila.includes('w:r');
        if (nombre === 'w:rFonts') {
          const f =
            atributo(atributos, 'w:ascii') ??
            atributo(atributos, 'w:hAnsi') ??
            atributo(atributos, 'w:cs') ??
            atributo(atributos, 'w:eastAsia');
          if (f) {
            if (esRunDirecto) runFuente = f;
            else actual.pPr.fuente = f;
          }
        }
        if (nombre === 'w:sz') {
          const hp = numeroAtributo(atributos, 'w:val');
          if (hp !== undefined && hp > 0) {
            if (esRunDirecto) runTamanoPt = hp / 2;
            else actual.pPr.tamanoPt = hp / 2;
          }
        }
        if (nombre === 'w:i') {
          const val = boolAtributo(atributos);
          if (esRunDirecto) runCursiva = val;
          else actual.pPr.cursiva = val;
        }
      }
      if (dentroDeUnRun && nombre === 'w:tab') actual.trozos.push({ texto: ' ', cursiva: runCursiva ?? false });
      if (dentroDeUnRun && nombre === 'w:noBreakHyphen') actual.trozos.push({ texto: '-', cursiva: runCursiva ?? false });
      if (dentroDeUnRun && (nombre === 'w:br' || nombre === 'w:cr')) {
        const tipo = atributo(atributos, 'w:type');
        if (tipo === null || tipo === 'textWrapping') actual.trozos.push({ texto: '\n', cursiva: runCursiva ?? false });
      }
    }

    if (solo === '/') continue;

    if (nombre === 'w:p' && actual === null && dibujos === 0 && !pila.includes('w:p')) {
      actual = { estilo: null, pPr: {}, trozos: [], tieneDibujo: false, enTabla: tablaNivel > 0 };
      profundidadParrafo = pila.length;
    }
    if (nombre === 'w:pPr' && actual !== null && dibujos === 0) enPPr = true;
    if (nombre === 'w:rPr' && actual !== null && dibujos === 0) enRPr = true;
    if (nombre === 'w:r') {
      runCursiva = undefined;
      runFuente = undefined;
      runTamanoPt = undefined;
    }
    if (nombre === 'w:t') enTexto = true;
    if (DIBUJO.has(nombre)) dibujos++;
    pila.push(nombre);
  }

  // Construcción de la prosa extraída con mapa de línea a número de párrafo.
  const bloques: string[] = [];
  const lineaAParrafo: number[] = [];
  let enReferencias = false;
  for (let i = 0; i < parrafos.length; i++) {
    const p = parrafos[i]!;
    const prev = i > 0 ? parrafos[i - 1] : undefined;
    if (/^(?:Lista de referencias|Referencias|Bibliografía|Obras citadas|References)$/iu.test(p.texto)) {
      enReferencias = true;
    } else if (enReferencias && p.nivelExplicito !== null && p.nivelExplicito === 1) {
      enReferencias = false;
    }
    // En APA 7, el título descriptivo que sigue a «Tabla N» o «Figura N» va
    // entero en cursiva por norma: se extrae sin asteriscos para que
    // `apa-cursiva-en-prosa` no lo confunda con énfasis decorativo.
    const esTituloDeObjeto = prev !== undefined && ROTULO_TABLA_O_FIGURA.test(prev.texto) && p.todoEnCursiva;
    let linea: string;
    if (p.nivelExplicito !== null) {
      linea = `${'#'.repeat(Math.min(p.nivelExplicito, 6))} ${p.texto}`;
    } else if (p.esBloqueCita && !enReferencias) {
      linea = p.textoConCursiva
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
    } else if (esTituloDeObjeto) {
      linea = p.texto;
    } else {
      linea = p.textoConCursiva;
    }
    if (bloques.length > 0) lineaAParrafo.push(p.numero);
    const sublineas = linea.split('\n');
    for (let j = 0; j < sublineas.length; j++) lineaAParrafo.push(p.numero);
    bloques.push(linea);
  }

  return {
    formato: 'docx',
    margenes,
    parrafos,
    tablas,
    figuras,
    prosa: bloques.length > 0 ? `${bloques.join('\n\n')}\n` : '',
    lineaAParrafo,
  };
}
