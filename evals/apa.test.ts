// El perfil de APA (U8, D13 a D17).
//
// APA es la única capa que levanta algo de la base, y por eso lo que más importa
// de este archivo no son las reglas de APA sino su frontera: sin pedirlo, ninguna
// regla ni ninguna excepción actúa (D14), y pedido, solo se levanta lo que APA
// exige y solo de las prohibiciones de casa.
//
// Va en cuatro partes. La frontera (sin APA no cambia nada y la base conserva lo
// suyo). Lo que levanta, que es poco. Cada comprobación, con una muestra que la
// dispara y otra que la deja callar. Y los canarios: se rompe a propósito cada
// pieza que el perfil dice sostener y se comprueba que alguna prueba lo note.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { check, levantadas, rulesFor } from '../src/check.ts';
import {
  BASE_RULES,
  CAPA_IDS,
  COMPROBACIONES_APA,
  PASADAS,
  PERFILES,
  allRules,
  assertPerfiles,
  assertRules,
} from '../src/rules.ts';
import { REPO_ROOT, readSkill } from '../src/skills.ts';
import { CASA, ERRORES_DECLARADOS, PROVISIONALES } from './severidad.ts';

const APA = { pasadas: ['apa'] } as const;
const ids = (t: string, o: Parameters<typeof check>[1] = {}) => check(t, o).map((f) => f.rule);
const de = (t: string, regla: string, o: Parameters<typeof check>[1] = APA) =>
  check(t, o).filter((f) => f.rule === regla);
const palabras = (n: number) => Array(n).fill('palabra').join(' ');

// ---------------------------------------------------------------------------
// La frontera: sin pedir APA, nada de APA actúa (D14)

describe('D14: sin pedir APA no actúa ninguna regla ni ninguna excepción', () => {
  const TEXTO_DE_APA = [
    'Lo dicen Pérez et. al. (2020) en las pp. 10–20 de *El libro*.',
    '',
    `«${palabras(45)}» (Pérez, 2020).`,
    '',
    'Referencias',
    '',
    'Pérez, A. (2020). Título. Editorial. doi:10.1037/a0012345',
  ].join('\n');

  test('ninguna regla de APA aparece entre las de la base, de un tono ni de la pasada de ritmo', () => {
    const sin = rulesFor('comunicacion-formal-impersonal', ['humanizar']);
    assert.deepEqual(sin.filter((r) => r.id.startsWith('apa-') || r.kind === 'apa-check'), []);
    assert.deepEqual(rulesFor().filter((r) => r.kind === 'apa-check'), []);
  });

  test('el mismo texto, sin el pedido, no da ningún hallazgo de APA', () => {
    const hallazgos = ids(TEXTO_DE_APA).filter((r) => r.startsWith('apa-'));
    assert.deepEqual(hallazgos, []);
  });

  test('ninguna regla de la base trae exenciones: las pone el perfil, en una copia', () => {
    for (const r of BASE_RULES) assert.equal((r as { exenciones?: unknown }).exenciones, undefined, r.id);
    for (const r of rulesFor('comunicacion-formal-impersonal', ['humanizar'])) {
      assert.equal((r as { exenciones?: unknown }).exenciones, undefined, r.id);
    }
  });

  test('pedir APA no cambia la regla declarada de la base', () => {
    rulesFor(undefined, ['apa']);
    for (const r of BASE_RULES) assert.equal((r as { exenciones?: unknown }).exenciones, undefined, r.id);
  });

  test('PRESERVE: no-raya sigue marcando la semirraya de un rango de páginas sin APA', () => {
    const f = de('Véanse las pp. 10–20 del libro.', 'no-raya', {});
    assert.equal(f.length, 1);
    assert.equal(f[0]?.severity, 'error');
  });

  test('PRESERVE: markdown-en-entrega sigue marcando cursiva, negrita y encabezado sin APA', () => {
    for (const t of ['El libro *El nombre* es breve.', 'Un **dato** claro.', '# Título\n\nUn texto.']) {
      assert.equal(de(t, 'markdown-en-entrega', {}).length, 1, t);
    }
  });

  test('PRESERVE: la raya, el doble guion y las demás de casa marcan con y sin APA', () => {
    for (const o of [{}, APA]) {
      assert.ok(ids('Uno — dos.', o).includes('no-raya'));
      assert.ok(ids('Uno -- dos.', o).includes('no-raya'));
      assert.ok(ids('Hola 😀 amigos.', o).includes('emojis-y-hashtags'));
      assert.ok(ids('Una etiqueta #ciencia aquí.', o).includes('emojis-y-hashtags'));
      assert.ok(ids('Vosotros sabéis la respuesta.', o).includes('espanol-peninsular'));
      assert.ok(ids('Tú sabes la respuesta.', o).includes('tratamiento-de-usted'));
    }
  });

  test('las normas de la RAE no se levantan con APA', () => {
    for (const t of ['Hubieron muchos casos.', 'Según el informe, "el dato es claro".', 'Cómo estás?']) {
      assert.ok(check(t, APA).some((f) => f.severity === 'error'), t);
    }
  });
});

// ---------------------------------------------------------------------------
// Lo que APA levanta

describe('con APA se levanta solo lo que APA exige', () => {
  test('la semirraya entre cifras no marca: rango de páginas y de años', () => {
    for (const t of ['Véanse las pp. 10–20 del libro.', 'Entre 2019–2020 cambió.', 'Págs. 1–2.']) {
      assert.deepEqual(de(t, 'no-raya'), [], t);
    }
  });

  test('la semirraya fuera de un rango de cifras, la raya y el doble guion siguen marcando', () => {
    for (const t of ['La política – anunciada sin aviso – cambió.', 'Uno — dos.', 'Uno -- dos.', 'Véanse las pp. 10 – 20.']) {
      assert.ok(de(t, 'no-raya').length >= 1, t);
    }
  });

  test('un rango y una raya en el mismo texto: solo marca la raya', () => {
    const f = de('Véanse las pp. 10–20 — con cuidado.', 'no-raya');
    assert.equal(f.length, 1);
    assert.equal(f[0]?.column, 'Véanse las pp. 10–20 — con cuidado.'.indexOf('—') + 1);
  });

  test('los encabezados y la cursiva de APA no marcan markdown-en-entrega, pero la negrita decorativa bloquea', () => {
    for (const t of ['El libro *El nombre* es breve.', 'Pérez *et al.* (2020).', '# Referencias\n\nUn texto.', '## Método\n\nUn texto.']) {
      assert.deepEqual(de(t, 'markdown-en-entrega'), [], t);
    }
    const negrita = de('Un **dato** claro.', 'markdown-en-entrega');
    assert.equal(negrita.length, 1);
    assert.equal(negrita[0]?.severity, 'error');
  });

  test('la viñeta con rótulo en negrita sigue marcando: APA no la pide', () => {
    assert.equal(de('- **Rendimiento:** mejora.', 'markdown-en-entrega').length, 1);
  });

  test('el DOI y la URL no marcan ninguna regla de la base, con APA y sin él', () => {
    const t = 'Pérez, A. (2020). Título. *Revista*, 12(3), 45–67. https://doi.org/10.1037/a0012345';
    for (const o of [{}, APA]) {
      const base = check(t, o).filter((f) => !f.rule.startsWith('apa-') && f.rule !== 'markdown-en-entrega' && f.rule !== 'no-raya');
      assert.deepEqual(base, [], JSON.stringify(o));
    }
    assert.deepEqual(de(t, 'no-raya'), []);
    assert.deepEqual(de(t, 'markdown-en-entrega'), []);
    assert.deepEqual(de(t, 'apa-doi-formato'), []);
  });

  test('lo que se levanta se dice en la salida y no se calla', () => {
    assert.deepEqual(levantadas([]), []);
    assert.deepEqual(levantadas(['humanizar']), []);
    assert.deepEqual(
      levantadas(['apa']).map((l) => l.regla),
      ['no-raya', 'markdown-en-entrega'],
    );
    for (const l of levantadas(['apa'])) assert.notEqual(l.motivo, '');
  });
});

// ---------------------------------------------------------------------------
// numeros-en-espanol y mayusculas-de-titulo: el contexto decide, no el verificador

