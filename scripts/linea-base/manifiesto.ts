// Lectura y validación del manifiesto (JSON o CSV) y de los archivos de texto.
//
// Reglas de entrada:
// - Solo archivos `.txt` o `.md` en UTF-8 válido (con BOM UTF-8 opcional;
//   rechaza UTF-16 y UTF-32 igual que `src/cli.ts`).
// - Cada fila asigna `archivo` y `grupo` (un tono vigente, una categoría
//   vigente, `base`, o una etiqueta de género declarada en `grupos` o `--grupos`),
//   más los campos opcionales `tono` y `original`.
// - Cuando `grupo` es un identificador de tono y no se indica `tono`, ese tono
//   se aplica automáticamente al ejecutar `check()`.

import { readFileSync, statSync } from 'node:fs';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { CATEGORIA_IDS, type CategoriaId } from '../../src/categorias.ts';
import { TONES, TONE_IDS } from '../../src/rules.ts';
import { sha256Bytes } from './procedencia.ts';

export type EntradaManifiestoCruda = {
  archivo: string;
  grupo: string;
  tono?: string;
  original?: string;
};

export type EntradaManifiestoResuelta = {
  archivo: string;
  rutaAbsoluta: string;
  sha256: string;
  texto: string;
  grupo: string;
  tono?: string;
  original?: string;
  originalRutaAbsoluta?: string;
  originalSha256?: string;
  originalTexto?: string;
};

export type ManifiestoResuelto = {
  ruta: string;
  sha256: string;
  dirBase: string;
  gruposDeclarados: string[];
  entradas: EntradaManifiestoResuelta[];
};

const EXTENSIONES_VALIDAS = new Set(['.txt', '.md']);
const GRUPOS_BASE = new Set<string>(['base', ...TONE_IDS, ...CATEGORIA_IDS]);

/** Decodifica UTF-8 estricto, rechazando UTF-16/UTF-32 y secuencias inválidas. */
export function decodificarUtf8(bytes: Uint8Array): { texto: string } | { motivo: string } {
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xfe && bytes[2] === 0x00 && bytes[3] === 0x00) {
    return { motivo: 'está en UTF-32 LE, no en UTF-8' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0xfe && bytes[3] === 0xff) {
    return { motivo: 'está en UTF-32 BE, no en UTF-8' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { motivo: 'está en UTF-16 LE, no en UTF-8' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { motivo: 'está en UTF-16 BE, no en UTF-8' };
  }
  const inicio =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  try {
    return { texto: new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(inicio)) };
  } catch {
    return { motivo: 'no está en UTF-8 válido' };
  }
}

/** Parser CSV RFC 4180 mínimo, sin dependencias. */
export function parsearCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let enComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i] as string;
    if (enComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        campo += c;
      }
      continue;
    }

    if (c === '"') {
      if (campo !== '') throw new Error('comilla inesperada dentro de un campo CSV sin comillas');
      enComillas = true;
    } else if (c === ',') {
      fila.push(campo);
      campo = '';
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo);
      campo = '';
      if (fila.some((x) => x.trim() !== '')) filas.push(fila);
      fila = [];
    } else {
      campo += c;
    }
  }

  if (enComillas) throw new Error('comilla sin cerrar en el manifiesto CSV');
  if (campo !== '' || fila.length > 0) {
    fila.push(campo);
    if (fila.some((x) => x.trim() !== '')) filas.push(fila);
  }
  return filas;
}

function resolverTono(valor: string): string | undefined {
  if (Object.hasOwn(TONES, valor)) return valor;
  return Object.entries(TONES).find(([, t]) => t.skill === valor)?.[0];
}

function leerBytes(ruta: string, etiqueta: string): Uint8Array {
  try {
    const st = statSync(ruta);
    if (!st.isFile()) {
      throw new Error(`${etiqueta} ${ruta} no es un archivo regular`);
    }
    return readFileSync(ruta);
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    if (err.code !== undefined) {
      throw new Error(`no se pudo leer ${etiqueta} ${ruta}: ${err.code}`);
    }
    throw e;
  }
}

function leerTextoUtf8(ruta: string, etiqueta: string): { bytes: Uint8Array; sha256: string; texto: string } {
  const bytes = leerBytes(ruta, etiqueta);
  const r = decodificarUtf8(bytes);
  if ('motivo' in r) {
    throw new Error(`${etiqueta} ${ruta} ${r.motivo}.`);
  }
  return { bytes, sha256: sha256Bytes(bytes), texto: r.texto };
}

