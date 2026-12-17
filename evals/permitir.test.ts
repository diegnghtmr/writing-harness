// La opción `--permitir`: solo rebaja las cinco prohibiciones de casa, siempre
// a la vista y nunca como atajo para faltas objetivas.
//
// El bloqueo es el comportamiento por defecto (L46, L47). Si el usuario permite
// de forma explícita omitir una prohibición de casa, la regla sigue corriendo:
// baja de `error` a `warning`, sale marcada como permitida y el informe declara
// arriba cuáles se permitieron. Ninguna falta objetiva, norma de la RAE, señal
// anti-slop, regla de tono o regla de APA se puede permitir.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { check, format } from '../src/check.ts';
import { BASE_RULES, CASA, allRules } from '../src/rules.ts';
import { CASA as CASA_EVALS } from './severidad.ts';

const CLI = join(import.meta.dirname, '..', 'src', 'cli.ts');

/** Un texto limpio salvo por la prohibición de casa que dispara. */
const DISPARADORES_DE_CASA: Record<string, string> = {
  'no-raya': 'La medida —anunciada ayer— afecta al equipo entero.',
  'markdown-en-entrega': 'La medida trae **cambios** visibles para todos.',
  'emojis-y-hashtags': 'El equipo publicó el informe #datos esta tarde.',
  'espanol-peninsular': 'Vosotros podéis revisar el informe esta tarde.',
  'tratamiento-de-usted': 'Tú puedes revisar el informe esta tarde.',
};

const CINCO_DE_CASA = [
  'no-raya',
  'markdown-en-entrega',
  'emojis-y-hashtags',
  'espanol-peninsular',
  'tratamiento-de-usted',
] as const;

let dir: string;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'permitir-'));
});

after(() => {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function archivo(nombre: string, contenido: string): string {
  const ruta = join(dir, nombre);
  writeFileSync(ruta, contenido, 'utf8');
  return ruta;
}

type Corrida = { codigo: number | null; salida: string; errores: string };

function corre(args: string[], input?: string): Corrida {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    shell: false,
    input,
  });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}

/** La primera línea de stderr, que dice qué se rechazó (debajo va el uso entero). */
const primeraLinea = (errores: string) => errores.split(/\r?\n/u)[0] ?? '';

describe('fuente única de verdad para CASA', () => {
  test('CASA vive en src/rules.ts y evals/severidad.ts importa el mismo objeto', () => {
    assert.strictEqual(CASA, CASA_EVALS);
    assert.deepEqual(Object.keys(CASA), [...CINCO_DE_CASA]);
  });
});

describe('cada una de las cinco prohibiciones de casa', () => {
  for (const id of CINCO_DE_CASA) {
    test(`${id}: bloquea sin --permitir y avisa marcada con --permitir`, () => {
      const texto = DISPARADORES_DE_CASA[id]!;
      const f = archivo(`casa-${id}.txt`, `${texto}\n`);

      // Interfaz `check` sin permitir: error y sin marca.
      const sin = check(texto).filter((h) => h.rule === id);
      assert.ok(sin.length >= 1, `el texto no dispara ${id}`);
      assert.deepEqual([...new Set(sin.map((h) => h.severity))], ['error']);
      assert.ok(sin.every((h) => h.permitida === undefined));

      // Interfaz `check` con permitir: sigue corriendo, baja a warning y trae marca.
      const con = check(texto, { permitir: [id] }).filter((h) => h.rule === id);
      assert.equal(con.length, sin.length, `${id} dejó de reportar hallazgos`);
      assert.deepEqual([...new Set(con.map((h) => h.severity))], ['warning']);
      assert.ok(con.every((h) => h.permitida === true));
      assert.match(format(con, f), /\(permitida por --permitir\)/u);

      // CLI sin --permitir: sale con 1 y reporta error.
      const rSin = corre([f]);
      assert.equal(rSin.codigo, 1, rSin.salida + rSin.errores);
      assert.match(rSin.salida, new RegExp(`error\\s+${id}\\b`, 'u'));
      assert.doesNotMatch(rSin.salida, /permitida/u);

      // CLI con --permitir: sale con 0, declara la regla arriba y marca el hallazgo.
      const rCon = corre([f, '--permitir', id]);
      assert.equal(rCon.codigo, 0, rCon.salida + rCon.errores);
      assert.match(rCon.salida, /Reglas de casa permitidas por --permitir/u);
      assert.match(rCon.salida, new RegExp(`^  ${id}:`, 'mu'));
      assert.match(rCon.salida, new RegExp(`warning\\s+${id} \\(permitida por --permitir\\)`, 'u'));
      assert.match(rCon.salida, /0 error\(es\), [1-9]\d* advertencia\(s\)/u);
    });
  }
});