describe('el formato de los números y la mayúscula de título los decide el contexto', () => {
  test('en la base no hay hallazgo para «2,500.5» ni para «La Historia De La Ciudad»', () => {
    for (const t of ['El total fue 2,500.5 pesos.', 'La Historia De La Ciudad', 'Crece un 25% al año.']) {
      assert.deepEqual(check(t), [], t);
      assert.deepEqual(
        check(t, { tone: 'comunicacion-formal-impersonal' }).filter((f) => /numeros|mayusculas/u.test(f.rule)),
        [],
        t,
      );
    }
  });

  test('con APA el decimal con punto avisa, y la coma no', () => {
    const mal = de('El promedio fue 3.14 puntos.', 'apa-separador-decimal');
    assert.equal(mal.length, 1);
    assert.equal(mal[0]?.severity, 'warning');
    assert.deepEqual(de('El promedio fue 3,14 puntos.', 'apa-separador-decimal'), []);
  });

  test('con APA «2,500.5» avisa por su punto decimal, y lo dice mezclado', () => {
    const f = de('El total fue 2,500.5 pesos, y la tasa 3,5.', 'apa-separador-decimal');
    assert.equal(f.length, 1);
    assert.match(f[0]?.message ?? '', /mezcla/u);
  });

  test('con APA un número de tabla, de sección, de versión o un millar con punto no es un decimal', () => {
    for (const t of ['Véase la tabla 2.1 y la sección 3.4.', 'Corre en la versión 4.3 del programa.', 'Hubo 1.200 casos.']) {
      assert.deepEqual(de(t, 'apa-separador-decimal'), [], t);
    }
  });

  test('la mayúscula de título no la mide el perfil: el contexto es oración en español', () => {
    assert.deepEqual(check('La Historia De La Ciudad', APA), []);
  });
});

// ---------------------------------------------------------------------------
// Cada comprobación: una muestra que la dispara y otra que la deja callar

const REFS_3 = [
  'Referencias',
  '',
  'Pérez, A., López, B., y Gómez, C. (2020). Título de la obra. Editorial.',
  '',
  'López, B. (2019). Otro título. Editorial.',
].join('\n');

const autoresN = (n: number) =>
  Array.from({ length: n }, (_, i) => `Apellido${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}, A.`);

type Caso = { regla: string; severidad: 'error' | 'warning'; mal: string[]; bien: string[] };

const CASOS: Caso[] = [
  {
    regla: 'apa-et-al-escritura',
    severidad: 'error',
    mal: [
      'Lo demostraron Pérez et. al. (2020) con claridad.',
      'Lo demostró Pérez et al (2020) con claridad.',
      'Lo demostraron Pérez y López et al. (2020) con claridad.',
    ],
    bien: [
      'Lo demostraron Pérez et al. (2020) con claridad.',
      'Lo demostraron Pérez y López (2020) con claridad.',
      // Para distinguir dos obras se añaden apellidos, con coma antes de «et al.».
      'Lo demostraron Pérez, López, et al. (2020) con claridad.',
      'Dice la fuente, et alia, y también alguien.',
    ],
  },
  {
    regla: 'apa-citas-numero-de-autores',
    severidad: 'error',
    mal: [
      `Lo dicen (Pérez, López y Gómez, 2020) y López (2019).\n\n${REFS_3}`,
      `Lo dicen (Pérez, 2020) y López (2019).\n\n${REFS_3}`,
      `Lo dicen (Pérez et al., 2020) y López et al. (2019).\n\n${REFS_3}`,
      `Lo dicen (Pérez y López, 2020) y López (2019).\n\n${REFS_3}`,
    ],
    bien: [
      `Lo dicen (Pérez et al., 2020) y López (2019).\n\n${REFS_3}`,
      `Lo dicen Pérez et al. (2020) y López (2019).\n\n${REFS_3}`,
      // La cursiva de Markdown alrededor de «et al.» no es parte del apellido.
      `Lo dicen (Pérez *et al.*, 2020) y López (2019).\n\n${REFS_3}`,
      `Lo dicen Pérez *et al.* (2020) y López (2019).\n\n${REFS_3}`,
      // «Para Gómez, Pérez (2020)» no dice cuántos autores tiene la obra: no se compara.
      `Para Gómez, López (2019) todo cambió.\n\n${REFS_3}`,
      // Sin lista no hay con qué comparar: lo dice la correspondencia, no esta.
      'Lo dicen (Pérez, López y Gómez, 2020).',
    ],
  },
  {
    regla: 'apa-cita-larga-en-linea',
    severidad: 'error',
    mal: [`Dice que «${palabras(40)}» (Pérez, 2020, p. 5).`, `Dice que «${palabras(41)}» y sigue.`],
    bien: [`Dice que «${palabras(39)}» (Pérez, 2020, p. 5).`, `Dice «${palabras(20)} «${palabras(30)}» ${palabras(5)}» y sigue.`.replace(palabras(30), palabras(10))],
  },
  {
    regla: 'apa-bloque-punto-final',
    severidad: 'error',
    mal: [`> ${palabras(45)}. (Tomasini, 2019, p. 211).`],
    bien: [`> ${palabras(45)}. (Tomasini, 2019, p. 211)`],
  },
  {
    regla: 'apa-doi-formato',
    severidad: 'error',
    mal: [
      'Referencias\n\nPérez, A. (2020). Título. Editorial. doi:10.1037/a0012345',
      'Referencias\n\nPérez, A. (2020). Título. Editorial. https://doi.org/10.1037/a0012345.',
      'Referencias\n\nPérez, A. (2020). Título. Editorial. http://dx.doi.org/10.1037/a0012345',
      'Referencias\n\nPérez, A. (2020). Título. Editorial. 10.1037/a0012345',
      'Referencias\n\nPérez, A. (2020). Título. Editorial. http://doi.org/10.1037/a0012345',
    ],
    bien: [
      'Referencias\n\nPérez, A. (2020). Título. Editorial. https://doi.org/10.1037/a0012345',
      'El enlace https://doi.org/10.1037/a0012345 sirve. Y termina con punto.',
      'El campo doi: lo llena el editor.',
    ],
  },
  {
    regla: 'apa-autores-en-referencia',
    severidad: 'error',
    mal: [
      'Referencias\n\nPérez, A., et al. (2020). Título. Editorial.',
      `Referencias\n\n${autoresN(21).join(', ')} (2020). Título. Editorial.`,
      `Referencias\n\n${autoresN(18).join(', ')}, . . . ${autoresN(21)[20]} (2020). Título. Editorial.`,
    ],
    bien: [
      `Referencias\n\n${autoresN(20).join(', ')} (2020). Título. Editorial.`,
      `Referencias\n\n${autoresN(19).join(', ')}, . . . ${autoresN(21)[20]} (2020). Título. Editorial.`,
      'Referencias\n\nOrganización Mundial de la Salud. (2020). Título. Editorial.',
    ],
  },
  {
    regla: 'apa-et-al-tipografia',
    severidad: 'warning',
    mal: [
      'Lo dijeron Pérez y otros (2020) con claridad.',
      'Lo dijeron Pérez *et al.* (2020) y López et al. (2019).',
      'Lo dijeron Pérez et al. (2020) en su *libro*.',
    ],
    bien: ['Lo dijeron Pérez *et al.* (2020) con claridad.', 'Lo dijeron Pérez et al. (2020) con claridad.'],
  },
  {
    regla: 'apa-conector-de-autores',
    severidad: 'warning',
    mal: ['Lo dicen (Pérez & López, 2020).', 'Lo dicen Pérez & López (2020).', 'Referencias\n\nPérez, A., & López, B. (2020). Título. Editorial.'],
    bien: ['Lo dicen (Pérez y López, 2020).', 'Lo dicen Pérez y López (2020).', 'Referencias\n\nPérez, A., y López, B. (2020). Título & más. Editorial.'],
  },
  {
    regla: 'apa-sin-fecha',
    severidad: 'warning',
    mal: ['Lo dice (Pérez, n.d.).', 'Lo dice (Pérez, s.f.).', 'Lo dice (Pérez, s/f).', 'Referencias\n\nPérez, A. (n. d.). Título. Editorial.'],
    bien: ['Lo dice (Pérez, s. f.).', 'Referencias\n\nPérez, A. (s. f.). Título. Editorial.'],
  },
  {
    regla: 'apa-cita-sin-coma',
    severidad: 'warning',
    mal: ['Lo dice (Pérez 2020).', 'Lo dicen (Pérez y López 2020).'],
    bien: ['Lo dice (Pérez, 2020).', 'Nació en (Enero 2020) y siguió.', 'Corre en (Versión 2020) ahora.'],
  },
  {
    regla: 'apa-correspondencia',
    severidad: 'warning',
    mal: [
      `Lo dice Ruiz (2018).\n\n${REFS_3}`,
      `Lo dicen Pérez et al. (2020).\n\n${REFS_3}`,
      'Lo dice Ruiz (2018) con claridad.',
    ],
    bien: [
      `Lo dicen Pérez et al. (2020) y López (2019).\n\n${REFS_3}`,
      // Una comunicación personal no va en la lista.
      `Lo dicen Pérez et al. (2020) y López (2019). Ruiz lo confirmó (J. Ruiz, comunicación personal, 3 de mayo de 2021).\n\n${REFS_3}`,
      'Un texto sin ninguna cita ni lista.',
    ],
  },
  {
    regla: 'apa-desambiguacion',
    severidad: 'warning',
    mal: [
      [
        'Lo dicen Pérez et al. (2020).',
        '',
        'Referencias',
        '',
        'Pérez, A., López, B., Gómez, C., y Torres, F. (2020). Uno. Editorial.',
        '',
        'Pérez, A., Ramos, D., Díaz, E., y Ruiz, G. (2020). Dos. Editorial.',
      ].join('\n'),
    ],
    bien: [
      [
        'Lo dicen Pérez, López, et al. (2020) y Pérez, Ramos, et al. (2020).',
        '',
        'Referencias',
        '',
        'Pérez, A., López, B., Gómez, C., y Torres, F. (2020). Uno. Editorial.',
        '',
        'Pérez, A., Ramos, D., Díaz, E., y Ruiz, G. (2020). Dos. Editorial.',
      ].join('\n'),
      `Lo dicen Pérez et al. (2020) y López (2019).\n\n${REFS_3}`,
    ],
  },
  {
    regla: 'apa-sigla-corporativa',
    severidad: 'warning',
    mal: [
      'Lo dice la fuente (OMS, 2020).',
      'Referencias\n\nOMS. (2020). Título. Editorial.',
    ],
    bien: [
      'Lo dice (Organización Mundial de la Salud [OMS], 2020) y otra vez (OMS, 2020).',
      'Lo dice Organización Mundial de la Salud (OMS, 2020) y otra vez (OMS, 2020).',
    ],
  },
  {
    regla: 'apa-localizador-ausente',
    severidad: 'warning',
    mal: ['Dice que «el resultado fue claro y repetido» (Pérez, 2020).', `> ${palabras(45)}. (Tomasini, 2019)`],
    bien: [
      'Dice que «el resultado fue claro y repetido» (Pérez, 2020, p. 5).',
      'Dice que «el resultado fue claro» (Pérez, 2020, párr. 3).',
      'Dice que «el resultado fue claro» (Pérez, 2020, 12:30).',
      'Dice que «big data» es un término.',
      `> ${palabras(45)}. (Tomasini, 2019, pp. 211–212)`,
    ],
  },
  {
    regla: 'apa-bloque-de-cita',
    severidad: 'warning',
    mal: [`> ${palabras(5)}. (Tomasini, 2019, p. 211)`, `> «${palabras(45)}.» (Tomasini, 2019, p. 211)`],
    bien: [`> ${palabras(45)}. (Tomasini, 2019, p. 211)`, 'Un párrafo sin ningún bloque.'],
  },
  {
    regla: 'apa-separador-decimal',
    severidad: 'warning',
    mal: ['El promedio fue 3.14 puntos.', 'El total fue 2,500.5 pesos.'],
    bien: ['El promedio fue 3,14 puntos.', 'Hubo 1.200 casos en la versión 4.3.'],
  },
  {
    regla: 'apa-cursiva-en-prosa',
    severidad: 'warning',
    mal: ['La intervención fue *espectacular*.', 'El resultado resultó *muy claro* en la prueba.'],
    bien: [
      'El libro *El nombre* es breve.',
      'Lo dijeron Pérez *et al.* (2020).',
      'Referencias\n\nPérez, A. (2020). *Título del libro*. Editorial.',
    ],
  },
];

