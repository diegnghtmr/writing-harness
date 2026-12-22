// El anti-slop corre siempre; humanizar solo cuando se pide.
//
// El catálogo de señales de IA vivía entero en la pasada `humanizar`, así que un
// texto con «juega un papel crucial» pasaba limpio mientras nadie pidiera
// humanizar. El usuario lo dijo así (D4, D10): lo de anti-slop se usa siempre, y
// lo de humanizar, que es más, solo cuando se pide humanizar con esas palabras.
//
// Esta suite fija las dos mitades del reparto y la frontera entre ellas:
//
//   - anti-slop: el catálogo de patrones y sus reglas no rítmicas. Corren con la
//     base, sin pedir nada, y casi todo sale como aviso provisional.
//   - humanizar: solo el ritmo. Sigue relevando `ritmo-de-oracion` al tono.
//
// Cada señal pertenece a una sola capa. Una regla en las dos duplicaría el
// aviso, y una en ninguna desaparecería del verificador sin que nadie lo notara.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { check, relevadas, rulesFor } from '../src/check.ts';
import * as reglas from '../src/rules.ts';
import { ANTI_SLOP, DOMINIO_POR_CLASE, IDS_DE_RITMO, PASADAS, PASADA_IDS } from '../src/rules.ts';
import { REPO_ROOT, SKILLS_DIR, declarations, skillNames } from '../src/skills.ts';

const CLI = join(REPO_ROOT, 'src', 'cli.ts');

/** La capa de anti-slop, leída por nombre para que su ausencia sea un fallo y no un error de carga. */
const antiSlop = () => ANTI_SLOP;
const reglasDeAntiSlop = () => ANTI_SLOP.rules;
const ids = (rs: readonly { id: string }[]) => rs.map((r) => r.id);

/** Una oración que dispara una sola señal de anti-slop, y la regla que la dispara. */
const UNA_SENAL: [string, string][] = [
  ['inflacion-de-significancia', 'El museo constituye un pilar de la ciudad.'],
  ['atribuciones-vagas', 'Los expertos señalan que el precio subió.'],
  ['secciones-de-molde', 'De cara al futuro, la empresa abrirá una sede.'],
  ['frases-de-relleno', 'Cerró debido al hecho de que llovía.'],
  ['senalizacion', 'Vamos a explorar cómo funciona el caché.'],
  ['notoriedad-y-cobertura', 'El autor goza de gran prestigio.'],
  ['exceso-de-atenuacion', 'La medida podría posiblemente servir.'],
  ['conclusiones-positivas', 'El futuro es prometedor para la región.'],
  ['gerundios-apilados', 'La obra usa azules, destacando la costa.'],
];

/** Las reglas de ritmo, que son lo único que conserva la pasada: la lista única de `src/rules.ts`. */
const RITMO = [...IDS_DE_RITMO];

const STACCATO = 'Llegó tarde. Se fue pronto. Nadie habló. Todo siguió igual que ayer en la casa grande del pueblo.';

