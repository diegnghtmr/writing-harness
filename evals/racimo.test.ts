// La regla de racimo (C11) y las frecuencias de documento (C26 a C29).
//
// El racimo es la primera regla que agrega a otras y la única que bloquea por
// coincidencia: cada señal suelta es `warning`, y la política dice que una sola
// aparición no prueba nada. Lo que se prueba acá es que la escalera se sube en
// el punto exacto, que cuenta señales DISTINTAS, que lleva la marca de
// provisional, y que `assertRules` rechaza una regla de la clase mal armada.
//
// «Pasaje» es una ventana deslizante de 3 párrafos consecutivos (D3 y su
// corrección: el documento entero no es un pasaje). Tres señales repartidas en
// los párrafos 1, 5 y 9 no se combinan. El 3 es provisional (D1).

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { check, conteos } from '../src/check.ts';
import {
  BASE_RULES,
  CONECTORES_DE_MOLDE,
  SENALES_DEL_RACIMO,
  allRules,
  assertRules,
  type DocumentFrequencyRule,
  type Rule,
  type SignalClusterRule,
} from '../src/rules.ts';
import { REPO_ROOT } from '../src/skills.ts';
import { violaciones } from './severidad.ts';

const humanizar = { pasadas: ['humanizar'] } as const;

// Una oración que dispara una sola señal cada una, comprobado más abajo.
const A = 'Los expertos señalan que el precio subió.'; // atribuciones-vagas
const B = 'Vamos a explorar cómo funciona el caché.'; // senalizacion
const C = 'Cerró debido al hecho de que llovía.'; // frases-de-relleno

const racimo = (t: string) => check(t, humanizar).filter((f) => f.rule === 'racimo-de-senales');
const reglaDeRacimo = () => BASE_RULES.find((r): r is SignalClusterRule => r.kind === 'signal-cluster')!;

// Relleno con una oración breve y otra larga, para que ninguna señal de documento
// (como `humanizar-varia-longitud`) se cuele en los párrafos de prueba.
const RELLENO_VARIADO =
  'La casa tiene una puerta verde. Al fondo del patio hay una ventana grande por la que entra la luz de la tarde cuando el sol baja detrás de los cerros del norte.';