describe('cada comprobación de APA dispara en su muestra y calla en la suya', () => {
  for (const c of CASOS) {
    test(`${c.regla} (${c.severidad})`, () => {
      for (const t of c.mal) {
        const f = de(t, c.regla);
        assert.ok(f.length >= 1, `no dispara: ${t.slice(0, 90)}`);
        assert.deepEqual([...new Set(f.map((x) => x.severity))], [c.severidad], c.regla);
      }
      for (const t of c.bien) {
        assert.deepEqual(de(t, c.regla), [], `dispara donde no debía: ${t.slice(0, 90)}`);
      }
    });

    test(`${c.regla} no actúa sin pedir APA`, () => {
      for (const t of c.mal) assert.deepEqual(de(t, c.regla, {}), [], t.slice(0, 60));
    });
  }

  test('las muestras cubren todas las reglas del perfil, ni una más ni una menos', () => {
    const declaradas = PERFILES.apa!.rules.map((r) => r.id).sort();
    assert.deepEqual(CASOS.map((c) => c.regla).sort(), declaradas);
  });

  test('la severidad de cada muestra es la que declara la regla y la política', () => {
    for (const c of CASOS) {
      const r = PERFILES.apa!.rules.find((x) => x.id === c.regla)!;
      assert.equal(r.severity, c.severidad, c.regla);
      if (c.severidad === 'error') assert.equal(ERRORES_DECLARADOS[c.regla], 'normativa', c.regla);
      else assert.ok(c.regla in PROVISIONALES && r.calibracion === 'provisional', c.regla);
    }
  });

  test('una cita de 39 palabras no marca y de 40 sí: el corte es firme', () => {
    assert.deepEqual(de(`Dice «${palabras(39)}» y sigue.`, 'apa-cita-larga-en-linea'), []);
    assert.equal(de(`Dice «${palabras(40)}» y sigue.`, 'apa-cita-larga-en-linea').length, 1);
  });

  test('el detalle dice cuántas palabras tiene la cita', () => {
    assert.match(de(`Dice «${palabras(43)}» y sigue.`, 'apa-cita-larga-en-linea')[0]?.message ?? '', /43 palabras/u);
  });

  test('un texto realista, con apellidos compuestos, varias citas y una organización, no da ningún aviso', () => {
    const t = [
      '# Marco teórico',
      '',
      'García Márquez (1967) describió el fenómeno, y después García y Torres (2018) lo midieron en las pp. 10–20. Otros trabajos (véase Pérez, 2020; López y Gómez, 2019) coinciden, aunque De la Torre *et al.* (2021) discrepan. El informe (Organización de las Naciones Unidas [ONU], 2022) lo resume y la ONU (2022) insiste. Según Ruiz *et al.* (2017), el efecto es pequeño. Una obra antigua (Anónimo, s. f.) lo anticipa.',
      '',
      'Referencias',
      '',
      'García Márquez, G. (1967). *Cien años de soledad*. Editorial Sudamericana.',
      '',
      'García, M., y Torres, L. (2018). Medición del fenómeno. *Revista de Prueba*, 4(2), 100–120.',
      'https://doi.org/10.1234/abcd',
      '',
      'Pérez, J. (2020). Un trabajo. En A. López (Ed.), *Libro editado* (pp. 5–30). Editorial.',
      '',
      'López, B., y Gómez, C. (2019). Otro trabajo. Editorial.',
      '',
      'De la Torre, A., Ríos, B., y Sosa, C. (2021). Discrepancias. *Revista X*, 1(1), 1–10.',
      '',
      'Organización de las Naciones Unidas. (2022). *Informe anual*. https://www.un.org/informe',
      '',
      'Ruiz, T., Soto, U., y Vera, W. (2017). El efecto. Editorial.',
      '',
      'Anónimo. (s. f.). *Obra antigua*. Editorial.',
    ].join('\n');
    assert.deepEqual(check(t, APA).filter((f) => f.rule.startsWith('apa-')).map((f) => `${f.line}:${f.rule}`), []);
    assert.deepEqual(check(t, APA).filter((f) => f.severity === 'error'), []);
  });

  test('un texto de APA bien hecho no da ningún error ni aviso de APA', () => {
    const t = [
      '# Efectos de la prueba',
      '',
      'Pérez *et al.* (2020) describieron el efecto (López, 2019, p. 4), y la Organización Mundial de la Salud (OMS, 2021) lo confirmó (OMS, 2021).',
      '',
      `> ${palabras(45)}. (Tomasini, 2019, p. 211)`,
      '',
      'Referencias',
      '',
      'López, B. (2019). *Otro título*. Editorial.',
      '',
      'Organización Mundial de la Salud. (2021). Informe. https://doi.org/10.1037/a0012345',
      '',
      'Pérez, A., López, B., y Gómez, C. (2020). *Título de la obra*. *Revista*, 12(3), 45–67. https://doi.org/10.1037/a0012346',
      '',
      'Tomasini, R. (2019). *La mentira*. Editorial.',
    ].join('\n');
    assert.deepEqual(check(t, APA).filter((f) => f.rule.startsWith('apa-')), []);
    assert.deepEqual(check(t, APA).filter((f) => f.severity === 'error'), []);
  });

  test('R3-1: una cita corporativa no choca con un apellido individual del mismo año', () => {
    const t =
      'El informe (Universidad de Valencia, 2020) coincide con el estudio (Valencia y López, 2020).\n\nReferencias\n\nUniversidad de Valencia. (2020). Informe anual. Editorial.\n\nValencia, A., y López, B. (2020). Estudio. Editorial.';
    assert.deepEqual(check(t, APA).filter((f) => f.rule.startsWith('apa-')), []);
    const ambigua =
      'El informe (Valencia, 2020) resume los datos.\n\nReferencias\n\nValencia. (2020). Informe. Editorial.\n\nValencia, A., y López, B. (2020). Estudio. Editorial.';
    assert.deepEqual(de(ambigua, 'apa-citas-numero-de-autores'), []);
  });

  test('R3-2: una referencia partida en varias líneas da el mismo resultado que en una sola', () => {
    const envuelve = (lista: string[], cola: string) =>
      `Referencias\n\n${lista.slice(0, 6).join(', ')},\n${lista.slice(6, 12).join(', ')},\n${lista.slice(12).join(', ')}${cola}`;
    const valida19 = autoresN(19);
    const colaValida = `, … ${autoresN(21)[20]} (2020). Título. Editorial.`;
    assert.deepEqual(de(`Referencias\n\n${valida19.join(', ')}${colaValida}`, 'apa-autores-en-referencia'), []);
    assert.deepEqual(de(envuelve(valida19, colaValida), 'apa-autores-en-referencia'), []);
    const invalida21 = autoresN(21);
    const colaInvalida = ' (2020). Título. Editorial.';
    const linea = de(`Referencias\n\n${invalida21.join(', ')}${colaInvalida}`, 'apa-autores-en-referencia');
    const envuelta = de(envuelve(invalida21, colaInvalida), 'apa-autores-en-referencia');
    assert.equal(linea.length, 1);
    assert.deepEqual(envuelta.map((f) => [f.severity, f.message]), linea.map((f) => [f.severity, f.message]));
  });

  test('R3-3: «Pérez y López et al.» falla en redonda, con asteriscos y con guiones bajos', () => {
    for (const etAl of ['et al.', '*et al.*', '_et al._']) {
      const f = de(`Lo demostraron Pérez y López ${etAl} (2020) y López (2019).\n\n${REFS_3}`, 'apa-et-al-escritura');
      assert.equal(f.length, 1, etAl);
      assert.equal(f[0]?.severity, 'error', etAl);
    }
  });

  test('PRESERVE: citas correctas corporativa, de uno, dos y tres autores con et al. no dan errores de APA', () => {
    const muestras = [
      'El informe (Organización Mundial de la Salud [OMS], 2020) lo confirma (OMS, 2020).\n\nReferencias\n\nOrganización Mundial de la Salud. (2020). Informe. Editorial.',
      'El análisis (López, 2019) es claro.\n\nReferencias\n\nLópez, B. (2019). Otro título. Editorial.',
      'El estudio (Valencia y López, 2020) es claro.\n\nReferencias\n\nValencia, A., y López, B. (2020). Estudio. Editorial.',
      ...['et al.', '*et al.*', '_et al._'].map((e) => `Lo dicen Pérez ${e} (2020) y López (2019).\n\n${REFS_3}`),
    ];
    for (const t of muestras) {
      assert.deepEqual(check(t, APA).filter((f) => f.rule.startsWith('apa-') && f.severity === 'error'), [], t.slice(0, 70));
    }
  });
});

