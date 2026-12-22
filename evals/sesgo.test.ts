// Reparto diagnóstico de la batería de pedidos típicos entre categorías y tonos (R81, §4.1 punto 7).
//
// `evals/pedidos.ts` tiene la batería. Esto la pasa por `sugerirTono`, el mismo
// procedimiento que usa el CLI, y comprueba que:
// - cada pedido salga con su categoría y su tono anotados (o `tono-por-decidir`
//   / `fuera-de-catalogo` cuando corresponde);
// - el reparto se informe como diagnóstico exacto y sin techo fijo (R81);
// - se alcancen todas las categorías y los trece tonos;
// - `npm run sesgo` imprima el mismo reparto por categoría y por tono.
//
// Lo que no mide: cómo elige un agente los rasgos ni el propósito. La batería
// fija lo que un agente razonable declararía, y un agente real puede declarar
// otra cosa.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { CATEGORIA_IDS } from '../src/categorias.ts';
import { RUTA_IDS, sugerirTono } from '../src/enrutamiento.ts';
import { TONE_IDS } from '../src/rules.ts';
import { REPO_ROOT } from '../src/skills.ts';
import {
  FUERA_DE_CATALOGO,
  PEDIDOS,
  TONO_POR_DECIDIR,
  type Pedido,
  rasgosDe,
  rasgosDesconocidosDe,
  reparto,
  repartoPorCategoria,
} from './pedidos.ts';

/** Mínimo de tonos alcanzados por la batería de referencia. */
const MINIMO_DE_TONOS = TONE_IDS.length;

/** Mínimo de pedidos en la batería: los veinticuatro de la auditoría y doce más. */
const MINIMO_DE_PEDIDOS = 36;

type Cuenta = { tono: string; cuenta: number };

const alcanzados = (filas: readonly Cuenta[]): number =>
  filas.filter((f) => f.tono !== FUERA_DE_CATALOGO && f.tono !== TONO_POR_DECIDIR && f.cuenta > 0).length;

describe('reparto cuenta lo que el enrutador decide', () => {
  test('cuenta cada tono de la lista, los pedidos con tono por decidir y los fuera de catálogo', () => {
    const filas = reparto([
      {
        pedido: 'a',
        proposito: 'comunicar-formal',
        registro: 'formal',
        rasgos: {},
        categoria: 'comunicacion-formal',
        tono: 'comunicacion-formal-impersonal',
      },
      {
        pedido: 'b',
        proposito: 'explicar',
        rasgos: { divulgacion: 'si' },
        categoria: 'divulgacion',
        tono: 'divulgacion-por-lo-concreto',
      },
      {
        pedido: 'c',
        proposito: 'interpretar',
        rasgos: { obraDeFiccion: 'si', personaje: 'no', epocal: 'no' },
        categoria: 'critica-y-ensayo',
        tono: null,
      },
      {
        pedido: 'd',
        proposito: 'otro',
        rasgos: {},
        categoria: null,
        tono: null,
      },
    ]);
    assert.deepEqual(filas.map((f) => f.tono).sort(), [...RUTA_IDS, TONO_POR_DECIDIR, FUERA_DE_CATALOGO].sort());
    assert.equal(filas.reduce((n, f) => n + f.cuenta, 0), 4);
    assert.deepEqual(filas.find((f) => f.tono === 'comunicacion-formal-impersonal'), {
      tono: 'comunicacion-formal-impersonal',
      cuenta: 1,
      porcentaje: 25,
      pedidos: ['a'],
    });
    assert.deepEqual(filas.find((f) => f.tono === 'divulgacion-por-lo-concreto'), {
      tono: 'divulgacion-por-lo-concreto',
      cuenta: 1,
      porcentaje: 25,
      pedidos: ['b'],
    });
    assert.deepEqual(filas.find((f) => f.tono === TONO_POR_DECIDIR), {
      tono: TONO_POR_DECIDIR,
      cuenta: 1,
      porcentaje: 25,
      pedidos: ['c'],
    });
    assert.deepEqual(filas.find((f) => f.tono === FUERA_DE_CATALOGO), {
      tono: FUERA_DE_CATALOGO,
      cuenta: 1,
      porcentaje: 25,
      pedidos: ['d'],
    });
    const porCat = repartoPorCategoria([
      {
        pedido: 'c',
        proposito: 'interpretar',
        rasgos: { obraDeFiccion: 'si', personaje: 'no', epocal: 'no' },
        categoria: 'critica-y-ensayo',
        tono: null,
      },
      {
        pedido: 'd',
        proposito: 'otro',
        rasgos: {},
        categoria: null,
        tono: null,
      },
    ]);
    assert.equal(porCat.find((f) => f.categoria === 'critica-y-ensayo')?.cuenta, 1);
    assert.equal(porCat.find((f) => f.categoria === FUERA_DE_CATALOGO)?.cuenta, 1);
  });

  test('cuenta por lo que responde el enrutador, no por lo anotado', () => {
    const [fila] = reparto([
      {
        pedido: 'mal anotado',
        proposito: 'explicar',
        rasgos: { divulgacion: 'si' },
        categoria: 'comunicacion-formal',
        tono: 'comunicacion-formal-impersonal',
      },
    ]);
    assert.equal(fila?.tono, 'divulgacion-por-lo-concreto');
  });

  test('ordena de más a menos, y los empates en el orden de RUTAS con tono-por-decidir y fuera-de-catalogo al final', () => {
    const filas = reparto([
      {
        pedido: 'a',
        proposito: 'interpretar',
        rasgos: { epocal: 'si' },
        categoria: 'critica-y-ensayo',
        tono: 'critica-de-epoca',
      },
    ]);
    assert.equal(filas[0]?.tono, 'critica-de-epoca');
    assert.deepEqual(
      filas.slice(1).map((f) => f.tono),
      [...RUTA_IDS.filter((t) => t !== 'critica-de-epoca'), TONO_POR_DECIDIR, FUERA_DE_CATALOGO],
    );
  });
});

