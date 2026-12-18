// Comprobación de supervivencia de reglas obligatorias al reestructurar skills.
//
// Uso:
//   node scripts/reglas-de-skills.ts --antes <ref-git> [skill...]
//
// Extrae las reglas obligatorias de cada carpeta de skill (SKILL.md más
// references/*.md) en dos instantáneas y avisa de lo que desapareció o cambió
// de redacción. El texto movido a references/*.md cuenta como conservado.

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type ArchivoDeSkill, readSkillFiles, skillNames } from '../src/skills.ts';
import { endsWithAbbreviation } from '../src/text.ts';

export type TipoRegla = 'oracion-normativa' | 'fila-decision' | 'paso-contrato';

export type ReglaObligatoria = {
  tipo: TipoRegla;
  archivo: string;
  linea: number;
  texto: string;
  normalizado: string;
};

export type Candidato = {
  archivo: string;
  linea: number;
  texto: string;
  normalizado: string;
};

export type CoincidenciaCercana = {
  archivo: string;
  linea: number;
  texto: string;
  similitud: number;
};

export type HallazgoSupervivencia = {
  regla: ReglaObligatoria;
  cercana: CoincidenciaCercana | null;
};

export type ResultadoComparacion = {
  conservadas: ReglaObligatoria[];
  posiblementePerdidas: HallazgoSupervivencia[];
  perdidas: HallazgoSupervivencia[];
};

/** Umbral mínimo de similitud léxica para considerar una regla reformulada en lugar de perdida. */
export const UMBRAL_SIMILITUD = 0.45;

const MARCA_NORMATIVA =
  /(?<!\p{L})(?:nunca|siempre|no\s+se|se\s+proh[ií]be|debe[ns]?|tiene[ns]?\s+que|obligatori\p{L}*|proh[ií]b\p{L}*|sin\s+excepci[oó]n|bloquea[ns]?)(?!\p{L})/iu;

const TABLA_DECISION_CABECERA =
  /\b(?:situaci[oó]n|acci[oó]n|cu[aá]ndo|condici[oó]n|decisi[oó]n|need|action|situation)\b/iu;

const PALABRAS_VACIAS = new Set([
  'ante', 'bajo', 'cada', 'como', 'con', 'contra', 'cual', 'cuando', 'del', 'desde',
  'donde', 'ello', 'entre', 'esa', 'ese', 'eso', 'esta', 'este', 'esto', 'fue', 'han',
  'hasta', 'hay', 'las', 'les', 'los', 'mas', 'para', 'pero', 'por', 'porque', 'que',
  'quien', 'sea', 'ser', 'sino', 'sobre', 'solo', 'son', 'sus', 'tambien', 'todo',
  'todos', 'una', 'unas', 'uno', 'unos',
]);