describe('U8 seguimiento', () => {
  test('1. apellido compuesto con «y» (Ortega y Gasset) no da hallazgos y dos autores se conservan', () => {
    const ortega = [
      'Ortega y Gasset (1930) analizó el fenómeno y lo resumió en otra obra (Ortega y Gasset, 1930).',
      '',
      'Referencias',
      '',
      'Ortega y Gasset, J. (1930). La rebelión de las masas. Revista de Occidente.',
    ].join('\n');
    assert.deepEqual(check(ortega, APA).filter((f) => f.rule.startsWith('apa-')), []);

    const gilBien = [
      'Gil y Mejía (2022) censaron la red.',
      '',
      'Referencias',
      '',
      'Gil, A., y Mejía, L. (2022). Censo de la red. Editorial.',
    ].join('\n');
    assert.deepEqual(check(gilBien, APA).filter((f) => f.rule.startsWith('apa-')), []);

    const gilMal = [
      'Gil (2022) censó la red.',
      '',
      'Referencias',
      '',
      'Gil, A., y Mejía, L. (2022). Censo de la red. Editorial.',
    ].join('\n');
    assert.equal(de(gilMal, 'apa-citas-numero-de-autores').length, 1);
  });

  test('2. nombre previo separado por coma antes de cita narrativa no da apa-correspondencia', () => {
    const t = [
      'A diferencia de Rojas, Gil y Mejía (2022) censaron el caudal.',
      '',
      'Referencias',
      '',
      'Gil, A., y Mejía, L. (2022). Censo del caudal. Editorial.',
    ].join('\n');
    assert.deepEqual(de(t, 'apa-correspondencia'), []);
    assert.deepEqual(de(t, 'apa-citas-numero-de-autores'), []);
  });

  test('3. autor corporativo con artículo inicial («El Instituto... (INA, 2024)» y «El INA (2024)») no da hallazgos', () => {
    const t = [
      'El Instituto Nacional de Aguas (INA, 2024) publicó los datos. El INA (2024) los actualizó.',
      '',
      'Referencias',
      '',
      'Instituto Nacional de Aguas. (2024). Datos hídricos. Editorial.',
    ].join('\n');
    assert.deepEqual(de(t, 'apa-correspondencia'), []);
    assert.deepEqual(de(t, 'apa-sigla-corporativa'), []);
  });

  test('4. puntuación de bloque: cierre narrativo con localizador y falta de puntuación antes de la cita', () => {
    assert.equal(de(`> ${palabras(45)}. (p. 7).`, 'apa-bloque-punto-final').length, 1);
    assert.deepEqual(de(`> ${palabras(45)}. (p. 7)`, 'apa-bloque-punto-final'), []);

    assert.equal(de(`> ${palabras(44)} vivienda (Rojas, 2021, p. 7)`, 'apa-bloque-punto-final').length, 1);
    assert.deepEqual(de(`> ${palabras(44)} vivienda. (Rojas, 2021, p. 7)`, 'apa-bloque-punto-final'), []);
  });

  test('5. cita textual tras cita narrativa sin localizador da apa-localizador-ausente', () => {
    assert.equal(de('Rojas (2021) afirma que «la red pierde presión».', 'apa-localizador-ausente').length, 1);
    assert.deepEqual(de('Rojas (2021) afirma que «la red pierde presión» (p. 7).', 'apa-localizador-ausente'), []);
    assert.deepEqual(de('Rojas (2021, p. 7) afirma que «la red pierde presión».', 'apa-localizador-ausente'), []);
    assert.deepEqual(de('La llamada «guerra del agua» terminó.', 'apa-localizador-ausente'), []);
  });

  test('6. DOI sin prefijo 10. marca error, y un DOI mal formado dentro de código en línea no marca', () => {
    const malo = 'Referencias\n\nRojas, A. (2021). Informe. Editorial. https://doi.org/at.678';
    assert.equal(de(malo, 'apa-doi-formato').length, 1);

    const enCodigo = 'Ejemplo de formato inválido: `https://doi.org/at.678` y `doi:10.1037/a0012345` y `http://dx.doi.org/10.1037/a0012345`.';
    assert.deepEqual(de(enCodigo, 'apa-doi-formato'), []);

    const fueraCodigo = 'El enlace https://doi.org/at.678 no es un DOI válido.';
    assert.equal(de(fueraCodigo, 'apa-doi-formato').length, 1);
  });

  test('7. guardia: «Gil y Lozano (2022)» contra Gil y Mejía da apa-correspondencia', () => {
    const t = [
      'Gil y Lozano (2022) midieron el caudal.',
      '',
      'Referencias',
      '',
      'Gil, A., y Mejía, L. (2022). Censo del caudal. Editorial.',
    ].join('\n');
    assert.ok(de(t, 'apa-correspondencia').length >= 1);
  });

  test('8. sufijos de año (2021a, 2021b, 2021c) se comparan y aparecen en los mensajes', () => {
    const refs = [
      'Referencias',
      '',
      'Rojas, A. (2021a). Primer estudio. Editorial.',
      '',
      'Rojas, A. (2021b). Segundo estudio. Editorial.',
    ].join('\n');

    const soloA = de(`Rojas (2021a) presentó el modelo.\n\n${refs}`, 'apa-correspondencia');
    assert.equal(soloA.length, 1);
    assert.match(soloA[0]?.message ?? '', /2021b/u);

    assert.deepEqual(de(`Rojas (2021a) y Rojas (2021b) presentaron los modelos.\n\n${refs}`, 'apa-correspondencia'), []);

    const conC = de(`Rojas (2021a), Rojas (2021b) y Rojas (2021c) presentaron los modelos.\n\n${refs}`, 'apa-correspondencia');
    assert.equal(conC.length, 1);
    assert.match(conC[0]?.message ?? '', /2021c/u);
  });

  test('9. sigla usada antes de definirla da exactamente un apa-sigla-corporativa y ningún apa-correspondencia', () => {
    const t = [
      'El INA (2024) midió el caudal. Después, el Instituto Nacional de Aguas (INA, 2024) lo confirmó.',
      '',
      'Referencias',
      '',
      'Instituto Nacional de Aguas. (2024). Datos hídricos. Editorial.',
    ].join('\n');
    assert.equal(de(t, 'apa-sigla-corporativa').length, 1);
    assert.deepEqual(de(t, 'apa-correspondencia'), []);
  });

  test('10. «**et al.**», «__et al.__» y redonda con cursiva en referencias dan apa-et-al-tipografia', () => {
    assert.equal(de('Lo dijeron Pérez **et al.** (2020) con claridad.', 'apa-et-al-tipografia').length, 1);
    assert.equal(de('Lo dijeron Pérez __et al.__ (2020) con claridad.', 'apa-et-al-tipografia').length, 1);

    const refsConCursiva = 'Referencias\n\nPérez, A., López, B., y Gómez, C. (2020). *Título de la obra*. Editorial.';
    assert.equal(de(`Lo dijeron Pérez et al. (2020).\n\n${refsConCursiva}`, 'apa-et-al-tipografia').length, 1);
    assert.deepEqual(de(`Lo dijeron Pérez *et al.* (2020).\n\n${refsConCursiva}`, 'apa-et-al-tipografia'), []);

    // La negrita es una falta de tipografía, no de correspondencia: la cita sigue leyéndose.
    for (const e of ['**et al.**', '__et al.__']) {
      assert.deepEqual(de(`Lo dijeron Pérez ${e} (2020).\n\n${refsConCursiva}`, 'apa-correspondencia'), [], e);
    }
  });

  test('11. decimales al final de oración, con más de dos cifras, millares y coma de millar sin mezcla', () => {
    assert.equal(de('La media fue 3.5.', 'apa-separador-decimal').length, 1);
    assert.equal(de('El error fue 0.0001 en la prueba.', 'apa-separador-decimal').length, 1);
    assert.deepEqual(de('Hubo 1.200 viviendas censadas.', 'apa-separador-decimal'), []);

    const sinMezcla = de('El total fue 2,500.5 litros.', 'apa-separador-decimal');
    assert.equal(sinMezcla.length, 1);
    assert.doesNotMatch(sinMezcla[0]?.message ?? '', /mezcla/u);
  });

  test('12. «et al.» debe sustituir al menos a dos autores en citas narrativas y parentéticas', () => {
    const refs4 = [
      'Referencias',
      '',
      'Pérez, A., López, B., Gómez, C., y Torres, D. (2020). Obra de cuatro. Editorial.',
    ].join('\n');

    assert.equal(de(`Lo dijeron Pérez, López, et al. (2020) y López (2019).\n\n${REFS_3}`, 'apa-citas-numero-de-autores').length, 1);
    assert.deepEqual(de(`Lo dijeron Pérez, López, et al. (2020).\n\n${refs4}`, 'apa-citas-numero-de-autores'), []);
    assert.deepEqual(de(`Lo dijeron Pérez et al. (2020) y López (2019).\n\n${REFS_3}`, 'apa-citas-numero-de-autores'), []);
  });

  test('13. negrita decorativa bloquea, cursiva en prosa avisa y encabezados/títulos/et al./referencias quedan exentos', () => {
    const negrita = de('La intervención fue **espectacular**.', 'markdown-en-entrega');
    assert.equal(negrita.length, 1);
    assert.equal(negrita[0]?.severity, 'error');

    const cursivaProsa = check('La intervención fue *espectacular*.', APA);
    assert.deepEqual(cursivaProsa.filter((f) => f.rule === 'markdown-en-entrega'), []);
    const avisosCursiva = cursivaProsa.filter((f) => f.rule === 'apa-cursiva-en-prosa');
    assert.equal(avisosCursiva.length, 1);
    assert.equal(avisosCursiva[0]?.severity, 'warning');

    const valido = [
      '# Marco teórico',
      '',
      'Pérez *et al.* (2020) analizaron el libro *El nombre* con claridad.',
      '',
      'Referencias',
      '',
      'Pérez, A., López, B., y Gómez, C. (2020). *Título de la obra*. Editorial.',
    ].join('\n');
    assert.deepEqual(de(valido, 'markdown-en-entrega'), []);
    assert.deepEqual(de(valido, 'apa-cursiva-en-prosa'), []);

    assert.equal(de('- **Rendimiento:** mejora.', 'markdown-en-entrega').length, 1);
  });

  test('14 y 15. el informe de exenciones y la ayuda describen con precisión semirraya y Markdown', () => {
    const alzadas = levantadas(['apa']);
    const raya = alzadas.find((x) => x.regla === 'no-raya');
    const md = alzadas.find((x) => x.regla === 'markdown-en-entrega');
    assert.ok(raya !== undefined && md !== undefined);
    assert.match(raya.motivo, /rangos numéricos sin espacios/u);
    assert.match(raya.motivo, /años/u);
    assert.match(md.motivo, /encabezados/u);
    assert.match(md.motivo, /negrita/u);
    assert.match(md.motivo, /apa-cursiva-en-prosa/u);

    const r = spawnSync(process.execPath, [join(REPO_ROOT, 'src', 'cli.ts'), '--help'], { encoding: 'utf8' });
    assert.doesNotMatch(r.stdout, /La capa base no cede nunca nada\./u);
    assert.match(r.stdout.replace(/\s+/gu, ' '), /rangos numéricos sin espacios/u);
  });

  test('16. 500 citas parentéticas y 500 referencias sin apa-correspondencia', () => {
    const letras = 'abcdefghijklmnopqrstuvwxyz';
    const apellido = (i: number) => `Autor${letras[Math.floor(i / 26)]}${letras[i % 26]}`;
    const citas = Array.from({ length: 500 }, (_, i) => `(${apellido(i)}, 2020)`).join(' ');
    const refs = Array.from({ length: 500 }, (_, i) => `${apellido(i)}, A. (2020). Obra. Editorial.`).join('\n\n');
    const t = `Resumen ${citas}.\n\nReferencias\n\n${refs}`;
    assert.deepEqual(de(t, 'apa-correspondencia'), []);
  });

  test('17. cita con una racha de 5000 espacios termina sin atascarse', () => {
    const t = `El estudio (Pérez${' '.repeat(5000)}López, 2020) lo describe.\n\nReferencias\n\nPérez, A. (2020). Obra. Editorial.`;
    assert.ok(Array.isArray(check(t, APA)));
  });

  test('18. R2-1/R3-2: autor corporativo acabado en sigla (Fundación ONCE, Fundación BBVA, Grupo ABC) casa por nombre completo', () => {
    const casos = [
      'Fundación ONCE (2024) publicó el informe.\n\nReferencias\n\nFundación ONCE. (2024). Informe. Editorial.',
      'Fundación BBVA (2024) publicó el informe.\n\nReferencias\n\nFundación BBVA. (2024). Informe. Editorial.',
      'Grupo ABC (2020) publicó el informe.\n\nReferencias\n\nGrupo ABC. (2020). *Informe*.',
    ];
    for (const t of casos) {
      assert.deepEqual(de(t, 'apa-correspondencia'), [], t);
      assert.deepEqual(de(t, 'apa-sigla-corporativa'), [], t);
    }
    assert.deepEqual(de('Fundación ONCE (2024) publicó el informe.', 'apa-sigla-corporativa'), []);
  });

  test('19. R3-1: la coma narrativa no descarta un primer autor real («Pérez, López, et al.»)', () => {
    const ref = 'Referencias\n\nLópez, B., Gómez, C., Torres, D., y Ruiz, E. (2020). Título. Editorial.';
    for (const cuerpo of [
      'Pérez, López, *et al.* (2020) lo midieron.',
      'Como mostraron Pérez, López, *et al.* (2020), el dato cambió.',
    ]) {
      const hallazgos = de(`${cuerpo}\n\n${ref}`, 'apa-correspondencia');
      assert.equal(hallazgos.length, 2, cuerpo);
      assert.ok(hallazgos.some((h) => /Pérez/u.test(h.message) && /no tiene entrada/u.test(h.message)), cuerpo);
      assert.ok(hallazgos.some((h) => /López/u.test(h.message) && /no se cita/u.test(h.message)), cuerpo);
    }
    const sinEtAl = de(
      'Pérez, López y Gómez (2020) lo midieron.\n\nReferencias\n\nLópez, B., y Gómez, C. (2020). Título. Editorial.',
      'apa-correspondencia',
    );
    assert.equal(sinEtAl.length, 2);
  });

  test('20. B1 y R2-3/R3-3: énfasis decorativo no escapa con --pasada apa y no cambia sin APA', () => {
    const negritaConCursiva = 'Fue **muy *útil* para todos**.';
    const errApa = de(negritaConCursiva, 'markdown-en-entrega');
    assert.equal(errApa.length, 1);
    assert.equal(errApa[0]?.severity, 'error');
    const errSinApa = de(negritaConCursiva, 'markdown-en-entrega', {});
    assert.equal(errSinApa.length, 1);
    assert.equal(errSinApa[0]?.severity, 'error');

    const ref = 'Rojas, F. (2021). *La lluvia*. Sal.';
    const casosAviso = [
      'Fue *muy\nútil* para medir.',
      '*Muy pronto* volverá.',
      `Así lo explica Rojas (2021). Fue *muy útil* para todos.\n\nReferencias\n\n${ref}`,
      `Rojas (2021) lo midió.\n\n# Referencias\n\n${ref}\n\n# Apéndice\n\nFue *muy útil*.`,
      'Lo confirmó Rojas (2021). Fue *espectacular*.',
    ];
    for (const t of casosAviso) {
      const f = de(t, 'apa-cursiva-en-prosa');
      assert.equal(f.length, 1, t);
      assert.equal(f[0]?.severity, 'warning', t);
    }

    // Siguen en silencio: título citado en referencias al abrir oración y línea suelta con forma de referencia.
    assert.deepEqual(de(`*La lluvia* describe el ciclo.\n\nReferencias\n\n${ref}`, 'apa-cursiva-en-prosa'), []);
    assert.deepEqual(de(ref, 'apa-cursiva-en-prosa'), []);
  });

  test('21. B2: los años agrupados conservan cada año con sufijo', () => {
    const refs = 'Referencias\n\nRojas, F. (2021a). Uno. Sal.\n\nRojas, F. (2021b). Dos. Sal.';
    assert.deepEqual(de(`Rojas (2021a, 2021b) describió el proceso.\n\n${refs}`, 'apa-correspondencia'), []);
    assert.deepEqual(de(`Se describió el proceso (Rojas, 2021a, 2021b).\n\n${refs}`, 'apa-correspondencia'), []);
  });

  test('22. B4: un apellido compuesto no absorbe dos autores de otro año', () => {
    const t = [
      'Ortega y Gasset (1930) analizó el tema. Ortega y Gasset (2020) disienten.',
      '',
      'Referencias',
      '',
      'Ortega y Gasset, J. (1930). La rebelión de las masas. Revista de Occidente.',
      '',
      'Ortega, A., y Gasset, B. (2020). Estudio conjunto. Editorial.',
    ].join('\n');
    assert.deepEqual(de(t, 'apa-correspondencia'), []);
    assert.deepEqual(de(t, 'apa-citas-numero-de-autores'), []);
  });

  test('23. B5 y R2-4/R3-4: el punto de «p.» o «pp.» no cierra la oración', () => {
    assert.deepEqual(de('Rojas (2021) vio «dos zanjas» en la huerta (p. 8).', 'apa-localizador-ausente'), []);
    assert.equal(de('Rojas (2021) vio «dos zanjas» en la huerta.', 'apa-localizador-ausente').length, 1);
    assert.deepEqual(de('Rojas (2021) contrapone “antes” y “después” (p. 7).', 'apa-localizador-ausente'), []);
    assert.deepEqual(de('Rojas (2021) vio «dos zanjas» en la huerta (pp. 8–9).', 'apa-localizador-ausente'), []);
  });

  test('24. R2-5: el aviso de autores con «et al.» distingue cero de uno', () => {
    const cero = de(`Lo dijeron Pérez, López, Gómez, et al. (2020) y López (2019).\n\n${REFS_3}`, 'apa-citas-numero-de-autores');
    assert.equal(cero.length, 1);
    assert.doesNotMatch(cero[0]?.message ?? '', /solo queda uno/u);
    assert.match(cero[0]?.message ?? '', /ninguno/u);

    const uno = de(`Lo dijeron Pérez, López, et al. (2020) y López (2019).\n\n${REFS_3}`, 'apa-citas-numero-de-autores');
    assert.equal(uno.length, 1);
    assert.match(uno[0]?.message ?? '', /solo queda uno/u);
  });

  test('25. R1-1: un documento de 20000 caracteres con una cerca «~~~» sin cerrar termina', () => {
    const largo = `~~~\n${'Texto de muestra. '.repeat(1200)}\nhttps://doi.org/at.678`;
    assert.ok(largo.length >= 20_000);
    assert.equal(de(largo, 'apa-doi-formato').length, 1);
    assert.deepEqual(de('~~~\nhttps://doi.org/at.678\n~~~', 'apa-doi-formato'), []);
  });

  test('26. R3-1: línea de referencia corporativa suelta no dispara apa-cursiva-en-prosa', () => {
    for (const ref of [
      'Organización Mundial de la Salud. (2021). *Informe anual*. OMS.',
      'Organización Mundial de la Salud. (2022). *Informe mundial*. https://example.org/informe',
      'Instituto de Salud. (s. f.). *El agua potable*. https://example.org/agua',
    ]) {
      assert.deepEqual(de(ref, 'apa-cursiva-en-prosa'), [], ref);
    }
    for (const prosa of [
      'Así lo explica Rojas (2021). Fue *muy útil* para todos.',
      'Lo confirmó Rojas (2021). Fue *espectacular*.',
    ]) {
      const f = de(prosa, 'apa-cursiva-en-prosa');
      assert.equal(f.length, 1, prosa);
      assert.equal(f[0]?.severity, 'warning', prosa);
    }
  });

  test('27. R3-2: aniosExtra se detiene al empezar un localizador con páginas de cuatro dígitos', () => {
    const refRojas = 'Referencias\n\nRojas, F. (2021). *La lluvia*. Sal.';
    for (const t of [
      `Rojas (2021, pp. 1998, 2001) describió el ciclo.\n\n${refRojas}`,
      `Se describió el ciclo (Rojas, 2021, pp. 1998, 2001).\n\n${refRojas}`,
    ]) {
      assert.deepEqual(de(t, 'apa-correspondencia'), [], t);
    }
    const refMora = 'Referencias\n\nMora, C. (2022). *La huerta*. Río.';
    for (const cita of ['(Mora, 2022, pp. 1000, 1004)', '(Mora, 2022, pp. 995, 1000)', '(Mora, 2022, pp. 99, 103)']) {
      assert.deepEqual(de(`El dato aparece en la fuente ${cita}.\n\n${refMora}`, 'apa-correspondencia'), [], cita);
    }
  });

  test('28. R3-3: markdown-en-entrega base queda intacto sin APA y APA bloquea cursiva dentro de negrita', () => {
    const forma = (t: string) =>
      de(t, 'markdown-en-entrega', {}).map(({ rule, severity, column }) => ({ rule, severity, column }));
    assert.deepEqual(forma('Fue **muy *útil* para todos**.'), [
      { rule: 'markdown-en-entrega', severity: 'error', column: 11 },
    ]);
    assert.deepEqual(forma('Fue **muy *útil* y *claro* para todos**.'), [
      { rule: 'markdown-en-entrega', severity: 'error', column: 11 },
      { rule: 'markdown-en-entrega', severity: 'error', column: 20 },
    ]);
    for (const t of ['Fue **muy *útil* para todos**.', 'Fue **muy *útil* y *claro* para todos**.']) {
      const apa = de(t, 'markdown-en-entrega');
      assert.ok(apa.length >= 1 && apa.every((h) => h.severity === 'error'), t);
    }
    for (const expr of ['x**2 * y**2', 'x**2*y**2', '3**2 * 4**2 = 144.', 'El resultado es x**2 * y**3.', 'x ** 2 * y ** 2']) {
      assert.deepEqual(de(expr, 'markdown-en-entrega', {}), [], `sin APA: ${expr}`);
      assert.deepEqual(de(expr, 'markdown-en-entrega'), [], `con APA: ${expr}`);
    }
    assert.deepEqual(
      de('Un **uno** y *et al.* y **dos**.', 'markdown-en-entrega').map((h) => h.column),
      [4, 25],
    );
  });

  test('29. una referencia con un solo token de 85000 caracteres corre en menos de 2 s con --pasada apa', () => {
    const token = `A${'a'.repeat(84_999)}`;
    const refLarga = `Referencias\n\n${token}, A. (2020). Título. Editorial.`;
    const inicio = performance.now();
    const hallazgos = check(refLarga, APA);
    const ms = performance.now() - inicio;
    assert.ok(ms < 2000, `tardó ${ms.toFixed(1)} ms (techo: 2000 ms)`);
    assert.ok(hallazgos.some((h) => h.rule === 'apa-correspondencia'));

    // Equivalencia sobre una muestra APA normal: sin hallazgos en citas y referencias válidas.
    const normal = [
      'Pérez (2020) resumió los resultados y López y Gil (2021) los ampliaron (pp. 10–12).',
      '',
      'Referencias',
      '',
      'López, B., y Gil, C. (2021). *Estudio ampliado*. Editorial.',
      '',
      'Pérez, A. (2020). *Resultados iniciales*. Editorial.',
    ].join('\n');
    assert.deepEqual(check(normal, APA), []);
  });

  test('30. apellidos compuestos con partículas iniciales («de la Fuente», «Vega y de la Cruz», «van der Berg»)', () => {
    const limpios = [
      'El estudio (de la Fuente, 2017) analiza el caso.\n\nReferencias\n\nde la Fuente, J. (2017). *Título*. Editorial.',
      'El estudio (de la Fuente, 2017) analiza el caso.\n\nReferencias\n\nDe la Fuente, J. (2017). *Título*. Editorial.',
      'Según de la Fuente (2017), el caso cambia. De la Fuente (2017) añade detalles.\n\nReferencias\n\nde la Fuente, J. (2017). *Título*. Editorial.',
      'Según Vega y de la Cruz (2020), el dato cambió. Lo mismo consta en el anexo (Vega y de la Cruz, 2020).\n\nReferencias\n\nVega, A., y de la Cruz, B. (2020). *Estudio*. Editorial.',
      'Según Vega y de la Cruz (2020), el dato cambió (Vega y de la Cruz, 2020).\n\nReferencias\n\nVega y de la Cruz, J. (2020). *Estudio*. Editorial.',
      'Según de la Fuente y Vega (2020), el dato cambió (de la Fuente y Vega, 2020).\n\nReferencias\n\nde la Fuente, J., y Vega, A. (2020). *Estudio*. Editorial.',
      'El dato aparece en la fuente (van der Berg, 2021). Según van der Berg (2021), no varía.\n\nReferencias\n\nvan der Berg, K. (2021). *Estudio*. Editorial.',
      'Según Ortega y Gasset (1930), la tesis sigue vigente.\n\nReferencias\n\nOrtega y Gasset, J. (1930). *La rebelión de las masas*. Revista de Occidente.',
    ];
    for (const t of limpios) {
      assert.deepEqual(check(t, APA).filter((f) => f.rule.startsWith('apa-')), [], t);
    }

    // Una preposición común antes de un apellido simple no se confunde con partícula del apellido.
    const conPrep = [
      'Los datos de Pérez (2020) son parciales.',
      '',
      'Referencias',
      '',
      'Pérez, A., y López, B. (2020). *Estudio*. Editorial.',
    ].join('\n');
    assert.equal(de(conPrep, 'apa-citas-numero-de-autores').length, 1);

    // Una cita sin entrada en la lista sigue avisando aunque empiece por partícula.
    const sinRef = 'El estudio (de la Fuente, 2017) analiza el caso.\n\nReferencias\n\nPérez, A. (2020). *Otro*. Editorial.';
    assert.equal(de(sinRef, 'apa-correspondencia').length, 2);
  });

  test('31. el apellido «Abril» en cita o referencia APA no dispara mayusculas-de-calendario, pero «en Abril» sí', () => {
    const enCitas = [
      'El estudio (Abril, 2020) lo confirma.',
      'Abril (2020) lo confirma.',
      'Según Abril (2020), el dato es claro.',
      'Como explicaron Pérez y Abril (2020), el dato cambió.',
      'Como explicaron Abril y López (2020), el dato cambió.',
      'Como explicó Abril *et al.* (2020), el dato cambió.',
      'El estudio (véase Abril, 2020; Pérez y Abril, 2021) lo confirma.',
      'El estudio (Pérez, Abril y López, 2020, p. 12) lo confirma.',
      'Referencias\n\nPérez, A., y Abril, B. (2020). *Título*. Editorial.',
    ];
    for (const t of enCitas) {
      assert.deepEqual(de(t, 'mayusculas-de-calendario'), [], `con APA: ${t}`);
      assert.deepEqual(de(t, 'mayusculas-de-calendario', {}), [], `sin APA: ${t}`);
    }

    const fueraDeCitas = [
      'El informe salió en Abril.',
      'Se publicó el 15 de Abril de 2020.',
      'Ocurrió en Abril, 2020 fue un año raro.',
      'En el informe de Abril (véase el anexo) faltan datos.',
      'Se reunieron en Marzo y Abril sin acuerdo.',
    ];
    for (const t of fueraDeCitas) {
      assert.ok(de(t, 'mayusculas-de-calendario').length >= 1, `con APA debe marcar: ${t}`);
      assert.ok(de(t, 'mayusculas-de-calendario', {}).length >= 1, `sin APA debe marcar: ${t}`);
    }
  });

  test('32. cursiva anidada dentro de negrita se reporta una sola vez con --pasada apa', () => {
    const uno = check('Fue **muy *útil* para todos**.', APA);
    assert.deepEqual(
      uno.map((f) => [f.rule, f.severity]),
      [['markdown-en-entrega', 'error']],
    );

    const dos = check('Fue **muy *útil* y *claro* para todos**.', APA);
    assert.deepEqual(
      dos.map((f) => [f.rule, f.severity]),
      [
        ['markdown-en-entrega', 'error'],
        ['markdown-en-entrega', 'error'],
      ],
    );

    const mixta = check('Fue **muy _útil_ para todos**.', APA);
    assert.deepEqual(
      mixta.map((f) => [f.rule, f.severity]),
      [['markdown-en-entrega', 'error']],
    );

    const guionBajo = check('Fue __muy *útil* para todos__.', APA);
    assert.deepEqual(
      guionBajo.map((f) => [f.rule, f.severity]),
      [['markdown-en-entrega', 'error']],
    );

    // Fuera de la negrita, la cursiva decorativa en prosa sigue avisando.
    const fuera = check('Un **uno** y *raro* y **dos**.', APA);
    assert.equal(fuera.filter((f) => f.rule === 'markdown-en-entrega').length, 2);
    assert.equal(fuera.filter((f) => f.rule === 'apa-cursiva-en-prosa').length, 1);
  });
});

