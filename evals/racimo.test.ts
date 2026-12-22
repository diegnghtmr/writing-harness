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
    assert.match(f[0]!.message, /En el párrafo 1 coinciden \d señales distintas/u);
    assert.doesNotMatch(f[0]!.message, /En los párrafo/u);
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

  test('sin la pasada, las señales de anti-slop corren y suman; las de ritmo, no', () => {
    // Antes de U6 el catálogo entero era de la pasada, y sin pedirla el racimo
    // no veía nada. Ahora sus señales no rítmicas corren con la base y el racimo
    // las cuenta. Las de ritmo siguen siendo de la pasada: sin pedirla no corren
    // y no suman (C4). La cuenta con ritmo está en `anti-slop.test.ts`.
    const f = check(`${A}\n\n${B}\n\n${C}`).filter((x) => x.rule === 'racimo-de-senales');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    const ritmo = ['staccato', 'humanizar-varia-longitud', 'apertura-de-etiqueta', 'aperturas-retoricas'];
    assert.ok(!ritmo.some((id) => f[0]!.message.includes(id)));
  });

  test('el hallazgo cae en la primera señal que coincide', () => {
    const f = racimo(`${A}\n\n${B}\n\n${C}`)[0]!;
    assert.equal(f.line, 1);
  });

  test('el único error de un texto de señales sueltas es el racimo', () => {
    const errores = check(`${A}\n\n${B}\n\n${C}`, humanizar).filter((f) => f.severity === 'error');
    assert.deepEqual(errores.map((f) => f.rule), ['racimo-de-senales']);
  });

  const REPRO = [
    'Los expertos creen que la lluvia seguirá.',
    'Sin más preámbulo, revisemos el mapa.',
    'La alcaldía envió dos camiones.',
    'Los vecinos revisaron el puente.',
    'El colegio abrió sus puertas.',
    'El mercado cerró al mediodía.',
  ];
  const errores = (t: string) => check(t, humanizar).filter((f) => f.severity === 'error').map((f) => f.rule);

  test('una señal global no completa un racimo local (B1)', () => {
    // Dos señales locales en los párrafos 1 y 2 y la señal global de
    // `humanizar-varia-longitud`, que es una estadística del documento y no
    // tiene pasaje. Con la global contada en el párrafo 1 eran tres y bloqueaba.
    const delante = REPRO.join('\n\n');
    const detras = [...REPRO.slice(2), ...REPRO.slice(0, 2)].join('\n\n');
    for (const t of [delante, detras]) {
      assert.deepEqual(errores(t), []);
      assert.ok(
        check(t, humanizar).some((f) => f.rule === 'humanizar-varia-longitud'),
        'la señal global conserva su propio aviso',
      );
    }
    assert.equal(racimo(delante)[0]?.severity, 'warning');
    assert.match(racimo(delante)[0]!.message, /coinciden 2 señales distintas/u);
  });

  test('el CLI sale con 0 ante el texto con una señal global (B1)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'racimo-'));
    const archivo = join(dir, 't.txt');
    writeFileSync(archivo, REPRO.join('\n\n'), 'utf8');
    const r = spawnSync('node', [join(REPO_ROOT, 'src', 'cli.ts'), archivo, '--pasada', 'humanizar'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout);
  });

  test('señales en los párrafos 2 a 4 entre párrafos neutros: un solo error en «2 a 4» que releva al aviso de 2', () => {
    const n = RELLENO_VARIADO;
    const t = [n, A, B, C, n, n].join('\n\n');
    const f = racimo(t);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    assert.match(f[0]!.message, /En los párrafos 2 a 4 coinciden 3 señales distintas/u);
    assert.equal(check(t, humanizar).filter((x) => x.severity === 'error').length, 1);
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

/** Un texto de exactamente `total` palabras con `k` conectores del inventario, en una sola oración. */
function conDensidad(total: number, k: number): string {
  const palabras = Array.from({ length: total }, (_, i) => (i % 2 === 0 && i / 2 < k ? 'además' : 'casa'));
  return palabras.join(' ');
}

describe('C28 (R52): densidad de conectores del documento', () => {
  const regla = reglaDe('densidad-de-conectores');
  const densidad = (total: number, k: number) => dispara(conDensidad(total, k), 'densidad-de-conectores');

  test('la cifra es la provisional del consolidado: 25 por cada mil palabras', () => {
    assert.equal(regla.max, 25);
    assert.equal(regla.severity, 'warning');
    assert.equal(regla.calibracion, 'provisional');
  });

  test('10 conectores en 370 palabras (27 por mil) avisan: no hay piso de 400 palabras', () => {
    const f = densidad(370, 10);
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /Hay 10 conectores en 370 palabras, 27,0 por cada mil/u);
  });

  test('11 conectores en 399 palabras avisan', () => {
    assert.equal(densidad(399, 11).length, 1);
  });

  test('10 conectores en 400 palabras (25 exactos) no avisan', () => {
    assert.deepEqual(densidad(400, 10), []);
  });

  test('R2-001: pasarse del techo nunca se imprime igual que el techo', () => {
    // 21 en 839 son 25,03 por mil: con un decimal se leería «25,0», el techo.
    const f = densidad(839, 21);
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /25,03 por cada mil/u);
    assert.doesNotMatch(f[0]!.message, /25,0 por cada mil/u);
  });

  test('un texto vacío no mide nada y no falla', () => {
    assert.deepEqual(dispara('', 'densidad-de-conectores'), []);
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
  /** `n` párrafos; los `k` primeros (el primero incluido) abren con «Además,». */
  const parrafos = (n: number, k: number, cuerpo = 'la casa tiene una puerta verde y una ventana grande al fondo.') =>
    Array.from({ length: n }, (_, i) => (i < k ? `Además, ${cuerpo}` : `Entonces ${cuerpo}`)).join('\n\n');
  const R50 = 'parrafos-que-abren-con-conector';

  test('la cifra es la provisional del consolidado: 30 %', () => {
    assert.equal(regla.max, 0.3);
    assert.equal(regla.severity, 'warning');
    assert.equal(regla.calibracion, 'provisional');
  });

  test('3 de 10 son exactamente el 30 % y no avisan: solo pasar del 30 % avisa', () => {
    assert.deepEqual(dispara(parrafos(10, 3), R50), []);
  });

  test('4 de 10 avisan, con el primer párrafo dentro del denominador', () => {
    const f = dispara(parrafos(10, 4), R50);
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /4 de 10 párrafos abren con conector y coma, 40 %/u);
  });

  test('los párrafos de menos de 10 palabras cuentan', () => {
    const f = dispara(parrafos(10, 4, 'llovió ayer.'), R50);
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /4 de 10 párrafos/u);
  });

  test('un solo párrafo no se mide: el piso de cordura es de 2 y no sale de la investigación', () => {
    assert.deepEqual(dispara(parrafos(1, 1), R50), []);
    assert.equal(dispara(parrafos(2, 1), R50).length, 1);
    assert.equal(regla.minimo, 2);
  });

  test('R2-001: pasarse del 30 % nunca se imprime como 30 %', () => {
    // 31 de 103 son el 30,097 %.
    const f = dispara(parrafos(103, 31), R50);
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /31 de 103 párrafos abren con conector y coma, 30,1 %/u);
  });

  test('el conector sin coma no cuenta como apertura de párrafo', () => {
    const sin = Array.from({ length: 10 }, (_, i) =>
      i >= 5 ? 'Además la casa tiene una puerta verde y una ventana grande al fondo.' : LLANA,
    ).join('\n\n');
    assert.deepEqual(dispara(sin, R50), []);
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

  test('B2: los recuentos informan también en un texto corto', () => {
    const t = 'La cita quedó clara: ir mañana. Vuelvo pronto.';
    const dos = conteos(t).find((x) => x.regla === 'dos-puntos-frecuentes');
    assert.match(dos!.texto, /^Hay 1 dos puntos en 8 palabras/u);
    const disp = conteos(t).find((x) => x.regla === 'dispersion-de-oracion');
    assert.match(disp!.texto, /sobre 2 oraciones$/u);
  });

  test('la dispersión necesita al menos 2 oraciones', () => {
    const c = conteos('Hoy llueve.').find((x) => x.regla === 'dispersion-de-oracion');
    assert.equal(c!.texto, 'muestra insuficiente');
    assert.equal(reglaDe('dispersion-de-oracion').minimo, 2);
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
    ['sin calibracion', 'densidad-de-conectores', { calibracion: undefined }, /warning y provisional/u],
    ['techo cero', 'densidad-de-conectores', { max: 0 }, /mayor que cero/u],
    ['fracción mayor que 1', 'parrafos-que-abren-con-conector', { max: 1.5 }, /entre 0 y 1/u],
    ['conectores sin inventario', 'densidad-de-conectores', { inventario: undefined }, /no declara su inventario/u],
    ['inventario sin flag g', 'densidad-de-conectores', { inventario: /además/iu }, /flags g y u/u],
    ['inventario que la medida no usa', 'dos-puntos-frecuentes', { inventario: /además/giu }, /no lo usa/u],
    ['sin piso de muestra', 'dos-puntos-frecuentes', { minimo: 0 }, /piso de muestra/u],
    ['piso de muestra fraccionario', 'dos-puntos-frecuentes', { minimo: 1.5 }, /piso de muestra/u],
    ['piso de muestra NaN', 'dos-puntos-frecuentes', { minimo: Number.NaN }, /piso de muestra/u],
    ['techo NaN', 'densidad-de-conectores', { max: Number.NaN }, /mayor que cero/u],
    ['techo infinito', 'densidad-de-conectores', { max: Number.POSITIVE_INFINITY }, /mayor que cero/u],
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

  test('B3: --conteos con --enrutar sale con 2 y lo dice en stderr, en los dos órdenes', () => {
    for (const args of [
      ['--conteos', '--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si'],
      ['--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si', '--conteos'],
    ]) {
      const r = spawnSync('node', [join(REPO_ROOT, 'src', 'cli.ts'), ...args], { encoding: 'utf8' });
      assert.equal(r.status, 2, args.join(' '));
      assert.match(r.stderr, /--conteos/u);
    }
  });

  test('sin la opción la salida no cambia', () => {
    assert.doesNotMatch(correr().stdout, /Conteos/u);
  });
});

describe('varios avisos globales con tono y pasada', () => {
  // Regresión de la verificación independiente de U5: tres avisos de documento
  // a la vez (densidad, aperturas y uniformidad) no pueden sumarse a las dos
  // señales locales del primer pasaje para bloquear.
  test('no completan un racimo local', () => {
    const texto = [
      'Además, los expertos creen que lloverá.',
      'Sin embargo, en este momento no llueve.',
      'Además, sopla viento.',
      'El tren salió.',
      'Ya llegaron.',
      'Regresamos mañana.',
    ].join('\r\n\r\n');
    const f = check(texto, { tone: 'comunicacion-formal-impersonal', pasadas: ['humanizar'] });
    for (const id of ['densidad-de-conectores', 'parrafos-que-abren-con-conector', 'humanizar-varia-longitud']) {
      assert.ok(f.some((x) => x.rule === id && x.severity === 'warning'), id);
    }
    const r = f.filter((x) => x.rule === 'racimo-de-senales');
    assert.equal(r.length, 1);
    assert.equal(r[0]!.severity, 'warning');
    assert.match(r[0]!.message, /2 señales distintas: atribuciones-vagas, frases-de-relleno/u);
    assert.deepEqual(f.filter((x) => x.severity === 'error'), []);
  });
});