/** Quita formato ligero, punteros a secciones y espacios para comparar el contenido literal. */
export function normalizarRegla(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(/\((?:secci(?:ón|ones)\s+[^)]+)\)/giu, '')
    .replace(/[*`]/gu, '')
    .replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/u, '')
    .replace(/\|\s*/gu, ' | ')
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(/[.]+$/u, '')
    .trim()
    .toLowerCase();
}

function quitarTildes(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

function raicesDe(texto: string): Set<string> {
  const limpio = quitarTildes(normalizarRegla(texto));
  const palabras = limpio.match(/[a-z0-9]{3,}/gu) ?? [];
  const out = new Set<string>();
  for (const p of palabras) {
    if (PALABRAS_VACIAS.has(p)) continue;
    out.add(p.length >= 6 ? p.slice(0, 5) : p);
  }
  return out;
}

/** Similitud entre dos reglas en [0, 1] basada en raíces de contenido (Dice + cobertura). */
export function similitudReglas(a: string, b: string): number {
  const ra = raicesDe(a);
  const rb = raicesDe(b);
  if (ra.size === 0 || rb.size === 0) return 0;
  let inter = 0;
  for (const tok of ra) if (rb.has(tok)) inter++;
  if (inter === 0) return 0;
  const dice = (2 * inter) / (ra.size + rb.size);
  const cobertura = inter / ra.size;
  return Math.max(dice, cobertura * 0.85);
}

/** Parte un bloque Markdown en oraciones sin romper abreviaturas, rutas ni decimales. */
function partirOraciones(texto: string): string[] {
  const out: string[] = [];
  let inicio = 0;
  const re = /[.?!…]/gu;
  let m: RegExpExecArray | null;

  while ((m = re.exec(texto)) !== null) {
    let fin = m.index + 1;
    // No parte decimales (3.5), secciones (5.2) ni nombres de archivo (SKILL.md).
    const antes = m.index > 0 ? texto[m.index - 1] ?? '' : '';
    const despues = fin < texto.length ? texto[fin] ?? '' : '';
    if (m[0] === '.' && /[\p{L}\d]/u.test(antes) && /[\p{L}\d]/u.test(despues)) continue;

    while (fin < texto.length && /["»')\]….]/u.test(texto[fin] as string)) fin++;
    const siguiente = fin < texto.length ? texto[fin] ?? '' : '';
    if (siguiente !== '' && !/\s/u.test(siguiente)) continue;

    const candidata = texto.slice(inicio, fin);
    if (endsWithAbbreviation(candidata)) continue;

    const limpia = candidata.trim();
    if (limpia !== '') out.push(limpia);
    inicio = fin;
    re.lastIndex = fin;
  }

  const cola = texto.slice(inicio).trim();
  if (cola !== '') out.push(cola);
  return out;
}

function esSeparadorTabla(linea: string): boolean {
  return /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/u.test(linea);
}

function esFilaTabla(linea: string): boolean {
  const t = linea.trim();
  return t.startsWith('|') && t.endsWith('|') && t.length > 2;
}

function limpiarFilaTabla(linea: string): string {
  return linea
    .trim()
    .replace(/^\|/u, '')
    .replace(/\|$/u, '')
    .split('|')
    .map((c) => c.trim())
    .join(' | ');
}

function analizarArchivo(archivo: ArchivoDeSkill): {
  reglas: ReglaObligatoria[];
  candidatos: Candidato[];
} {
  const reglas: ReglaObligatoria[] = [];
  const candidatos: Candidato[] = [];
  const lineas = archivo.content.replace(/\r\n/gu, '\n').split('\n');

  let i = 0;
  // Saltar frontmatter YAML inicial.
  if (lineas[0]?.trim() === '---') {
    let finFm = -1;
    for (let k = 1; k < lineas.length; k++) {
      if (lineas[k]?.trim() === '---') {
        finFm = k;
        break;
      }
    }
    if (finFm !== -1) i = finFm + 1;
  }

  let enCodigo = false;
  let enContrato = false;
  let subSeccion = '';

  const agregarCandidato = (linea: number, texto: string) => {
    const t = texto.replace(/\s+/gu, ' ').trim();
    const norm = normalizarRegla(t);
    if (norm.length < 4) return;
    candidatos.push({ archivo: archivo.file, linea, texto: t, normalizado: norm });
  };

  const agregarRegla = (tipo: TipoRegla, linea: number, texto: string) => {
    const t = texto.replace(/\s+/gu, ' ').trim();
    const norm = normalizarRegla(t);
    if (norm.length < 4) return;
    reglas.push({ tipo, archivo: archivo.file, linea, texto: t, normalizado: norm });
    candidatos.push({ archivo: archivo.file, linea, texto: t, normalizado: norm });
  };

  const procesarBloqueProsa = (lineaInicio: number, texto: string) => {
    const plano = texto.replace(/\s+/gu, ' ').trim();
    if (plano === '') return;
    for (const oracion of partirOraciones(plano)) {
      const limpia = oracion.replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/u, '').trim();
      if (limpia === '') continue;
      if (MARCA_NORMATIVA.test(limpia)) {
        agregarRegla('oracion-normativa', lineaInicio, limpia);
      } else {
        agregarCandidato(lineaInicio, limpia);
      }
    }
  };

  while (i < lineas.length) {
    const linea = lineas[i] as string;
    const trimmed = linea.trim();

    if (/^```/u.test(trimmed)) {
      enCodigo = !enCodigo;
      i++;
      continue;
    }
    if (enCodigo) {
      i++;
      continue;
    }

    if (trimmed === '') {
      i++;
      continue;
    }

    const h2 = /^ {0,3}##\s+(.+?)\s*$/u.exec(linea);
    if (h2) {
      const titulo = (h2[1] as string).trim();
      enContrato = /^contrato de uso$/iu.test(titulo);
      subSeccion = '';
      i++;
      continue;
    }

    const h3 = /^ {0,3}###\s+(.+?)\s*$/u.exec(linea);
    if (h3) {
      subSeccion = (h3[1] as string).trim();
      i++;
      continue;
    }

    if (/^ {0,3}#{1,6}\s+/u.test(linea)) {
      i++;
      continue;
    }

    // Pasos numerados de Contrato de uso.
    if (enContrato && /^(?:pasos|execution steps)$/iu.test(subSeccion)) {
      const paso = /^\s*(\d+)\.\s+(.*)$/u.exec(linea);
      if (paso) {
        const lineaInicio = i + 1;
        let texto = (paso[2] as string).trim();
        while (i + 1 < lineas.length) {
          const sig = lineas[i + 1] as string;
          if (/^\s+\S/u.test(sig) && !/^\s*\d+\.\s+/u.test(sig) && !/^\s*[-*+]\s+/u.test(sig)) {
            texto = `${texto} ${sig.trim()}`;
            i++;
          } else {
            break;
          }
        }
        agregarRegla('paso-contrato', lineaInicio, texto);
        i++;
        continue;
      }
    }

    // Tablas Markdown.
    if (esFilaTabla(linea) && i + 1 < lineas.length && esSeparadorTabla(lineas[i + 1] as string)) {
      const esDecision =
        (enContrato && /^(?:decisiones|decision gates)$/iu.test(subSeccion)) ||
        /^(?:decisiones|decision gates)$/iu.test(subSeccion) ||
        TABLA_DECISION_CABECERA.test(linea);
      i += 2; // saltar cabecera y separador
      while (i < lineas.length && esFilaTabla(lineas[i] as string)) {
        const fila = limpiarFilaTabla(lineas[i] as string);
        if (esDecision) {
          agregarRegla('fila-decision', i + 1, fila);
        } else {
          procesarBloqueProsa(i + 1, fila);
        }
        i++;
      }
      continue;
    }

    // Viñetas o ítems numerados de prosa.
    if (/^\s*(?:[-*+]\s+|\d+\.\s+)/u.test(linea)) {
      const lineaInicio = i + 1;
      let texto = linea.replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/u, '').trim();
      while (i + 1 < lineas.length) {
        const sig = lineas[i + 1] as string;
        if (
          sig.trim() !== '' &&
          !/^\s*(?:[-*+]\s+|\d+\.\s+|#{1,6}\s+|```|\|)/u.test(sig)
        ) {
          texto = `${texto} ${sig.trim()}`;
          i++;
        } else {
          break;
        }
      }
      procesarBloqueProsa(lineaInicio, texto);
      i++;
      continue;
    }

    // Párrafo normal o bloque de cita.
    const lineaInicio = i + 1;
    const partes: string[] = [linea.replace(/^>\s?/u, '').trim()];
    while (i + 1 < lineas.length) {
      const sig = lineas[i + 1] as string;
      if (
        sig.trim() === '' ||
        /^\s*(?:[-*+]\s+|\d+\.\s+|#{1,6}\s+|```)/u.test(sig) ||
        (esFilaTabla(sig) && i + 2 < lineas.length && esSeparadorTabla(lineas[i + 2] as string))
      ) {
        break;
      }
      partes.push(sig.replace(/^>\s?/u, '').trim());
      i++;
    }
    procesarBloqueProsa(lineaInicio, partes.join(' '));
    i++;
  }

  return { reglas, candidatos };
}