// ---------------------------------------------------------------------------
// La CLI

describe('la CLI pide el perfil con --pasada', () => {
  const dir = mkdtempSync(join(tmpdir(), 'apa-'));
  const archivo = (nombre: string, texto: string) => {
    const ruta = join(dir, nombre);
    writeFileSync(ruta, texto, 'utf8');
    return ruta;
  };
  const corre = (args: string[]) => {
    const r = spawnSync(process.execPath, [join(REPO_ROOT, 'src', 'cli.ts'), ...args], { encoding: 'utf8' });
    return { codigo: r.status, salida: r.stdout, errores: r.stderr };
  };

  test('--pasada apa levanta la semirraya y lo dice; sin él, sale con 1', () => {
    const f = archivo('rango.txt', 'Véanse las pp. 10–20 del libro.\n');
    const con = corre([f, '--pasada', 'apa']);
    assert.equal(con.codigo, 0, con.salida + con.errores);
    assert.match(con.salida, /levanta de la base/u);
    assert.match(con.salida, /no-raya/u);
    const sin = corre([f]);
    assert.equal(sin.codigo, 1);
    assert.doesNotMatch(sin.salida, /levanta/u);
  });

  test('una falta de APA con error sale con 1, y sin APA con 0', () => {
    const f = archivo('etal.txt', 'Lo dijo Pérez et. al. (2020) con claridad.\n');
    assert.equal(corre([f, '--pasada', 'apa']).codigo, 1);
    assert.equal(corre([f]).codigo, 0);
  });

  test('vale también el nombre de la skill, y da lo mismo', () => {
    const f = archivo('nombre.txt', 'Véanse las pp. 10–20 del libro.\n');
    assert.deepEqual(corre([f, '--pasada', 'apa-espanol']), corre([f, '--pasada', 'apa']));
  });

  test('pedirla dos veces no la aplica dos veces', () => {
    const f = archivo('dos.txt', 'Véanse las pp. 10–20 del libro.\n');
    assert.deepEqual(corre([f, '--pasada', 'apa', '--pasada', 'apa-espanol']), corre([f, '--pasada', 'apa']));
  });

  test('junto a un tono y a humanizar corre sin duplicar reglas', () => {
    const f = archivo('junto.txt', 'Lo dijeron Pérez et. al. (2020) en las pp. 10–20 del libro de la biblioteca.\n');
    const r = corre([f, '--tono', 'comunicacion-formal-impersonal', '--pasada', 'humanizar', '--pasada', 'apa']);
    assert.equal(r.codigo, 1, r.salida + r.errores);
    assert.match(r.salida, /La pasada humanizar releva al tono comunicacion-formal-impersonal en el ritmo/u);
    assert.match(r.salida, /El perfil apa levanta de la base, solo mientras corre:/u);
    assert.equal((r.salida.match(/\bapa-et-al-escritura\b/gu) ?? []).length, 1, r.salida);
    assert.doesNotMatch(r.salida, /\berror\s+no-raya\b/u);
  });

  test('una pasada que no existe lista las dos clases', () => {
    const r = corre([archivo('x.txt', 'Un texto.\n'), '--pasada', 'inventada']);
    assert.equal(r.codigo, 2);
    assert.match(r.errores, /Disponibles: humanizar, apa/u);
  });

  test('la ayuda dice qué levanta el perfil y que no corre sola', () => {
    const r = corre(['--help']);
    assert.match(r.salida.replace(/\s+/gu, ' '), /--pasada apa pide el perfil de APA, y solo así corre/u);
  });

  test('la limpieza de los archivos de prueba', () => {
    rmSync(dir, { recursive: true, force: true });
  });
});

