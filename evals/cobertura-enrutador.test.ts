// Test de cobertura del enrutador de dos pasos y de la taxonomía de categorías (U10a, C33, §4.1–§4.2, D18).
//
// Comprueba en dos direcciones:
// 1. Que las seis categorías de `src/categorias.ts` y los trece tonos de `src/rules.ts`
//    formen una partición exacta sin categorías vacías ni tonos huérfanos.
// 2. Que el enrutador decida en dos pasos (categoría -> tono) con rasgos de tres valores,
//    puntuación, desempate determinista, margen y sin respaldo silencioso (D18).
// 3. Que el evaluador de cobertura (`evals/categorias.ts`) detecte de forma separada:
//    sin categoría, respaldo silencioso, sin tono, solo por defecto, y categorías o tonos
//    inalcanzables, con canarios que rompen cada condición a propósito.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CATEGORIAS,
  CATEGORIA_IDS,
  PROPOSITOS,
  categoriaDeProposito,
  categoriaDeTono,
  type CategoriaId,
} from '../src/categorias.ts';
import {
  RUTAS_DOS_PASOS as RUTAS,
  RUTA_IDS_DOS_PASOS as RUTA_IDS,
  VALORES_RASGO,
  type Clausula,
  type RasgosDosPasos as Rasgos,
  type SugerenciaDosPasos as Sugerencia,
  sugerirTonoDosPasos as sugerirTono,
} from '../src/enrutamiento.ts';
import { TONES, TONE_IDS, assertCategorias } from '../src/rules.ts';
import { evaluarCobertura } from './categorias.ts';
import { PEDIDOS, rasgosDe } from './pedidos.ts';


describe('taxonomía de dos niveles (C33, §2.2)', () => {
  test('declara exactamente las seis categorías con los trece tonos vigentes', () => {
    assert.deepEqual(CATEGORIA_IDS, [
      'divulgacion',
      'argumentacion',
      'critica-y-ensayo',
      'instruccion',
      'comunicacion-formal',
      'investigacion',
    ]);
    assert.deepEqual([...CATEGORIAS.divulgacion.tonos].sort(), ['bettatech', 'dotcsv', 'fonda', 'fonseca', 'freddy']);
    assert.deepEqual([...CATEGORIAS.argumentacion.tonos].sort(), ['catedra', 'solitario']);
    assert.deepEqual([...CATEGORIAS['critica-y-ensayo'].tonos].sort(), ['atenas', 'han']);
    assert.deepEqual([...CATEGORIAS.instruccion.tonos], ['adria-sola']);
    assert.deepEqual([...CATEGORIAS['comunicacion-formal'].tonos].sort(), ['camus', 'schiavenato']);
    assert.deepEqual([...CATEGORIAS.investigacion.tonos], ['triangulacion']);
  });

  test('cada tono declara su categoría y coincide con src/categorias.ts', () => {
    assertCategorias();
    for (const id of TONE_IDS) {
      const cat = categoriaDeTono(id);
      assert.ok(cat !== undefined, `${id} no pertenece a ninguna categoría`);
      assert.equal(TONES[id]?.categoria, cat, `${id}: TONES.categoria difiere de CATEGORIAS`);
    }
    const asignados = CATEGORIA_IDS.flatMap((c) => CATEGORIAS[c].tonos);
    assert.equal(asignados.length, TONE_IDS.length);
    assert.deepEqual([...asignados].sort(), [...TONE_IDS].sort());
  });

  test('el eje proposito es cerrado y mapea cada valor a una sola categoría salvo otro', () => {
    assert.deepEqual(PROPOSITOS, [
      'explicar',
      'informar',
      'argumentar',
      'interpretar',
      'instruir',
      'comunicar-formal',
      'investigar',
      'otro',
    ]);
    assert.equal(categoriaDeProposito('explicar'), 'divulgacion');
    assert.equal(categoriaDeProposito('informar'), 'divulgacion');
    assert.equal(categoriaDeProposito('argumentar'), 'argumentacion');
    assert.equal(categoriaDeProposito('interpretar'), 'critica-y-ensayo');
    assert.equal(categoriaDeProposito('instruir'), 'instruccion');
    assert.equal(categoriaDeProposito('comunicar-formal'), 'comunicacion-formal');
    assert.equal(categoriaDeProposito('investigar'), 'investigacion');
    assert.equal(categoriaDeProposito('otro'), undefined);
  });

  test('canario: assertCategorias falla si un tono tiene categoría contradictoria o una categoría queda vacía', () => {
    const camus = TONES.camus!;
    const origCat = camus.categoria;
    try {
      camus.categoria = 'divulgacion';
      assert.throws(() => assertCategorias(), /camus/u);
    } finally {
      camus.categoria = origCat;
    }

    const origTonos = CATEGORIAS.instruccion.tonos;
    try {
      (CATEGORIAS.instruccion as { tonos: readonly string[] }).tonos = [];
      assert.throws(() => assertCategorias(), /instruccion/u);
    } finally {
      (CATEGORIAS.instruccion as { tonos: readonly string[] }).tonos = origTonos;
    }
    assertCategorias();
  });
});