function parsearManifiestoJson(texto: string): { grupos: string[]; entradas: EntradaManifiestoCruda[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(texto);
  } catch (e) {
    throw new Error(`manifiesto JSON inválido: ${(e as Error).message}`);
  }

  let gruposRaw: unknown = [];
  let entradasRaw: unknown;

  if (Array.isArray(parsed)) {
    entradasRaw = parsed;
  } else if (parsed !== null && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (obj.grupos !== undefined) gruposRaw = obj.grupos;
    entradasRaw = obj.entradas;
  } else {
    throw new Error('el manifiesto JSON debe ser un arreglo de entradas o un objeto con «entradas»');
  }

  if (!Array.isArray(gruposRaw)) {
    throw new Error('el campo «grupos» del manifiesto JSON debe ser una lista de nombres');
  }
  const grupos: string[] = [];
  for (const g of gruposRaw) {
    if (typeof g !== 'string' || g.trim() === '') {
      throw new Error('cada elemento de «grupos» debe ser una cadena no vacía');
    }
    grupos.push(g.trim());
  }

  if (!Array.isArray(entradasRaw)) {
    throw new Error('el manifiesto JSON debe declarar un arreglo «entradas»');
  }

  const entradas: EntradaManifiestoCruda[] = [];
  for (let i = 0; i < entradasRaw.length; i++) {
    const item = entradasRaw[i];
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`la entrada ${i + 1} del manifiesto JSON debe ser un objeto`);
    }
    const obj = item as Record<string, unknown>;
    if (typeof obj.archivo !== 'string' || obj.archivo.trim() === '') {
      throw new Error(`la entrada ${i + 1} del manifiesto no declara «archivo»`);
    }
    if (typeof obj.grupo !== 'string' || obj.grupo.trim() === '') {
      throw new Error(`la entrada ${i + 1} del manifiesto no declara «grupo»`);
    }
    if (obj.tono !== undefined && obj.tono !== null && typeof obj.tono !== 'string') {
      throw new Error(`el campo «tono» debe ser texto (para ${obj.archivo})`);
    }
    if (obj.original !== undefined && obj.original !== null && typeof obj.original !== 'string') {
      throw new Error(`el campo «original» debe ser texto (para ${obj.archivo})`);
    }
    const tono = typeof obj.tono === 'string' && obj.tono.trim() !== '' ? obj.tono.trim() : undefined;
    const original = typeof obj.original === 'string' && obj.original.trim() !== '' ? obj.original.trim() : undefined;
    entradas.push({
      archivo: obj.archivo.trim(),
      grupo: obj.grupo.trim(),
      ...(tono !== undefined ? { tono } : {}),
      ...(original !== undefined ? { original } : {}),
    });
  }
  return { grupos, entradas };
}

function parsearManifiestoCsv(texto: string): { grupos: string[]; entradas: EntradaManifiestoCruda[] } {
  const filas = parsearCsv(texto);
  if (filas.length === 0) {
    throw new Error('el manifiesto CSV está vacío');
  }
  const cabecera = (filas[0] as string[]).map((h) => h.trim().toLowerCase());
  const idxArchivo = cabecera.indexOf('archivo');
  const idxGrupo = cabecera.indexOf('grupo');
  const idxTono = cabecera.indexOf('tono');
  const idxOriginal = cabecera.indexOf('original');
  if (idxArchivo === -1 || idxGrupo === -1) {
    throw new Error('el manifiesto CSV debe incluir las columnas «archivo» y «grupo»');
  }

  const entradas: EntradaManifiestoCruda[] = [];
  for (let i = 1; i < filas.length; i++) {
    const fila = filas[i] as string[];
    const archivo = (fila[idxArchivo] ?? '').trim();
    const grupo = (fila[idxGrupo] ?? '').trim();
    const tono = idxTono === -1 ? '' : (fila[idxTono] ?? '').trim();
    const original = idxOriginal === -1 ? '' : (fila[idxOriginal] ?? '').trim();
    if (archivo === '') throw new Error(`falta «archivo» en la fila ${i + 1} del manifiesto CSV`);
    if (grupo === '') throw new Error(`falta «grupo» en la fila ${i + 1} del manifiesto CSV`);
    entradas.push({
      archivo,
      grupo,
      ...(tono !== '' ? { tono } : {}),
      ...(original !== '' ? { original } : {}),
    });
  }
  return { grupos: [], entradas };
}

/**
 * Lee y valida el manifiesto y todos los textos y originales referenciados.
 * Lanza `Error` con un mensaje claro ante cualquier entrada inválida.
 */
