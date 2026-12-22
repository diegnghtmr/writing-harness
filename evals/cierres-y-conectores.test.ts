// U3: los cierres se regulan por posición, los consecutivos cultos por registro
// y los conectores de molde también entre párrafos contiguos.
//
// Tres decisiones (D5, D6 y C15 de la propuesta de rediseño) que tenían la misma
// forma de defecto: una lista de palabras que bloqueaba sin mirar dónde ni para
// quién se escribía. «En definitiva» a mitad de un argumento es balance, y al
// abrir el último párrafo es el cierre anunciado; «por ende» es léxico propio de
// un informe y es voz impostada en una explicación para el público general. Las
// dos cosas las decide el contexto, y por eso las reglas son advertencias
// provisionales y no errores.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { check } from '../src/check.ts';
import { PROVISIONALES, violaciones } from './severidad.ts';
import { TONES, allRules, assertRegistros } from '../src/rules.ts';

const cierres = (t: string, o: Parameters<typeof check>[1] = {}) =>
  check(t, o).filter((f) => f.rule === 'cierres-anunciados');
const cultos = (t: string, o: Parameters<typeof check>[1] = {}) =>
  check(t, o).filter((f) => f.rule === 'consecutivos-cultos-por-registro');
const moldes = (t: string, o: Parameters<typeof check>[1] = {}) =>
  check(t, o).filter((f) => f.rule === 'conectores-de-molde-seguidos');

const INICIO = 'El río cambió de cauce tras la crecida de marzo. Los vecinos movieron las casas más abajo.';
const MEDIO = 'La junta midió el nivel del agua cada semana durante el invierno. Los datos quedaron en el acta.';

describe('D5: los cierres se regulan por posición', () => {
  test('«en suma» al final del texto pasa', () => {
    const t = `${INICIO}\n\n${MEDIO}\n\nEn suma, el cauce nuevo exige mover el cultivo.`;
    assert.deepEqual(cierres(t), []);
    assert.deepEqual(check(t).filter((f) => /suma/iu.test(f.excerpt) && f.severity === 'error'), []);
  });

  test('«en suma» a mitad de texto y abriendo el último párrafo pasa', () => {
    const medio = `${INICIO}\n\nEn suma, la crecida explica el cambio.\n\n${MEDIO}`;
    const abre = `${INICIO}\n\n${MEDIO}\n\nEn suma, la crecida explica el cambio de cauce.`;
    assert.deepEqual(cierres(medio), []);
    assert.deepEqual(cierres(abre), []);
  });

  test('«en conclusión» abriendo el último párrafo avisa, y solo avisa', () => {
    const t = `${INICIO}\n\n${MEDIO}\n\nEn conclusión, el cauce nuevo exige mover el cultivo.`;
    const f = cierres(t);
    assert.equal(f.length, 1);
    assert.equal(f[0]?.severity, 'warning');
    assert.equal(f[0]?.line, 5);
    assert.equal(
      check(t).some((x) => x.severity === 'error'),
      false,
    );
  });

  test('la fórmula que cierra la última oración también avisa', () => {
    const t = `${INICIO}\n\n${MEDIO}\n\nEl cauce nuevo exige mover el cultivo, en definitiva.`;
    assert.equal(cierres(t).length, 1);
  });

  test('la misma fórmula a mitad de texto no avisa', () => {
    for (const f of ['En conclusión', 'En síntesis', 'En definitiva', 'Para concluir', 'En resumen']) {
      const t = `${INICIO}\n\n${f}, la crecida explica el cambio de cauce.\n\n${MEDIO}\n\nEl acta quedó firmada por los vecinos.`;
      assert.deepEqual(cierres(t), [], f);
    }
  });

  test('un texto de un solo párrafo se mide por su apertura y su cierre', () => {
    assert.equal(cierres('En conclusión, el modelo funciona.').length, 1);
    assert.deepEqual(
      cierres('El modelo funciona bien con datos limpios. Con datos sucios en definitiva ya no responde igual. Falla despacio.'),
      [],
    );
  });
});

describe('D6: los consecutivos cultos se regulan por registro', () => {
  const TEXTO = 'El precio subió en marzo. Por ende, la cuota del mes pasó de ciento veinte a ciento cuarenta pesos.';

  test('«por ende» avisa en un tono de divulgación', () => {
    for (const tono of [
      'divulgacion-por-lo-concreto',
      'divulgacion-de-mecanismo',
      'divulgacion-de-fundamentos',
      'divulgacion-para-actuar',
      'divulgacion-de-actualidad',
    ]) {
      const f = cultos(TEXTO, { tone: tono });
      assert.equal(f.length, 1, tono);
      assert.equal(f[0]?.severity, 'warning', tono);
    }
  });

  test('«por consiguiente» avisa en divulgación', () => {
    assert.equal(
      cultos('El precio subió. Por consiguiente, la cuota subió también.', { tone: 'divulgacion-por-lo-concreto' })
        .length,
      1,
    );
  });

  test('«por ende» no avisa en un tono formal, ni sin tono', () => {
    for (const tono of [
      'comunicacion-formal-impersonal',
      'argumentacion-contra-doctrina',
      'critica-de-epoca',
      'instruccion-de-metodo',
      'argumentacion-con-adversario',
      'investigacion-con-evidencia',
      'comunicacion-formal-civica',
      'critica-de-personaje',
    ]) {
      assert.deepEqual(cultos(TEXTO, { tone: tono }), [], tono);
    }
    assert.deepEqual(cultos(TEXTO), []);
  });

  test('«por tanto» no avisa en divulgación', () => {
    assert.deepEqual(
      cultos('El precio subió. Por tanto, la cuota subió también.', { tone: 'divulgacion-por-lo-concreto' }),
      [],
    );
  });

  test('cada tono declara su registro, y los de Divulgación son los cinco aprobados', () => {
    const esperado: Record<string, string> = {
      'divulgacion-por-lo-concreto': 'divulgacion',
      'divulgacion-de-mecanismo': 'divulgacion',
      'divulgacion-de-fundamentos': 'divulgacion',
      'divulgacion-para-actuar': 'divulgacion',
      'divulgacion-de-actualidad': 'divulgacion',
      'comunicacion-formal-impersonal': 'formal',
      'argumentacion-contra-doctrina': 'formal',
      'critica-de-epoca': 'formal',
      'instruccion-de-metodo': 'formal',
      'argumentacion-con-adversario': 'formal',
      'investigacion-con-evidencia': 'formal',
      'comunicacion-formal-civica': 'formal',
      'critica-de-personaje': 'formal',
    };
    assert.deepEqual(
      Object.fromEntries(Object.values(TONES).map((t) => [t.id, t.registro])),
      esperado,
    );
    assertRegistros();
  });
});

