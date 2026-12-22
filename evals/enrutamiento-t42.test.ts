// Qué pedidos quedan fuera de catálogo, dicho donde lo lee quien extrae los rasgos (T42).
// Los puntos, las rutas y las exigencias no cambian.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';

const entrada = readFileSync(join(REPO_ROOT, 'skills', 'redactar-espanol', 'references', 'enrutamiento.md'), 'utf8');
const seccion22 = entrada.split('### 2.2.')[1]!.split('### 2.3.')[0]!.replace(/\s+/gu, ' ');

describe('T42: qué queda fuera de catálogo', () => {
  test('la sección 2.2 nombra las tres clases y cómo se declaran', () => {
    assert.match(seccion22, /Queda fuera de catálogo, con propósito «otro» y sin rasgos de forma, el pedido que/u);
    assert.match(seccion22, /solo corrige, traduce o retoca un texto sin pedir otro tono/u);
    assert.match(seccion22, /no pide un texto para que alguien lo lea, como código, archivos, diapositivas o configuración/u);
    assert.match(seccion22, /pide un género que no está en la lista, como poesía o cuento/u);
  });

  test('una presentación que explica un tema sigue en el catálogo', () => {
    assert.match(seccion22, /Una presentación que explica un tema sí entra, con propósito «explicar»\./u);
  });
});
