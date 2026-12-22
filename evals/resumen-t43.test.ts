// Resumir un texto pegado en el pedido: sin tono y por la vía de corregir (T43).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';

const plano = (...partes: string[]) => readFileSync(join(REPO_ROOT, ...partes), 'utf8').replace(/\s+/gu, ' ');
const referencia = (archivo: string) => plano('skills', 'redactar-espanol', 'references', archivo);

describe('T43: resumir un texto pegado', () => {
  test('el enrutamiento lo deja fuera de catálogo', () => {
    const seccion22 = referencia('enrutamiento.md').split('### 2.2.')[1]!.split('### 2.3.')[0]!;
    assert.match(seccion22, /Resumir un texto que el pedido trae pegado es «otro», sin rasgos de forma/u);
    assert.doesNotMatch(seccion22, /Resumir un texto expositivo cuenta/u);
  });

  test('el modo es corregir: no se pregunta el tono y los datos que quedan no cambian', () => {
    const modo = referencia('modo-y-entrega.md').split('## 3.')[0]!;
    const fila = modo.split('|').find((c) => c.includes('Corregir, revisar'))!;
    assert.match(fila, /resumir uno que el pedido trae pegado/u);
    assert.match(modo, /Un resumen puede dejar datos fuera, pero los que conserva no cambian\./u);
  });

  test('la guía no pide la comparación de datos al resumir, porque bloquearía cada omisión', () => {
    assert.match(plano('AGENTS.md'), /Al reescribir un original, salvo para resumirlo, pasa `--contra <original>`/u);
  });
});
