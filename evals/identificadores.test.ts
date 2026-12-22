// Los identificadores de las reglas de tono usan el identificador funcional del
// tono, no el nombre retirado del autor o del corpus (L73 Q2).
//
// Este gate falla en las dos direcciones:
//   - ninguna regla viva puede empezar por un prefijo de tono retirado;
//   - toda regla que pertenece a un tono (salvo las cinco heredadas sin prefijo
//     de tono) tiene que empezar por `<id-funcional-del-tono>-`.
//
// La lista de prefijos retirados es literal a propósito y no sale de `TONES`:
// si saliera del registro actual, no podría detectar el regreso de un nombre
// viejo.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { REGLAS_COMPARATIVAS } from '../src/fidelidad.ts';
import { TONES, allRules } from '../src/rules.ts';

const PREFIJOS_RETIRADOS = [
  'fonda',
  'dotcsv',
  'bettatech',
  'freddy',
  'fonseca',
  'solitario',
  'catedra',
  'atenas',
  'han',
  'adria-sola',
  'camus',
  'schiavenato',
  'triangulacion',
] as const;

/**
 * Las cinco reglas de tono que nunca llevaron prefijo de tono y conservan su
 * identificador tal cual. La lista solo puede encoger o mantenerse igual: si
 * alguna desaparece, el test avisa.
 */
const REGLAS_DE_TONO_SIN_PREFIJO = new Set([
  'oracion-maxima',
  'parrafo-maximo',
  'parrafo-minimo',
  'coloquialismos',
  'reformuladores-presentes',
]);

function reglasConPrefijoRetirado(reglas: readonly { id: string }[]): string[] {
  return reglas
    .filter((r) => PREFIJOS_RETIRADOS.some((p) => r.id === p || r.id.startsWith(`${p}-`)))
    .map((r) => r.id);
}

function reglasDeTonoMalPrefijadas(
  tonos: Record<string, { rules: readonly { id: string }[] }>,
): string[] {
  const mal: string[] = [];
  for (const [tonoId, tono] of Object.entries(tonos)) {
    for (const r of tono.rules) {
      if (REGLAS_DE_TONO_SIN_PREFIJO.has(r.id)) continue;
      if (!r.id.startsWith(`${tonoId}-`)) {
        mal.push(`${tonoId}: ${r.id}`);
      }
    }
  }
  return mal;
}

describe('identificadores funcionales en reglas de tono (L73 Q2)', () => {
  test('ninguna regla viva empieza por un prefijo de tono retirado', () => {
    const todas = [...allRules(), ...Object.values(REGLAS_COMPARATIVAS)];
    assert.deepEqual(
      reglasConPrefijoRetirado(todas),
      [],
      'quedan reglas con prefijo de tono retirado',
    );
  });

  test('toda regla de tono prefijada empieza por el identificador funcional de su tono', () => {
    assert.deepEqual(
      reglasDeTonoMalPrefijadas(TONES),
      [],
      'estas reglas de tono no empiezan por el identificador funcional de su tono',
    );
  });

  test('la lista de excepciones sin prefijo solo nombra reglas de tono existentes', () => {
    const idsDeTono = new Set(Object.values(TONES).flatMap((t) => t.rules.map((r) => r.id)));
    const fantasmas = [...REGLAS_DE_TONO_SIN_PREFIJO].filter((id) => !idsDeTono.has(id));
    assert.deepEqual(fantasmas, []);
  });

  test('canario: el gate detecta prefijos retirados y prefijos que no corresponden al tono', () => {
    assert.deepEqual(
      reglasConPrefijoRetirado([
        { id: 'fonda-prueba' },
        { id: 'adria-sola-prueba' },
        { id: 'han-prueba' },
        { id: 'divulgacion-por-lo-concreto-prueba' },
      ]),
      ['fonda-prueba', 'adria-sola-prueba', 'han-prueba'],
    );

    assert.deepEqual(
      reglasDeTonoMalPrefijadas({
        'divulgacion-por-lo-concreto': {
          rules: [
            { id: 'divulgacion-por-lo-concreto-ok' },
            { id: 'fonda-vieja' },
            { id: 'prefijo-ajeno-regla' },
          ],
        },
      }),
      [
        'divulgacion-por-lo-concreto: fonda-vieja',
        'divulgacion-por-lo-concreto: prefijo-ajeno-regla',
      ],
    );
  });
});
