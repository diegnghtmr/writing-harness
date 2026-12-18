// Gate de tamaño de los contratos de ejecución (`skills/*/SKILL.md`).
//
// Cada `SKILL.md` es un contrato de ejecución para un agente y no puede pasar
// de 1000 tokens estimados (S7). Mientras T13 a T15 reducen las dieciocho
// skills actuales, `PENDIENTES_DE_ACHICAR` registra las que todavía exceden el
// techo y exige que la lista solo encoja: falla si aparece una skill grande sin
// listar, si una skill listada ya cabe en 1000 tokens, o si sobra un nombre.
// Cuando la lista queda vacía (o con `EXIGIR_TAMANO_SKILLS=1`), la prueba
// estricta corre sin omitirse.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BYTES_POR_TOKEN,
  MAX_TOKENS_SKILL,
  PENDIENTES_DE_ACHICAR,
  estimarTokens,
  evaluarTamanoSkills,
  medirSkillsActuales,
} from './tamano-skills.ts';

const medicionesActuales = medirSkillsActuales();
const excedidasActuales = medicionesActuales.filter((m) => m.tokens > MAX_TOKENS_SKILL);
const motivoOmision =
  PENDIENTES_DE_ACHICAR.length > 0 && process.env.EXIGIR_TAMANO_SKILLS !== '1'
    ? `pendientes de achicar (${PENDIENTES_DE_ACHICAR.length}): ${excedidasActuales
        .map((m) => `${m.skill} (~${m.tokens} tok)`)
        .join(', ')}`
    : false;

describe('lógica del gate de tamaño de SKILL.md', () => {
  test('estima tokens con BYTES_POR_TOKEN = 4 y techo exacto en 1000 tokens (4000 bytes)', () => {
    assert.equal(BYTES_POR_TOKEN, 4);
    assert.equal(MAX_TOKENS_SKILL, 1000);
    assert.equal(estimarTokens('a'.repeat(4000)), 1000);
    assert.equal(estimarTokens('a'.repeat(4001)), 1001);
    assert.equal(estimarTokens('ñ'.repeat(2000)), 1000);
    assert.equal(estimarTokens('ñ'.repeat(2001)), 1001);
  });

  test('falla si una skill no listada excede 1000 tokens', () => {
    const r = evaluarTamanoSkills(
      [
        { skill: 'chica', tokens: 450 },
        { skill: 'grande', tokens: 1001 },
      ],
      [],
    );
    assert.deepEqual(r.excedidasSinListar, ['grande (~1001 tok)']);
    assert.deepEqual(r.pendientesYaChicas, []);
  });

  test('falla si una skill listada en pendientes ya cabe en 1000 tokens', () => {
    const r = evaluarTamanoSkills(
      [
        { skill: 'ya-chica', tokens: 1000 },
        { skill: 'todavia-grande', tokens: 2500 },
      ],
      ['ya-chica', 'todavia-grande'],
    );
    assert.deepEqual(r.excedidasSinListar, []);
    assert.deepEqual(r.pendientesYaChicas, ['ya-chica (~1000 tok)']);
  });

  test('falla si la lista de pendientes nombra skills inexistentes o repetidas', () => {
    const r = evaluarTamanoSkills(
      [{ skill: 'grande', tokens: 2000 }],
      ['grande', 'grande', 'fantasma'],
    );
    assert.deepEqual(r.pendientesDuplicadas, ['grande']);
    assert.deepEqual(r.pendientesFantasmas, ['fantasma']);
  });

  test('pasa limpio cuando toda skill chica está fuera de la lista y toda grande está listada', () => {
    const r = evaluarTamanoSkills(
      [
        { skill: 'chica', tokens: 420 },
        { skill: 'grande', tokens: 3200 },
      ],
      ['grande'],
    );
    assert.deepEqual(r, {
      excedidasSinListar: [],
      pendientesYaChicas: [],
      pendientesFantasmas: [],
      pendientesDuplicadas: [],
    });
  });
});

describe('tamaño actual de skills/*/SKILL.md', () => {
  test('la lista PENDIENTES_DE_ACHICAR refleja exactamente las skills que hoy superan 1000 tokens', () => {
    const r = evaluarTamanoSkills(medicionesActuales, PENDIENTES_DE_ACHICAR);
    assert.deepEqual(r.excedidasSinListar, [], 'hay skills mayores a 1000 tokens fuera de PENDIENTES_DE_ACHICAR');
    assert.deepEqual(r.pendientesYaChicas, [], 'estas skills ya caben en 1000 tokens y deben salir de PENDIENTES_DE_ACHICAR');
    assert.deepEqual(r.pendientesFantasmas, [], 'sobran nombres inexistentes en PENDIENTES_DE_ACHICAR');
    assert.deepEqual(r.pendientesDuplicadas, [], 'hay nombres repetidos en PENDIENTES_DE_ACHICAR');
  });

  test(
    `ningún skills/*/SKILL.md supera ${MAX_TOKENS_SKILL} tokens`,
    { skip: motivoOmision },
    () => {
      assert.deepEqual(
        excedidasActuales.map((m) => `${m.skill} (~${m.tokens} tok)`),
        [],
        `estos SKILL.md superan ${MAX_TOKENS_SKILL} tokens (bytes/${BYTES_POR_TOKEN})`,
      );
    },
  );
});