describe('C11: el racimo escala por señales distintas', () => {
  test('las tres oraciones de prueba disparan cada una su señal y ninguna otra', () => {
    for (const [oracion, id] of [[A, 'atribuciones-vagas'], [B, 'senalizacion'], [C, 'frases-de-relleno']] as const) {
      const reglas = check(oracion, humanizar).map((f) => f.rule);
      assert.deepEqual(reglas, [id]);
    }
  });

  test('1 señal no escala: ni refuerzo ni bloqueo', () => {
    assert.deepEqual(racimo(A), []);
    assert.deepEqual(check(A, humanizar).filter((f) => f.severity === 'error'), []);
  });

  test('la misma señal repetida no suma: cuenta una vez', () => {
    // En párrafos distintos para no sumar `staccato`, que es otra señal.
    const cinco = [A, A, A, A, A].join('\n\n');
    assert.ok(check(cinco, humanizar).filter((f) => f.rule === 'atribuciones-vagas').length >= 5);
    assert.deepEqual(racimo(cinco), []);
  });

  test('2 señales refuerzan el aviso y siguen sin bloquear', () => {
    const f = racimo(`${A}\n\n${B}`);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
    assert.match(f[0]!.message, /coinciden 2 señales distintas: atribuciones-vagas, senalizacion/u);
    assert.match(f[0]!.message, /provisional/u);
    assert.deepEqual(check(`${A}\n\n${B}`, humanizar).filter((x) => x.severity === 'error'), []);
  });

  test('3 señales bloquean con error, listan las señales y llevan la marca provisional', () => {
    const f = racimo(`${A}\n\n${B}\n\n${C}`);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    assert.match(f[0]!.message, /coinciden 3 señales distintas: atribuciones-vagas, frases-de-relleno, senalizacion/u);
    assert.match(f[0]!.message, /provisional/u);
    assert.ok(f[0]!.fix.length > 0, 'un hallazgo sin arreglo propuesto no sirve');
    assert.equal(reglaDeRacimo().calibracion, 'provisional');
  });

  test('cada señal suelta sigue siendo warning aunque el racimo bloquee', () => {
    const f = check(`${A}\n\n${B}\n\n${C}`, humanizar);
    const sueltas = f.filter((x) => x.rule !== 'racimo-de-senales');
    assert.equal(sueltas.length, 3);
    assert.deepEqual([...new Set(sueltas.map((x) => x.severity))], ['warning']);
  });

  test('RED: tres señales lejanas (párrafos 1, 5 y 9) no se combinan ni bloquean', () => {
    const relleno = RELLENO_VARIADO;
    const lejos = [A, relleno, relleno, relleno, B, relleno, relleno, relleno, C].join('\n\n');
    assert.deepEqual(racimo(lejos), []);
    assert.deepEqual(check(lejos, humanizar).filter((f) => f.severity === 'error'), []);
  });

  test('tres señales dentro de una ventana de 3 párrafos bloquean, aunque haya texto antes y después', () => {
    const relleno = RELLENO_VARIADO;
    const t = [relleno, relleno, relleno, A, B, C, relleno, relleno, relleno].join('\n\n');
    const f = racimo(t);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    assert.match(f[0]!.message, /párrafos 4 a 6/u);
  });

  test('dos señales en una ventana y la tercera lejos solo refuerzan', () => {
    const relleno = RELLENO_VARIADO;
    const t = [A, B, relleno, relleno, relleno, relleno, relleno, C].join('\n\n');
    const f = racimo(t);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
    assert.match(f[0]!.message, /párrafos 1 a 3/u);
  });

  test('un texto de menos de 3 párrafos es una sola ventana', () => {
    const f = racimo(`${A} ${B} ${C}`);
    assert.equal(f[0]?.severity, 'error');
    assert.match(f[0]!.message, /párrafo 1 /u);
  });

  test('un texto de 2 párrafos es una sola ventana de 2', () => {
    const f = racimo(`${A} ${B}\n\n${C}`);
    assert.equal(f[0]?.severity, 'error');
    assert.match(f[0]!.message, /párrafos 1 a 2/u);
  });

  test('la ventana es de 3 párrafos y es provisional', () => {
    assert.equal(reglaDeRacimo().ventana, 3);
    assert.equal(reglaDeRacimo().calibracion, 'provisional');
  });

  test('sin la pasada, las señales de la pasada no corren y no suman', () => {
    assert.deepEqual(check(`${A}\n\n${B}\n\n${C}`).filter((f) => f.rule === 'racimo-de-senales'), []);
  });

  test('el hallazgo cae en la primera señal que coincide', () => {
    const f = racimo(`${A}\n\n${B}\n\n${C}`)[0]!;
    assert.equal(f.line, 1);
  });

  test('el único error de un texto de señales sueltas es el racimo', () => {
    const errores = check(`${A}\n\n${B}\n\n${C}`, humanizar).filter((f) => f.severity === 'error');
    assert.deepEqual(errores.map((f) => f.rule), ['racimo-de-senales']);
  });

  test('CANARIO: quitar una señal del conteo hace fallar la prueba de 3 señales', () => {
    const bloquea = () => assert.equal(racimo(`${A}\n\n${B}\n\n${C}`)[0]?.severity, 'error');
    bloquea(); // con el conteo entero pasa
    const regla = reglaDeRacimo();
    const original = regla.senales;
    try {
      (regla as { senales: readonly string[] }).senales = original.filter((id) => id !== 'frases-de-relleno');
      assert.throws(bloquea, 'sin una señal en el conteo, tres coincidencias ya no bloquean');
    } finally {
      (regla as { senales: readonly string[] }).senales = original;
    }
    bloquea(); // restaurada
  });
});