describe('enrutador de dos pasos, tres valores, desempate y margen (§4.1, D18)', () => {
  test('admite rasgos de tres valores: si, no y desconocido', () => {
    assert.deepEqual(VALORES_RASGO, ['si', 'no', 'desconocido']);
    // Ausencia y desconocido se comportan igual; «no» descarta una exigencia.
    const ausente = sugerirTono({ proposito: 'explicar', mecanismo: 'si' });
    const desconocido = sugerirTono({ proposito: 'explicar', mecanismo: 'si', divulgacion: 'desconocido' });
    assert.deepEqual(ausente, desconocido);
    assert.equal(ausente.destino, 'enrutado');
    assert.equal(ausente.tono, 'fonda');

    const negado = sugerirTono({ proposito: 'explicar', divulgacion: 'no' });
    assert.equal(negado.destino, 'tono-por-decidir');
    assert.equal(negado.categoria, 'divulgacion');
    assert.equal(negado.tono, null);
    assert.equal(negado.skill, null);
    assert.equal(negado.paso1.categoria, 'divulgacion');
    assert.ok(negado.paso1.puntuacion > 0);
    assert.ok(negado.paso1.reclamadoPor.includes('proposito:explicar'));
    assert.deepEqual([...negado.tonosDeCategoria], [...CATEGORIAS.divulgacion.tonos]);
  });

  test('D18: nunca cae silenciosamente en un tono por defecto ni borra una categoría reclamada', () => {
    const sinCat = sugerirTono({ proposito: 'otro' });
    assert.equal(sinCat.destino, 'fuera-de-catalogo');
    assert.equal(sinCat.categoria, null);
    assert.equal(sinCat.tono, null);
    assert.equal(sinCat.skill, null);
    assert.deepEqual(sinCat.paso1.reclamadoPor, []);

    for (const obraDeFiccion of ['si', 'no'] as const) {
      const sinTonoEnCritica = sugerirTono({
        proposito: 'interpretar',
        obraDeFiccion,
        personaje: 'no',
        epocal: 'no',
      });
      assert.equal(sinTonoEnCritica.destino, 'tono-por-decidir', `obraDeFiccion=${obraDeFiccion}`);
      assert.equal(sinTonoEnCritica.categoria, 'critica-y-ensayo');
      assert.equal(sinTonoEnCritica.tono, null);
      assert.equal(sinTonoEnCritica.skill, null);
      assert.equal(sinTonoEnCritica.paso1.categoria, 'critica-y-ensayo');
      assert.ok(sinTonoEnCritica.paso1.puntuacion > 0);
      assert.ok(sinTonoEnCritica.paso1.reclamadoPor.includes('proposito:interpretar'));
      assert.deepEqual([...sinTonoEnCritica.tonosDeCategoria], ['atenas', 'han']);
      assert.equal(sinTonoEnCritica.paso2, null);
    }
  });

  test('freddy exige mueveAActuar acompañado de mecanismo o divulgacion, no solo el propósito', () => {
    const sinMecanismo = sugerirTono({
      proposito: 'informar',
      mueveAActuar: 'si',
      mecanismo: 'no',
    });
    assert.equal(sinMecanismo.categoria, 'divulgacion');
    assert.notEqual(sinMecanismo.tono, 'freddy');

    const convocatoria = sugerirTono({
      proposito: 'informar',
      registro: 'divulgacion',
      mueveAActuar: 'si',
    });
    assert.equal(convocatoria.categoria, 'divulgacion');
    assert.notEqual(convocatoria.tono, 'freddy');

    const conMecanismo = sugerirTono({
      proposito: 'informar',
      mueveAActuar: 'si',
      mecanismo: 'si',
    });
    assert.equal(conMecanismo.destino, 'enrutado');
    assert.equal(conMecanismo.tono, 'freddy');

    const conDivulgacion = sugerirTono({
      proposito: 'explicar',
      mueveAActuar: 'si',
      divulgacion: 'si',
    });
    assert.equal(conDivulgacion.destino, 'enrutado');
    assert.equal(conDivulgacion.tono, 'freddy');
  });

  test('relato propio puntúa por sí solo en comunicacion-formal únicamente en registro formal; con proposito=comunicar-formal manda el propósito', () => {
    const formal = sugerirTono({ proposito: 'otro', registro: 'formal', relatoPropio: 'si' });
    assert.equal(formal.destino, 'enrutado');
    assert.equal(formal.categoria, 'comunicacion-formal');
    assert.equal(formal.tono, 'camus');
    assert.ok(formal.paso1.reclamadoPor.includes('relatoPropio'));
    assert.ok(formal.paso2.reclamadoPor.includes('relatoPropio'));

    const informal = sugerirTono({ proposito: 'otro', registro: 'divulgacion', relatoPropio: 'si' });
    assert.equal(informal.destino, 'fuera-de-catalogo');
    assert.equal(informal.categoria, null);
    assert.equal(informal.tono, null);

    const conProposito = sugerirTono({
      proposito: 'comunicar-formal',
      registro: 'divulgacion',
      relatoPropio: 'si',
    });
    assert.equal(conProposito.destino, 'enrutado');
    assert.equal(conProposito.categoria, 'comunicacion-formal');
    assert.equal(conProposito.tono, 'camus');
    assert.ok(conProposito.paso1.reclamadoPor.includes('proposito:comunicar-formal'));
  });

  test('desempate determinista: más exigencias, luego campo ancho (estrecho a amplio), luego alfabético', () => {
    // Empate en puntuación y en exigencias entre freddy (ancho 7) y dotcsv (ancho 8): gana el más estrecho (freddy).
    const r1 = sugerirTono({
      proposito: 'explicar',
      mueveAActuar: 'si',
      mecanismo: 'si',
      divulgacion: 'si',
    });
    assert.equal(r1.destino, 'enrutado');
    assert.equal(r1.categoria, 'divulgacion');
    assert.equal(r1.tono, 'freddy');
    assert.equal(r1.paso2.segundo?.id, 'dotcsv');
    assert.equal(r1.paso2.margen, 0);

    // Empate en puntuación y exigencias entre fonseca (ancho 10) y fonda (ancho 12): gana fonseca.
    const r2 = sugerirTono({
      proposito: 'informar',
      actualidad: 'si',
      divulgacion: 'si',
    });
    assert.equal(r2.destino, 'enrutado');
    assert.equal(r2.categoria, 'divulgacion');
    assert.equal(r2.tono, 'fonseca');
    assert.equal(r2.paso2.segundo?.id, 'fonda');
    assert.equal(r2.paso2.margen, 0);

    // Empate en puntuación y exigencias entre schiavenato (ancho 11) y camus (ancho 13): gana schiavenato.
    const r3 = sugerirTono({
      proposito: 'comunicar-formal',
      comunidadAfectada: 'si',
      relatoPropio: 'si',
    });
    assert.equal(r3.destino, 'enrutado');
    assert.equal(r3.categoria, 'comunicacion-formal');
    assert.equal(r3.tono, 'schiavenato');
    assert.equal(r3.paso2.segundo?.id, 'camus');
    assert.equal(r3.paso2.margen, 0);

    // Más exigencias gana a menos exigencias (solitario 2 vs catedra 1).
    const r4 = sugerirTono({
      proposito: 'argumentar',
      contraOtraTesis: 'si',
      adversarioConNombre: 'si',
    });
    assert.equal(r4.destino, 'enrutado');
    assert.equal(r4.categoria, 'argumentacion');
    assert.equal(r4.tono, 'solitario');
    assert.ok(r4.paso2.margen > 0);

    // Empate en paso 1 (categoría): actualidad (divulgacion, ancho 5) frente a
    // comunidadAfectada (comunicacion-formal, ancho 6) con proposito='otro'.
    const r5 = sugerirTono({
      proposito: 'otro',
      actualidad: 'si',
      comunidadAfectada: 'si',
    });
    assert.equal(r5.destino, 'enrutado');
    assert.equal(r5.categoria, 'divulgacion');
    assert.equal(r5.tono, 'fonseca');
    assert.equal(r5.paso1.segundo?.id, 'comunicacion-formal');
    assert.equal(r5.paso1.margen, 0);
  });

  test('entrada sin proposito falla en sugerirTono', () => {
    assert.throws(() => sugerirTono({} as Rasgos), /proposito/u);
    assert.throws(() => sugerirTono({ comunidadAfectada: 'si' } as Rasgos), /proposito/u);
  });
});