export function leerManifiesto(
  rutaManifiesto: string,
  dirBase: string,
  gruposExtra: readonly string[] = [],
): ManifiestoResuelto {
  const dirAbs = resolve(dirBase);
  try {
    if (!statSync(dirAbs).isDirectory()) {
      throw new Error(`la ruta de textos no es un directorio: ${dirBase}`);
    }
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    if (err.code !== undefined) {
      throw new Error(`no se pudo abrir el directorio ${dirBase}: ${err.code}`);
    }
    throw e;
  }

  const man = leerTextoUtf8(rutaManifiesto, 'el manifiesto');
  const extMan = extname(rutaManifiesto).toLowerCase();
  let datos: { grupos: string[]; entradas: EntradaManifiestoCruda[] };
  if (extMan === '.json') {
    datos = parsearManifiestoJson(man.texto);
  } else if (extMan === '.csv') {
    datos = parsearManifiestoCsv(man.texto);
  } else {
    throw new Error(`formato de manifiesto no soportado (${extMan || 'sin extensión'}): usa .json o .csv`);
  }

  if (datos.entradas.length === 0) {
    throw new Error('el manifiesto no contiene entradas');
  }

  const gruposPermitidos = new Set<string>([...GRUPOS_BASE, ...datos.grupos, ...gruposExtra]);
  const vistos = new Set<string>();
  const entradas: EntradaManifiestoResuelta[] = [];

  for (const e of datos.entradas) {
    if (vistos.has(e.archivo)) {
      throw new Error(`archivo repetido en el manifiesto: ${e.archivo}`);
    }
    vistos.add(e.archivo);

    const ext = extname(e.archivo).toLowerCase();
    if (!EXTENSIONES_VALIDAS.has(ext)) {
      throw new Error(`extensión no soportada para ${e.archivo}: solo se admiten .txt y .md`);
    }

    if (!gruposPermitidos.has(e.grupo)) {
      throw new Error(
        `grupo desconocido en manifiesto: ${e.grupo} (para ${e.archivo}). Decláralo en «grupos» o con --grupos, o usa un tono o categoría válidos.`,
      );
    }

    const grupoEsTono = Object.hasOwn(TONES, e.grupo);
    const grupoEsCategoria = CATEGORIA_IDS.includes(e.grupo as CategoriaId);
    let tonoResuelto: string | undefined;

    if (e.tono !== undefined) {
      const r = resolverTono(e.tono);
      if (r === undefined) {
        throw new Error(`tono desconocido en manifiesto: ${e.tono} (para ${e.archivo}).`);
      }
      if (grupoEsTono && r !== e.grupo) {
        throw new Error(
          `grupo (${e.grupo}) y tono (${r}) contradictorios en manifiesto para ${e.archivo}.`,
        );
      }
      if (grupoEsCategoria && TONES[r]?.categoria !== e.grupo) {
        throw new Error(
          `el tono ${r} no pertenece a la categoría ${e.grupo} (para ${e.archivo}).`,
        );
      }
      tonoResuelto = r;
    } else if (grupoEsTono) {
      tonoResuelto = e.grupo;
    }

    const rutaAbsoluta = isAbsolute(e.archivo) ? e.archivo : join(dirAbs, e.archivo);
    const leido = leerTextoUtf8(rutaAbsoluta, 'el archivo');

    let originalRutaAbsoluta: string | undefined;
    let originalSha256: string | undefined;
    let originalTexto: string | undefined;
    if (e.original !== undefined) {
      const extOrig = extname(e.original).toLowerCase();
      if (!EXTENSIONES_VALIDAS.has(extOrig)) {
        throw new Error(`extensión no soportada para el original ${e.original}: solo se admiten .txt y .md`);
      }
      originalRutaAbsoluta = isAbsolute(e.original) ? e.original : join(dirAbs, e.original);
      const orig = leerTextoUtf8(originalRutaAbsoluta, 'el original');
      if (orig.texto.trim() === '') {
        throw new Error(`el original ${originalRutaAbsoluta} está vacío: no hay nada que conservar.`);
      }
      originalSha256 = orig.sha256;
      originalTexto = orig.texto;
    }

    entradas.push({
      archivo: e.archivo,
      rutaAbsoluta,
      sha256: leido.sha256,
      texto: leido.texto,
      grupo: e.grupo,
      ...(tonoResuelto !== undefined ? { tono: tonoResuelto } : {}),
      ...(e.original !== undefined ? { original: e.original } : {}),
      ...(originalRutaAbsoluta !== undefined ? { originalRutaAbsoluta } : {}),
      ...(originalSha256 !== undefined ? { originalSha256 } : {}),
      ...(originalTexto !== undefined ? { originalTexto } : {}),
    });
  }

  return {
    ruta: resolve(rutaManifiesto),
    sha256: man.sha256,
    dirBase: dirAbs,
    gruposDeclarados: [...new Set([...datos.grupos, ...gruposExtra])].sort(),
    entradas,
  };
}