describe('C11: assertRules rechaza un racimo mal armado', () => {
  const base = () => reglaDeRacimo();
  const con = (cambio: Partial<SignalClusterRule>): Rule[] => [
    ...allRules().filter((r) => r.id !== base().id),
    { ...base(), ...cambio },
  ];

  test('la regla real pasa', () => {
    assert.doesNotThrow(() => assertRules());
  });

  const MALAS: [string, Partial<SignalClusterRule>, RegExp][] = [
    ['severidad warning', { severity: 'warning' }, /bloquea/u],
    ['sin calibracion', { calibracion: undefined }, /provisionales/u],
    ['calibrada', { calibracion: 'calibrada' }, /provisionales/u],
    ['ventana de 0 párrafos', { ventana: 0 }, /ventana/u],
    ['reforzar desde 1', { reforzarEn: 1 }, /reforzar desde 2/u],
    ['bloquear igual que reforzar', { bloquearEn: 2 }, /bloquear con más/u],
    ['una señal repetida', { senales: [...SENALES_DEL_RACIMO, 'staccato'] }, /repite/u],
    ['menos señales que el umbral', { senales: ['staccato', 'senalizacion'] }, /nunca bloquear/u],
    ['una señal que no existe', { senales: [...SENALES_DEL_RACIMO.slice(1), 'inventada'] }, /no existe/u],
    ['una señal que es error', { senales: [...SENALES_DEL_RACIMO.slice(1), 'no-raya'] }, /no es warning/u],
  ];
  for (const [nombre, cambio, mensaje] of MALAS) {
    test(`CANARIO: ${nombre} falla`, () => {
      assert.throws(() => assertRules(con(cambio)), mensaje);
    });
  }
});

describe('C11: la política de severidad conoce el racimo', () => {
  const reglas = () => allRules().map((r) => ({ ...r }) as Rule);
  test('las reglas reales cumplen la política', () => {
    assert.deepEqual(violaciones(allRules()), []);
  });
  test('CANARIO: el racimo rebajado a warning rompe la política', () => {
    const rs = reglas().map((r) => (r.id === 'racimo-de-senales' ? { ...r, severity: 'warning' as const } : r));
    assert.ok(violaciones(rs).some((v) => v.includes('racimo-de-senales') && v.includes('dejó de bloquear')));
  });
  test('CANARIO: un racimo sin una señal de C2 a C9 rompe la política', () => {
    const rs = reglas().map((r) =>
      r.kind === 'signal-cluster' ? { ...r, senales: r.senales.filter((id) => id !== 'staccato') } : r,
    );
    assert.ok(violaciones(rs).some((v) => v.includes('no cuenta staccato')));
  });
  test('CANARIO: un racimo con una señal ajena a C2 a C9 rompe la política', () => {
    const rs = reglas().map((r) =>
      r.kind === 'signal-cluster' ? { ...r, senales: [...r.senales, 'pasiva-mecanica'] } : r,
    );
    assert.ok(violaciones(rs).some((v) => v.includes('cuenta pasiva-mecanica')));
  });
  test('CANARIO: un racimo sin marca provisional rompe la política', () => {
    const rs = reglas().map((r) => (r.kind === 'signal-cluster' ? { ...r, calibracion: undefined } : r));
    assert.ok(violaciones(rs).some((v) => v.includes('sin calibrar')));
  });
});

/** Una oración de 14 palabras, y la misma con un conector del inventario dentro (15). */
const LLANA = 'La casa tiene una puerta verde y una ventana grande al fondo del patio.';
const CON_CONECTOR = 'La casa tiene además una puerta verde y una ventana grande al fondo del patio.';

/** `total` oraciones en párrafos de seis, de las cuales las primeras `k` llevan conector dentro. */
function conConectores(total: number, k: number): string {
  const oraciones = Array.from({ length: total }, (_, i) => (i < k ? CON_CONECTOR : LLANA));
  const parrafos: string[] = [];
  for (let i = 0; i < oraciones.length; i += 6) parrafos.push(oraciones.slice(i, i + 6).join(' '));
  return parrafos.join('\n\n');
}

const reglaDe = (id: string) => BASE_RULES.find((r) => r.id === id) as DocumentFrequencyRule;
const dispara = (t: string, id: string) => check(t).filter((f) => f.rule === id);