// ---------------------------------------------------------------------------
// El registro del perfil

describe('el perfil está bien formado', () => {
  test('assertRules y assertPerfiles lo aceptan', () => {
    assert.doesNotThrow(() => assertRules());
    assert.doesNotThrow(() => assertPerfiles());
  });

  test('el perfil no es una pasada: no entra en PASADAS ni relevan nada', () => {
    assert.ok(!('apa' in PASADAS));
    assert.deepEqual(CAPA_IDS, ['humanizar', 'apa']);
    assert.ok(!('anula' in PERFILES.apa!));
  });

  test('toda comprobación existe en alguna regla, y ninguna regla repite otra', () => {
    const usadas = PERFILES.apa!.rules.map((r) => (r as { comprobacion: string }).comprobacion);
    assert.deepEqual([...usadas].sort(), [...COMPROBACIONES_APA].sort());
  });

  test('todas las reglas del perfil citan la skill de APA y reclaman un ítem de ella', () => {
    for (const r of PERFILES.apa!.rules) {
      assert.match(r.source, /^apa-espanol §\d$/u, r.id);
      assert.ok(r.checklist.every((c) => c.skill === 'apa-espanol'), r.id);
    }
  });

  test('allRules incluye las del perfil', () => {
    const todas = new Set(allRules().map((r) => r.id));
    for (const r of PERFILES.apa!.rules) assert.ok(todas.has(r.id), r.id);
  });

  test('lo que el perfil levanta es siempre una prohibición de casa, nunca una norma', () => {
    for (const e of PERFILES.apa!.levanta) {
      assert.ok(e.regla in CASA, `${e.regla} no es de casa: APA no puede levantar una norma de la RAE`);
      assert.equal(ERRORES_DECLARADOS[e.regla], 'casa', e.regla);
    }
  });

  test('assertPerfiles rechaza una exención inexistente, una que no es patrón y una sin flags', () => {
    const original = PERFILES.apa!.levanta;
    const intenta = (levanta: typeof original) => {
      PERFILES.apa!.levanta = levanta;
      try {
        assertPerfiles();
      } finally {
        PERFILES.apa!.levanta = original;
      }
    };
    assert.throws(() => intenta([{ regla: 'no-existe', tramos: /x/gu, motivo: 'm' }]), /no es una regla de la base/u);
    assert.throws(() => intenta([{ regla: 'comillas-de-primer-nivel', tramos: /x/gu, motivo: 'm' }]), /patrón prohibido/u);
    assert.throws(() => intenta([{ regla: 'no-raya', tramos: /x/u, motivo: 'm' }]), /flags g y u/u);
    assert.throws(() => intenta([{ regla: 'no-raya', tramos: /x/gu, motivo: ' ' }]), /sin decir por qué/u);
    assert.doesNotThrow(() => assertPerfiles());
  });

  test('assertRules rechaza una comprobación de APA que no existe y una exención sin flags', () => {
    const r = { ...PERFILES.apa!.rules[0]!, comprobacion: 'inventada' } as unknown as (typeof BASE_RULES)[number];
    assert.throws(() => assertRules([r]), /comprobación de APA que no existe/u);
    const raya = { ...BASE_RULES.find((x) => x.id === 'no-raya')!, exenciones: [/x/u] } as (typeof BASE_RULES)[number];
    assert.throws(() => assertRules([raya]), /exención sin los flags/u);
  });
});

