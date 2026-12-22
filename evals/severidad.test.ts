// La política de severidad: solo bloquea una falta objetiva.
//
// Hasta acá una regla de frecuencia de estilo podía bloquear una entrega por
// una sola aparición, con una cifra que ningún corpus humano respalda. Eso es
// lo que cierran estas pruebas, una por cada pieza de la política. La política
// y sus listas viven en `severidad.ts`.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { check } from '../src/check.ts';
import { BASE_RULES, PASADAS, allRules, assertRules } from '../src/rules.ts';
import { REPO_ROOT } from '../src/skills.ts';
import { CASA, ERRORES_DECLARADOS, ERRORES_PENDIENTES, PROVISIONALES, violaciones } from './severidad.ts';

const humanizar = { pasadas: ['humanizar'] } as const;
const bloquea = (t: string, o: Parameters<typeof check>[1] = {}) =>
  check(t, o).filter((f) => f.severity === 'error').map((f) => f.rule);

/** Un texto que dispara cada regla de estilo, una sola vez. */
const UNA_VEZ: Record<string, string> = {
  'inflacion-de-significancia': 'El museo constituye un pilar de la ciudad.',
  'atribuciones-vagas': 'Los expertos señalan que el precio subió.',
  'secciones-de-molde': 'De cara al futuro, la empresa abrirá una sede.',
  'frases-de-relleno': 'Cerró debido al hecho de que llovía.',
  'relleno-especulativo': 'Se cree que el puente es del siglo XIX.',
  senalizacion: 'Vamos a explorar cómo funciona el caché.',
  'notoriedad-y-cobertura': 'El autor goza de gran prestigio.',
  'exceso-de-atenuacion': 'La medida podría posiblemente servir.',
  'conclusiones-positivas': 'El futuro es prometedor para la región.',
  'gerundios-apilados': 'La obra usa azules, destacando la costa.',
  'aperturas-retoricas': 'Seamos sinceros, el dato no cambia.',
  'andamiaje-vacio': 'Cabe destacar que los datos muestran una caída.',
  'aperturas-de-molde': 'En la actualidad la ciudad crece despacio.',
};

describe('D2: una sola aparición de un rasgo de estilo no bloquea', () => {
  for (const [id, texto] of Object.entries(UNA_VEZ)) {
    test(`${id} avisa y no bloquea`, () => {
      const f = check(texto, humanizar).filter((x) => x.rule === id);
      assert.ok(f.length >= 1, `el texto no dispara ${id}`);
      assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
    });
  }

  test('staccato: tres breves seguidas avisan y no bloquean', () => {
    const t = 'Llegó tarde. Se fue pronto. Nadie habló. Todo siguió igual que ayer en la casa grande del pueblo.';
    const f = check(t, humanizar).filter((x) => x.rule === 'staccato');
    assert.ok(f.length >= 1);
    assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
  });

  test('humanizar-varia-longitud: seis medias iguales avisan y no bloquean', () => {
    const media = 'El equipo revisó los resultados de la prueba con mucho cuidado durante toda la tarde.';
    const f = check(Array(7).fill(media).join(' '), humanizar).filter(
      (x) => x.rule === 'humanizar-varia-longitud',
    );
    assert.ok(f.length >= 1);
    assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
  });

  test('apertura-de-etiqueta: la apertura corta con cópula avisa y no bloquea', () => {
    const f = check('La inflación es un fenómeno complejo. Sus causas son varias y conviene separarlas con calma.', humanizar).filter(
      (x) => x.rule === 'apertura-de-etiqueta',
    );
    assert.ok(f.length >= 1);
    assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
  });

  test('un texto con solo esos avisos bloquea solo por el racimo, y por nada más', () => {
    // Cada señal sigue siendo `warning`, pero doce coinciden en el mismo texto, y
    // esa coincidencia es la excepción declarada de C11. Lo que se prueba acá es
    // que ninguna otra regla bloquea: el error es del racimo y de nadie más.
    assert.deepEqual(bloquea(Object.values(UNA_VEZ).join('\n\n'), humanizar), ['racimo-de-senales']);
  });
});

