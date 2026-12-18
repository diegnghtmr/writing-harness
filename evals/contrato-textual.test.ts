// Puerta mecánica del contrato de uso (S7, T18).
//
// Tres rondas de verificación encontraron líneas del contrato de uso que eran
// abreviaturas escritas por un modelo de una regla de `references/`, y cada una
// perdió un calificador, una excepción, una condición o un alcance. Corregirlas
// de a una no converge, así que este archivo lo vuelve mecánico: en el contrato
// de cada skill no hay reglas parafraseadas.
//
// Se miden las viñetas de «Reglas duras», las celdas «Acción» de «Decisiones» y
// la sección «Entrega». A cada una se le quita el puntero final «(sección N)» y
// se parte en cláusulas por «;» y por punto final de oración. Cada cláusula
// tiene que ser una de estas dos cosas:
//
//   (a) IDÉNTICA, salvo espacios y mayúsculas, a una cláusula COMPLETA de algún
//       `references/*.md` de la misma skill, delimitada allí por puntuación de
//       oración, por «;», por una viñeta, un párrafo o una celda. Un trozo
//       sacado del medio de una oración de la referencia no cuenta: así se
//       perdían los calificadores.
//   (b) un puntero puro que no enuncia ninguna regla: «Citas: ver (secciones
//       9.1 y 9.2)» o «Ver sección 6.3».
//
// Los «Pasos» y la «Activación» no se exigen idénticos, pero no pueden enunciar
// una condición propia: una cláusula con calificador que no sea (a) ni (b) falla.
//
// No es el contrato de evidencia ni la forma del contrato, que vigila
// `contrato-de-uso.test.ts`.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { SKILLS_DIR, skillNames } from '../src/skills.ts';

const LF = (s: string) => s.replace(/\r\n/gu, '\n');

