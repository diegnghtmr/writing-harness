// La regla `parrafo-minimo` (y las demás `paragraph-length` con `min`) no trata
// encabezados ni líneas de metadatos como párrafos cortos, pero sigue avisando
// sobre prosa breve con puntuación terminal y sobre líneas sueltas sin párrafo.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

const CLI = join(import.meta.dirname, '..', 'src', 'cli.ts');

// Párrafo válido de más de 50 palabras, con oraciones de menos de 30 palabras.
const PARRAFO_VALIDO =
  'El estudio analiza la experiencia escolar en educación secundaria a partir de relatos recientes. ' +
  'La revisión reúne publicaciones revisadas por pares entre dos mil veinte y dos mil veinticinco. ' +
  'Los resultados muestran una diferencia clara entre el número de trabajos dedicados a docentes y a estudiantes. ' +
  'Esa diferencia permite discutir quién ocupa el centro del relato educativo.';

let dir: string;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'parrafo-minimo-'));
});

after(() => {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function correr(nombre: string, contenido: string, tono = 'comunicacion-formal-impersonal') {
  const ruta = join(dir, nombre);
  writeFileSync(ruta, contenido, 'utf8');
  const r = spawnSync(process.execPath, [CLI, ruta, '--tono', tono], {
    encoding: 'utf8',
    shell: false,
  });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
}

function hallazgos(salida: string, regla: string): string[] {
  return salida.split(/\r?\n/u).filter((l) => l.includes(`  ${regla}  `));
}

describe('parrafo-minimo y encabezados', () => {
  test('Resumen, Palabras clave y 1. Introducción seguidos de párrafo no avisan', () => {
    const texto = [
      'Resumen',
      PARRAFO_VALIDO,
      'Palabras clave: Investigación narrativa; Experiencia escolar; Educación secundaria; Voz del estudiantado; Análisis textual discursivo.',
      '1. Introducción',
      PARRAFO_VALIDO,
    ].join('\n\n');

    const r = correr('encabezados.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.deepEqual(hallazgos(r.stdout, 'parrafo-minimo'), [], r.stdout);
  });

  test('un párrafo breve de prosa terminado en punto sigue avisando', () => {
    const texto = 'Esta oración completa forma un párrafo breve que no llega al mínimo recomendado.';
    const r = correr('corto.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
  });

  test('una línea corta terminada en punto entre párrafos sigue avisando', () => {
    const texto = [PARRAFO_VALIDO, 'Esta frase queda suelta entre dos bloques.', PARRAFO_VALIDO].join('\n\n');
    const r = correr('intermedio.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
    assert.match(r.stdout, /Tiene 7\./u);
  });

  test('un título en forma de pregunta sigue avisando por cerrar con signo de interrogación', () => {
    const texto = ['¿Qué es la narrativa?', PARRAFO_VALIDO].join('\n\n');
    const r = correr('pregunta.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
  });

  test('un encabezado suelto al final sin párrafo siguiente sigue avisando', () => {
    const texto = [PARRAFO_VALIDO, 'Conclusión'].join('\n\n');
    const r = correr('huerfano.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
  });

  test('un bloque de varias líneas sin punto final sigue avisando', () => {
    const texto = ['Resumen\nSegunda línea del mismo bloque', PARRAFO_VALIDO].join('\n\n');
    const r = correr('multilinea.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
  });

  test('una línea sin punto final de diez palabras o más sigue avisando', () => {
    const texto = ['Uno dos tres cuatro cinco seis siete ocho nueve diez', PARRAFO_VALIDO].join('\n\n');
    const r = correr('diez-palabras.md', texto);
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'parrafo-minimo').length, 1, r.stdout);
  });

  test('investigacion-con-evidencia-parrafo-desarrolla comparte la exención de encabezados', () => {
    const texto = [
      'Resumen',
      PARRAFO_VALIDO,
      'Palabras clave: Investigación narrativa; Experiencia escolar; Educación secundaria; Voz del estudiantado; Análisis textual discursivo.',
      '1. Introducción',
      PARRAFO_VALIDO,
      'Una afirmación corta que no sostiene nada de nada.',
    ].join('\n\n');

    const r = correr('investigacion.md', texto, 'investigacion-con-evidencia');
    assert.equal(r.codigo, 0, r.stderr || r.stdout);
    assert.equal(hallazgos(r.stdout, 'investigacion-con-evidencia-parrafo-desarrolla').length, 1, r.stdout);
    assert.match(r.stdout, /Tiene 9\./u);
  });
});