describe('D1: lo que depende de una cifra sin corpus humano es provisional', () => {
  for (const [id, fila] of Object.entries(PROVISIONALES)) {
    test(`${id} (${fila}) es warning con calibracion provisional`, () => {
      const r = allRules().find((x) => x.id === id);
      assert.ok(r, `no existe la regla ${id}`);
      assert.equal(r.severity, 'warning');
      assert.equal(r.calibracion, 'provisional');
    });
  }

  test('toda regla de la pasada humanizar es provisional o error declarado', () => {
    for (const r of PASADAS.humanizar!.rules) {
      assert.ok(
        r.calibracion === 'provisional' || r.id in ERRORES_DECLARADOS,
        `${r.id} no declara su calibración`,
      );
    }
  });

  test('assertRules rechaza una calibración que no existe', () => {
    const r = { ...BASE_RULES[0]!, calibracion: 'definitiva' } as unknown as (typeof BASE_RULES)[number];
    assert.throws(() => assertRules([r]), /calibracion/u);
  });

  test('assertRules acepta las dos marcas', () => {
    const [a, b] = BASE_RULES;
    assert.doesNotThrow(() =>
      assertRules([
        { ...a!, calibracion: 'provisional' },
        { ...b!, calibracion: 'calibrada' },
      ]),
    );
  });
});

describe('D2: lo objetivo sigue bloqueando', () => {
  test('un artefacto de chatbot es error', () => {
    assert.ok(bloquea('Aquí tienes el resumen que pediste.', humanizar).includes('artefactos-de-chatbot'));
  });

  test('un aviso de corte es error', () => {
    assert.ok(bloquea('Hasta mi última actualización no había datos.', humanizar).includes('avisos-de-corte'));
  });

  test('el tono servil es error', () => {
    assert.ok(bloquea('Excelente pregunta, el dato importa.', humanizar).includes('tono-servil'));
  });

  test('un carácter invisible es error', () => {
    assert.ok(bloquea('El dato​ importa.').includes('sin-portadores-invisibles'));
  });

  test('una falta normativa es error', () => {
    assert.ok(bloquea('Hubieron muchos casos.').includes('haber-impersonal'));
    assert.ok(bloquea('¿Qué pasó? Nadie lo sabe;Otro dice.').includes('punto-y-coma-espaciado'));
  });
});

describe('L19 y L44: las prohibiciones de casa son cinco y cada una dice quién la decidió', () => {
  test('no-raya sigue siendo error', () => {
    assert.ok(bloquea('Uno — dos.').includes('no-raya'));
    assert.equal(allRules().find((r) => r.id === 'no-raya')?.severity, 'error');
  });

  test('las cinco bloquean y son las únicas declaradas de casa', () => {
    const casa = Object.entries(ERRORES_DECLARADOS)
      .filter(([, m]) => m === 'casa')
      .map(([id]) => id)
      .sort();
    assert.deepEqual(casa, [
      'emojis-y-hashtags',
      'espanol-peninsular',
      'markdown-en-entrega',
      'no-raya',
      'tratamiento-de-usted',
    ]);
    assert.deepEqual(Object.keys(CASA).sort(), casa);
    for (const id of casa) assert.equal(allRules().find((r) => r.id === id)?.severity, 'error', id);
  });

  test('cada una trae el motivo de la decisión del usuario', () => {
    assert.equal(CASA['no-raya'], 'decisión del usuario L19');
    for (const id of ['markdown-en-entrega', 'emojis-y-hashtags', 'espanol-peninsular', 'tratamiento-de-usted']) {
      assert.equal(CASA[id], 'decisión del usuario L44', id);
    }
  });

  test('ya no hay seis pendientes de U8: no quedan en la lista de errores pendientes', () => {
    for (const id of [
      'markdown-en-entrega',
      'emojis-y-hashtags',
      'espanol-peninsular',
      'tratamiento-de-usted',
      'numeros-en-espanol',
      'mayusculas-de-titulo',
    ]) {
      assert.ok(!(id in ERRORES_PENDIENTES), `${id} sigue pendiente`);
    }
  });

  test('numeros-en-espanol y mayusculas-de-titulo no bloquean ni corren: no están declaradas', () => {
    const ids = allRules().map((r) => r.id);
    assert.ok(!ids.includes('numeros-en-espanol'));
    assert.ok(!ids.includes('mayusculas-de-titulo'));
    assert.ok(!('numeros-en-espanol' in CASA) && !('mayusculas-de-titulo' in CASA));
  });
});