/** Extrae todas las reglas obligatorias únicas de un conjunto de archivos de skill. */
export function extraerReglasObligatorias(archivos: readonly ArchivoDeSkill[]): ReglaObligatoria[] {
  const vistas = new Set<string>();
  const out: ReglaObligatoria[] = [];
  for (const archivo of archivos) {
    for (const regla of analizarArchivo(archivo).reglas) {
      const clave = `${regla.tipo}::${regla.normalizado}`;
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      out.push(regla);
    }
  }
  return out;
}

/** Compara las reglas obligatorias de dos instantáneas de una misma carpeta de skill. */
export function compararReglas(
  antes: readonly ArchivoDeSkill[],
  despues: readonly ArchivoDeSkill[],
  umbral: number = UMBRAL_SIMILITUD,
): ResultadoComparacion {
  const reglasAntes = extraerReglasObligatorias(antes);
  const candidatosDespues: Candidato[] = [];
  const normExactosDespues = new Set<string>();

  for (const archivo of despues) {
    const { candidatos } = analizarArchivo(archivo);
    for (const c of candidatos) {
      candidatosDespues.push(c);
      normExactosDespues.add(c.normalizado);
    }
  }

  const textoPlanoDespues = despues.map((a) => normalizarRegla(a.content)).join(' ');

  const conservadas: ReglaObligatoria[] = [];
  const posiblementePerdidas: HallazgoSupervivencia[] = [];
  const perdidas: HallazgoSupervivencia[] = [];

  for (const regla of reglasAntes) {
    if (normExactosDespues.has(regla.normalizado) || textoPlanoDespues.includes(regla.normalizado)) {
      conservadas.push(regla);
      continue;
    }

    let mejor: CoincidenciaCercana | null = null;
    for (const cand of candidatosDespues) {
      const sim = similitudReglas(regla.texto, cand.texto);
      if (mejor === null || sim > mejor.similitud) {
        mejor = {
          archivo: cand.archivo,
          linea: cand.linea,
          texto: cand.texto,
          similitud: sim,
        };
      }
    }

    if (mejor !== null && mejor.similitud >= umbral) {
      posiblementePerdidas.push({ regla, cercana: mejor });
    } else {
      perdidas.push({ regla, cercana: mejor && mejor.similitud > 0 ? mejor : null });
    }
  }

  return { conservadas, posiblementePerdidas, perdidas };
}

