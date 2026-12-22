// El enrutamiento de dos pasos (categoría -> tono) coincide con las tablas de la entrada.
//
// Mismo gate en dos direcciones que el de las reglas: cada categoría y cada
// ruta citan literalmente sus tablas en `skills/redactar-espanol/SKILL.md`, y
// cada fila de esas tablas tiene su categoría o su ruta en el código. Además
// vigila el contrato del CLI (`--enrutar`), la invariante de valores cerrados
// en `Rasgos`, la alcanzabilidad, la precedencia y la regla D18 (sin respaldo
// silencioso).

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { CATEGORIAS, CATEGORIA_IDS, PROPOSITOS } from '../src/categorias.ts';
import {
  RASGOS,
  RUTAS,
  RUTA_IDS,
  type Rasgos,
  assertRutas,
  formatearCon,
  rasgosSinRuta,
  rutasQueLeen,
  rutasQueLeenEn,
  sugerirTono,
} from '../src/enrutamiento.ts';
import { TONE_IDS, assertCategorias } from '../src/rules.ts';
import { ENTRADA, REPO_ROOT, readSkillDir, skillNames } from '../src/skills.ts';

const TEXTO_ENTRADA = readSkillDir(ENTRADA);

/** Una fila de la tabla de tonos (3 columnas, skill con backtick). */
const FILA = /^\|\s*`([a-z-]+)`\s*\|([^|]+)\|([^|]+)\|\s*$/gmu;

/** Una fila de la tabla de categorías (4 columnas, categoría con backtick). */
const FILA_CATEGORIA = /^\|\s*`([a-z-]+)`\s*\|([^|]+)\|([^|]+)\|([^|]+)\|\s*$/gmu;

