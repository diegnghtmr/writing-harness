// Procedencia y huella canónica del conjunto de reglas.
//
// Una línea base solo se puede comparar contra una corrida posterior si corrió
// con el mismo conjunto de reglas. `JSON.stringify` convierte cualquier `RegExp`
// en `{}` y pierde fuente y flags; acá se serializa cada valor de forma
// canónica (RegExp con `source` y `flags` ordenados, claves de objeto ordenadas)
// antes de calcular el sha256.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { REGLAS_COMPARATIVAS, type ReglaComparativa } from '../../src/fidelidad.ts';
import {
  ANTI_SLOP,
  BASE_RULES,
  CASA,
  PASADAS,
  PERFILES,
  TONES,
  type CapaSiempre,
  type Pasada,
  type Perfil,
  type Rule,
  type Tone,
} from '../../src/rules.ts';
import { REPO_ROOT } from '../../src/skills.ts';

export type ConjuntoDeReglas = {
  BASE_RULES: readonly Rule[];
  ANTI_SLOP: CapaSiempre;
  TONES: Readonly<Record<string, Tone>>;
  PASADAS: Readonly<Record<string, Pasada>>;
  PERFILES: Readonly<Record<string, Perfil>>;
  CASA: Readonly<Record<string, string>>;
  REGLAS_COMPARATIVAS: Readonly<Record<string, ReglaComparativa>>;
};

export type EstadoGit = {
  commit: string | null;
  sucio: boolean | null;
};

export function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function sha256Texto(texto: string): string {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

/**
 * Convierte cualquier valor de definición de reglas a una estructura JSON
 * canónica e insensible al orden de las claves de objeto.
 */
export function serializarCanonico(valor: unknown): unknown {
  if (valor === null || typeof valor === 'boolean' || typeof valor === 'string') return valor;
  if (typeof valor === 'number') return Object.is(valor, -0) ? 0 : valor;
  if (valor instanceof RegExp) {
    return {
      __tipo: 'RegExp',
      source: valor.source,
      flags: [...valor.flags].sort().join(''),
    };
  }
  if (valor instanceof Set) {
    const items = [...valor].map((v) => serializarCanonico(v));
    items.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return { __tipo: 'Set', valores: items };
  }
  if (Array.isArray(valor)) {
    return valor.map((v) => serializarCanonico(v));
  }
  if (typeof valor === 'object') {
    const out: Record<string, unknown> = {};
    for (const clave of Object.keys(valor as Record<string, unknown>).sort()) {
      const v = (valor as Record<string, unknown>)[clave];
      if (v === undefined) continue;
      out[clave] = serializarCanonico(v);
    }
    return out;
  }
  return String(valor);
}

/** Devuelve el conjunto vivo de reglas del arnés, en modo solo lectura. */
export function conjuntoDeReglasActual(): ConjuntoDeReglas {
  return {
    BASE_RULES,
    ANTI_SLOP,
    TONES,
    PASADAS,
    PERFILES,
    CASA,
    REGLAS_COMPARATIVAS,
  };
}

/** Huella sha256 de la serialización canónica de todas las definiciones de reglas. */
export function huellaDeReglas(conjunto: ConjuntoDeReglas = conjuntoDeReglasActual()): string {
  const json = JSON.stringify(serializarCanonico(conjunto));
  return sha256Texto(json);
}

/** Commit de HEAD y estado limpio/sucio del arnés según git. */
export function estadoGitArnes(repoRoot: string = REPO_ROOT): EstadoGit {
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const estado = execFileSync('git', ['status', '--porcelain'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return { commit: commit === '' ? null : commit, sucio: estado.length > 0 };
  } catch {
    return { commit: null, sucio: null };
  }
}
