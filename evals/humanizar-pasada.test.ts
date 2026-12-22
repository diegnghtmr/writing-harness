// Humanizar es una pasada sobre la forma del autor, no una elección de tono.
//
// En la prueba final (serie 7) un agente que recibió solo «Humaniza el
// siguiente texto» cargó `investigacion-con-evidencia-writing` y midió con
// ese tono, por «el género académico». La regla que lo impide vive una sola
// vez en `redactar-espanol/references/modo-y-entrega.md`; acá se vigila que
// siga ahí, porque ningún verificador cuenta qué skills carga un agente.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { SKILLS_DIR } from '../src/skills.ts';

const plano = (s: string): string => s.replace(/\s+/gu, ' ').trim();
const MODO = plano(readFileSync(join(SKILLS_DIR, 'redactar-espanol', 'references', 'modo-y-entrega.md'), 'utf8'));

describe('humanizar sin pedir tono', () => {
  test('pedir solo humanizar no aplica ningún tono, ni por el género del texto', () => {
    assert.match(
      MODO,
      /Pedir solo humanizar no pide un tono: no se enruta ni se carga ninguno, ni siquiera por el género del texto, porque la forma es de su autor/u,
    );
  });

  test('se mide con la pasada de humanizar y sin tono, salvo que el usuario nombre uno', () => {
    assert.match(
      MODO,
      /se mide con la pasada de humanizar y sin tono, y solo si el usuario además pide o nombra un tono se aplica ese/u,
    );
  });

  test('la línea de entrega dice que no se aplicó ningún tono', () => {
    assert.match(
      MODO,
      /Al corregir, dice que no se aplicó ningún tono y por qué: la forma es de su autor\. Al solo humanizar, además nombra la pasada de humanizar, dice que no se aplicó ningún tono y da el motivo: el usuario pidió solo humanizar y la forma es de su autor/u,
    );
  });
});