/** Mayúsculas, espacios y marcas de Markdown fuera; puntuación de borde fuera. */
export function normaliza(s: string): string {
  return s
    .replace(/\*\*|`/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLowerCase()
    .replace(/^[-–\s]+/u, '')
    .replace(/[\s.:;,]+$/u, '')
    .trim();
}

/**
 * Parte un texto en cláusulas: en cada «;» y en cada fin de oración (punto,
 * cierre de interrogación o de exclamación seguido de espacio y de una
 * mayúscula, una comilla de apertura, un signo de apertura, un dígito o un
 * paréntesis). Un punto seguido de minúscula («et al. y», «s. f. de») o pegado
 * a un dígito («4.822») no parte nada.
 */
export function clausulas(texto: string): string[] {
  return texto
    .replace(/\s+/gu, ' ')
    .split(/;\s*|(?<=[.?!])\s+(?=[A-ZÁÉÍÓÚÑ«¿¡"(\d])/u)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

/** Las unidades de un archivo Markdown: párrafo, viñeta, celda de tabla o encabezado. */
function unidades(md: string): string[] {
  const out: string[] = [];
  let actual: string[] = [];
  const cierra = () => {
    if (actual.length > 0) out.push(actual.join(' '));
    actual = [];
  };
  for (const linea of LF(md).split('\n')) {
    if (linea.trim() === '') {
      cierra();
    } else if (/^#{1,6}\s/u.test(linea)) {
      cierra();
      out.push(linea.replace(/^#{1,6}\s+(?:\d+(?:\.\d+)*\.?\s+)?/u, ''));
    } else if (linea.startsWith('|')) {
      cierra();
      if (/^\|[\s:|-]+\|?$/u.test(linea)) continue;
      for (const celda of linea.split('|')) if (celda.trim() !== '') out.push(celda);
    } else if (/^\s*(?:[-*]|\d+\.)\s+/u.test(linea)) {
      cierra();
      actual.push(linea.replace(/^\s*(?:[-*]|\d+\.)\s+/u, ''));
    } else {
      actual.push(linea);
    }
  }
  cierra();
  return out;
}

/**
 * Una etiqueta inicial («Regla operativa: …») no es parte de la regla, así que
 * la cláusula sin ella también cuenta como completa. Solo se admite una
 * etiqueta corta sin negación ni calificador: quitar «Lo que el registro no
 * admite:» sería perder justo el calificador.
 */
function sinEtiqueta(c: string): string | null {
  const m = /^([^:]{1,40}): (.+)$/u.exec(c);
  if (m === null) return null;
  const etiqueta = m[1] as string;
  if (etiqueta.split(' ').length > 3) return null;
  if (/\b(?:no|nunca|sin|ni|lo|que|salvo|solo|si|siempre)\b/iu.test(etiqueta)) return null;
  return m[2] as string;
}

const refsDe = (n: string) => {
  const dir = join(SKILLS_DIR, n, 'references');
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.md'))
        .sort()
        .map((f) => LF(readFileSync(join(dir, f), 'utf8')))
    : [];
};

type Corpus = { claves: Set<string>; originales: string[] };

/** Las cláusulas completas de las referencias de una skill. */
export function corpusDe(n: string): Corpus {
  const claves = new Set<string>();
  const originales: string[] = [];
  for (const md of refsDe(n)) {
    for (const u of unidades(md)) {
      for (const c of clausulas(u.replace(/\*\*/gu, ''))) {
        claves.add(normaliza(c));
        originales.push(c);
        const resto = sinEtiqueta(c);
        if (resto !== null) claves.add(normaliza(resto));
      }
    }
  }
  return { claves, originales };
}

/** El contrato de uso de un SKILL.md. */
export const contratoDe = (md: string): string =>
  /^## Contrato de uso\n([\s\S]*?)(?=^## |$(?![\s\S]))/mu.exec(LF(md))?.[1] ?? '';

/** El texto de una parte del contrato, hasta la parte siguiente. */
const parteDe = (contrato: string, nombre: string): string =>
  new RegExp(`^### ${nombre}\\n([\\s\\S]*?)(?=^### |(?![\\s\\S]))`, 'mu').exec(contrato)?.[1] ?? '';

const PUNTERO_FINAL = /\s*\(secci(?:ón|ones) [^)]+\)\.?\s*$/u;

/** Las viñetas de una parte, con sus líneas de continuación unidas. */
const vinetasDe = (t: string): string[] =>
  t
    .split(/^- /mu)
    .slice(1)
    .map((v) => v.replace(/\s+/gu, ' ').trim());

/** Las celdas «Acción» de la tabla de decisiones. */
const accionesDe = (t: string): string[] =>
  t
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) => l.split('|').slice(1, -1))
    .map((celdas) => (celdas[1] ?? '').trim())
    .filter((c) => c !== '');

/**
 * Cláusulas estructurales que no son reglas. Cada una dice POR QUÉ no se
 * mide. Se mantiene por debajo de 15 entradas: una lista larga sería otra
 * manera de parafrasear.
 */
export const PERMITIDAS: readonly { clausula: string; porque: string }[] = [
  {
    clausula: 'Cumplir «spanish-writing»',
    porque: 'Es el puntero a la skill base, que se carga aparte; la regla vive en esa skill y no en las referencias del tono.',
  },
  {
    clausula: 'Aplicar «spanish-writing»',
    porque: 'Variante del puntero a la skill base; igual que la anterior, no enuncia nada que se pueda abreviar.',
  },
  {
    clausula: 'Otro tono',
    porque: 'Enrutamiento: dice a dónde se va, no qué regla rige; la condición del enrutamiento va en la Activación y en referencias.',
  },
  {
    clausula: 'Otra skill',
    porque: 'Enrutamiento hacia otra skill; no es una regla del texto.',
  },
  {
    clausula: 'No corresponde',
    porque: 'Resultado de enrutamiento de una fila de decisión; la condición está en la columna Situación, que se cita de la referencia.',
  },
];

const ETIQUETA_SIN_REGLA = /\b(?:nunca|siempre|no|ni|salvo|solo|prohib\w*|si|cuando|aunque)\b/iu;

