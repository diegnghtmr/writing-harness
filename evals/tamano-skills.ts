// Lógica y lista de transición del gate de tamaño de `skills/*/SKILL.md` (S7).
//
// Cada `SKILL.md` debe operar como contrato de ejecución compacto (máximo 1000
// tokens estimados), moviendo el detalle a `references/*.md` y las plantillas
// o muestras a `assets/`.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SKILLS_DIR, skillNames } from '../src/skills.ts';

/** Techo máximo de tamaño permitido para cada `SKILL.md`, en tokens estimados. */
export const MAX_TOKENS_SKILL = 1000;

/**
 * Relación bytes UTF-8 por token usada para estimar el tamaño de `SKILL.md`.
 * Calibrada sobre un recuento real de Codex: 107,5 KB ≈ 26.871 tokens (~4,00 B/token).
 */
export const BYTES_POR_TOKEN = 4;

/**
 * Skills cuya reducción a <= 1000 tokens todavía está en curso (T13 a T15).
 *
 * Esta lista solo puede encoger: el gate falla si una skill listada ya cabe en
 * 1000 tokens, si aparece una skill mayor a 1000 tokens sin listar, o si sobra
 * un nombre. Cuando queda vacía, el techo se exige sin excepciones.
 */
export const PENDIENTES_DE_ACHICAR: readonly string[] = [
  'anti-slop-espanol',
  'apa-espanol',
  'argumentacion-con-adversario-writing',
  'argumentacion-contra-doctrina-writing',
  'comunicacion-formal-civica-writing',
  'comunicacion-formal-impersonal-writing',
  'critica-de-epoca-writing',
  'critica-de-personaje-writing',
  'divulgacion-de-actualidad-writing',
  'divulgacion-de-fundamentos-writing',
  'divulgacion-de-mecanismo-writing',
  'divulgacion-para-actuar-writing',
  'divulgacion-por-lo-concreto-writing',
  'humanizar-espanol',
  'instruccion-de-metodo-writing',
  'investigacion-con-evidencia-writing',
  'redactar-espanol',
  'spanish-writing',
];

export type MedicionTamano = {
  skill: string;
  bytes: number;
  tokens: number;
};

export type ResultadoTamano = {
  excedidasSinListar: string[];
  pendientesYaChicas: string[];
  pendientesFantasmas: string[];
  pendientesDuplicadas: string[];
};

/** Estima los tokens de un texto o búfer usando `BYTES_POR_TOKEN` (redondeo al alza). */
export function estimarTokens(texto: string | Uint8Array): number {
  const bytes = typeof texto === 'string' ? Buffer.byteLength(texto, 'utf8') : texto.byteLength;
  return Math.ceil(bytes / BYTES_POR_TOKEN);
}

/** Mide el tamaño actual en bytes y tokens estimados de cada `SKILL.md`. */
export function medirSkillsActuales(dir: string = SKILLS_DIR): MedicionTamano[] {
  return skillNames(dir).map((skill) => {
    const bytes = readFileSync(join(dir, skill, 'SKILL.md')).byteLength;
    return { skill, bytes, tokens: Math.ceil(bytes / BYTES_POR_TOKEN) };
  });
}

/** Evalúa en las dos direcciones las mediciones contra la lista de pendientes. */
export function evaluarTamanoSkills(
  mediciones: readonly Pick<MedicionTamano, 'skill' | 'tokens'>[],
  pendientes: readonly string[],
  techo: number = MAX_TOKENS_SKILL,
): ResultadoTamano {
  const porSkill = new Map(mediciones.map((m) => [m.skill, m.tokens]));
  const vistos = new Set<string>();
  const pendientesDuplicadas: string[] = [];
  for (const nombre of pendientes) {
    if (vistos.has(nombre)) pendientesDuplicadas.push(nombre);
    vistos.add(nombre);
  }

  const excedidasSinListar = mediciones
    .filter((m) => m.tokens > techo && !vistos.has(m.skill))
    .map((m) => `${m.skill} (~${m.tokens} tok)`);

  const pendientesYaChicas = [...vistos]
    .filter((nombre) => {
      const tok = porSkill.get(nombre);
      return tok !== undefined && tok <= techo;
    })
    .map((nombre) => `${nombre} (~${porSkill.get(nombre)} tok)`);

  const pendientesFantasmas = [...vistos].filter((nombre) => !porSkill.has(nombre));

  return {
    excedidasSinListar,
    pendientesYaChicas,
    pendientesFantasmas,
    pendientesDuplicadas: [...new Set(pendientesDuplicadas)],
  };
}
