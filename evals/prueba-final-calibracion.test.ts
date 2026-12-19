// Calibración de la comprobación 6 («porqué») contra respuestas reales de la
// prueba final, etiquetadas a mano en evals/fixtures/prueba-final/porques.jsonl.
//
// Los casos marcados como «ambiguo» se excluyen del cálculo de precisión y
// exhaustividad, pero permanecen en el corpus para trazabilidad. Las cifras
// exactas quedan fijadas abajo para detectar cualquier regresión silenciosa.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';
import { daElPorque } from '../scripts/prueba-final/comprobaciones.ts';
import type { Variante } from '../scripts/prueba-final/variantes.ts';

type Muestra = {
  id: string;
  variante: string;
  clase: 'base' | 'tono' | 'pasada';
  skill: string | null;
  texto: string;
  daPorque: true | false | 'ambiguo';
  justificacion: string;
};

const cargarCorpus = (): Muestra[] => {
  const ruta = join(REPO_ROOT, 'evals', 'fixtures', 'prueba-final', 'porques.jsonl');
  return readFileSync(ruta, 'utf8')
    .trim()
    .split(/\r?\n/u)
    .map((linea) => JSON.parse(linea) as Muestra);
};

const varianteDe = (m: Muestra): Variante => ({
  id: m.variante,
  clase: m.clase,
  skill: m.skill,
  banderas: [],
});

const medir = (muestras: readonly Muestra[]) => {
  let tp = 0;
  let fn = 0;
  let tn = 0;
  let fp = 0;
  const falsosFallos: string[] = [];
  const falsosPases: string[] = [];
  for (const m of muestras) {
    if (m.daPorque === 'ambiguo') continue;
    const pred = daElPorque(m.texto, varianteDe(m));
    if (m.daPorque && pred) tp++;
    else if (m.daPorque && !pred) {
      fn++;
      falsosFallos.push(m.id);
    } else if (!m.daPorque && !pred) tn++;
    else {
      fp++;
      falsosPases.push(m.id);
    }
  }
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  return { tp, fn, tn, fp, precision, recall, falsosFallos, falsosPases };
};

describe('calibración del porqué en la comprobación 6', () => {
  const corpus = cargarCorpus();

  test('el corpus tiene respuestas reales etiquetadas y sin rutas locales ni rayas', () => {
    assert.equal(corpus.length, 141);
    assert.equal(corpus.filter((m) => m.daPorque === true).length, 116);
    assert.equal(corpus.filter((m) => m.daPorque === false).length, 16);
    assert.equal(corpus.filter((m) => m.daPorque === 'ambiguo').length, 9);
    for (const m of corpus) {
      assert.ok(m.justificacion.trim().length > 0, m.id);
      assert.doesNotMatch(m.texto, /\/home\/|\/users\/|diegnghtmr|pf-[0-9a-f]{8}/iu, m.id);
      assert.equal(m.texto.includes('\u2014'), false, m.id);
    }
  });

  test('precisión y exhaustividad exactas sobre las 132 respuestas no ambiguas', () => {
    // Las de la serie 6 se etiquetaron a ciegas, fuera de la muestra de
    // ajuste: el falso fallo que dejan es el que vuelve aviso la severidad.
    // Las tres de la serie 8 (claude/base/archivo, codex/humanizar chat y
    // archivo) se etiquetaron a ciegas antes de consultar el detector, pero
    // los ajustes de la tarea T38 se hicieron sobre ellas: dentro de la muestra.
    const r = medir(corpus);
    assert.deepEqual(r.falsosFallos, []);
    assert.deepEqual(r.falsosPases, []);
    assert.equal(r.tp, 116);
    assert.equal(r.fn, 0);
    assert.equal(r.tn, 16);
    assert.equal(r.fp, 0);
    assert.equal(r.precision, 1);
    assert.equal(r.recall, 1);
  });
});