function cli(args: string[], texto: string): { status: number | null; stdout: string; stderr: string } {
  const dir = mkdtempSync(join(tmpdir(), 'anti-slop-'));
  try {
    const archivo = join(dir, 't.txt');
    writeFileSync(archivo, texto, 'utf8');
    const r = spawnSync('node', [CLI, archivo, ...args], { encoding: 'utf8' });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('el anti-slop corre siempre, sin pedir nada', () => {
  for (const [id, texto] of UNA_SENAL) {
    test(`${id} avisa sin --pasada humanizar, y solo como aviso`, () => {
      const f = check(texto).filter((x) => x.rule === id);
      assert.ok(f.length >= 1, `sin pasada no dispara ${id}`);
      assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
      assert.deepEqual(check(texto).filter((x) => x.severity === 'error'), []);
    });
  }

  test('con un tono puesto también corre, y no hace falta pasada', () => {
    const f = check('Los expertos señalan que el precio subió.', { tone: 'comunicacion-formal-impersonal' });
    assert.ok(f.some((x) => x.rule === 'atribuciones-vagas'));
  });

  test('el CLI sin --pasada imprime el aviso y sale con 0', () => {
    const r = cli([], 'Los expertos señalan que el precio subió.');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /atribuciones-vagas/u);
    assert.doesNotMatch(r.stdout, /releva/u);
  });

  test('la capa existe, la nombra su skill y la compone `rulesFor` sin tono ni pasada', () => {
    const capa = antiSlop();
    assert.ok(capa, 'falta ANTI_SLOP en src/rules.ts');
    assert.equal(capa.skill, 'anti-slop-espanol');
    const puestas = ids(rulesFor());
    for (const id of ids(capa.rules)) assert.ok(puestas.includes(id), `${id} no corre con la base sola`);
  });

  test('las reglas de ritmo no corren sin pasada: una racha de breves no avisa', () => {
    const f = check(STACCATO).map((x) => x.rule);
    for (const id of RITMO) assert.ok(!f.includes(id), `${id} corre sin pedir humanizar`);
  });

  test('CANARIO: vaciar la capa no pasa en silencio', () => {
    // Sin esto, las pruebas de arriba pasarían aunque `rulesFor` dejara de leer
    // la capa. Con la capa vacía, el racimo sigue contando señales que ya no
    // existen y `assertRules` lo dice: quitar el anti-slop no es invisible.
    const capa = antiSlop();
    assert.ok(capa, 'falta ANTI_SLOP en src/rules.ts');
    const texto = 'Los expertos señalan que el precio subió.';
    assert.ok(check(texto).some((x) => x.rule === 'atribuciones-vagas'));
    const original = [...capa.rules];
    try {
      capa.rules.length = 0;
      assert.throws(() => check(texto), /no existe/u);
    } finally {
      capa.rules.push(...original);
    }
    assert.ok(check(texto).some((x) => x.rule === 'atribuciones-vagas'), 'la capa no quedó restaurada');
  });

  test('CANARIO: cada regla de ritmo dentro del anti-slop la rechaza assertDominios', () => {
    const ritmo = PASADAS.humanizar!.rules;
    assert.deepEqual(ritmo.map((r) => r.id).sort(), [...RITMO].sort());
    assert.doesNotThrow(() => reglas.assertDominios());
    for (const regla of ritmo) {
      ANTI_SLOP.rules.push(regla);
      try {
        assert.throws(() => reglas.assertDominios(), /anti-slop/u, regla.id);
      } finally {
        ANTI_SLOP.rules.pop();
      }
    }
    assert.doesNotThrow(() => reglas.assertDominios());
  });
});

describe('cada señal pertenece a una sola capa', () => {
  test('anti-slop y humanizar no comparten ninguna regla', () => {
    const humanizar = new Set(ids(PASADAS.humanizar!.rules));
    assert.deepEqual(ids(reglasDeAntiSlop()).filter((id) => humanizar.has(id)), []);
  });

  test('humanizar conserva solo el ritmo, y todo el ritmo', () => {
    assert.deepEqual(ids(PASADAS.humanizar!.rules).sort(), [...RITMO].sort());
  });

  test('anti-slop no trae ninguna regla de ritmo de oración ni de párrafo', () => {
    const dominios = new Set(Object.keys(DOMINIO_POR_CLASE));
    const ritmicas = reglasDeAntiSlop().filter((r) => dominios.has(r.kind) || RITMO.includes(r.id));
    assert.deepEqual(ids(ritmicas), []);
  });

  test('anti-slop trae el resto del catálogo, que no es poco', () => {
    assert.ok(reglasDeAntiSlop().length >= 18, `solo trae ${reglasDeAntiSlop().length}`);
  });

  test('ninguna regla cita ya el catálogo como de humanizar', () => {
    const viejas = reglas.allRules().flatMap((r) => [
      ...(r.source.includes('humanizar-espanol') ? [`${r.id}: source ${r.source}`] : []),
      ...r.checklist.filter((c) => c.skill === 'humanizar-espanol').map((c) => `${r.id}: ${c.item}`),
    ]);
    assert.deepEqual(viejas, []);
  });

  test('las reglas de anti-slop citan su propia skill', () => {
    const ajenas = reglasDeAntiSlop().filter(
      (r) => !r.source.startsWith('anti-slop-espanol, patrón') || r.checklist.some((c) => c.skill !== 'anti-slop-espanol'),
    );
    assert.deepEqual(ids(ajenas), []);
  });
});

describe('el catálogo se movió, no se copió', () => {
  const dir = (skill: string) => join(SKILLS_DIR, skill, 'references', 'patrones-de-ia.md');

  test('vive en anti-slop-espanol y ya no en humanizar-espanol', () => {
    assert.ok(existsSync(dir('anti-slop-espanol')), 'falta el catálogo en anti-slop-espanol');
    assert.ok(!existsSync(dir('humanizar-espanol')), 'el catálogo sigue también en humanizar-espanol');
  });

  test('anti-slop declara los 39 patrones y humanizar ninguno', () => {
    assert.equal(declarations('anti-slop-espanol').filter((d) => d.origen === 'patron').length, 39);
    assert.deepEqual(declarations('humanizar-espanol'), []);
  });

  test('la skill está entre las que existen', () => {
    assert.ok(skillNames().includes('anti-slop-espanol'));
  });
});

describe('humanizar sigue relevando el ritmo de oración', () => {
  test('la pasada releva solo ritmo-de-oracion, como antes', () => {
    assert.deepEqual([...PASADAS.humanizar!.anula], ['ritmo-de-oracion']);
  });

  test('con tono y pasada se retira oracion-maxima y el anti-slop sigue puesto', () => {
    const sin = ids(rulesFor('comunicacion-formal-impersonal'));
    const con = ids(rulesFor('comunicacion-formal-impersonal', ['humanizar']));
    assert.ok(sin.includes('oracion-maxima'));
    assert.ok(!con.includes('oracion-maxima'), 'la pasada dejó de relevar el ritmo de oración');
    for (const id of ids(reglasDeAntiSlop())) assert.ok(con.includes(id), `${id} se perdió al pedir humanizar`);
    assert.ok(relevadas('comunicacion-formal-impersonal', ['humanizar']).some((c) => c.regla === 'oracion-maxima'));
    assert.ok(relevadas('comunicacion-formal-impersonal', ['humanizar']).every((c) => c.por === 'humanizar'));
  });

  test('el CLI con --tono comunicacion-formal-impersonal --pasada humanizar sigue avisando del relevo', () => {
    const r = cli(['--tono', 'comunicacion-formal-impersonal', '--pasada', 'humanizar'], 'El texto llega y se lee.');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /La pasada humanizar releva al tono comunicacion-formal-impersonal en el ritmo/u);
    assert.match(r.stdout, /oracion-maxima/u);
  });

  test('pedir humanizar suma el ritmo a lo que ya corría', () => {
    const f = check(STACCATO, { pasadas: ['humanizar'] }).map((x) => x.rule);
    assert.ok(f.includes('staccato'));
  });

  test('anti-slop no se pide: no es una pasada y el CLI lo rechaza con 2', () => {
    assert.ok(!PASADA_IDS.includes('anti-slop'));
    for (const valor of ['anti-slop', 'anti-slop-espanol']) {
      const r = cli(['--pasada', valor], 'Un texto cualquiera.');
      assert.equal(r.status, 2, valor);
      assert.match(r.stderr, /pasada desconocida/u);
    }
  });
});