describe('cobertura del enrutador sobre evals/pedidos.ts y canarios (§4.2)', () => {
  test('la batería completa cumple las condiciones de cobertura y cuenta tono-por-decidir y fuera-de-catalogo', () => {
    const informe = evaluarCobertura(
      PEDIDOS.map((p) => ({ pedido: p.pedido, rasgos: rasgosDe(p) })),
      sugerirTono,
    );
    assert.deepEqual(informe.sinCategoria, [], 'pedidos sin categoría y sin marca fuera de catálogo');
    assert.deepEqual(informe.respaldoSilencioso, [], 'respaldos silenciosos detectados');
    assert.deepEqual(informe.sinTono, [], 'pedidos con categoría y sin tono');
    assert.deepEqual(informe.soloPorDefecto, [], 'ganadores sin ningún rasgo explícito en reclamadoPor');
    assert.deepEqual(informe.categoriasInalcanzables, [], 'categorías sin ningún pedido alcanzable');
    assert.deepEqual(informe.tonosInalcanzables, [], 'tonos sin ningún pedido alcanzable');
    assert.equal(informe.tonoPorDecidir.length, 2, 'los dos pedidos de critica-y-ensayo sin tono deben contarse en tonoPorDecidir');
    assert.equal(informe.fueraDeCatalogo.length, 2, 'los dos pedidos sin categoría deben contarse en fueraDeCatalogo');
  });

  test('canario 1: vaciar los rasgos y propósitos reales de una categoría en CATEGORIAS hace fallar la cobertura', () => {
    const cat = CATEGORIAS.investigacion as { propositos: readonly string[]; rasgos: readonly string[] };
    const origPropositos = cat.propositos;
    const origRasgos = cat.rasgos;
    try {
      cat.propositos = [];
      cat.rasgos = [];
      const informe = evaluarCobertura(
        PEDIDOS.map((p) => ({ pedido: p.pedido, rasgos: rasgosDe(p) })),
        sugerirTono,
      );
      assert.ok(informe.categoriasInalcanzables.includes('investigacion'));
      assert.ok(informe.tonosInalcanzables.includes('triangulacion'));
    } finally {
      cat.propositos = origPropositos;
      cat.rasgos = origRasgos;
    }
  });

  test('canario 2: vaciar las exigencias reales de una ruta en RUTAS hace fallar la cobertura por tono inalcanzable', () => {
    const dotcsv = RUTAS.find((r) => r.tono === 'dotcsv') as { exige: readonly Clausula[] };
    assert.ok(dotcsv);
    const origExige = dotcsv.exige;
    try {
      dotcsv.exige = [];
      const informe = evaluarCobertura(
        PEDIDOS.map((p) => ({ pedido: p.pedido, rasgos: rasgosDe(p) })),
        sugerirTono,
      );
      assert.ok(informe.tonosInalcanzables.includes('dotcsv'));
    } finally {
      dotcsv.exige = origExige;
    }
  });

  test('canario 3b: un resultado fabricado para una entrada no reclamada falla en respaldoSilencioso o soloPorDefecto', () => {
    const enrutadorFabricado = (rasgos: Rasgos): Sugerencia =>
      rasgos.proposito === 'otro' ? sugerirTono({ proposito: 'comunicar-formal' }) : sugerirTono(rasgos);
    const casos = [
      ...PEDIDOS.map((p) => ({ pedido: p.pedido, rasgos: rasgosDe(p) })),
      { pedido: 'Entrada no reclamada con respuesta fabricada', rasgos: { proposito: 'otro' as const } },
    ];
    const informe = evaluarCobertura(casos, enrutadorFabricado);
    assert.ok(
      informe.respaldoSilencioso.length > 0 || informe.soloPorDefecto.length > 0,
      'no detectó el resultado fabricado para { proposito: "otro" }',
    );
    assert.ok(
      informe.respaldoSilencioso.some((m) => m.includes('proposito:comunicar-formal')),
      'no señaló el reclamo fabricado en respaldoSilencioso',
    );
  });

  test('canario 3c: un tono-por-decidir fabricado para una entrada no reclamada también falla', () => {
    const enrutadorFabricado = (rasgos: Rasgos): Sugerencia =>
      rasgos.proposito === 'otro'
        ? sugerirTono({ proposito: 'interpretar', obraDeFiccion: 'si', personaje: 'no', epocal: 'no' })
        : sugerirTono(rasgos);
    const informe = evaluarCobertura(
      [{ pedido: 'Entrada no reclamada', rasgos: { proposito: 'otro' } }],
      enrutadorFabricado,
    );
    assert.ok(informe.respaldoSilencioso.length > 0, 'no detectó el tono-por-decidir fabricado');
    assert.ok(informe.soloPorDefecto.length > 0, 'no detectó falta de reclamo respaldado por la entrada');
    assert.deepEqual(informe.tonoPorDecidir, [], 'un tono-por-decidir fabricado no puede contarse como válido');
  });

  test('canario 3: un respaldo silencioso falla en respaldoSilencioso y soloPorDefecto', () => {
    const enrutadorConRespaldo = (rasgos: Rasgos): Sugerencia => {
      const s = sugerirTono(rasgos);
      if (s.destino === 'fuera-de-catalogo') {
        return {
          destino: 'enrutado',
          categoria: 'comunicacion-formal',
          tono: 'camus',
          skill: 'camus-writing',
          porque: 'Respaldo silencioso.',
          paso1: { categoria: 'comunicacion-formal', puntuacion: 0, exigenciasCumplidas: 0, reclamadoPor: [], segundo: null, margen: 0, candidatos: [] },
          paso2: { tono: 'camus', puntuacion: 0, exigenciasCumplidas: 0, reclamadoPor: [], segundo: null, margen: 0, candidatos: [] },
        };
      }
      return s;
    };
    const informe = evaluarCobertura(
      [{ pedido: 'Pedido fuera de catálogo', rasgos: { proposito: 'otro' } }],
      enrutadorConRespaldo,
    );
    assert.ok(informe.respaldoSilencioso.length > 0, 'no detectó el respaldo silencioso');
    assert.ok(informe.soloPorDefecto.length > 0, 'no detectó el ganador solo por defecto');
  });

  test('canario 4: una categoría sin tono falla en sinTono', () => {
    const enrutadorSinTono = (): Sugerencia =>
      ({
        destino: 'enrutado',
        categoria: 'critica-y-ensayo' as CategoriaId,
        tono: null,
        skill: null,
        porque: 'Sin tono.',
        paso1: { categoria: 'critica-y-ensayo', puntuacion: 4, exigenciasCumplidas: 1, reclamadoPor: ['proposito:interpretar'], segundo: null, margen: 4, candidatos: [] },
        paso2: null,
      }) as unknown as Sugerencia;
    const informe = evaluarCobertura(
      [{ pedido: 'Reseña sin tono', rasgos: { proposito: 'interpretar' } }],
      enrutadorSinTono,
    );
    assert.ok(informe.sinTono.length > 0, 'no detectó la categoría sin tono');
  });

  test('canario 5: sin categoría y sin marca fuera de catálogo falla en sinCategoria', () => {
    const enrutadorRoto = (): Sugerencia =>
      ({
        destino: 'enrutado',
        categoria: null,
        tono: null,
        skill: null,
        porque: 'Sin categoría.',
        paso1: { categoria: null, puntuacion: 0, exigenciasCumplidas: 0, reclamadoPor: [], segundo: null, margen: 0, candidatos: [] },
        paso2: null,
      }) as unknown as Sugerencia;
    const informe = evaluarCobertura(
      [{ pedido: 'Pedido roto', rasgos: { proposito: 'otro' } }],
      enrutadorRoto,
    );
    assert.ok(informe.sinCategoria.length > 0, 'no detectó sin categoría sin marca');
  });

  test('RUTA_IDS mantiene los trece tonos existentes', () => {
    assert.equal(RUTAS.length, TONE_IDS.length);
    assert.deepEqual([...RUTA_IDS].sort(), [...TONE_IDS].sort());
  });
});