describe('la batería de pedidos típicos', () => {
  const filas = reparto();
  const porCategoria = repartoPorCategoria();
  const total = PEDIDOS.length;

  test('el reparto diagnóstico, categoría por categoría y tono por tono, sin techo fijo (§4.1 punto 7)', (t) => {
    t.diagnostic(`${total} pedidos`);
    for (const c of porCategoria) t.diagnostic(`cat:${c.categoria} ${c.cuenta}/${total} (${c.porcentaje} %)`);
    for (const f of filas) t.diagnostic(`${f.tono} ${f.cuenta}/${total} (${f.porcentaje} %)`);
    assert.equal(
      filas.reduce((n, f) => n + f.cuenta, 0),
      total,
    );
    assert.equal(
      porCategoria.reduce((n, f) => n + f.cuenta, 0),
      total,
    );
  });

  test('el reparto es diagnóstico, no cuota: sumar cinco pedidos válidos de comunicacion-formal-impersonal cuenta exacto y no falla', () => {
    const cincoFormales: Pedido[] = Array.from({ length: 5 }, (_, i) => ({
      pedido: `Oficio formal adicional ${i + 1}`,
      proposito: 'comunicar-formal',
      registro: 'formal',
      rasgos: {},
      categoria: 'comunicacion-formal',
      tono: 'comunicacion-formal-impersonal',
    }));
    const ampliada = [...PEDIDOS, ...cincoFormales];
    const filasBase = reparto(PEDIDOS);
    const filasAmpliada = reparto(ampliada);
    const catsBase = repartoPorCategoria(PEDIDOS);
    const catsAmpliada = repartoPorCategoria(ampliada);

    assert.equal(
      filasAmpliada.reduce((n, f) => n + f.cuenta, 0),
      ampliada.length,
    );
    assert.equal(
      catsAmpliada.reduce((n, f) => n + f.cuenta, 0),
      ampliada.length,
    );
    const antes = filasBase.find((f) => f.tono === 'comunicacion-formal-impersonal')?.cuenta ?? 0;
    const despues = filasAmpliada.find((f) => f.tono === 'comunicacion-formal-impersonal')?.cuenta ?? 0;
    assert.equal(despues, antes + 5);
    assert.ok(despues / ampliada.length > 0.25, 'la prueba debe rebasar el antiguo techo del 25 % sin fallar');

    const catAntes = catsBase.find((c) => c.categoria === 'comunicacion-formal')?.cuenta ?? 0;
    const catDespues = catsAmpliada.find((c) => c.categoria === 'comunicacion-formal')?.cuenta ?? 0;
    assert.equal(catDespues, catAntes + 5);
  });

  test(`tiene al menos ${MINIMO_DE_PEDIDOS} pedidos, y cada rasgo existe`, () => {
    assert.ok(total >= MINIMO_DE_PEDIDOS, `la batería tiene ${total} pedidos`);
    const inventados = PEDIDOS.flatMap((p) => rasgosDesconocidosDe(p).map((r) => `${p.pedido}: ${r}`));
    assert.deepEqual(inventados, []);
  });

  test('(a) cada pedido sale con su destino, su categoría y su tono anotados', () => {
    const cambiados = PEDIDOS.map((p) => {
      const esperadoDestino =
        p.categoria === null ? 'fuera-de-catalogo' : p.tono === null ? 'tono-por-decidir' : 'enrutado';
      return { p, esperadoDestino, sale: sugerirTono(rasgosDe(p)) };
    })
      .filter(({ p, esperadoDestino, sale }) =>
        sale.destino !== esperadoDestino || sale.categoria !== p.categoria || sale.tono !== p.tono)
      .map(
        ({ p, esperadoDestino, sale }) =>
          `${p.pedido}: anotado ${esperadoDestino} (${p.categoria ?? 'fuera'}/${p.tono ?? 'sin-tono'}), sale ${sale.destino} (${sale.categoria ?? 'fuera'}/${sale.tono ?? 'sin-tono'})`,
      );
    assert.deepEqual(
      cambiados,
      [],
      'estos pedidos cambiaron de destino, categoría o tono: si el cambio de ruta es a propósito, se anota el nuevo',
    );
  });

  test(`(b) la batería llega a las ${CATEGORIA_IDS.length} categorías y a los ${MINIMO_DE_TONOS} tonos`, () => {
    const sinCat = porCategoria.filter((c) => c.categoria !== FUERA_DE_CATALOGO && c.cuenta === 0).map((c) => c.categoria);
    const sinTono = filas
      .filter((f) => f.tono !== FUERA_DE_CATALOGO && f.tono !== TONO_POR_DECIDIR && f.cuenta === 0)
      .map((f) => f.tono);
    assert.deepEqual(sinCat, [], `ningún pedido llega a las categorías: ${sinCat.join(', ')}`);
    assert.ok(alcanzados(filas) >= MINIMO_DE_TONOS, `ningún pedido llega a: ${sinTono.join(', ')}`);
  });
});