describe('rechazos: solo se admiten las cinco prohibiciones de casa', () => {
  const objetivaNormativa = BASE_RULES.find((r) => r.severity === 'error' && !(r.id in CASA))!.id;

  test('rechaza una regla normativa objetiva (error fuera de CASA)', () => {
    const f = archivo('normativa.txt', 'Habían muchos datos en el informe.\n');
    const r = corre([f, '--permitir', objetivaNormativa]);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    const linea = primeraLinea(r.errores);
    assert.match(linea, new RegExp(objetivaNormativa, 'u'));
    assert.match(linea, /falta objetiva|no es una prohibición de casa/u);
    assert.match(linea, /no se puede omitir/u);
    assert.throws(() => check('Un texto.', { permitir: [objetivaNormativa] }), /no se puede omitir/u);
  });

  test('rechaza reglas de anti-slop (error y aviso)', () => {
    const f = archivo('antislop.txt', 'El texto es breve.\n');
    for (const id of ['artefactos-de-chatbot', 'inflacion-de-significancia']) {
      const r = corre([f, '--permitir', id]);
      assert.equal(r.codigo, 2, `${id} salió con ${r.codigo}`);
      assert.equal(r.salida, '');
      const linea = primeraLinea(r.errores);
      assert.match(linea, new RegExp(id, 'u'));
      assert.match(linea, /no es una prohibición de casa|falta objetiva/u);
      assert.match(linea, /no se puede omitir/u);
      assert.throws(() => check('Un texto.', { permitir: [id] }), /no se puede omitir/u);
    }
  });

  test('rechaza una regla de tono', () => {
    const f = archivo('tono.txt', 'El texto es breve.\n');
    const r = corre([f, '--tono', 'comunicacion-formal-impersonal', '--permitir', 'oracion-maxima']);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    const linea = primeraLinea(r.errores);
    assert.match(linea, /oracion-maxima/u);
    assert.match(linea, /no se puede omitir/u);
  });

  test('rechaza reglas de APA (error y aviso)', () => {
    const f = archivo('apa-rechazo.txt', 'El texto es breve.\n');
    for (const id of ['apa-et-al-escritura', 'apa-conector-de-autores']) {
      const r = corre([f, '--pasada', 'apa', '--permitir', id]);
      assert.equal(r.codigo, 2, `${id} salió con ${r.codigo}`);
      assert.equal(r.salida, '');
      const linea = primeraLinea(r.errores);
      assert.match(linea, new RegExp(id, 'u'));
      assert.match(linea, /no se puede omitir/u);
    }
  });

  test('rechaza el racimo de señales y las reglas comparativas', () => {
    const f = archivo('racimo-comp.txt', 'El texto es breve.\n');
    for (const id of ['racimo-de-senales', 'fidelidad-de-datos']) {
      const r = corre([f, '--permitir', id]);
      assert.equal(r.codigo, 2, `${id} salió con ${r.codigo}`);
      assert.equal(r.salida, '');
      const linea = primeraLinea(r.errores);
      assert.match(linea, new RegExp(id, 'u'));
      assert.match(linea, /no se puede omitir/u);
    }
  });

  test('rechaza un identificador desconocido y lista las cinco permitibles', () => {
    const f = archivo('desconocida.txt', 'El texto es breve.\n');
    const r = corre([f, '--permitir', 'regla-inventada']);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    const linea = primeraLinea(r.errores);
    assert.match(linea, /regla-inventada/u);
    for (const id of CINCO_DE_CASA) {
      assert.match(linea, new RegExp(id, 'u'), `el error no lista ${id}`);
    }
    assert.throws(() => check('Un texto.', { permitir: ['regla-inventada'] }), /regla-inventada/u);
  });

  test('rechaza valores vacíos o faltantes', () => {
    const f = archivo('vacio.txt', 'El texto es breve.\n');
    for (const args of [
      [f, '--permitir'],
      [f, '--permitir', ''],
      [f, '--permitir', '   '],
      [f, '--permitir', ','],
      [f, '--permitir', 'no-raya,'],
      [f, '--permitir', ',no-raya'],
      ['--permitir', '--tono', 'comunicacion-formal-impersonal', f],
    ]) {
      const r = corre(args);
      assert.equal(r.codigo, 2, `${args.join(' ')} salió con ${r.codigo}`);
      assert.equal(r.salida, '', `${args.join(' ')} imprimió salida`);
      const linea = primeraLinea(r.errores);
      for (const id of CINCO_DE_CASA) {
        assert.match(linea, new RegExp(id, 'u'), `${args.join(' ')} no lista ${id}`);
      }
    }
  });

  test('sin aplicación parcial: mezclar una válida y una inválida sale con 2 y sin informe', () => {
    const f = archivo('mezcla.txt', `${DISPARADORES_DE_CASA['no-raya']}\n`);
    for (const args of [
      [f, '--permitir', `no-raya,${objetivaNormativa}`],
      [f, '--permitir', 'no-raya,regla-inventada'],
      [f, '--permitir', 'no-raya', '--permitir', 'regla-inventada'],
    ]) {
      const r = corre(args);
      assert.equal(r.codigo, 2, `${args.join(' ')} salió con ${r.codigo}`);
      assert.equal(r.salida, '', `${args.join(' ')} no debe imprimir ningún informe`);
    }
  });

  test('no se combina con --enrutar', () => {
    const r = corre(['--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si', '--permitir', 'no-raya']);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
  });
});