describe('C28 (R52): densidad de conectores del documento', () => {
  const regla = reglaDe('conector-repetido-en-documento');

  test('la cifra es la provisional del consolidado: 25 por cada mil palabras', () => {
    assert.equal(regla.max, 25);
    assert.equal(regla.severity, 'warning');
    assert.equal(regla.calibracion, 'provisional');
  });

  test('dispara por encima de la cifra', () => {
    // 36 oraciones con 13 conectores: unas 25,6 por cada mil palabras.
    const f = dispara(conConectores(36, 13), 'conector-repetido-en-documento');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
    assert.match(f[0]!.message, /Hay 13 conectores en \d+ palabras, 25,\d por cada mil/u);
  });

  test('calla por debajo de la cifra', () => {
    // 12 conectores: unas 23,6 por cada mil palabras.
    assert.deepEqual(dispara(conConectores(36, 12), 'conector-repetido-en-documento'), []);
  });

  test('calla por debajo del piso de muestra aunque la densidad sea enorme', () => {
    assert.deepEqual(dispara(conConectores(6, 6), 'conector-repetido-en-documento'), []);
  });

  test('el inventario es el de conectores-de-molde-seguidos', () => {
    // Si las dos listas se separan, el mismo texto se mediría distinto en cada regla.
    const seguidos = BASE_RULES.find((r) => r.id === 'conectores-de-molde-seguidos');
    assert.ok(seguidos?.kind === 'sentence-start-run');
    for (const c of CONECTORES_DE_MOLDE) {
      const mayuscula = `${c[0]!.toUpperCase()}${c.slice(1)}`;
      const o = `${mayuscula} el asunto quedó claro.`;
      assert.ok(seguidos.pattern.test(o), `conectores-de-molde-seguidos no reconoce «${c}»`);
      assert.ok(
        check(`${o} ${o}`).some((f) => f.rule === 'conectores-de-molde-seguidos'),
        `«${c}» no entra al inventario`,
      );
    }
    assert.equal(CONECTORES_DE_MOLDE.length, 13);
  });
});

describe('C28 (R50): proporción de párrafos que abren con conector y coma', () => {
  const regla = reglaDe('parrafos-que-abren-con-conector');
  /** `n` párrafos de prosa; los `k` últimos abren con «Además,». El primero no cuenta. */
  const parrafos = (n: number, k: number) =>
    Array.from({ length: n }, (_, i) =>
      i >= n - k ? 'Además, la casa tiene una puerta verde y una ventana grande al fondo.' : LLANA,
    ).join('\n\n');

  test('la cifra es la provisional del consolidado: 30 %', () => {
    assert.equal(regla.max, 0.3);
    assert.equal(regla.severity, 'warning');
    assert.equal(regla.calibracion, 'provisional');
  });

  test('dispara por encima del 30 %', () => {
    // 10 párrafos, 9 candidatos, 3 abren con conector: 33 %.
    const f = dispara(parrafos(10, 3), 'parrafos-que-abren-con-conector');
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /3 de 9 párrafos abren con conector y coma, 33 %/u);
  });

  test('calla por debajo del 30 %', () => {
    // 2 de 9: 22 %.
    assert.deepEqual(dispara(parrafos(10, 2), 'parrafos-que-abren-con-conector'), []);
  });

  test('calla con menos párrafos que el piso de muestra', () => {
    assert.deepEqual(dispara(parrafos(5, 4), 'parrafos-que-abren-con-conector'), []);
  });

  test('el conector sin coma no cuenta como apertura de párrafo', () => {
    const sin = Array.from({ length: 10 }, (_, i) =>
      i >= 5 ? 'Además la casa tiene una puerta verde y una ventana grande al fondo.' : LLANA,
    ).join('\n\n');
    assert.deepEqual(dispara(sin, 'parrafos-que-abren-con-conector'), []);
  });
});