describe('C15: el conector de molde se repite entre párrafos contiguos', () => {
  const P1 = 'El censo cubrió doce barrios. Además, los encuestadores volvieron a los hogares ausentes.';
  const P2 = 'La muestra pesó por edad y por sexo. Además, se corrigió por el tamaño de cada barrio.';
  const OTRO = 'El margen de error quedó en tres puntos. Sin embargo, el barrio norte tuvo una respuesta menor.';

  test('el mismo conector abriendo oraciones en párrafos contiguos avisa', () => {
    const f = moldes(`${P1}\n\n${P2}`);
    assert.equal(f.length, 1);
    assert.equal(f[0]?.severity, 'warning');
    assert.equal(f[0]?.line, 3);
  });

  test('conectores distintos en párrafos contiguos no avisan', () => {
    assert.deepEqual(moldes(`${P1}\n\n${OTRO}`), []);
  });

  test('el mismo conector con un párrafo en medio no es contiguo', () => {
    assert.deepEqual(moldes(`${P1}\n\n${OTRO}\n\n${P2}`), []);
  });

  test('la medición de oraciones consecutivas sigue en pie', () => {
    const f = moldes('Además, el dato confirma la hipótesis previa. Asimismo, el margen resulta menor que el declarado.');
    assert.equal(f.length, 1);
    assert.equal(f[0]?.severity, 'warning');
  });
});

describe('canario: romper estas decisiones tiene que fallar', () => {
  const copia = () => allRules().map((r) => ({ ...r }));
  const cambia = (id: string, cambio: Record<string, unknown>) =>
    copia().map((r) => (r.id === id ? ({ ...r, ...cambio } as typeof r) : r));

  test('las tres reglas son advertencias provisionales de su fila', () => {
    assert.equal(PROVISIONALES['cierres-anunciados'], 'C12');
    assert.equal(PROVISIONALES['consecutivos-cultos-por-registro'], 'C14');
    assert.equal(PROVISIONALES['conectores-de-molde-seguidos'], 'C15');
  });

  for (const id of ['cierres-anunciados', 'consecutivos-cultos-por-registro', 'conectores-de-molde-seguidos']) {
    test(`${id} vuelta a error rompe la política`, () => {
      const v = violaciones(cambia(id, { severity: 'error' }));
      assert.ok(v.some((m) => m.startsWith(`${id}:`)), v.join('\n'));
    });

    test(`${id} sin su marca provisional rompe la política`, () => {
      const v = violaciones(cambia(id, { calibracion: undefined }));
      assert.ok(v.some((m) => m.startsWith(`${id}:`)), v.join('\n'));
    });
  }

  test('un tono de divulgación pasado a formal deja de avisar', () => {
    const tono = TONES['divulgacion-por-lo-concreto']!;
    const original = tono.registro;
    try {
      tono.registro = 'formal';
      assert.deepEqual(
        cultos('El precio subió. Por ende, la cuota subió.', { tone: 'divulgacion-por-lo-concreto' }),
        [],
      );
    } finally {
      tono.registro = original;
    }
    assert.equal(
      cultos('El precio subió. Por ende, la cuota subió.', { tone: 'divulgacion-por-lo-concreto' }).length,
      1,
    );
  });

  test('un tono sin registro o con uno inventado no pasa la comprobación', () => {
    const tono = TONES['comunicacion-formal-impersonal']!;
    const original = tono.registro;
    try {
      (tono as { registro?: unknown }).registro = undefined;
      assert.throws(() => assertRegistros(), /comunicacion-formal-impersonal/u);
      (tono as { registro?: unknown }).registro = 'coloquial';
      assert.throws(() => assertRegistros(), /comunicacion-formal-impersonal/u);
    } finally {
      tono.registro = original;
    }
    assertRegistros();
  });

  test('la regla de cierres que ignora la posición se delata', () => {
    // Si el detector dejara de mirar la posición, la mitad del texto avisaría.
    // Este texto lleva la fórmula a mitad, y tiene que seguir en silencio.
    const t = `${INICIO}\n\nEn conclusión, la crecida explica el cambio.\n\n${MEDIO}\n\nEl acta quedó firmada.`;
    assert.deepEqual(cierres(t), []);
    // Y al moverla al último párrafo, el mismo detector tiene que dispararse.
    const movido = `${INICIO}\n\n${MEDIO}\n\nEn conclusión, la crecida explica el cambio.`;
    assert.equal(cierres(movido).length, 1);
  });
});
