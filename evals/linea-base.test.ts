// Pruebas de la herramienta de línea base en CPU (`scripts/linea-base.ts`).
//
// Cada métrica se verifica contra valores calculados a mano sobre fixtures
// pequeños y controlados: dispersión de longitud de oración, tasas por mil
// palabras, percentiles con interpolación lineal R-7, MTLD bidireccional
// (umbral TTR 0,72; McCarthy y Jarvis 2010), conservación contra original
// (C30), procedencia y sensibilidad de la huella del conjunto de reglas.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { check } from '../src/check.ts';
import { REPO_ROOT } from '../src/skills.ts';
import { generarInforme, formatearInformeTexto } from '../scripts/linea-base/informe.ts';
import { leerManifiesto } from '../scripts/linea-base/manifiesto.ts';
import {
  METODO_PERCENTIL,
  calcularMtld,
  dispersionOraciones,
  medirTexto,
  percentil,
  tokenizarLexico,
} from '../scripts/linea-base/metricas.ts';
import { conjuntoDeReglasActual, huellaDeReglas } from '../scripts/linea-base/procedencia.ts';

const FIXTURES = join(REPO_ROOT, 'evals', 'fixtures', 'linea-base');
const CLI = join(REPO_ROOT, 'scripts', 'linea-base.ts');
const tmpDirs: string[] = [];

function crearTmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'wh-linea-base-test-'));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
});