describe('la alcanzabilidad cae cuando un tono queda sin pedidos', () => {
  const fila = (tono: string, cuenta: number): Cuenta => ({ tono, cuenta });

  test('una batería que deja un tono sin pedidos cae', () => {
    const doce = RUTA_IDS.map((t, i) => fila(t, i < 12 ? 1 : 0));
    assert.ok(alcanzados(doce) < MINIMO_DE_TONOS);
  });
});

describe('npm run sesgo imprime el mismo reparto', () => {
  test('package.json lo declara', () => {
    const paquete = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    assert.equal(paquete.scripts.sesgo, 'node scripts/sesgo.ts');
  });

  test('imprime las filas por categoría y por tono con la misma cuenta y los mismos pedidos que el gate', () => {
    const r = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts', 'sesgo.ts')], {
      encoding: 'utf8',
      shell: false,
    });
    assert.equal(r.status, 0, r.stderr);
    for (const c of repartoPorCategoria()) {
      assert.match(
        r.stdout,
        new RegExp(`^${c.categoria} +${c.cuenta}/${PEDIDOS.length} +${c.porcentaje} %`, 'mu'),
        c.categoria,
      );
    }
    for (const f of reparto()) {
      assert.match(
        r.stdout,
        new RegExp(`^${f.tono} +${f.cuenta}/${PEDIDOS.length} +${f.porcentaje} %`, 'mu'),
        f.tono,
      );
      for (const p of f.pedidos) assert.ok(r.stdout.includes(p), `la tabla no lista «${p}»`);
    }
  });
});