/** Lista los nombres de skills presentes en un árbol de Git. */
export function skillsEnGit(ref: string, cwd: string): string[] {
  const salida = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', 'skills'], {
    cwd,
    encoding: 'utf8',
  });
  const nombres = new Set<string>();
  for (const linea of salida.split(/\r?\n/u)) {
    const m = /^skills\/([^/]+)\/SKILL\.md$/u.exec(linea.trim());
    if (m) nombres.add(m[1] as string);
  }
  return [...nombres].sort();
}

/** Carga `SKILL.md` y `references/*.md` de una skill desde una referencia de Git. */
export function cargarDesdeGit(ref: string, skill: string, cwd: string): ArchivoDeSkill[] {
  const prefijo = `skills/${skill}/`;
  const salida = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', `skills/${skill}`], {
    cwd,
    encoding: 'utf8',
  });
  const rutas = salida
    .split(/\r?\n/u)
    .map((l) => l.trim())
    .filter((l) => l === `${prefijo}SKILL.md` || (l.startsWith(`${prefijo}references/`) && l.endsWith('.md')))
    .sort((a, b) => {
      if (a === `${prefijo}SKILL.md`) return -1;
      if (b === `${prefijo}SKILL.md`) return 1;
      return a.localeCompare(b);
    });

  return rutas.map((ruta) => ({
    file: ruta.slice(prefijo.length),
    content: execFileSync('git', ['show', `${ref}:${ruta}`], { cwd, encoding: 'utf8' }),
  }));
}

/** Carga `SKILL.md` y `references/*.md` de una skill desde el árbol de trabajo en disco. */
export function cargarDesdeDisco(skill: string, cwd: string): ArchivoDeSkill[] {
  const skillsDir = join(cwd, 'skills');
  if (!existsSync(join(skillsDir, skill, 'SKILL.md'))) return [];
  return readSkillFiles(skill, skillsDir);
}

const AYUDA = [
  'Uso: node scripts/reglas-de-skills.ts --antes <ref-git> [opciones] [skill...]',
  '',
  'Compara las reglas obligatorias de cada carpeta de skill (SKILL.md y references/*.md)',
  'entre una referencia de Git y el árbol de trabajo actual (o --despues <ref-git>).',
  'El texto movido de SKILL.md a references/*.md cuenta como conservado.',
  '',
  'Opciones:',
  '  --antes <ref>     Referencia de Git base para comparar (obligatoria).',
  '  --despues <ref>   Referencia de Git destino (por defecto: archivos en disco).',
  '  --json            Imprime el resultado en formato JSON.',
  '  --ayuda, -h       Muestra esta ayuda.',
  '',
  'Códigos de salida:',
  '  0  Ninguna regla obligatoria se perdió sin coincidencia cercana.',
  '  1  Al menos una regla obligatoria desapareció sin coincidencia cercana.',
  '  2  Error de uso o referencia de Git inválida.',
].join('\n');

function parsearArgs(argv: readonly string[]): {
  ayuda: boolean;
  antes: string | null;
  despues: string | null;
  json: boolean;
  skills: string[];
  error?: string;
} {
  let ayuda = false;
  let antes: string | null = null;
  let despues: string | null = null;
  let json = false;
  const skills: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--ayuda' || arg === '-h' || arg === '--help') {
      ayuda = true;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--antes') {
      const val = argv[++i];
      if (!val || val.startsWith('-')) return { ayuda, antes, despues, json, skills, error: 'falta el valor de --antes' };
      antes = val;
    } else if (arg === '--despues') {
      const val = argv[++i];
      if (!val || val.startsWith('-')) return { ayuda, antes, despues, json, skills, error: 'falta el valor de --despues' };
      despues = val;
    } else if (arg.startsWith('-')) {
      return { ayuda, antes, despues, json, skills, error: `opción desconocida: ${arg}` };
    } else {
      skills.push(arg);
    }
  }
  return { ayuda, antes, despues, json, skills };
}