describe('la política se cumple sobre las reglas reales', () => {
  test('ninguna violación', () => {
    assert.deepEqual(violaciones(allRules()), []);
  });
});

describe('canario: romper la política tiene que fallar', () => {
  const copia = () => allRules().map((r) => ({ ...r }));
  const cambia = (id: string, cambio: Record<string, unknown>) =>
    copia().map((r) => (r.id === id ? ({ ...r, ...cambio } as typeof r) : r));

  test('una regla de estilo vuelta a error', () => {
    const v = violaciones(cambia('staccato', { severity: 'error' }));
    assert.ok(v.some((m) => m.startsWith('staccato:')), v.join('\n'));
  });

  test('una regla provisional sin su marca', () => {
    const v = violaciones(cambia('vocabulario-de-ia', { calibracion: undefined }));
    assert.ok(v.some((m) => m.startsWith('vocabulario-de-ia:')), v.join('\n'));
  });

  test('un artefacto de chatbot rebajado a warning', () => {
    const v = violaciones(cambia('artefactos-de-chatbot', { severity: 'warning' }));
    assert.ok(v.some((m) => m.startsWith('artefactos-de-chatbot:')), v.join('\n'));
  });

  test('la raya rebajada a warning', () => {
    const v = violaciones(cambia('no-raya', { severity: 'warning' }));
    assert.ok(v.some((m) => m.startsWith('no-raya:')), v.join('\n'));
  });

  test('un error nuevo sin motivo', () => {
    const nueva = { ...BASE_RULES.find((r) => r.id === 'espacio-exotico')!, id: 'regla-nueva', severity: 'error' as const };
    const v = violaciones([...copia(), nueva]);
    assert.ok(v.some((m) => m.startsWith('regla-nueva:')), v.join('\n'));
  });

  test('un pendiente que ya no es error obliga a sacarlo de la lista', () => {
    const v = violaciones(cambia('critica-de-epoca-staccato', { severity: 'warning' }));
    assert.ok(v.some((m) => m.startsWith('critica-de-epoca-staccato:')), v.join('\n'));
  });

  test('una prohibición de casa rebajada a warning', () => {
    for (const id of Object.keys(CASA)) {
      const v = violaciones(cambia(id, { severity: 'warning' }));
      assert.ok(v.some((m) => m.startsWith(`${id}:`)), `${id}: ${v.join('\n')}`);
    }
  });

  test('una prohibición de casa sin la decisión del usuario que la sostiene', () => {
    // Se quita su entrada de `CASA` y se restaura: la política tiene que quejarse
    // de una regla declarada de casa que nadie decidió.
    const motivo = CASA['emojis-y-hashtags'] as string;
    delete CASA['emojis-y-hashtags'];
    try {
      const v = violaciones(allRules());
      assert.ok(v.some((m) => m.startsWith('emojis-y-hashtags:')), v.join('\n'));
    } finally {
      CASA['emojis-y-hashtags'] = motivo;
    }
    assert.deepEqual(violaciones(allRules()), []);
  });
});

describe('la convención está documentada', () => {
  const leer = (f: string) => readFileSync(join(REPO_ROOT, f), 'utf8');

  for (const archivo of ['CONTRIBUTING.md', 'README.md']) {
    test(`${archivo} enuncia la política y la marca`, () => {
      const t = leer(archivo);
      assert.match(t, /calibracion/u);
      assert.match(t, /P5 y P95/u);
      assert.match(t, /raya/u);
    });
  }
});
