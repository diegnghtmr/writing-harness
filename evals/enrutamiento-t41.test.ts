// Definiciones que lee quien extrae los rasgos de un pedido (T41, a-b).
// Los puntos, las rutas y las exigencias no cambian.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { RUTAS, sugerirTono } from '../src/enrutamiento.ts';
import { REPO_ROOT } from '../src/skills.ts';

const cli = join(REPO_ROOT, 'src', 'cli.ts');
const leer = (...partes: string[]) => readFileSync(join(REPO_ROOT, ...partes), 'utf8');
const plano = (texto: string) => texto.replace(/\s+/gu, ' ');
const entrada = () => leer('skills', 'redactar-espanol', 'references', 'enrutamiento.md');
const seccion22 = () => plano(entrada().split('### 2.2.')[1]!.split('### 2.3.')[0]!);

describe('T41 (a): cuándo vale fundamentos=si', () => {
  test('la sección 2.2 define el rasgo y sus exclusiones', () => {
    assert.match(
      seccion22(),
      /`fundamentos` vale «si» cuando el pedido pide explicar, resumir o presentar un concepto, una teoría, un proceso o una materia de estudio, de cualquier campo\./u,
    );
    assert.match(
      seccion22(),
      /No se marca en noticias, biografías, descripciones de lugares o costumbres, guías de compra ni en textos con bibliografía o con datos propios del autor\./u,
    );
  });

  test('la fila del tono, el punto 5 y la ayuda nombran la materia de estudio', () => {
    const uso = /un concepto, una teoría, un proceso o una materia de estudio/u;
    const cuando = RUTAS.find((r) => r.tono === 'divulgacion-de-fundamentos')!.cuando;
    assert.match(cuando, uso);
    const fila = entrada().split('\n').find((l) => l.startsWith('| `divulgacion-de-fundamentos-writing` |'))!;
    assert.ok(fila.includes(cuando));
    assert.match(plano(entrada().split('\n5. ')[1]!.split('\n6. ')[0]!), uso);
    const ayuda = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8', shell: false });
    assert.ok(ayuda.stdout.includes(cuando));
  });

  test('la precondición del tono admite la materia de estudio sin afirmar que se midió', () => {
    const rasgos = leer('skills', 'divulgacion-de-fundamentos-writing', 'references', 'rasgos.md');
    const precondicion = plano(rasgos.split('**Precondición de forma:**')[1]!.split('\n## ')[0]!);
    assert.match(precondicion, /un concepto, una teoría, un proceso o una materia de estudio/u);
    assert.match(precondicion, /El corpus midió solo computación/u);
  });
});

describe('T41 (b), corregida por T43: el propósito de un resumen', () => {
  test('la sección 2.2 define resumir un tema como explicar y deja otro lo demás', () => {
    assert.match(seccion22(), /Resumir un tema cuenta como propósito «explicar»\./u);
    assert.match(
      seccion22(),
      /Acortar o retocar un texto propio del usuario, o un texto que no está a la vista, sigue siendo «otro»\./u,
    );
  });
});

describe('T41: lo que no cambia', () => {
  test('explicar solo sigue en tono por decidir (D18)', () => {
    const s = sugerirTono({ proposito: 'explicar' });
    assert.equal(s.destino, 'tono-por-decidir');
    assert.equal(s.tono, null);
    const r = spawnSync(process.execPath, [cli, '--enrutar', 'proposito=explicar'], { encoding: 'utf8', shell: false });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /tono por decidir/iu);
  });

  test('explicar con fundamentos=si enruta a fundamentos', () => {
    assert.equal(sugerirTono({ proposito: 'explicar', fundamentos: 'si' }).tono, 'divulgacion-de-fundamentos');
  });

  test('investigar sigue en investigacion y el ensayo en critica-y-ensayo, aun con fundamentos=si', () => {
    assert.equal(sugerirTono({ proposito: 'investigar', fundamentos: 'si' }).categoria, 'investigacion');
    assert.equal(sugerirTono({ proposito: 'interpretar', fundamentos: 'si' }).categoria, 'critica-y-ensayo');
  });

  test('un texto propio que se acorta (otro) queda fuera de catálogo', () => {
    assert.equal(sugerirTono({ proposito: 'otro' }).destino, 'fuera-de-catalogo');
  });
});