/** ¿La cláusula es un puntero puro? «Ver sección 6.3», «Citas: ver (secciones 9.1 y 9.2)». */
export function esPuntero(c: string): boolean {
  const n = normaliza(c);
  const m = /^(?:([^:]{1,180}): )?(ver|leer)(?: (?:entera|enteras|entero|enteros))?(?: secci(?:ón|ones) \d+(?:\.\d+)*(?:(?: y |, | a )\d+(?:\.\d+)*)*)?$/u.exec(
    n,
  );
  if (m === null) return false;
  const etiqueta = m[1];
  return etiqueta === undefined || (etiqueta.split(' ').length <= 25 && !ETIQUETA_SIN_REGLA.test(etiqueta));
}

const esPermitida = (c: string) => PERMITIDAS.some((p) => normaliza(p.clausula) === normaliza(c));

const tokens = (s: string) => new Set(normaliza(s).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2));

/** La cláusula de referencia más parecida, para el mensaje de fallo. */
function masCercana(c: string, originales: string[]): string {
  const a = tokens(c);
  let mejor = '';
  let mejorPuntaje = -1;
  for (const o of originales) {
    const b = tokens(o);
    let comunes = 0;
    for (const t of a) if (b.has(t)) comunes++;
    const puntaje = comunes / (a.size + b.size - comunes || 1);
    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje;
      mejor = o;
    }
  }
  return mejor;
}

export type Fallo = { skill: string; parte: string; clausula: string; cercana: string };

/** Las cláusulas de un texto del contrato que no son (a), (b) ni permitidas. */
export function fallosDe(skill: string, parte: string, texto: string, corpus: Corpus): Fallo[] {
  const sinPuntero = texto.replace(PUNTERO_FINAL, '');
  const fallos: Fallo[] = [];
  if (esPuntero(texto) || esPuntero(sinPuntero)) return fallos;
  for (const c of clausulas(sinPuntero)) {
    if (corpus.claves.has(normaliza(c)) || esPuntero(c) || esPermitida(c)) continue;
    fallos.push({ skill, parte, clausula: c, cercana: masCercana(c, corpus.originales) });
  }
  return fallos;
}

/**
 * Marcas de condición, excepción o alcance. En «Pasos» y «Activación», que no
 * se exigen idénticas, una cláusula con alguna de ellas tiene que ser (a) o
 * (b): una condición abreviada es justo la pérdida que esta puerta cierra.
 */
const CALIFICADOR =
  /\b(?:nunca|siempre|solo|salvo|excepto|a menos|aunque|cuando|si|ni|no|sin|máximo|como máximo|al menos|a lo sumo)\b|(?<!caso )\bmínimo\b|\d/iu;

/** Cláusulas con calificador, en una parte que no se exige idéntica, que no son (a), (b) ni permitidas. */
export function calificadoresSueltos(skill: string, parte: string, texto: string, corpus: Corpus): Fallo[] {
  const fallos: Fallo[] = [];
  const sinPunteros = texto.replace(/\(secci(?:ón|ones) [^)]+\)/gu, '').replace(/^\d+\. /gmu, '');
  for (const c of clausulas(sinPunteros)) {
    if (corpus.claves.has(normaliza(c)) || esPuntero(c) || esPermitida(c)) continue;
    if (CALIFICADOR.test(c)) fallos.push({ skill, parte, clausula: c, cercana: masCercana(c, corpus.originales) });
  }
  return fallos;
}

/** Todas las cláusulas que fallan en una skill, con la parte del contrato a que pertenecen. */
export function evaluar(skill: string): Fallo[] {
  const md = LF(readFileSync(join(SKILLS_DIR, skill, 'SKILL.md'), 'utf8'));
  const contrato = contratoDe(md);
  const corpus = corpusDe(skill);
  const fallos: Fallo[] = [];
  for (const v of vinetasDe(parteDe(contrato, 'Reglas duras'))) fallos.push(...fallosDe(skill, 'Reglas duras', v, corpus));
  for (const a of accionesDe(parteDe(contrato, 'Decisiones'))) fallos.push(...fallosDe(skill, 'Decisiones', a, corpus));
  fallos.push(...fallosDe(skill, 'Entrega', parteDe(contrato, 'Entrega').replace(/\s+/gu, ' ').trim(), corpus));
  fallos.push(
    ...calificadoresSueltos(skill, 'Pasos', parteDe(contrato, 'Pasos'), corpus),
    ...calificadoresSueltos(skill, 'Activación', parteDe(contrato, 'Activación'), corpus),
  );
  return fallos;
}