describe('C27 y C29: sin cifra en la investigación, solo cuentan', () => {
  test('dos puntos y dispersión no declaran techo, y son warning provisional', () => {
    for (const id of ['dos-puntos-frecuentes', 'dispersion-de-oracion']) {
      const r = reglaDe(id);
      assert.equal(r.max, undefined, `${id} inventó un umbral`);
      assert.equal(r.severity, 'warning');
      assert.equal(r.calibracion, 'provisional');
    }
  });

  test('un texto saturado de dos puntos no produce ningún hallazgo de esas reglas', () => {
    const t = Array.from({ length: 40 }, () => 'Primero: la casa tiene una puerta verde y una ventana al fondo del patio.').join('\n\n');
    const f = check(t).filter((x) => x.rule === 'dos-puntos-frecuentes' || x.rule === 'dispersion-de-oracion');
    assert.deepEqual(f, []);
  });

  test('conteos informa los dos puntos por cada mil palabras y salta URLs y horas', () => {
    const oraciones = Array.from({ length: 30 }, () => 'Primero: la casa tiene una puerta verde y una ventana al fondo del patio.');
    const t = `${oraciones.join(' ')} Mira https://ejemplo.org/a y llega a las 10:30.`;
    const c = conteos(t).find((x) => x.regla === 'dos-puntos-frecuentes');
    assert.match(c!.texto, /Hay 30 dos puntos en \d+ palabras, \d+,\d por cada mil/u);
  });

  test('conteos cuenta el rótulo en negrita con dos puntos', () => {
    const t = Array.from({ length: 40 }, () => '**Paso:** la casa tiene una puerta verde y una ventana al fondo.').join('\n\n');
    const c = conteos(t).find((x) => x.regla === 'dos-puntos-frecuentes');
    assert.match(c!.texto, /Hay 40 dos puntos/u);
  });

  test('conteos informa la dispersión de oración con valores exactos', () => {
    // Cuatro y ocho palabras alternadas: media 6, desviación típica 2, CV 0,33.
    const corta = 'Hoy llueve mucho aquí.';
    const larga = 'La casa tiene una puerta verde y grande.';
    const t = Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? corta : larga)).join(' ');
    const c = conteos(t).find((x) => x.regla === 'dispersion-de-oracion');
    assert.equal(c!.texto, 'Desviación típica 2,0 y coeficiente de variación 0,33 sobre 10 oraciones');
  });

  test('conteos avisa cuando la muestra no alcanza', () => {
    const c = conteos('Hoy llueve.').find((x) => x.regla === 'dos-puntos-frecuentes');
    assert.equal(c!.texto, 'muestra insuficiente');
  });

  test('CANARIO: una frecuencia sin techo con un techo inventado hace fallar assertRules si es dispersión', () => {
    const mala = { ...reglaDe('dispersion-de-oracion'), max: 10 };
    assert.throws(
      () => assertRules([...allRules().filter((r) => r.id !== mala.id), mala]),
      /no admite techo/u,
    );
  });
});

describe('assertRules rechaza una frecuencia de documento mal armada', () => {
  const con = (id: string, cambio: Partial<DocumentFrequencyRule>): Rule[] => {
    const original = reglaDe(id);
    return [...allRules().filter((r) => r.id !== id), { ...original, ...cambio }];
  };
  const MALAS: [string, string, Partial<DocumentFrequencyRule>, RegExp][] = [
    ['medida inexistente', 'dos-puntos-frecuentes', { medida: 'inventada' as never }, /medida que no existe/u],
    ['severidad error', 'dos-puntos-frecuentes', { severity: 'error' }, /warning y provisional/u],
    ['sin calibracion', 'conector-repetido-en-documento', { calibracion: undefined }, /warning y provisional/u],
    ['techo cero', 'conector-repetido-en-documento', { max: 0 }, /mayor que cero/u],
    ['fracción mayor que 1', 'parrafos-que-abren-con-conector', { max: 1.5 }, /entre 0 y 1/u],
    ['conectores sin inventario', 'conector-repetido-en-documento', { inventario: undefined }, /no declara su inventario/u],
    ['inventario sin flag g', 'conector-repetido-en-documento', { inventario: /además/iu }, /flags g y u/u],
    ['inventario que la medida no usa', 'dos-puntos-frecuentes', { inventario: /además/giu }, /no lo usa/u],
    ['sin piso de muestra', 'dos-puntos-frecuentes', { minimo: 0 }, /piso de muestra/u],
  ];
  for (const [nombre, id, cambio, mensaje] of MALAS) {
    test(`CANARIO: ${nombre} falla`, () => {
      assert.throws(() => assertRules(con(id, cambio)), mensaje);
    });
  }
});

describe('--conteos', () => {
  const texto = Array.from({ length: 40 }, () => 'Primero: la casa tiene una puerta verde y una ventana al fondo.').join(' ');
  const correr = (...args: string[]) => {
    const dir = mkdtempSync(join(tmpdir(), 'conteos-'));
    const archivo = join(dir, 't.txt');
    writeFileSync(archivo, texto, 'utf8');
    return spawnSync('node', [join(REPO_ROOT, 'src', 'cli.ts'), archivo, ...args], { encoding: 'utf8' });
  };

  test('imprime los recuentos sin cambiar el código de salida', () => {
    const sin = correr();
    const con = correr('--conteos');
    assert.equal(con.status, sin.status);
    assert.match(con.stdout, /Conteos \(informativos, sin umbral\):/u);
    assert.match(con.stdout, /dos-puntos-frecuentes: Hay 40 dos puntos/u);
    assert.match(con.stdout, /dispersion-de-oracion: /u);
  });

  test('sin la opción la salida no cambia', () => {
    assert.doesNotMatch(correr().stdout, /Conteos/u);
  });
});
