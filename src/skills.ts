// Lectura de las skills como fuente de verdad de la prosa.
//
// El test de correspondencia necesita saber qué reglas declara cada skill. Las
// declara de dos maneras, y hay que leer las dos:
//
//   1. Listas de verificación (`N. ¿…?`), tanto en el `SKILL.md` como en
//      `references/*.md` cuando el detalle sale del contrato principal.
//   2. Catálogos en `references/`, como patrones numerados con encabezado
//      `### N. Título`.
//
// La lectura por directorio sigue siempre un orden fijo y determinista:
// primero `SKILL.md`, después cada `references/*.md` ordenado
// lexicográficamente (y, cuando un lector pide muestras o plantillas,
// `assets/*.md` ordenado lexicográficamente al final).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SKILLS_DIR = join(REPO_ROOT, 'skills');

/** La skill de entrada: decide el modo, el tono y la entrega de un texto en español. */
export const ENTRADA = 'redactar-espanol';

/** Cómo declara la prosa una regla. */
export type Origen = 'checklist' | 'patron';

/** Un archivo Markdown dentro de la carpeta de una skill. */
export type ArchivoDeSkill = {
  /** Ruta relativa a la carpeta de la skill, con barras `/`. */
  file: string;
  content: string;
};

/** Opciones de lectura por directorio. */
export type OpcionesLecturaSkill = {
  /** Incluye también `assets/*.md` en orden lexicográfico tras `references/*.md`. */
  incluirAssets?: boolean;
};

export type Declaracion = {
  skill: string;
  origen: Origen;
  /** Número tal como aparece en la prosa. Es informativo: renumerar no rompe nada. */
  number: number;
  /**
   * Texto literal. Para `checklist`, la pregunta completa. Para `patron`, el
   * título del encabezado. No colisionan: una pregunta siempre abre con «¿».
   */
  item: string;
  /** Archivo relativo a la carpeta de la skill. */
  file: string;
  line: number;
};

/** Alias histórico. Una declaración de checklist es una declaración más. */
export type ChecklistItem = Declaracion;

/**
 * Carpetas de skill que de verdad tienen un `SKILL.md`.
 *
 * El filtro no es cosmético. Una carpeta a medio crear, sin su `SKILL.md`,
 * hacía reventar el lector con ENOENT y se llevaba puesto el gate entero. Una
 * skill en construcción no puede tumbar la verificación de las demás.
 */
export function skillNames(dir: string = SKILLS_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'SKILL.md')))
    .map((e) => e.name)
    .sort();
}

/** Lee únicamente `SKILL.md` (para comprobaciones propias del contrato principal). */
export function readSkill(name: string, dir: string = SKILLS_DIR): string {
  return readFileSync(join(dir, name, 'SKILL.md'), 'utf8');
}

function leerSubcarpetaMd(raizSkill: string, subcarpeta: 'references' | 'assets'): ArchivoDeSkill[] {
  const dir = join(raizSkill, subcarpeta);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => ({
      file: `${subcarpeta}/${f}`,
      content: readFileSync(join(dir, f), 'utf8'),
    }));
}

/**
 * Lee los archivos Markdown de una skill en orden fijo:
 * `SKILL.md`, luego `references/*.md` ordenados lexicográficamente (y, si se
 * pide `incluirAssets`, `assets/*.md` ordenados al final).
 */
export function readSkillFiles(
  name: string,
  dir: string = SKILLS_DIR,
  opts: OpcionesLecturaSkill = {},
): ArchivoDeSkill[] {
  const raizSkill = join(dir, name);
  const out: ArchivoDeSkill[] = [
    { file: 'SKILL.md', content: readFileSync(join(raizSkill, 'SKILL.md'), 'utf8') },
    ...leerSubcarpetaMd(raizSkill, 'references'),
  ];
  if (opts.incluirAssets) {
    out.push(...leerSubcarpetaMd(raizSkill, 'assets'));
  }
  return out;
}

/**
 * Concatena `SKILL.md` y `references/*.md` (y opcionalmente `assets/*.md`) en
 * el orden fijo de `readSkillFiles`, separados por una línea en blanco.
 */
export function readSkillDir(
  name: string,
  dir: string = SKILLS_DIR,
  opts: OpcionesLecturaSkill = {},
): string {
  return readSkillFiles(name, dir, opts)
    .map((a) => a.content.trimEnd())
    .join('\n\n');
}

/**
 * Extrae los ítems numerados de las listas de verificación en `SKILL.md` y
 * `references/*.md`.
 *
 * Un ítem abre con `<n>. ¿` y puede continuar en las líneas siguientes hasta el
 * `?` de cierre. Las continuaciones van indentadas, así que se unen con un
 * espacio simple para obtener el texto en una sola línea.
 */
export function checklistItems(name: string, dir: string = SKILLS_DIR): Declaracion[] {
  const items: Declaracion[] = [];

  for (const archivo of readSkillFiles(name, dir)) {
    const lines = archivo.content.split(/\r?\n/u);
    for (let i = 0; i < lines.length; i++) {
      const opener = /^\s*(\d+)\.\s+(¿.*)$/u.exec(lines[i] as string);
      if (!opener) continue;

      let text = (opener[2] as string).trim();
      let j = i;
      while (!text.endsWith('?') && j + 1 < lines.length) {
        j++;
        const next = (lines[j] as string).trim();
        if (next === '') break;
        text = `${text} ${next}`;
      }
      if (!text.endsWith('?')) continue;

      items.push({
        skill: name,
        origen: 'checklist',
        number: Number(opener[1]),
        item: text,
        file: archivo.file,
        line: i + 1,
      });
      i = j;
    }
  }

  return items;
}

/**
 * Extrae los patrones numerados de los catálogos en `references/`.
 *
 * Un patrón es un encabezado `### N. Título`. El índice en prosa que suele
 * abrir esos archivos usa `N)` en vez de `### N.`, así que no interfiere.
 */
export function cataloguePatterns(name: string, dir: string = SKILLS_DIR): Declaracion[] {
  const refDir = join(dir, name, 'references');
  if (!existsSync(refDir)) return [];

  return readdirSync(refDir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .flatMap((f) => {
      const lines = readFileSync(join(refDir, f), 'utf8').split(/\r?\n/u);
      const out: Declaracion[] = [];
      for (let i = 0; i < lines.length; i++) {
        const m = /^###\s+(\d+)\.\s+(.+?)\s*$/u.exec(lines[i] as string);
        if (!m) continue;
        out.push({
          skill: name,
          origen: 'patron',
          number: Number(m[1]),
          item: m[2] as string,
          file: join('references', f).replace(/\\/gu, '/'),
          line: i + 1,
        });
      }
      return out;
    });
}

/** Todo lo que una skill declara, por las dos vías. */
export function declarations(name: string, dir: string = SKILLS_DIR): Declaracion[] {
  return [...checklistItems(name, dir), ...cataloguePatterns(name, dir)];
}

export function allDeclarations(dir: string = SKILLS_DIR): Declaracion[] {
  return skillNames(dir).flatMap((name) => declarations(name, dir));
}

/** Alias histórico. */
export const allChecklistItems = allDeclarations;

/** Clave estable de un ítem: la skill y su texto, nunca el número. */
export function itemKey(skill: string, item: string): string {
  return `${skill} :: ${item}`;
}