/** Un paso de la lista numerada de estrechez (`ancho`): solo la entrada los tiene. */
const PASO = /^\d+\.\s+Si[^`]*`([a-z-]+)`\.?$/gmu;

/** Las filas de la tabla de tonos, por la skill que nombran. */
const FILAS = new Map(
  [...TEXTO_ENTRADA.matchAll(FILA)].map((m) => [(m[1] as string).trim(), (m[2] as string).trim()]),
);

/** Las filas de la tabla de categorías, por el id de categoría. */
const FILAS_CAT = new Map(
  [...TEXTO_ENTRADA.matchAll(FILA_CATEGORIA)].map((m) => [
    (m[1] as string).trim(),
    {
      propositos: (m[2] as string)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      descripcion: (m[3] as string).trim(),
      tonos: [...(m[4] as string).matchAll(/`([a-z-]+)`/gu)].map((x) => x[1] as string),
    },
  ]),
);

describe('el enrutamiento está bien formado', () => {
  test('cada ruta apunta a un tono que existe, cada categoría a sus tonos, y ninguno queda fuera', () => {
    assertCategorias();
    assertRutas();
    assert.deepEqual([...RUTA_IDS].sort(), [...TONE_IDS].sort());
  });

  test('la tabla de tonos de la entrada tiene una fila por tono, y la de categorías una por categoría', () => {
    assert.equal(FILAS.size, TONE_IDS.length);
    assert.deepEqual([...FILAS_CAT.keys()].sort(), [...CATEGORIA_IDS].sort());
    for (const id of CATEGORIA_IDS) {
      const fila = FILAS_CAT.get(id);
      assert.ok(fila, `falta la categoría ${id} en la tabla de la entrada`);
      assert.deepEqual(fila.propositos, [...CATEGORIAS[id].propositos], `${id}: propósitos desalineados`);
      assert.equal(fila.descripcion, CATEGORIAS[id].descripcion, `${id}: descripción desalineada`);
      assert.deepEqual(
        fila.tonos,
        CATEGORIAS[id].tonos.map((t) => `${t}-writing`),
        `${id}: tonos desalineados`,
      );
    }
  });
});

describe('cada ruta cita la tabla que dice seguir', () => {
  test('el «cuándo» de cada ruta, y el de cada motivo específico, está literal en su fila', () => {
    const citas = RUTAS.flatMap((r) =>
      [r.cuando, ...(r.motivos ?? []).map((m) => m.cuando)].map((cuando) => ({
        skill: r.skill,
        cuando,
      })),
    );
    const huerfanas = citas
      .filter(({ skill, cuando }) => !(FILAS.get(skill) ?? '').includes(cuando))
      .map(({ skill, cuando }) => `${skill}: «${cuando}»`);
    assert.deepEqual(
      huerfanas,
      [],
      'una ruta cita un texto que la tabla de la entrada ya no dice. O se reescribió la tabla, o el dato quedó viejo.',
    );
  });

  test('ninguna fila de la tabla se quedó sin ruta', () => {
    const conRuta = new Set(RUTAS.map((r) => r.skill));
    assert.deepEqual([...FILAS.keys()].filter((s) => !conRuta.has(s)), []);
  });

  test('la lista numerada de estrechez de la entrada va en el mismo orden que RUTAS', () => {
    const pasos = [...TEXTO_ENTRADA.matchAll(PASO)].map((m) => m[1] as string);
    assert.deepEqual(pasos, RUTAS.map((r) => r.skill));
  });
});

describe('la tabla y la lista viven solo en la entrada', () => {
  test('ninguna otra skill tiene una fila de la tabla ni un paso de la lista', () => {
    const otras = skillNames().filter((n) => n !== ENTRADA);
    const conFila = otras.filter((n) => [...readSkillDir(n).matchAll(FILA)].length > 0);
    const conPaso = otras.filter((n) => [...readSkillDir(n).matchAll(PASO)].length > 0);
    assert.deepEqual(conFila, [], 'estas skills tienen una fila con la forma de la tabla');
    assert.deepEqual(conPaso, [], 'estas skills tienen un paso con la forma de la lista');
  });
});

describe('el CLI nombra la skill donde vive el enrutamiento y documenta categorías, propósitos y rasgos', () => {
  const cli = join(REPO_ROOT, 'src', 'cli.ts');

  test('--enrutar nombra a la entrada y nunca a spanish-writing §3', () => {
    const r = spawnSync(process.execPath, [cli, '--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si'], {
      encoding: 'utf8',
      shell: false,
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(ENTRADA, 'u'));
    assert.doesNotMatch(r.stdout, /spanish-writing §3/u);
  });

  test('--help nombra a la entrada, las seis categorías, todos los propósitos y todos los rasgos', () => {
    const r = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8', shell: false });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(ENTRADA, 'u'));
    assert.doesNotMatch(r.stdout, /spanish-writing §3/u);
    for (const cat of CATEGORIA_IDS) assert.ok(r.stdout.includes(cat), `la ayuda no nombra categoría ${cat}`);
    for (const prop of PROPOSITOS) assert.ok(r.stdout.includes(prop), `la ayuda no nombra propósito ${prop}`);
    for (const rasgo of RASGOS) assert.ok(r.stdout.includes(rasgo), `la ayuda no nombra rasgo ${rasgo}`);
  });
});

describe('la ayuda dice qué paso lee cada rasgo y con qué motivo', () => {
  const cli = join(REPO_ROOT, 'src', 'cli.ts');
  const ayuda = () => {
    const r = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8', shell: false });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split(/\r?\n/u);
  };
  const paso = (tono: string) => RUTA_IDS.indexOf(tono) + 1;
  const cuando = (tono: string) => RUTAS.find((r) => r.tono === tono)?.cuando;

  test('divulgacion la leen tres pasos de divulgación, y dos de ellos piden otro rasgo', () => {
    assert.deepEqual(rutasQueLeen('divulgacion'), [
      {
        tono: 'divulgacion-para-actuar',
        skill: 'divulgacion-para-actuar-writing',
        categoria: 'divulgacion',
        paso: paso('divulgacion-para-actuar'),
        cuando: cuando('divulgacion-para-actuar'),
        con: [['mueveAActuar']],
      },
      {
        tono: 'divulgacion-de-mecanismo',
        skill: 'divulgacion-de-mecanismo-writing',
        categoria: 'divulgacion',
        paso: paso('divulgacion-de-mecanismo'),
        cuando: cuando('divulgacion-de-mecanismo'),
        con: [['mecanismo']],
      },
      {
        tono: 'divulgacion-por-lo-concreto',
        skill: 'divulgacion-por-lo-concreto-writing',
        categoria: 'divulgacion',
        paso: paso('divulgacion-por-lo-concreto'),
        cuando: cuando('divulgacion-por-lo-concreto'),
        con: [],
      },
    ]);
  });

  test('relatoPropio lo lee comunicacion-formal-impersonal en comunicacion-formal, con su motivo específico', () => {
    const impersonal = RUTAS.find((r) => r.tono === 'comunicacion-formal-impersonal');
    assert.deepEqual(rutasQueLeen('relatoPropio'), [
      {
        tono: 'comunicacion-formal-impersonal',
        skill: 'comunicacion-formal-impersonal-writing',
        categoria: 'comunicacion-formal',
        paso: paso('comunicacion-formal-impersonal'),
        cuando: impersonal?.motivos?.[0]?.cuando,
        con: [],
      },
    ]);
  });

  test('mueveAActuar conserva el grupo alternativo mecanismo o divulgacion, distinto de dos exigencias separadas', () => {
    assert.deepEqual(rutasQueLeen('mueveAActuar'), [
      {
        tono: 'divulgacion-para-actuar',
        skill: 'divulgacion-para-actuar-writing',
        categoria: 'divulgacion',
        paso: paso('divulgacion-para-actuar'),
        cuando: cuando('divulgacion-para-actuar'),
        con: [['mecanismo', 'divulgacion']],
      },
    ]);

    // En una ruta con una exigencia simple Y un grupo alternativo, los grupos se conservan por separado.
    const sinteticas = [
      {
        tono: 'sintetica-mixta',
        skill: 'sintetica-mixta-writing',
        categoria: 'divulgacion' as const,
        cuando: 'Prueba con exigencia simple y grupo alternativo',
        ancho: 1,
        exige: [
          { rasgo: 'actualidad' as const },
          { rasgo: 'fundamentos' as const },
          { alguno: ['mecanismo' as const, 'divulgacion' as const] },
        ],
        suma: [],
      },
    ];
    const lecturas = rutasQueLeenEn('actualidad', sinteticas as never);
    assert.deepEqual(lecturas, [
      {
        tono: 'sintetica-mixta',
        skill: 'sintetica-mixta-writing',
        categoria: 'divulgacion',
        paso: 1,
        cuando: 'Prueba con exigencia simple y grupo alternativo',
        con: [['fundamentos'], ['mecanismo', 'divulgacion']],
      },
    ]);
    assert.equal(formatearCon([['mecanismo', 'divulgacion']]), 'mecanismo o divulgacion');
    assert.equal(formatearCon([['mecanismo'], ['divulgacion']]), 'mecanismo y divulgacion');
    assert.equal(
      formatearCon([['fundamentos'], ['mecanismo', 'divulgacion']]),
      'fundamentos y (mecanismo o divulgacion)',
    );
  });

  test('divulgacion-para-actuar cumple su grupo alternativo con cualquiera de las dos ramas y falla si se niegan ambas', () => {
    // Alternativa 1: mecanismo=si (incluso con divulgacion=no o desconocido).
    for (const divulgacion of ['no', 'desconocido'] as const) {
      const s = sugerirTono({ proposito: 'explicar', mueveAActuar: 'si', mecanismo: 'si', divulgacion });
      assert.equal(s.destino, 'enrutado', `mecanismo=si, divulgacion=${divulgacion}`);
      assert.equal(s.tono, 'divulgacion-para-actuar', `mecanismo=si, divulgacion=${divulgacion}`);
      assert.ok(s.paso2.reclamadoPor.includes('mecanismo'));
    }

    // Alternativa 2: divulgacion=si (incluso con mecanismo=no o desconocido).
    for (const mecanismo of ['no', 'desconocido'] as const) {
      const s = sugerirTono({ proposito: 'explicar', mueveAActuar: 'si', mecanismo, divulgacion: 'si' });
      assert.equal(s.destino, 'enrutado', `mecanismo=${mecanismo}, divulgacion=si`);
      assert.equal(s.tono, 'divulgacion-para-actuar', `mecanismo=${mecanismo}, divulgacion=si`);
      assert.ok(s.paso2.reclamadoPor.includes('divulgacion'));
    }

    // Negación de ambas alternativas: no entra divulgacion-para-actuar.
    const ambasNo = sugerirTono({ proposito: 'explicar', mueveAActuar: 'si', mecanismo: 'no', divulgacion: 'no' });
    assert.equal(ambasNo.destino, 'tono-por-decidir');
    assert.equal(ambasNo.categoria, 'divulgacion');
    assert.equal(ambasNo.tono, null);

    const ambasNoOtro = sugerirTono({ proposito: 'otro', mueveAActuar: 'si', mecanismo: 'no', divulgacion: 'no' });
    assert.equal(ambasNoOtro.destino, 'fuera-de-catalogo');

    // Una en no y la otra en desconocido: tampoco cumple el grupo alternativo.
    const mixtaNoDesc = sugerirTono({
      proposito: 'explicar',
      mueveAActuar: 'si',
      mecanismo: 'no',
      divulgacion: 'desconocido',
    });
    assert.notEqual(mixtaNoDesc.tono, 'divulgacion-para-actuar');

    const mixtaDescNo = sugerirTono({
      proposito: 'explicar',
      mueveAActuar: 'si',
      mecanismo: 'desconocido',
      divulgacion: 'no',
    });
    assert.notEqual(mixtaDescNo.tono, 'divulgacion-para-actuar');
  });

  test('obraDeFiccion pide personaje en critica-de-personaje', () => {
    assert.deepEqual(rutasQueLeen('obraDeFiccion'), [
      {
        tono: 'critica-de-personaje',
        skill: 'critica-de-personaje-writing',
        categoria: 'critica-y-ensayo',
        paso: paso('critica-de-personaje'),
        cuando: cuando('critica-de-personaje'),
        con: [['personaje']],
      },
    ]);
  });

  test('todo motivo que la ayuda da es un cuando de RUTAS, literal', () => {
    const citas = new Set(RUTAS.flatMap((r) => [r.cuando, ...(r.motivos ?? []).map((m) => m.cuando)]));
    for (const rasgo of RASGOS) {
      const lecturas = rutasQueLeen(rasgo);
      assert.ok(lecturas.length > 0, `${rasgo} no lo lee ningún paso`);
      for (const l of lecturas) assert.ok(citas.has(l.cuando), `${rasgo}: «${l.cuando}» no está en RUTAS`);
    }
  });

  test('los rasgos van en el orden de estrechez de RUTAS, y el último es relatoPropio', () => {
    const primero = (rasgo: string) => Math.min(...rutasQueLeen(rasgo).map((l) => l.paso));
    const pasos = RASGOS.map(primero);
    assert.deepEqual(pasos, [...pasos].sort((a, b) => a - b), 'RASGOS no va en el orden de la lista');
    assert.equal(RASGOS[RASGOS.length - 1], 'relatoPropio');
  });

  test('--help imprime cada rasgo con sus pasos, categorías y motivos', () => {
    const lineas = ayuda();
    for (const rasgo of RASGOS) {
      const titulo = lineas.indexOf(`  ${rasgo}`);
      assert.notEqual(titulo, -1, `la ayuda no tiene la línea de ${rasgo}`);
      const esperadas = rutasQueLeen(rasgo).map(
        (l) =>
          `    paso ${l.paso} (${l.categoria}), ${l.skill}${l.con.length > 0 ? `, con ${formatearCon(l.con)}` : ''}: ${l.cuando}.`,
      );
      assert.deepEqual(lineas.slice(titulo + 1, titulo + 1 + esperadas.length), esperadas, rasgo);
    }
  });
});

describe('el enrutamiento decide antes de que exista el texto', () => {
  test('Rasgos solo admite conjuntos cerrados (Proposito, RegistroRasgo, ValorRasgo), nunca cadenas libres', () => {
    const fuente = readFileSync(join(REPO_ROOT, 'src', 'enrutamiento.ts'), 'utf8');
    const cuerpo = /export type Rasgos = \{([\s\S]*?)\n\};/u.exec(fuente);
    assert.ok(cuerpo, 'no se encontró el tipo Rasgos');
    const campos = [...(cuerpo[1] as string).matchAll(/^\s{2}(\w+)\?:\s*([^;]+);/gmu)];
    const permitidos = new Set(['Proposito', 'RegistroRasgo', 'ValorRasgo']);
    assert.deepEqual(
      campos.filter((m) => !permitidos.has((m[2] as string).trim())).map((m) => `${m[1]}: ${m[2]}`),
      [],
      'un campo de Rasgos dejó de ser un conjunto cerrado: si por ahí entra un texto libre, enrutar midiendo vuelve a estar sobre la mesa',
    );
    assert.match(fuente, /el enrutamiento decide antes de que exista el texto/u);
  });
});

describe('la lista de rasgos y el tipo que los documenta coinciden', () => {
  test('cada rasgo de RASGOS está declarado en Rasgos como ValorRasgo, y al revés', () => {
    const fuente = readFileSync(join(REPO_ROOT, 'src', 'enrutamiento.ts'), 'utf8');
    const cuerpo = /export type Rasgos = \{([\s\S]*?)\n\};/u.exec(fuente);
    assert.ok(cuerpo, 'no se encontró el tipo Rasgos');
    const enElTipo = [...(cuerpo[1] as string).matchAll(/^\s{2}(\w+)\?:\s*ValorRasgo;/gmu)].map((m) => m[1]);
    assert.deepEqual([...enElTipo].sort(), [...RASGOS].sort());
  });

  test('ningún rasgo es decorativo: alguna ruta lo lee', () => {
    assert.deepEqual(
      rasgosSinRuta(),
      [],
      'un rasgo que ninguna ruta lee es una opción que el CLI acepta y no hace nada',
    );
  });
});

/** Un conjunto de rasgos que alcanza cada uno de los trece tonos en su categoría. */
const UN_CASO_POR_TONO: Record<string, Rasgos> = {
  'critica-de-personaje': { proposito: 'interpretar', obraDeFiccion: 'si', personaje: 'si' },
  'argumentacion-con-adversario': { proposito: 'argumentar', contraOtraTesis: 'si', adversarioConNombre: 'si' },
  'argumentacion-contra-doctrina': { proposito: 'argumentar', contraOtraTesis: 'si' },
  'critica-de-epoca': { proposito: 'interpretar', epocal: 'si' },
  'comunicacion-formal-civica': { proposito: 'comunicar-formal', comunidadAfectada: 'si' },
  'divulgacion-de-actualidad': { proposito: 'informar', actualidad: 'si' },
  'divulgacion-de-fundamentos': { proposito: 'explicar', fundamentos: 'si' },
  'instruccion-de-metodo': { proposito: 'instruir', metodoPersonal: 'si' },
  'divulgacion-para-actuar': { proposito: 'explicar', mueveAActuar: 'si', mecanismo: 'si' },
  'divulgacion-de-mecanismo': { proposito: 'explicar', mecanismo: 'si', divulgacion: 'si' },
  'divulgacion-por-lo-concreto': { proposito: 'explicar', divulgacion: 'si' },
  'investigacion-con-evidencia': { proposito: 'investigar', evidenciaCruzada: 'si' },
  'comunicacion-formal-impersonal': { proposito: 'comunicar-formal', registro: 'formal' },
};

describe('el procedimiento decide en dos pasos y nunca cae por defecto', () => {
  test('cada tono es alcanzable con algún conjunto de rasgos y dentro de su categoría', () => {
    for (const [esperado, rasgos] of Object.entries(UN_CASO_POR_TONO)) {
      const s = sugerirTono(rasgos);
      assert.equal(s.destino, 'enrutado', `no enrutó ${esperado}`);
      assert.equal(s.tono, esperado, `no se alcanza ${esperado}`);
      assert.ok(CATEGORIAS[s.categoria].tonos.includes(esperado));
    }
    assert.equal(Object.keys(UN_CASO_POR_TONO).length, TONE_IDS.length);
  });

  test('lo específico gana a lo general dentro de cada categoría', () => {
    const a = sugerirTono({ proposito: 'argumentar', contraOtraTesis: 'si', adversarioConNombre: 'si', divulgacion: 'si' });
    assert.equal(a.tono, 'argumentacion-con-adversario');

    const b = sugerirTono({ proposito: 'explicar', mecanismo: 'si', divulgacion: 'si', mueveAActuar: 'si' });
    assert.equal(b.tono, 'divulgacion-para-actuar');

    const c = sugerirTono({ proposito: 'informar', actualidad: 'si', divulgacion: 'si' });
    assert.equal(c.tono, 'divulgacion-de-actualidad');

    const d = sugerirTono({ proposito: 'comunicar-formal', comunidadAfectada: 'si', relatoPropio: 'si' });
    assert.equal(d.tono, 'comunicacion-formal-civica');
  });

  test('la misma petición da siempre la misma respuesta', () => {
    const rasgos: Rasgos = { proposito: 'comunicar-formal', divulgacion: 'si', comunidadAfectada: 'si' };
    assert.deepEqual(sugerirTono(rasgos), sugerirTono(rasgos));
  });

  test('academico ya no es un rasgo: nombraba el ámbito del pedido y no la forma', () => {
    assert.ok(!(RASGOS as readonly string[]).includes('academico'));
    const cli = join(REPO_ROOT, 'src', 'cli.ts');
    const r = spawnSync(process.execPath, [cli, '--enrutar', 'proposito=comunicar-formal,academico'], {
      encoding: 'utf8',
      shell: false,
    });
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stderr, /rasgo desconocido: academico/u);
  });

  test('los rasgos de materia se retiraron o cambiaron de nombre (juridico y humanistico)', () => {
    const rasgos = RASGOS as readonly string[];
    assert.ok(!rasgos.includes('juridico'), 'juridico sigue siendo un rasgo');
    assert.ok(!rasgos.includes('humanistico'), 'humanistico sigue siendo un rasgo');
    assert.ok(rasgos.includes('comunidadAfectada'), 'comunidadAfectada no es un rasgo');
    const cli = join(REPO_ROOT, 'src', 'cli.ts');
    for (const retirado of ['juridico', 'humanistico']) {
      const r = spawnSync(process.execPath, [cli, '--enrutar', `proposito=comunicar-formal,${retirado}`], {
        encoding: 'utf8',
        shell: false,
      });
      assert.equal(r.status, 2, r.stdout);
      assert.match(r.stderr, new RegExp(`rasgo desconocido: ${retirado}`, 'u'));
    }
  });

  test('las tres rutas ensanchadas son alcanzables por su único rasgo de forma incluso con proposito=otro', () => {
    for (const [rasgo, categoria, tono] of [
      ['actualidad', 'divulgacion', 'divulgacion-de-actualidad'],
      ['comunidadAfectada', 'comunicacion-formal', 'comunicacion-formal-civica'],
      ['divulgacion', 'divulgacion', 'divulgacion-por-lo-concreto'],
    ] as const) {
      const s = sugerirTono({ proposito: 'otro', [rasgo]: 'si' });
      assert.equal(s.destino, 'enrutado', `${rasgo} no enrutó ${tono}`);
      assert.equal(s.categoria, categoria, `${rasgo} no abrió ${categoria}`);
      assert.equal(s.tono, tono, `${rasgo} no abrió ${tono}`);
      assert.ok(s.paso1.reclamadoPor.includes(rasgo), `${rasgo} no reclamó paso 1`);
      assert.ok(s.paso2.reclamadoPor.includes(rasgo), `${rasgo} no reclamó paso 2`);
    }
  });

  test('divulgacion-de-actualidad parte del hecho y comunicacion-formal-civica parte de la comunidad afectada', () => {
    assert.match(RUTAS.find((r) => r.tono === 'divulgacion-de-actualidad')?.cuando ?? '', /^Texto que parte de un acontecimiento/u);
    const empate = sugerirTono({ proposito: 'otro', actualidad: 'si', comunidadAfectada: 'si' });
    assert.equal(empate.destino, 'enrutado');
    assert.equal(empate.tono, 'divulgacion-de-actualidad');

    const porHecho = sugerirTono({ proposito: 'informar', actualidad: 'si', comunidadAfectada: 'si' });
    assert.equal(porHecho.destino, 'enrutado');
    assert.equal(porHecho.tono, 'divulgacion-de-actualidad');

    const soloComunidad = sugerirTono({ proposito: 'otro', comunidadAfectada: 'si' });
    assert.equal(soloComunidad.destino, 'enrutado');
    assert.equal(soloComunidad.tono, 'comunicacion-formal-civica');

    const porComunidad = sugerirTono({ proposito: 'comunicar-formal', comunidadAfectada: 'si', actualidad: 'si' });
    assert.equal(porComunidad.destino, 'enrutado');
    assert.equal(porComunidad.tono, 'comunicacion-formal-civica');
  });

  test('el último paso (comunicacion-formal-impersonal) nombra las voces que admite (impersonal, sin tuteo ni complicidad) y no el ámbito', () => {
    const ultima = RUTAS[RUTAS.length - 1];
    assert.equal(ultima?.tono, 'comunicacion-formal-impersonal');
    const cuando = ultima?.cuando ?? '';
    assert.match(cuando, /impersonal/u);
    assert.match(cuando, /sin tuteo ni complicidad/u);
    assert.doesNotMatch(cuando, /acad[ée]mic/iu);
  });

  test('el motivo se puede leer y discutir, y no nombra la materia de origen en las tres rutas ensanchadas', () => {
    const cuando = (tono: string) => RUTAS.find((r) => r.tono === tono)?.cuando ?? '';
    assert.doesNotMatch(cuando('comunicacion-formal-civica'), /jur[íi]dic|pol[íi]tic|derecho/iu);
    assert.doesNotMatch(cuando('divulgacion-de-actualidad'), /internacional|geopol[íi]tic|econom/iu);
    assert.doesNotMatch(cuando('divulgacion-por-lo-concreto'), /filos[óo]f|human[íi]stic|cultural/iu);
    for (const rasgos of [
      { proposito: 'comunicar-formal', comunidadAfectada: 'si' },
      { proposito: 'interpretar', epocal: 'si' },
      { proposito: 'informar', actualidad: 'si' },
    ] as const) {
      const s = sugerirTono(rasgos);
      assert.equal(s.destino, 'enrutado');
      assert.ok(s.porque.length > 20);
      assert.ok(s.paso1.reclamadoPor.length > 0);
      assert.ok(s.paso2.reclamadoPor.length > 0);
    }
  });

  test('la lista de estrechez conserva el orden de estrecho a amplio', () => {
    assert.deepEqual(RUTA_IDS, [
      'critica-de-personaje',
      'argumentacion-con-adversario',
      'argumentacion-contra-doctrina',
      'critica-de-epoca',
      'divulgacion-de-fundamentos',
      'instruccion-de-metodo',
      'divulgacion-para-actuar',
      'divulgacion-de-mecanismo',
      'investigacion-con-evidencia',
      'divulgacion-de-actualidad',
      'comunicacion-formal-civica',
      'divulgacion-por-lo-concreto',
      'comunicacion-formal-impersonal',
    ]);
  });

  test('relatoPropio en comunicación formal da su motivo específico y no le quita el texto a comunicacion-formal-civica', () => {
    const s = sugerirTono({ proposito: 'comunicar-formal', registro: 'formal', relatoPropio: 'si' });
    assert.equal(s.destino, 'enrutado');
    assert.equal(s.categoria, 'comunicacion-formal');
    assert.equal(s.tono, 'comunicacion-formal-impersonal');
    assert.match(s.porque, /primera persona del singular/u);
    assert.doesNotMatch(s.porque, /acad[ée]mic/iu);

    const cruce = sugerirTono({ proposito: 'comunicar-formal', comunidadAfectada: 'si', relatoPropio: 'si' });
    assert.equal(cruce.destino, 'enrutado');
    assert.equal(cruce.tono, 'comunicacion-formal-civica');
  });
});

describe('contratos que la verificación del refuerzo dejó fijados', () => {
  test('rutasQueLeen conserva su uso como callback de map', () => {
    // `map` pasa el índice como segundo argumento: una función pública con un
    // segundo parámetro opcional lo tomaría por otra cosa y devolvería vacío.
    assert.deepEqual(
      RASGOS.map(rutasQueLeen),
      RASGOS.map((rasgo) => rutasQueLeen(rasgo)),
    );
  });

  test('el registro formal del relato propio se cuenta una sola vez', () => {
    const s = sugerirTono({ proposito: 'otro', registro: 'formal', relatoPropio: 'si', epocal: 'si' });
    assert.equal(s.categoria, 'critica-y-ensayo');
    assert.equal(s.paso1.puntuacion, 3);
    assert.deepEqual(s.paso1.segundo, { id: 'comunicacion-formal', puntuacion: 3 });
    assert.equal(s.paso1.margen, 0);
  });
});
