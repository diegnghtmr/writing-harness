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

export type Sustitucion = {
  skill: string;
  vieja: string;
  archivo: string;
  textoRector: string;
  porque: string;
};

export type HallazgoSustitucion = {
  regla: ReglaObligatoria;
  sustitucion: Sustitucion;
};

export type ResultadoComparacion = {
  conservadas: ReglaObligatoria[];
  sustituidas: HallazgoSustitucion[];
  posiblementePerdidas: HallazgoSupervivencia[];
  perdidas: HallazgoSupervivencia[];
};

/**
 * Lista explícita y revisada de abreviaturas del contrato de `1666bcc` que
 * quedaron sustituidas por su regla completa en `references/` (S9/T22).
 * Ninguna pérdida real entra aquí: cada entrada debe citar el texto rector
 * literal presente en el archivo de referencia y explicar POR QUÉ.
 */
export const SUSTITUCIONES: readonly Sustitucion[] = [
  {
    skill: 'anti-slop-espanol',
    vieja: 'El texto trae una fórmula del catálogo una sola vez | Se avisa y se decide por el contexto: a veces es la palabra exacta (sección 2)',
    archivo: 'references/guia.md',
    textoRector: 'Una sola aparición no prueba nada: «fascinante» puede ser la palabra exacta, y «cabe destacar que» puede estar en una cita. Por eso se avisa y se decide por el contexto.',
    porque: 'PORQUE la abreviatura de contrato omitía que aplica solo a «Todo lo demás del catálogo» y, pegada tras «No admiten excepción», contradecía el borrado obligatorio de restos de chatbot.',
  },
  {
    skill: 'apa-espanol',
    vieja: 'Fijar el perfil y lo que queda provisional (sección 2).',
    archivo: 'references/perfil.md',
    textoRector: 'todo lo que depende de él va marcado como provisional: se aplica, se avisa, y quien tenga su edición o la guía de su institución lo confirma o lo cambia.',
    porque: 'PORQUE bajo S9 el paso del contrato cita literalmente el encabezado de §2 («El perfil: la edición oficial en español») y la regla completa de provisionalidad vive en perfil.md §2.',
  },
  {
    skill: 'apa-espanol',
    vieja: 'Pasar la lista de verificación (sección 9) y entregar con lo provisional dicho aparte (sección 2).',
    archivo: 'references/perfil.md',
    textoRector: 'todo lo que depende de él va marcado como provisional: se aplica, se avisa, y quien tenga su edición o la guía de su institución lo confirma o lo cambia.',
    porque: 'PORQUE bajo S9 el paso del contrato no lleva texto libre ni mezcla dos secciones; §2 y §9 siguen ambos listados en orden en Pasos y la regla vive íntegra en perfil.md y verificacion.md.',
  },
  {
    skill: 'argumentacion-con-adversario-writing',
    vieja: 'Ajustar voz, léxico, ritmo y conectores (sección 7).',
    archivo: 'references/voz-y-movimientos.md',
    textoRector: '## 7. Voz y registro',
    porque: 'PORQUE bajo S9 el paso cita literalmente el encabezado de §7 («Voz y registro») en lugar del resumen imperativo viejo.',
  },
  {
    skill: 'comunicacion-formal-civica-writing',
    vieja: 'Título | Casi siempre pregunta directa que nombra la cifra o el responsable; una sola palabra en mayúsculas, ninguna si el destino no las admite (sección 7)',
    archivo: 'references/ritmo-y-estructura.md',
    textoRector: 'Se admite destacar una sola palabra del título en mayúsculas sostenidas, una por título, y nunca en el cuerpo. Si el destino del texto no admite mayúsculas enfáticas, se prescinde de ellas sin sustituto.',
    porque: 'PORQUE la abreviatura de contrato volvía obligatoria «una sola palabra en mayúsculas», contradiciendo el «Se admite» de ritmo-y-estructura.md §7.',
  },
  {
    skill: 'comunicacion-formal-civica-writing',
    vieja: 'Desarrollar por segmentos de un asunto, con la prueba a la vista y la reformulación inmediata (secciones 4 y 6.4).',
    archivo: 'references/ritmo-y-estructura.md',
    textoRector: 'Un segmento trata un asunto y se cierra antes de pasar al siguiente.',
    porque: 'PORQUE bajo S9 el paso cita los encabezados literales de §4 («Filosofía estilística») y §6.4 («Desarrollo por segmentos») por separado y en orden.',
  },
  {
    skill: 'comunicacion-formal-impersonal-writing',
    vieja: 'Fijar la persona gramatical, el registro y los conectores (sección 4).',
    archivo: 'references/rasgos.md',
    textoRector: '## 4. Voz y registro',
    porque: 'PORQUE bajo S9 el paso cita literalmente el encabezado de §4 («Voz y registro») en lugar del resumen imperativo viejo.',
  },
  {
    skill: 'divulgacion-de-mecanismo-writing',
    vieja: 'Desarrollar en el orden por defecto: resultado, pregunta, caso mínimo, mecanismo real y consecuencia (sección 6.2).',
    archivo: 'references/voz-y-estructura.md',
    textoRector: 'La consecuencia práctica y lo que todavía no se sabe.',
    porque: 'PORQUE la abreviatura de contrato recortaba el quinto movimiento («y lo que todavía no se sabe») ya desarrollado completo en voz-y-estructura.md §6.2.',
  },
  {
    skill: 'divulgacion-por-lo-concreto-writing',
    vieja: 'Abrir por algo concreto y tender la bisagra hacia el autor (secciones 5.1 y 5.2).',
    archivo: 'references/movimientos.md',
    textoRector: '### 5.2. La bisagra: del incidente al autor',
    porque: 'PORQUE bajo S9 los pasos citan por separado los encabezados literales de §5.1 y §5.2 en el orden de movimientos.md.',
  },
  {
    skill: 'investigacion-con-evidencia-writing',
    vieja: 'Identificar el apartado y tomar su maquinaria (sección 9).',
    archivo: 'references/estructura-y-ejemplos.md',
    textoRector: '## 9. Los movimientos de la exposición',
    porque: 'PORQUE bajo S9 el paso cita literalmente el encabezado de §9 en lugar del resumen imperativo viejo.',
  },
  {
    skill: 'investigacion-con-evidencia-writing',
    vieja: 'Armar el periodo con subordinación, «cuyo», «ello» y punto y coma (sección 5).',
    archivo: 'references/ritmo-y-periodo.md',
    textoRector: '### 5.3. «Cuyo» es la pieza que sostiene el periodo',
    porque: 'PORQUE bajo S9 el paso cita literalmente el encabezado de §5 («El periodo por dentro: con qué se arma la oración larga») en lugar del resumen imperativo viejo.',
  },
  {
    skill: 'spanish-writing',
    vieja: 'Fijar el contenido del original, que no cambia al reescribir (sección 2).',
    archivo: 'references/alcance-y-precedencia.md',
    textoRector: 'El contenido original se preserva intacto. Solo se modifica la forma, nunca el fondo.',
    porque: 'PORQUE bajo S9 el paso cita literalmente el encabezado de §2 («Principio fundamental») y la regla íntegra vive en alcance-y-precedencia.md §2.',
  },
];