function correrCli(args: readonly string[]): { status: number | null; stdout: string; stderr: string } {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/**
 * Implementación de referencia independiente de MTLD bidireccional
 * (McCarthy y Jarvis, 2010, umbral TTR = 0,72) para contrastar la del módulo.
 */
function mtldReferencia(tokens: readonly string[], umbral = 0.72): number {
  const unaDireccion = (seq: readonly string[]): number => {
    let factores = 0;
    let conteo = 0;
    const tipos = new Set<string>();
    for (const tok of seq) {
      conteo++;
      tipos.add(tok);
      if (tipos.size / conteo <= umbral) {
        factores++;
        tipos.clear();
        conteo = 0;
      }
    }
    if (conteo > 0) {
      const ttr = tipos.size / conteo;
      factores += (1 - ttr) / (1 - umbral);
    }
    if (factores === 0) return seq.length;
    return seq.length / factores;
  };
  return (unaDireccion(tokens) + unaDireccion([...tokens].reverse())) / 2;
}

function cerca(actual: number | null, esperado: number, tol = 1e-9, msg?: string): void {
  assert.notEqual(actual, null, msg ?? `se esperaba ${esperado} y dio null`);
  assert.ok(
    Math.abs((actual as number) - esperado) <= tol,
    msg ?? `esperado ${esperado}, obtenido ${actual} (diff ${Math.abs((actual as number) - esperado)})`,
  );
}

describe('percentiles (interpolación lineal R-7) y dispersión de oraciones', () => {
  test('declara el método de interpolación documentado', () => {
    assert.equal(METODO_PERCENTIL, 'interpolacion-lineal-r7');
  });

  test('percentil R-7 coincide con el cálculo a mano en arreglos pequeños', () => {
    assert.equal(percentil([], 50), null);
    assert.equal(percentil([7], 5), 7);
    assert.equal(percentil([7], 95), 7);

    // [5, 9, 10, 16]: n=4, n-1=3
    // P10 -> h=0.3 -> 5 + 0.3*(9-5) = 6.2
    // P50 -> h=1.5 -> 9 + 0.5*(10-9) = 9.5
    // P90 -> h=2.7 -> 10 + 0.7*(16-10) = 14.2
    cerca(percentil([16, 5, 10, 9], 10), 6.2);
    cerca(percentil([16, 5, 10, 9], 50), 9.5);
    cerca(percentil([16, 5, 10, 9], 90), 14.2);

    // [8, 9, 12, 15, 16]: n=5, n-1=4
    // P5  -> h=0.2 -> 8 + 0.2*(9-8) = 8.2
    // P95 -> h=3.8 -> 15 + 0.8*(16-15) = 15.8
    cerca(percentil([15, 9, 16, 12, 8], 5), 8.2);
    cerca(percentil([15, 9, 16, 12, 8], 50), 12);
    cerca(percentil([15, 9, 16, 12, 8], 95), 15.8);
  });

  test('dispersión de f1-corto.txt coincide exactamente con el cálculo a mano', () => {
    const texto = readFileSync(join(FIXTURES, 'f1-corto.txt'), 'utf8');
    const m = medirTexto(texto, {});
    // Oraciones: [5, 10, 9, 16], media=10, var=15.5, DE=sqrt(15.5), CV=sqrt(15.5)/10
    assert.equal(m.palabras, 40);
    assert.equal(m.oraciones.n, 4);
    cerca(m.oraciones.media, 10);
    cerca(m.oraciones.de, Math.sqrt(15.5));
    cerca(m.oraciones.cv, Math.sqrt(15.5) / 10);
    cerca(m.oraciones.p10, 6.2);
    cerca(m.oraciones.mediana, 9.5);
    cerca(m.oraciones.p90, 14.2);

    // Tasas exactas por 1.000 palabras (40 palabras -> factor 25)
    assert.equal(m.rasgos.conectores, 2);
    cerca(m.rasgos.conectoresPorMil, 50);
    assert.equal(m.rasgos.puntoYComa, 2);
    cerca(m.rasgos.puntoYComaPorMil, 50);
    assert.equal(m.rasgos.dosPuntos, 2);
    cerca(m.rasgos.dosPuntosPorMil, 50);

    // Advertencias del verificador en f1-corto.txt: densidad-de-conectores (50/1k > 25)
    // y parrafos-que-abren-con-conector (1/3 > 30%) -> 2 advertencias -> 50 por 1.000 palabras
    assert.equal(m.verificador.errores, 0);
    assert.equal(m.verificador.advertencias, 2);
    cerca(m.verificador.advertenciasPorMil, 50);
    cerca(m.verificador.porRegla['densidad-de-conectores']?.porMil ?? null, 25);
    cerca(m.verificador.porRegla['parrafos-que-abren-con-conector']?.porMil ?? null, 25);

    // Tamaños de párrafo: [15, 9, 16] -> ordenado [9, 15, 16]
    assert.deepEqual(m.tamanosParrafo, [15, 9, 16]);
  });

  test('excluye URLs y código en línea de conectores, punto y coma y dos puntos', () => {
    const texto = 'Visita https://ejemplo.org/a;b y corre `además; clave: valor` hoy.';
    const m = medirTexto(texto, {});
    assert.equal(m.rasgos.conectores, 0);
    assert.equal(m.rasgos.puntoYComa, 0);
    assert.equal(m.rasgos.dosPuntos, 0);
  });

  test('f2-raya.txt mide exactamente errores por 1.000 palabras y rasgos', () => {
    const texto = readFileSync(join(FIXTURES, 'f2-raya.txt'), 'utf8');
    const m = medirTexto(texto, {});
    // 20 palabras exactas (12 + 8), 2 rayas (no-raya -> error), 1 punto y coma, 0 conectores, 0 dos puntos
    assert.equal(m.palabras, 20);
    assert.equal(m.oraciones.n, 2);
    cerca(m.oraciones.media, 10);
    cerca(m.oraciones.de, 2);
    cerca(m.oraciones.cv, 0.2);

    const hallazgosEsperados = check(texto, {});
    const erroresEsperados = hallazgosEsperados.filter((f) => f.severity === 'error').length;
    assert.equal(erroresEsperados, 2);
    assert.equal(m.verificador.errores, 2);
    cerca(m.verificador.erroresPorMil, 100);
    assert.equal(m.verificador.porRegla['no-raya']?.errores, 2);
    cerca(m.verificador.porRegla['no-raya']?.porMil ?? null, 100);

    assert.equal(m.rasgos.conectores, 0);
    cerca(m.rasgos.conectoresPorMil, 0);
    assert.equal(m.rasgos.puntoYComa, 1);
    cerca(m.rasgos.puntoYComaPorMil, 50);
    assert.equal(m.rasgos.dosPuntos, 0);
    cerca(m.rasgos.dosPuntosPorMil, 0);
  });

  test('dispersionOraciones con entrada vacía devuelve n=0 y nulos', () => {
    const d = dispersionOraciones([]);
    assert.equal(d.n, 0);
    assert.equal(d.media, null);
    assert.equal(d.de, null);
    assert.equal(d.cv, null);
    assert.equal(d.p10, null);
    assert.equal(d.mediana, null);
    assert.equal(d.p90, null);
  });
});

describe('diversidad léxica MTLD (McCarthy y Jarvis 2010, TTR 0,72)', () => {
  test('coincide con el valor exacto derivado a mano y con la referencia independiente', () => {
    const texto = readFileSync(join(FIXTURES, 'f3-mtld.txt'), 'utf8');
    const tokens = tokenizarLexico(texto);
    assert.equal(tokens.length, 14);
    assert.deepEqual(tokens, [
      'alfa',
      'beta',
      'gamma',
      'alfa',
      'beta',
      'delta',
      'epsilon',
      'zeta',
      'delta',
      'epsilon',
      'eta',
      'theta',
      'iota',
      'eta',
    ]);

    // Derivación a mano:
    // Adelante: factor 1 (5 tokens), factor 2 (5 tokens), resto 4 tokens con TTR=3/4=0.75
    //   parcial = (1 - 0.75) / (1 - 0.72) = 25/28; total factores = 81/28 -> 14 / (81/28) = 392/81
    // Atrás: factor 1 (9 tokens, TTR=6/9), factor 2 (5 tokens, TTR=3/5) -> 14 / 2 = 7
    // Bidireccional: (392/81 + 7) / 2 = 959 / 162
    const r = calcularMtld(texto);
    assert.equal(r.tokens, 14);
    assert.equal(r.umbral, 0.72);
    cerca(r.adelante, 392 / 81);
    cerca(r.atras, 7);
    cerca(r.mtld, 959 / 162);
    cerca(r.mtld, mtldReferencia(tokens, 0.72));
  });

  test('texto sin repeticiones devuelve la longitud en tokens y texto vacío devuelve null', () => {
    const unico = calcularMtld('Uno dos tres cuatro cinco.');
    assert.equal(unico.tokens, 5);
    cerca(unico.mtld, 5);

    const vacio = calcularMtld('   12345 ... ');
    assert.equal(vacio.tokens, 0);
    assert.equal(vacio.mtld, null);
  });
});

describe('conservación contra original (C30) y agregación por grupo', () => {
  test('manifiesto JSON agrega exactamente grupos, distribuciones P5/P95 y conservación', () => {
    const manifiesto = leerManifiesto(join(FIXTURES, 'manifiesto.json'), FIXTURES);
    const informe = generarInforme(manifiesto);

    // Grupo `base`: f1-corto.txt (40 palabras) + f2-raya.txt (20 palabras) = 60 palabras
    const base = informe.grupos['base'];
    assert.ok(base !== undefined);
    assert.equal(base.archivos, 2);
    assert.equal(base.palabrasTotal, 60);
    assert.equal(base.verificador.erroresTotal, 2);
    cerca(base.verificador.erroresPorMil, 2000 / 60);

    // Oraciones del grupo base: [5, 8, 9, 10, 12, 16]
    assert.equal(base.oraciones.n, 6);
    cerca(base.oraciones.media, 10);
    cerca(base.oraciones.de, Math.sqrt(35 / 3));
    cerca(base.oraciones.cv, Math.sqrt(35 / 3) / 10);
    cerca(base.oraciones.p10, 6.5);
    cerca(base.oraciones.mediana, 9.5);
    cerca(base.oraciones.p90, 14.0);

    // Distribuciones por archivo en `base`: conectores [0, 50], punto y coma [50, 50], dos puntos [0, 50]
    cerca(base.distribuciones.conectoresPorMil.p5, 2.5);
    cerca(base.distribuciones.conectoresPorMil.p95, 47.5);
    cerca(base.distribuciones.puntoYComaPorMil.p5, 50);
    cerca(base.distribuciones.puntoYComaPorMil.p95, 50);
    cerca(base.distribuciones.dosPuntosPorMil.p5, 2.5);
    cerca(base.distribuciones.dosPuntosPorMil.p95, 47.5);

    // Tamaños de párrafo del grupo `base`: [8, 9, 12, 15, 16]
    assert.equal(base.distribuciones.tamanoParrafo.n, 5);
    cerca(base.distribuciones.tamanoParrafo.p5, 8.2);
    cerca(base.distribuciones.tamanoParrafo.mediana, 12);
    cerca(base.distribuciones.tamanoParrafo.p95, 15.8);
    assert.equal(base.conservacion, null);

    // Grupo `comunicacion-formal-impersonal`: toma el tono automáticamente y compara contra f4-original.txt
    const formal = informe.grupos['comunicacion-formal-impersonal'];
    assert.ok(formal !== undefined);
    assert.equal(formal.archivos, 2);
    const fiel = informe.archivos.find((a) => a.archivo === 'f4-fiel.txt');
    const alterado = informe.archivos.find((a) => a.archivo === 'f4-alterado.txt');
    assert.equal(fiel?.tono, 'comunicacion-formal-impersonal');
    assert.equal(fiel?.conservacion?.cambiosNoAutorizados, 0);
    assert.equal(fiel?.conservacion?.acepta, true);

    assert.equal(alterado?.tono, 'comunicacion-formal-impersonal');
    assert.ok((alterado?.conservacion?.cambiosNoAutorizados ?? 0) >= 4);
    assert.equal(alterado?.conservacion?.acepta, false);
    assert.ok((alterado?.conservacion?.porCategoria.fechas ?? 0) > 0);
    assert.ok((alterado?.conservacion?.porCategoria.unidades ?? 0) > 0);
    assert.ok((alterado?.conservacion?.porCategoria.nombres ?? 0) > 0);
    assert.ok((alterado?.conservacion?.porCategoria.citas ?? 0) > 0);

    assert.ok(formal.conservacion !== null);
    assert.equal(formal.conservacion.archivosConOriginal, 2);
    assert.equal(formal.conservacion.archivosAceptados, 1);
    assert.equal(formal.conservacion.acepta, false);
  });

  test('manifiesto CSV se lee igual que el JSON y produce informe de texto sin raya', () => {
    const manifiesto = leerManifiesto(join(FIXTURES, 'manifiesto.csv'), FIXTURES);
    assert.equal(manifiesto.entradas.length, 3);
    const informe = generarInforme(manifiesto);
    const texto = formatearInformeTexto(informe);
    assert.doesNotMatch(texto, /[—–]/u, 'el informe de texto no debe usar raya ni semirraya');
    assert.match(texto, /Procedencia/u);
    assert.match(texto, /McCarthy y Jarvis, 2010/u);
    assert.match(texto, /comunicacion-formal-impersonal/u);
  });
});

describe('procedencia y huella del conjunto de reglas', () => {
  test('el informe incluye commit del arnés, huella de reglas, versión de Node y sha256 de cada archivo', () => {
    const manifiesto = leerManifiesto(join(FIXTURES, 'manifiesto.json'), FIXTURES);
    const informe = generarInforme(manifiesto);
    const headEsperado = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();

    assert.equal(informe.procedencia.commitArnes, headEsperado);
    assert.match(informe.procedencia.huellaReglas, /^[0-9a-f]{64}$/u);
    assert.equal(informe.procedencia.versionNode, process.version);

    const hashF1 = createHash('sha256').update(readFileSync(join(FIXTURES, 'f1-corto.txt'))).digest('hex');
    const hashOrig = createHash('sha256').update(readFileSync(join(FIXTURES, 'f4-original.txt'))).digest('hex');
    assert.equal(informe.procedencia.archivos['f1-corto.txt']?.sha256, hashF1);
    assert.equal(informe.procedencia.archivos['f4-fiel.txt']?.originalSha256, hashOrig);
  });

  test('la huella del conjunto de reglas cambia al mutar una regex en memoria y se mantiene si nada cambia', () => {
    const original = conjuntoDeReglasActual();
    const huellaBase = huellaDeReglas(original);
    assert.equal(huellaDeReglas(conjuntoDeReglasActual()), huellaBase);

    // Copia con distinto orden de claves en el objeto superior: misma huella canónica
    const reordenado = {
      REGLAS_COMPARATIVAS: original.REGLAS_COMPARATIVAS,
      CASA: original.CASA,
      PERFILES: original.PERFILES,
      PASADAS: original.PASADAS,
      TONES: original.TONES,
      ANTI_SLOP: original.ANTI_SLOP,
      BASE_RULES: [...original.BASE_RULES],
    };
    assert.equal(huellaDeReglas(reordenado), huellaBase);

    // Mutación en memoria de la regex de una regla (source) -> la huella debe cambiar
    const idxPatron = original.BASE_RULES.findIndex((r) => r.kind === 'forbidden-pattern');
    assert.ok(idxPatron >= 0);
    const reglaOrig = original.BASE_RULES[idxPatron]!;
    assert.equal(reglaOrig.kind, 'forbidden-pattern');

    const conSourceMutado = {
      ...original,
      BASE_RULES: original.BASE_RULES.map((r, i) =>
        i === idxPatron ? { ...reglaOrig, pattern: new RegExp(`${reglaOrig.pattern.source}|mutacion`, reglaOrig.pattern.flags) } : r,
      ),
    };
    assert.notEqual(huellaDeReglas(conSourceMutado), huellaBase);

    // Mutación solo de flags de la regex -> la huella también debe cambiar
    const conFlagsMutados = {
      ...original,
      BASE_RULES: original.BASE_RULES.map((r, i) =>
        i === idxPatron ? { ...reglaOrig, pattern: new RegExp(reglaOrig.pattern.source, `${reglaOrig.pattern.flags}i`) } : r,
      ),
    };
    assert.notEqual(huellaDeReglas(conFlagsMutados), huellaBase);
  });
});

describe('CLI y códigos de salida', () => {
  test('sale con 0 y entrega JSON válido con --json', () => {
    const r = correrCli(['--dir', FIXTURES, '--manifiesto', join(FIXTURES, 'manifiesto.json'), '--json']);
    assert.equal(r.status, 0, r.stderr);
    const parsed = JSON.parse(r.stdout) as { procedencia: { huellaReglas: string }; grupos: Record<string, unknown> };
    assert.match(parsed.procedencia.huellaReglas, /^[0-9a-f]{64}$/u);
    assert.ok('base' in parsed.grupos);
    assert.ok('comunicacion-formal-impersonal' in parsed.grupos);
  });

  test('sale con 0 y entrega informe legible sin --json', () => {
    const r = correrCli(['--dir', FIXTURES, '--manifiesto', join(FIXTURES, 'manifiesto.csv')]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Procedencia/u);
    assert.match(r.stdout, /Resumen por grupo/u);
  });

  test('--help sale con 0', () => {
    const r = correrCli(['--help']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /--manifiesto/u);
  });

  test('manifiesto ausente sale con 2 y primera línea exacta en stderr', () => {
    const r = correrCli(['--dir', FIXTURES]);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.split('\n')[0], 'error: falta el manifiesto (--manifiesto <archivo>)');
  });

  test('manifiesto inexistente sale con 2 y primera línea exacta en stderr', () => {
    const falta = join(FIXTURES, 'no-existe.json');
    const r = correrCli(['--dir', FIXTURES, '--manifiesto', falta]);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.split('\n')[0], `error: no se pudo leer el manifiesto ${falta}: ENOENT`);
  });

  test('grupo desconocido sale con 2 y primera línea exacta en stderr', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'a.txt'), 'Hola mundo.\n', 'utf8');
    const man = join(dir, 'm.json');
    writeFileSync(man, JSON.stringify([{ archivo: 'a.txt', grupo: 'grupo-inventado' }]), 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man]);
    assert.equal(r.status, 2);
    assert.equal(
      r.stderr.split('\n')[0],
      'error: grupo desconocido en manifiesto: grupo-inventado (para a.txt). Decláralo en «grupos» o con --grupos, o usa un tono o categoría válidos.',
    );
  });

  test('tono desconocido en el manifiesto sale con 2 y primera línea exacta en stderr', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'a.txt'), 'Hola mundo.\n', 'utf8');
    const man = join(dir, 'm.json');
    writeFileSync(man, JSON.stringify([{ archivo: 'a.txt', grupo: 'base', tono: 'camus' }]), 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man]);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.split('\n')[0], 'error: tono desconocido en manifiesto: camus (para a.txt).');
  });

  test('archivo ilegible o ausente sale con 2 y primera línea exacta en stderr', () => {
    const dir = crearTmpDir();
    const man = join(dir, 'm.json');
    writeFileSync(man, JSON.stringify([{ archivo: 'fantasma.txt', grupo: 'base' }]), 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man]);
    assert.equal(r.status, 2);
    assert.equal(
      r.stderr.split('\n')[0],
      `error: no se pudo leer el archivo ${join(dir, 'fantasma.txt')}: ENOENT`,
    );
  });

  test('archivo no UTF-8 sale con 2 y primera línea exacta en stderr', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'malo.txt'), Buffer.from([0xff, 0xfe, 0x41, 0x00]));
    const man = join(dir, 'm.json');
    writeFileSync(man, JSON.stringify([{ archivo: 'malo.txt', grupo: 'base' }]), 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man]);
    assert.equal(r.status, 2);
    assert.equal(
      r.stderr.split('\n')[0],
      `error: el archivo ${join(dir, 'malo.txt')} está en UTF-16 LE, no en UTF-8.`,
    );
  });

  test('CSV con --grupos acepta etiquetas de género declaradas por CLI', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'nota.md'), 'El informe describe tres casos claros.\n', 'utf8');
    const man = join(dir, 'm.csv');
    writeFileSync(man, 'archivo,grupo\nnota.md,noticia\n', 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man, '--grupos', 'noticia', '--json']);
    assert.equal(r.status, 0, r.stderr);
    const parsed = JSON.parse(r.stdout) as { grupos: Record<string, { archivos: number }> };
    assert.equal(parsed.grupos['noticia']?.archivos, 1);
  });

  test('grupo y tono contradictorios o extensión inválida salen con 2', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'a.txt'), 'Texto breve de prueba.\n', 'utf8');
    const man1 = join(dir, 'm1.json');
    writeFileSync(
      man1,
      JSON.stringify([{ archivo: 'a.txt', grupo: 'comunicacion-formal-impersonal', tono: 'critica-de-epoca' }]),
      'utf8',
    );
    const r1 = correrCli(['--dir', dir, '--manifiesto', man1]);
    assert.equal(r1.status, 2);
    assert.equal(
      r1.stderr.split('\n')[0],
      'error: grupo (comunicacion-formal-impersonal) y tono (critica-de-epoca) contradictorios en manifiesto para a.txt.',
    );

    writeFileSync(join(dir, 'b.bin'), 'binario', 'utf8');
    const man2 = join(dir, 'm2.json');
    writeFileSync(man2, JSON.stringify([{ archivo: 'b.bin', grupo: 'base' }]), 'utf8');
    const r2 = correrCli(['--dir', dir, '--manifiesto', man2]);
    assert.equal(r2.status, 2);
    assert.equal(
      r2.stderr.split('\n')[0],
      'error: extensión no soportada para b.bin: solo se admiten .txt y .md',
    );
  });

  test('original vacío sale con 2 y primera línea exacta en stderr', () => {
    const dir = crearTmpDir();
    writeFileSync(join(dir, 'a.txt'), 'Texto breve de prueba.\n', 'utf8');
    writeFileSync(join(dir, 'vacio.txt'), '   \n', 'utf8');
    const man = join(dir, 'm.json');
    writeFileSync(man, JSON.stringify([{ archivo: 'a.txt', grupo: 'base', original: 'vacio.txt' }]), 'utf8');
    const r = correrCli(['--dir', dir, '--manifiesto', man]);
    assert.equal(r.status, 2);
    assert.equal(
      r.stderr.split('\n')[0],
      `error: el original ${join(dir, 'vacio.txt')} está vacío: no hay nada que conservar.`,
    );
  });

  test('package.json declara el script linea-base', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    assert.equal(pkg.scripts?.['linea-base'], 'node scripts/linea-base.ts');
  });
});