function verificarRef(ref: string, cwd: string): boolean {
  try {
    execFileSync('git', ['rev-parse', '--verify', `${ref}^{commit}`], { cwd, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function main(): void {
  const args = parsearArgs(process.argv.slice(2));
  if (args.error) {
    console.error(`error: ${args.error}`);
    console.error('Use --ayuda para ver la forma de invocación.');
    process.exit(2);
  }
  if (args.ayuda) {
    console.log(AYUDA);
    process.exit(0);
  }
  if (!args.antes) {
    console.error('error: falta el parámetro obligatorio --antes <ref-git>.');
    console.error('Use --ayuda para ver la forma de invocación.');
    process.exit(2);
  }

  const cwd = process.cwd();
  if (!verificarRef(args.antes, cwd)) {
    console.error(`error: la referencia de Git «${args.antes}» no existe.`);
    process.exit(2);
  }
  if (args.despues && !verificarRef(args.despues, cwd)) {
    console.error(`error: la referencia de Git «${args.despues}» no existe.`);
    process.exit(2);
  }

  const disponiblesAntes = new Set(skillsEnGit(args.antes, cwd));
  const disponiblesDespues = new Set(
    args.despues
      ? skillsEnGit(args.despues, cwd)
      : existsSync(join(cwd, 'skills'))
        ? skillNames(join(cwd, 'skills'))
        : [],
  );

  const objetivo =
    args.skills.length > 0
      ? args.skills
      : [...new Set([...disponiblesAntes, ...disponiblesDespues])].sort();

  const desconocidas = objetivo.filter((s) => !disponiblesAntes.has(s) && !disponiblesDespues.has(s));
  if (desconocidas.length > 0) {
    console.error(`error: skills desconocidas: ${desconocidas.join(', ')}`);
    process.exit(2);
  }

  let totalPerdidas = 0;
  let totalPosibles = 0;
  let totalConservadas = 0;
  const reporteJson: Record<string, ResultadoComparacion> = {};

  for (const skill of objetivo) {
    const archivosAntes = cargarDesdeGit(args.antes, skill, cwd);
    const archivosDespues = args.despues
      ? cargarDesdeGit(args.despues, skill, cwd)
      : cargarDesdeDisco(skill, cwd);
    const r = compararReglas(archivosAntes, archivosDespues);
    reporteJson[skill] = r;
    totalConservadas += r.conservadas.length;
    totalPosibles += r.posiblementePerdidas.length;
    totalPerdidas += r.perdidas.length;

    if (!args.json) {
      console.log(
        `${skill}: conservadas: ${r.conservadas.length}, posiblemente perdidas: ${r.posiblementePerdidas.length}, perdidas: ${r.perdidas.length}`,
      );
      for (const h of r.posiblementePerdidas) {
        console.log(`  [posiblemente perdida] (${h.regla.tipo}) ${h.regla.archivo}:${h.regla.linea}: ${h.regla.texto}`);
        if (h.cercana) {
          console.log(
            `    coincidencia cercana (${Math.round(h.cercana.similitud * 100)} %) en ${h.cercana.archivo}:${h.cercana.linea}: ${h.cercana.texto}`,
          );
        }
      }
      for (const h of r.perdidas) {
        console.log(`  [perdida] (${h.regla.tipo}) ${h.regla.archivo}:${h.regla.linea}: ${h.regla.texto}`);
        if (h.cercana) {
          console.log(
            `    más cercana (${Math.round(h.cercana.similitud * 100)} %) en ${h.cercana.archivo}:${h.cercana.linea}: ${h.cercana.texto}`,
          );
        }
      }
    }
  }

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          antes: args.antes,
          despues: args.despues ?? 'working-tree',
          resumen: {
            conservadas: totalConservadas,
            posiblementePerdidas: totalPosibles,
            perdidas: totalPerdidas,
          },
          skills: reporteJson,
        },
        null,
        2,
      ),
    );
  } else if (objetivo.length > 1) {
    console.log(
      `Total (${objetivo.length} skills): conservadas: ${totalConservadas}, posiblemente perdidas: ${totalPosibles}, perdidas: ${totalPerdidas}`,
    );
  }

  process.exit(totalPerdidas > 0 ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