const mensaje = (f: Fallo) => `${f.skill} [${f.parte}]: «${f.clausula}»\n    más cercana en references/: «${f.cercana}»`;

describe('cada cláusula del contrato es de references/ o es un puntero', () => {
  test('hay skills que revisar', () => {
    assert.equal(skillNames().length, 18);
  });

  for (const n of skillNames()) {
    test(n, () => {
      const fallos = evaluar(n);
      assert.equal(fallos.length, 0, `${fallos.length} cláusulas fuera:\n  ${fallos.map(mensaje).join('\n  ')}`);
    });
  }
});

describe('la puerta caza lo que dice cazar', () => {
  const corpus = (...frases: string[]): Corpus => {
    const claves = new Set<string>();
    for (const f of frases) for (const c of clausulas(f)) claves.add(normaliza(c));
    return { claves, originales: frases };
  };
  const ref = corpus(
    'Nunca se tutea al lector, salvo en el consejo directo; el cierre no resume. Una oración nunca pasa de 40 palabras.',
  );

  test('una cláusula completa de la referencia pasa, con otra capitalización y espacios', () => {
    assert.deepEqual(fallosDe('x', 'Reglas duras', 'el cierre   NO resume (sección 3)', ref), []);
    assert.deepEqual(fallosDe('x', 'Reglas duras', 'Nunca se tutea al lector, salvo en el consejo directo (sección 3)', ref), []);
  });

  test('una cláusula sin su excepción falla aunque sea un trozo de la referencia', () => {
    const f = fallosDe('x', 'Reglas duras', 'Nunca se tutea al lector (sección 3)', ref);
    assert.equal(f.length, 1);
    assert.match(f[0]?.cercana ?? '', /salvo en el consejo directo/u);
  });

  test('una cláusula con un calificador de más falla', () => {
    assert.equal(fallosDe('x', 'Reglas duras', 'Nunca se tutea al lector ni al público (sección 3)', ref).length, 1);
  });

  test('un punto con minúscula detrás, un dígito o una abreviatura no parten la cláusula', () => {
    assert.deepEqual(clausulas('Con «et al.» y «s. f.» cabe; otra cosa. Otra más'), ['Con «et al.» y «s. f.» cabe', 'otra cosa.', 'Otra más']);
    assert.deepEqual(clausulas('Hay 4.822 oraciones. Ninguna sobra'), ['Hay 4.822 oraciones.', 'Ninguna sobra']);
  });

  test('un puntero puro pasa y uno que enuncia una regla no', () => {
    for (const p of ['Ver sección 6.3', 'Citas: ver secciones 9.1 y 9.2', 'Citas: ver', 'Ver']) assert.ok(esPuntero(p), p);
    for (const p of ['Nunca citar: ver sección 6.3', 'Ver sección 6.3 y no tutear', 'Citar sin fuente']) assert.ok(!esPuntero(p), p);
    assert.deepEqual(fallosDe('x', 'Reglas duras', 'Citas: ver (secciones 9.1 y 9.2)', ref), []);
  });

  test('en Pasos una condición abreviada falla y un imperativo sin condición pasa', () => {
    assert.equal(calificadoresSueltos('x', 'Pasos', '1. Cerrar sin recapitular (sección 5)', ref).length, 1);
    assert.deepEqual(calificadoresSueltos('x', 'Pasos', '1. Cerrar con la consecuencia (sección 5)', ref), []);
  });

  test('la lista permitida es corta y cada entrada dice por qué', () => {
    assert.ok(PERMITIDAS.length < 15, `${PERMITIDAS.length} entradas`);
    for (const p of PERMITIDAS) assert.ok(p.porque.trim().length > 20, p.clausula);
  });
});
