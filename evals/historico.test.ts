// El puente entre el nombre vigente de una skill y la clave con la que se midió.
//
// `src/corpus.ts` y `src/mediciones.ts` registran cada medición bajo el nombre
// que la skill tenía el día que se midió. No se pueden regenerar y su huella
// cubre el archivo entero, así que renombrar una skill no puede tocarlos. Lo que
// cambia es el puente: `evals/historico.ts`. Estas pruebas lo atan por los dos
// lados.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { CORPUS } from '../src/corpus.ts';
import { REPO_ROOT, skillNames } from '../src/skills.ts';
import { CLAVE_HISTORICA, carpetaDeClave, claveDeCorpus, skillDeCorpus } from './historico.ts';
import { RETIRADAS } from './retiradas.ts';

const pares = Object.entries(CLAVE_HISTORICA);

describe('el puente entre nombre vigente y clave histórica', () => {
  test('toda clave histórica del puente tiene corpus en el manifiesto', () => {
    const conCorpus = new Set(CORPUS.map((c) => c.skill));
    assert.deepEqual(
      pares.filter(([, clave]) => !conCorpus.has(clave)),
      [],
      'el puente apunta a una clave que el manifiesto no registra',
    );
  });

  test('ninguna clave histórica se repite: el puente es invertible', () => {
    const claves = pares.map(([, clave]) => clave);
    assert.equal(new Set(claves).size, claves.length);
  });

  test('el puente no toca las skills retiradas', () => {
    assert.deepEqual(
      pares.filter(([nuevo, clave]) => RETIRADAS.has(nuevo) || RETIRADAS.has(clave)),
      [],
    );
  });

  test('de cada par vive exactamente uno: el nombre nuevo o el histórico', () => {
    // Antes del renombre vive el histórico; después, el nuevo. Que vivan los dos
    // es una carpeta copiada en vez de movida, y que no viva ninguno es una
    // skill perdida en el camino. Las dos se delatan acá.
    const vivas = new Set(skillNames());
    assert.deepEqual(
      pares.filter(([nuevo, clave]) => vivas.has(nuevo) === vivas.has(clave)),
      [],
    );
  });

  test('el puente cubre exactamente los corpus no retirados', () => {
    // Las pruebas de carpetas solo ven un par olvidado cuando su carpeta ya se
    // movió. Esta lo ve antes: todo corpus vigente tiene su par.
    const activos = CORPUS.map((c) => c.skill).filter((s) => !RETIRADAS.has(s)).sort();
    assert.equal(activos.length, 12);
    assert.deepEqual(pares.map(([, clave]) => clave).sort(), activos);
    for (const nombre of ['camus-writing', 'comunicacion-formal-impersonal-writing']) {
      assert.equal(claveDeCorpus(nombre), nombre);
      assert.equal(skillDeCorpus(nombre), nombre);
    }
  });

  test('los nombres nuevos siguen el patrón que leen los gates', () => {
    for (const [nuevo] of pares) {
      assert.match(nuevo, /^[a-z]+(?:-[a-z]+)*-writing$/u, nuevo);
    }
  });

  test('claveDeCorpus y skillDeCorpus son inversas y la identidad fuera del puente', () => {
    for (const [nuevo, clave] of pares) {
      assert.equal(claveDeCorpus(nuevo), clave);
      assert.equal(skillDeCorpus(clave), nuevo);
    }
    assert.equal(claveDeCorpus('camus-writing'), 'camus-writing');
    assert.equal(skillDeCorpus('kenway-writing'), 'kenway-writing');
  });

  test('carpetaDeClave devuelve la carpeta que existe, antes y después del renombre', () => {
    assert.equal(carpetaDeClave('fonda-writing', new Set(['fonda-writing'])), 'fonda-writing');
    assert.equal(
      carpetaDeClave('fonda-writing', new Set(['divulgacion-por-lo-concreto-writing'])),
      'divulgacion-por-lo-concreto-writing',
    );
    assert.equal(carpetaDeClave('kenway-writing', new Set()), 'kenway-writing');
    // Con la carpeta real del repositorio, toda clave del puente resuelve a una
    // carpeta que existe.
    const vivas = new Set(skillNames());
    for (const [, clave] of pares) assert.ok(vivas.has(carpetaDeClave(clave, vivas)), clave);
  });

  test('cada skill viva con corpus lo encuentra a través del puente', () => {
    const conCorpus = new Set(CORPUS.map((c) => c.skill));
    // camus se construyó sobre prosa publicada, no sobre un corpus reunido, y
    // `spanish-writing` es la base normativa, no un tono. Ninguna otra skill de
    // tono puede quedar sin corpus: sería un renombre que olvidó el puente.
    const SIN_CORPUS = new Set(['camus-writing', 'comunicacion-formal-impersonal-writing', 'spanish-writing']);
    assert.deepEqual(
      skillNames().filter((s) => s.endsWith('-writing') && !conCorpus.has(claveDeCorpus(s)) && !SIN_CORPUS.has(s)),
      [],
    );
  });
});

describe('los gates que cruzan nombre y medición leen por el puente', () => {
  // Un gate que compara `skillNames()` con `CORPUS` sin pasar por el puente
  // funciona hasta el día del renombre y ese día falla por el motivo equivocado.
  for (const archivo of ['corpus.test.ts', 'asunto.test.ts', 'registro.ts', 'mediciones.test.ts']) {
    test(`${archivo} importa el puente`, () => {
      const src = readFileSync(join(REPO_ROOT, 'evals', archivo), 'utf8');
      assert.match(src, /from '\.\/historico\.ts'/u);
    });
  }
});
