// Test de cobertura del enrutador de dos pasos y de la taxonomía de categorías (U10a, C33, §4.1–§4.2, D18).
//
// Comprueba en dos direcciones:
// 1. Que las seis categorías de `src/categorias.ts` y los trece tonos de `src/rules.ts`
//    formen una partición exacta sin categorías vacías ni tonos huérfanos.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CATEGORIAS,
  CATEGORIA_IDS,
  PROPOSITOS,
  categoriaDeProposito,
  categoriaDeTono,
} from '../src/categorias.ts';
import {
  VALORES_RASGO,
  assertRutasDosPasos,
  sugerirTonoDosPasos,
} from '../src/enrutamiento.ts';
import { TONES, TONE_IDS, assertCategorias } from '../src/rules.ts';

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

describe('enrutador de dos pasos, tres valores y D18 (§4.1, D18)', () => {
  test('admite rasgos de tres valores: si, no y desconocido', () => {
    assertRutasDosPasos();
    assert.deepEqual(VALORES_RASGO, ['si', 'no', 'desconocido']);
    const ausente = sugerirTonoDosPasos({ proposito: 'explicar', mecanismo: 'si' });
    const desconocido = sugerirTonoDosPasos({ proposito: 'explicar', mecanismo: 'si', divulgacion: 'desconocido' });
    assert.deepEqual(ausente, desconocido);
    assert.equal(ausente.destino, 'enrutado');
    assert.equal(ausente.tono, 'fonda');

    const negado = sugerirTonoDosPasos({ proposito: 'explicar', divulgacion: 'no' });
    assert.equal(negado.destino, 'tono-por-decidir');
    assert.equal(negado.categoria, 'divulgacion');
    assert.equal(negado.tono, null);
    assert.deepEqual([...negado.tonosDeCategoria], [...CATEGORIAS.divulgacion.tonos]);
  });

  test('D18: nunca cae silenciosamente en un tono por defecto ni borra una categoría reclamada', () => {
    const sinCat = sugerirTonoDosPasos({ proposito: 'otro' });
    assert.equal(sinCat.destino, 'fuera-de-catalogo');
    assert.equal(sinCat.categoria, null);
    assert.equal(sinCat.tono, null);
    assert.deepEqual(sinCat.paso1.reclamadoPor, []);

    for (const obraDeFiccion of ['si', 'no'] as const) {
      const sinTono = sugerirTonoDosPasos({
        proposito: 'interpretar',
        obraDeFiccion,
        personaje: 'no',
        epocal: 'no',
      });
      assert.equal(sinTono.destino, 'tono-por-decidir');
      assert.equal(sinTono.categoria, 'critica-y-ensayo');
      assert.equal(sinTono.tono, null);
      assert.deepEqual([...sinTono.tonosDeCategoria], ['atenas', 'han']);
      assert.equal(sinTono.paso2, null);
    }
  });
});
