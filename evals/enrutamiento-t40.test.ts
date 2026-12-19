// Arreglos del enrutador tras la medición con pedidos reales (T40, a-d).
// Cada caso entra por la interfaz pública: `sugerirTono` y el CLI `--enrutar`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { CATEGORIAS } from '../src/categorias.ts';
import { RUTAS, sugerirTono } from '../src/enrutamiento.ts';
import { REPO_ROOT } from '../src/skills.ts';

const cli = join(REPO_ROOT, 'src', 'cli.ts');
const leer = (...partes: string[]) => readFileSync(join(REPO_ROOT, ...partes), 'utf8');
const ruta = (tono: string) => RUTAS.find((r) => r.tono === tono)!;

describe('T40 (a): por-lo-concreto exige su propio rasgo, no el propósito solo', () => {
  test('explicar o informar sin rasgos de forma: tono por decidir en divulgacion', () => {
    for (const proposito of ['explicar', 'informar'] as const) {
      const s = sugerirTono({ proposito });
      assert.equal(s.destino, 'tono-por-decidir');
      assert.equal(s.categoria, 'divulgacion');
      assert.equal(s.tono, null);
    }
  });

  test('con divulgacion=si sigue enrutando a por-lo-concreto', () => {
    const s = sugerirTono({ proposito: 'explicar', divulgacion: 'si' });
    assert.equal(s.destino, 'enrutado');
    assert.equal(s.tono, 'divulgacion-por-lo-concreto');
  });

  test('un mecanismo sin lector ajeno al oficio no cae en por-lo-concreto', () => {
    const s = sugerirTono({ proposito: 'explicar', mecanismo: 'si' });
    assert.equal(s.destino, 'tono-por-decidir');
  });

  test('el CLI pide decidir el tono en lugar de elegir uno', () => {
    const r = spawnSync(process.execPath, [cli, '--enrutar', 'proposito=explicar'], { encoding: 'utf8', shell: false });
    assert.equal(r.status, 0);
    assert.doesNotMatch(r.stdout, /Tono: divulgacion-por-lo-concreto/u);
    assert.match(r.stdout, /divulgacion/u);
  });
});

describe('T40 (b): relatoPropio solo no reclama comunicacion-formal-impersonal', () => {
  test('relato propio en registro formal con otro propósito: categoría sí, tono por decidir', () => {
    const s = sugerirTono({ proposito: 'otro', registro: 'formal', relatoPropio: 'si' });
    assert.equal(s.destino, 'tono-por-decidir');
    assert.equal(s.categoria, 'comunicacion-formal');
  });

  test('con proposito=comunicar-formal sigue enrutando, con su motivo de primera persona', () => {
    const s = sugerirTono({ proposito: 'comunicar-formal', relatoPropio: 'si' });
    assert.equal(s.destino, 'enrutado');
    assert.equal(s.tono, 'comunicacion-formal-impersonal');
    assert.match(s.porque, /primera persona del singular/u);
  });

  test('relatoPropio=no con comunicar-formal sigue enrutando (se conserva el caso)', () => {
    const s = sugerirTono({ proposito: 'comunicar-formal', relatoPropio: 'no' });
    assert.equal(s.tono, 'comunicacion-formal-impersonal');
  });
});

describe('T40 (c): ensayo sobre un asunto reclama critica-y-ensayo', () => {
  test('la categoría y la tabla de la entrada definen interpretar como obra, época o asunto en ensayo', () => {
    assert.match(CATEGORIAS['critica-y-ensayo'].descripcion, /ensayo/u);
    assert.match(leer('skills', 'redactar-espanol', 'references', 'enrutamiento.md'), /Interpreta una obra, una época o un asunto/u);
  });

  test('proposito=interpretar sin obra ni época: critica-y-ensayo, tono por decidir', () => {
    const s = sugerirTono({ proposito: 'interpretar' });
    assert.equal(s.destino, 'tono-por-decidir');
    assert.equal(s.categoria, 'critica-y-ensayo');
    assert.deepEqual(s.tonosDeCategoria, ['critica-de-personaje', 'critica-de-epoca']);
  });
});

describe('T40 (d): fundamentos es de cualquier campo', () => {
  test('la ruta y su tabla no limitan los fundamentos a la computación', () => {
    const cuando = ruta('divulgacion-de-fundamentos').cuando;
    assert.doesNotMatch(cuando, /inform[aá]tica|computaci[oó]n/iu);
    assert.match(cuando, /cualquier campo/u);
  });

  test('la skill declara que se midió en computación y que sirve para cualquier campo', () => {
    const rasgos = leer('skills', 'divulgacion-de-fundamentos-writing', 'references', 'rasgos.md');
    assert.doesNotMatch(rasgos, /No se usa para[^.]*filos[óo]fica o human[íi]stica/u);
    assert.match(rasgos, /cualquier campo/u);
    assert.match(rasgos, /midi[óo][^.]*computaci[óo]n/u);
  });
});