describe('una falta objetiva sigue bloqueando aunque se permita una regla de casa', () => {
  test('no-raya permitida + haber-impersonal sale con 1', () => {
    const texto = 'Habían tres opciones —ninguna sencilla— sobre la mesa.\n';
    const f = archivo('mixto.txt', texto);
    const r = corre([f, '--permitir', 'no-raya']);
    assert.equal(r.codigo, 1, r.salida + r.errores);
    assert.match(r.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(r.salida, /error\s+haber-impersonal\b/u);
    assert.match(r.salida, /1 error\(es\), 2 advertencia\(s\)/u);
  });
});

describe('listas, repeticiones y duplicados', () => {
  test('lista separada por comas y bandera repetida producen el mismo informe', () => {
    const texto = 'La medida —anunciada ayer— lleva #datos nuevos.\n';
    const f = archivo('dos-casa.txt', texto);
    const coma = corre([f, '--permitir', 'no-raya,emojis-y-hashtags']);
    const repetida = corre([f, '--permitir', 'no-raya', '--permitir', 'emojis-y-hashtags']);
    assert.equal(coma.codigo, 0, coma.salida + coma.errores);
    assert.deepEqual(repetida, coma);
    assert.match(coma.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(coma.salida, /warning\s+emojis-y-hashtags \(permitida por --permitir\)/u);
  });

  test('los duplicados se aplican y se listan una sola vez', () => {
    const f = archivo('dup.txt', `${DISPARADORES_DE_CASA['no-raya']}\n`);
    const una = corre([f, '--permitir', 'no-raya']);
    const dup = corre([f, '--permitir', 'no-raya,no-raya', '--permitir', 'no-raya']);
    assert.equal(una.codigo, 0);
    assert.deepEqual(dup, una);
    assert.equal((dup.salida.match(/^  no-raya:/gmu) ?? []).length, 1);
  });
});

describe('composición con otras opciones', () => {
  test('compone con --tono comunicacion-formal-impersonal', () => {
    const texto = 'La medida —anunciada ayer— afecta al equipo entero.\n';
    const f = archivo('formal.txt', texto);
    const r = corre([f, '--tono', 'comunicacion-formal-impersonal', '--permitir', 'no-raya']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /Reglas de casa permitidas por --permitir/u);
    assert.match(r.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
  });

  test('compone con --pasada apa: la exención de APA sigue borrando su tramo y --permitir rebaja el resto', () => {
    const texto = [
      '# Resultados principales',
      '',
      'La tabla —que resume el ensayo— cubre las pp. 10–20 con **énfasis** visible.',
      '',
    ].join('\n');
    const f = archivo('apa-comp.txt', texto);

    // Con APA solo: `# Resultados` y `10–20` quedan exentos, pero la raya y `**énfasis**` bloquean.
    const soloApa = corre([f, '--pasada', 'apa']);
    assert.equal(soloApa.codigo, 1);
    assert.match(soloApa.salida, /error\s+no-raya\b/u);
    assert.match(soloApa.salida, /error\s+markdown-en-entrega\b/u);

    // Con APA + --permitir no-raya,markdown-en-entrega:
    // - `# Resultados` y `10–20` siguen exentos (no generan hallazgo);
    // - la raya (2 hallazgos) y `**énfasis**` (1 hallazgo) bajan a warning marcados.
    const ambos = corre([f, '--pasada', 'apa', '--permitir', 'no-raya,markdown-en-entrega']);
    assert.equal(ambos.codigo, 0, ambos.salida + ambos.errores);
    assert.match(ambos.salida, /El perfil apa levanta de la base, solo mientras corre:/u);
    assert.match(ambos.salida, /Reglas de casa permitidas por --permitir/u);
    const h = check(texto, { pasadas: ['apa'], permitir: ['no-raya', 'markdown-en-entrega'] });
    const rayas = h.filter((x) => x.rule === 'no-raya');
    const md = h.filter((x) => x.rule === 'markdown-en-entrega');
    assert.equal(rayas.length, 2, 'solo las dos rayas de inciso, no el rango 10–20');
    assert.ok(rayas.every((x) => x.severity === 'warning' && x.permitida === true));
    assert.equal(md.length, 1, 'solo **énfasis**, no el encabezado #');
    assert.ok(md.every((x) => x.severity === 'warning' && x.permitida === true));
  });

  test('compone con --pasada humanizar', () => {
    const texto = 'Llegó tarde. Se fue pronto. Nadie habló. La medida —anunciada ayer— afectó al equipo entero en la reunión larga de la tarde.\n';
    const f = archivo('humanizar.txt', texto);
    const r = corre([f, '--pasada', 'humanizar', '--permitir', 'no-raya']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(r.salida, /warning\s+staccato\b/u);
  });

  test('compone con --contra y --conteos', () => {
    const orig = archivo('orig.txt', 'El informe recoge 42 casos en Madrid.\n');
    const fiel = archivo('fiel.txt', 'El informe —publicado ayer— recoge 42 casos en Madrid.\n');
    const infiel = archivo('infiel.txt', 'El informe —publicado ayer— recoge 99 casos en Madrid.\n');

    const rFiel = corre([fiel, '--contra', orig, '--conteos', '--permitir', 'no-raya']);
    assert.equal(rFiel.codigo, 0, rFiel.salida + rFiel.errores);
    assert.match(rFiel.salida, /Reglas de casa permitidas por --permitir/u);
    assert.match(rFiel.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(rFiel.salida, /Conteos \(informativos, sin umbral\):/u);

    const rInfiel = corre([infiel, '--contra', orig, '--permitir', 'no-raya']);
    assert.equal(rInfiel.codigo, 1, rInfiel.salida + rInfiel.errores);
    assert.match(rInfiel.salida, /error\s+fidelidad-de-datos\b/u);
  });
});

describe('múltiples archivos y entrada estándar', () => {
  test('aplica a cada archivo pasado', () => {
    const f1 = archivo('multi-1.txt', `${DISPARADORES_DE_CASA['no-raya']}\n`);
    const f2 = archivo('multi-2.txt', `${DISPARADORES_DE_CASA['emojis-y-hashtags']}\n`);
    const r = corre([f1, f2, '--permitir', 'no-raya,emojis-y-hashtags']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.equal((r.salida.match(/Reglas de casa permitidas por --permitir/gu) ?? []).length, 1);
    assert.match(r.salida, /multi-1\.txt:.*warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(r.salida, /multi-2\.txt:.*warning\s+emojis-y-hashtags \(permitida por --permitir\)/u);
  });

  test('aplica también a la entrada estándar', () => {
    const texto = `${DISPARADORES_DE_CASA['tratamiento-de-usted']}\n`;
    const sin = corre([], texto);
    assert.equal(sin.codigo, 1);
    const con = corre(['--permitir', 'tratamiento-de-usted'], texto);
    assert.equal(con.codigo, 0, con.salida + con.errores);
    assert.match(con.salida, /\(entrada estándar\):.*warning\s+tratamiento-de-usted \(permitida por --permitir\)/u);
  });
});

describe('la ayuda y la lista de reglas', () => {
  test('--help documenta --permitir y que el bloqueo es el valor por defecto', () => {
    const r = corre(['--help']);
    assert.equal(r.codigo, 0);
    const plano = r.salida.replace(/\s+/gu, ' ');
    assert.match(plano, /--permitir/u);
    for (const id of CINCO_DE_CASA) {
      assert.match(plano, new RegExp(id, 'u'), `--help no nombra ${id}`);
    }
  });

  test('todas las reglas de CASA existen en allRules como error', () => {
    const porId = new Map(allRules().map((r) => [r.id, r]));
    for (const id of Object.keys(CASA)) {
      assert.equal(porId.get(id)?.severity, 'error', id);
    }
  });
});

describe('preservación de opciones existentes sin --permitir', () => {
  test('sin --permitir, --tono, --pasada, --contra, --conteos y --enrutar mantienen su comportamiento', () => {
    const orig = archivo('pres-orig.txt', 'El informe recoge 12 casos en Lima.\n');
    const rees = archivo('pres-rees.txt', 'El informe recoge 12 casos en Lima.\n');

    const base = corre([rees]);
    assert.equal(base.codigo, 0);
    assert.equal(base.salida, `${rees}: sin hallazgos\n`);

    const tono = corre([rees, '--tono', 'comunicacion-formal-impersonal']);
    assert.equal(tono.codigo, 0);
    assert.doesNotMatch(tono.salida, /permitida/u);

    const contra = corre([rees, '--contra', orig, '--conteos']);
    assert.equal(contra.codigo, 0);
    assert.match(contra.salida, /Conteos \(informativos, sin umbral\):/u);

    const enr = corre(['--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si']);
    assert.equal(enr.codigo, 0);
    assert.match(enr.salida, /^comunicacion-formal-civica-writing/u);
  });
});