// ---------------------------------------------------------------------------
// Canarios: se rompe a propósito cada pieza que el perfil sostiene

describe('canario: romper el perfil tiene que hacer fallar una prueba', () => {
  test('sin la exención de la semirraya, el rango vuelve a marcar', () => {
    const original = PERFILES.apa!.levanta;
    PERFILES.apa!.levanta = original.filter((e) => e.regla !== 'no-raya');
    try {
      assert.equal(de('Véanse las pp. 10–20 del libro.', 'no-raya').length, 1);
    } finally {
      PERFILES.apa!.levanta = original;
    }
    assert.deepEqual(de('Véanse las pp. 10–20 del libro.', 'no-raya'), []);
  });

  test('una exención demasiado ancha deja pasar la raya, y la prueba de arriba lo cazaría', () => {
    const original = PERFILES.apa!.levanta;
    PERFILES.apa!.levanta = original.map((e) => (e.regla === 'no-raya' ? { ...e, tramos: /[—–]/gu } : e));
    try {
      assert.deepEqual(de('Uno — dos.', 'no-raya'), [], 'la exención ancha no tapó la raya: el canario no muerde');
    } finally {
      PERFILES.apa!.levanta = original;
    }
    assert.equal(de('Uno — dos.', 'no-raya').length, 1);
  });

  test('una exención de markdown que cubriera la viñeta con rótulo la dejaría pasar', () => {
    const original = PERFILES.apa!.levanta;
    PERFILES.apa!.levanta = original.map((e) => (e.regla === 'markdown-en-entrega' ? { ...e, tramos: /^\s*[-*+]\s+\*\*/gmu } : e));
    try {
      assert.deepEqual(de('- **Rendimiento:** mejora.', 'markdown-en-entrega'), []);
    } finally {
      PERFILES.apa!.levanta = original;
    }
    assert.equal(de('- **Rendimiento:** mejora.', 'markdown-en-entrega').length, 1);
  });

  test('si el perfil se pidiera sin que corriera, el rango marcaría: la exención depende del pedido', () => {
    assert.equal(de('Véanse las pp. 10–20 del libro.', 'no-raya', {}).length, 1);
    assert.equal(de('Véanse las pp. 10–20 del libro.', 'no-raya', { pasadas: [] }).length, 1);
    assert.equal(de('Véanse las pp. 10–20 del libro.', 'no-raya', { pasadas: ['humanizar'] }).length, 1);
  });

  test('un perfil que levantara una norma de la RAE lo caza la comprobación de casa', () => {
    const original = PERFILES.apa!.levanta;
    PERFILES.apa!.levanta = [...original, { regla: 'haber-impersonal', tramos: /Hubieron/gu, motivo: 'm' }];
    try {
      assert.doesNotThrow(() => assertPerfiles());
      const fuera = PERFILES.apa!.levanta.filter((e) => !(e.regla in CASA)).map((e) => e.regla);
      assert.deepEqual(fuera, ['haber-impersonal']);
    } finally {
      PERFILES.apa!.levanta = original;
    }
  });

  test('un error de APA rebajado a aviso, o un aviso subido a error, lo caza la política', () => {
    const copia = allRules().map((r) => ({ ...r }));
    const cambia = (id: string, severity: 'error' | 'warning') =>
      copia.map((r) => (r.id === id ? ({ ...r, severity } as typeof r) : r));
    return import('./severidad.ts').then(({ violaciones }) => {
      assert.ok(violaciones(cambia('apa-doi-formato', 'warning')).some((m) => m.startsWith('apa-doi-formato:')));
      assert.ok(violaciones(cambia('apa-sin-fecha', 'error')).some((m) => m.startsWith('apa-sin-fecha:')));
      assert.deepEqual(violaciones(allRules()), []);
    });
  });

  test('la skill declara los ítems que las reglas reclaman, y los declara una sola vez', () => {
    const md = readSkill('apa-espanol');
    for (const r of PERFILES.apa!.rules) {
      for (const c of r.checklist) assert.equal(md.split(c.item).length - 1, 1, `${r.id}: ${c.item}`);
    }
  });
});