describe('el racimo corre con la base porque sus señales corren con la base', () => {
  const A = 'Los expertos señalan que el precio subió.'; // atribuciones-vagas
  const B = 'Vamos a explorar cómo funciona el caché.'; // senalizacion
  const C = 'Cerró debido al hecho de que llovía.'; // frases-de-relleno
  const racimo = (t: string, o: Parameters<typeof check>[1] = {}) =>
    check(t, o).filter((f) => f.rule === 'racimo-de-senales');

  test('tres señales de anti-slop en tres párrafos bloquean sin pedir ninguna pasada', () => {
    const f = racimo(`${A}\n\n${B}\n\n${C}`);
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    assert.match(f[0]!.message, /coinciden 3 señales distintas/u);
  });

  test('dos señales refuerzan el aviso y no bloquean', () => {
    const f = racimo(`${A}\n\n${B}`);
    assert.equal(f[0]?.severity, 'warning');
  });

  test('una señal de ritmo no suma sin la pasada, y con ella sí', () => {
    const t = `${A}\n\n${B}\n\n${STACCATO}`;
    assert.equal(racimo(t)[0]?.severity, 'warning', 'sin pasada solo cuentan las dos de anti-slop');
    assert.match(racimo(t)[0]!.message, /coinciden 2 señales distintas/u);
    const con = racimo(t, { pasadas: ['humanizar'] });
    assert.equal(con[0]?.severity, 'error');
    assert.match(con[0]!.message, /coinciden 3 señales distintas/u);
  });

  test('el racimo sigue declarado con la base, no con la pasada', () => {
    assert.ok(reglas.BASE_RULES.some((r) => r.id === 'racimo-de-senales'));
    assert.ok(!PASADAS.humanizar!.rules.some((r) => r.kind === 'signal-cluster'));
  });
});

describe('tono-servil sin pasada (R3-001 de la revisión de U6)', () => {
  // La capa corre siempre: un sintagma corriente no puede bloquear una entrega.
  const errores = (t: string) => check(t, {}).filter((f) => f.rule === 'tono-servil' && f.severity === 'error');

  test('el sintagma en medio de una oración no es adulación', () => {
    for (const t of [
      'La gran pregunta sigue sin respuesta.',
      'El guía señaló un punto magnífico para ver las aves del estuario.',
      'Fue una excelente pregunta del público, y nadie supo contestarla.',
    ]) {
      assert.deepEqual(errores(t), [], t);
    }
  });

  test('el elogio que abre la respuesta sí bloquea', () => {
    for (const t of [
      '¡Excelente pregunta! Los factores son tres.',
      'Es una gran pregunta. Vamos por partes.',
      'Sigo con lo anterior. ¡Qué gran pregunta! Hay dos causas.',
    ]) {
      assert.equal(errores(t).length, 1, t);
    }
  });
});