/** Verifica que cada sustitución apunte a un archivo existente con su texto rector literal y su motivo. */
export function validarSustituciones(
  sustituciones: readonly Sustitucion[],
  cargar: (skill: string) => readonly ArchivoDeSkill[],
): string[] {
  const errores: string[] = [];
  const cache = new Map<string, readonly ArchivoDeSkill[]>();
  const leer = (skill: string) => {
    let docs = cache.get(skill);
    if (!docs) {
      docs = cargar(skill);
      cache.set(skill, docs);
    }
    return docs;
  };
  for (const s of sustituciones) {
    if (!s.porque.trim()) {
      errores.push(`${s.skill}: sustitución sin motivo («${s.vieja}»)`);
    }
    const docs = leer(s.skill);
    const target = docs.find((a) => a.file === s.archivo);
    if (!target) {
      errores.push(`${s.skill}: falta el archivo rector «${s.archivo}» para «${s.vieja}»`);
      continue;
    }
    const plano = target.content.replace(/\s+/gu, ' ');
    const rector = s.textoRector.replace(/\s+/gu, ' ');
    if (!plano.includes(rector)) {
      errores.push(`${s.skill}: falta el texto rector en «${s.archivo}»: «${s.textoRector}»`);
    }
  }
  return errores;
}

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
  umbralOrOpts: number | { umbral?: number; sustituciones?: readonly Sustitucion[] } = UMBRAL_SIMILITUD,
): ResultadoComparacion {
  const umbral = typeof umbralOrOpts === 'number' ? umbralOrOpts : (umbralOrOpts.umbral ?? UMBRAL_SIMILITUD);
  const sustituciones = typeof umbralOrOpts === 'number' ? [] : (umbralOrOpts.sustituciones ?? []);
  const sustitucionesPorNorm = new Map<string, Sustitucion>();
  for (const s of sustituciones) {
    sustitucionesPorNorm.set(normalizarRegla(s.vieja), s);
  }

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
  const sustituidas: HallazgoSustitucion[] = [];
  const posiblementePerdidas: HallazgoSupervivencia[] = [];
  const perdidas: HallazgoSupervivencia[] = [];

  for (const regla of reglasAntes) {
    if (normExactosDespues.has(regla.normalizado) || textoPlanoDespues.includes(regla.normalizado)) {
      conservadas.push(regla);
      continue;
    }

    const sust = sustitucionesPorNorm.get(regla.normalizado);
    if (sust) {
      const target = despues.find((a) => a.file === sust.archivo);
      const planoTarget = target ? target.content.replace(/\s+/gu, ' ') : '';
      const rector = sust.textoRector.replace(/\s+/gu, ' ');
      if (target && planoTarget.includes(rector)) {
        sustituidas.push({ regla, sustitucion: sust });
        continue;
      }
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

  return { conservadas, sustituidas, posiblementePerdidas, perdidas };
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

  const sustitucionesAplicables = SUSTITUCIONES.filter((s) => objetivo.includes(s.skill));
  if (sustitucionesAplicables.length > 0) {
    const erroresSust = validarSustituciones(sustitucionesAplicables, (skill) =>
      args.despues ? cargarDesdeGit(args.despues, skill, cwd) : cargarDesdeDisco(skill, cwd),
    );
    if (erroresSust.length > 0) {
      for (const e of erroresSust) console.error(`error: ${e}`);
      process.exit(1);
    }
  }

  let totalPerdidas = 0;
  let totalPosibles = 0;
  let totalSustituidas = 0;
  let totalConservadas = 0;
  const reporteJson: Record<string, ResultadoComparacion> = {};

  for (const skill of objetivo) {
    const archivosAntes = cargarDesdeGit(args.antes, skill, cwd);
    const archivosDespues = args.despues
      ? cargarDesdeGit(args.despues, skill, cwd)
      : cargarDesdeDisco(skill, cwd);
    const r = compararReglas(archivosAntes, archivosDespues, {
      sustituciones: SUSTITUCIONES.filter((s) => s.skill === skill),
    });
    reporteJson[skill] = r;
    totalConservadas += r.conservadas.length;
    totalSustituidas += r.sustituidas.length;
    totalPosibles += r.posiblementePerdidas.length;
    totalPerdidas += r.perdidas.length;

    if (!args.json) {
      const tramoSust = r.sustituidas.length > 0 ? `, sustituidas: ${r.sustituidas.length}` : '';
      console.log(
        `${skill}: conservadas: ${r.conservadas.length}${tramoSust}, posiblemente perdidas: ${r.posiblementePerdidas.length}, perdidas: ${r.perdidas.length}`,
      );
      for (const s of r.sustituidas) {
        console.log(`  [sustituida] (${s.regla.tipo}) ${s.regla.archivo}:${s.regla.linea}: ${s.regla.texto}`);
        console.log(`    rectora en ${s.sustitucion.archivo}: ${s.sustitucion.textoRector}`);
        console.log(`    ${s.sustitucion.porque}`);
      }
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
            sustituidas: totalSustituidas,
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
    const tramoSust = totalSustituidas > 0 ? `, sustituidas: ${totalSustituidas}` : '';
    console.log(
      `Total (${objetivo.length} skills): conservadas: ${totalConservadas}${tramoSust}, posiblemente perdidas: ${totalPosibles}, perdidas: ${totalPerdidas}`,
    );
  }

  process.exit(totalPerdidas > 0 ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
