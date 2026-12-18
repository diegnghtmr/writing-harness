// `--contra <original>`: la reescritura no pierde ni inventa datos (C30, D10, D11, D12).
//
// El verificador contaba oraciones y patrones, y una reescritura que cambiaba
// «1.200» por «1.300» salía limpia. Humanizar reescribe de arriba abajo, y esa
// es la operación donde una cifra se corrompe sin que nadie lo vea: la skill
// pide conservar el contenido y ninguna regla lo comprobaba. Es una pérdida de
// datos, una de las cuatro faltas objetivas de la política de severidad, así que
// bloquea.
//
// Lo que se prueba, por la interfaz pública (la CLI) y no por el almacenamiento
// interno: el código de salida, lo que se señala y que lo rechazado no deje
// rastro. El canario, al final, relaja la comparación a propósito y exige que
// algún caso deje de detectarse.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { compararConOriginal, extraer, REGLAS_COMPARATIVAS, type Extraccion } from '../src/fidelidad.ts';
import { ERRORES_COMPARATIVOS, PROVISIONALES_COMPARATIVAS, violacionesComparativas } from './severidad.ts';

const CLI = join(import.meta.dirname, '..', 'src', 'cli.ts');

const ORIGINAL = [
  'El 12 de marzo de 2024, la empresa Acme de Bogotá vendió 1.200 unidades a 35,5 USD cada una. ' +
    'Gabriel García Márquez dijo: «La vida no es la que uno vivió».',
  'Según Ana Pérez, el crecimiento llegó al 7 % en el segundo trimestre y alcanzó 15 km de red.',
].join('\n\n');

/** La misma información, con otra forma y los mismos dos párrafos. */
const FIEL = [
  'Acme, la empresa de Bogotá, vendió 1.200 unidades a 35,5 USD cada una el 12 de marzo de 2024. ' +
    'Gabriel García Márquez escribió: «La vida no es la que uno vivió».',
  'El crecimiento, según Ana Pérez, llegó al 7 % en el segundo trimestre y alcanzó 15 km de red.',
].join('\n\n');

let dir: string;
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'fidelidad-'));
});
after(() => {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

let n = 0;
const archivo = (contenido: string | Buffer): string => {
  const ruta = join(dir, `t${n++}.txt`);
  writeFileSync(ruta, contenido);
  return ruta;
};

function corre(args: string[], stdin?: string) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', input: stdin ?? '' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

/** Mide `reescritura` contra `original` por la CLI. */
const contra = (reescritura: string, original: string = ORIGINAL, extra: string[] = []) =>
  corre([archivo(reescritura), '--contra', archivo(original), ...extra]);

/** Cada caso cambia un solo dato del original y dice qué se espera ver. */
const CASOS: { nombre: string; reescritura: string; ver: RegExp }[] = [
  { nombre: 'una cifra cambiada', reescritura: FIEL.replace('1.200', '1.300'), ver: /1\.200/u },
  { nombre: 'una cifra perdida', reescritura: FIEL.replace(' vendió 1.200 unidades', ' vendió unidades'), ver: /1\.200/u },
  { nombre: 'una cifra inventada', reescritura: FIEL.replace('en el segundo', 'en el segundo y en el 4.º'), ver: /\b4\b/u },
  { nombre: 'una fecha cambiada', reescritura: FIEL.replace('12 de marzo de 2024', '13 de marzo de 2024'), ver: /12 de marzo/u },
  { nombre: 'un año cambiado', reescritura: FIEL.replace('de marzo de 2024', 'de marzo de 2023'), ver: /2024/u },
  { nombre: 'una unidad cambiada', reescritura: FIEL.replace('15 km', '15 millas'), ver: /15 km/u },
  { nombre: 'un nombre cambiado', reescritura: FIEL.replace('Ana Pérez', 'Ana Gómez'), ver: /Pérez/u },
  { nombre: 'un nombre perdido', reescritura: FIEL.replace('Acme, la empresa de Bogotá', 'La empresa de Bogotá'), ver: /Acme/u },
  { nombre: 'un nombre inventado', reescritura: FIEL.replace('de Bogotá', 'de Bogotá y Lima'), ver: /Lima/u },
  { nombre: 'una cita alterada', reescritura: FIEL.replace('uno vivió', 'uno soñó'), ver: /uno vivió/u },
  { nombre: 'una cita perdida', reescritura: FIEL.replace(': «La vida no es la que uno vivió»', ''), ver: /La vida no es/u },
];

describe('--contra: un dato cambiado, perdido o inventado bloquea', () => {
  for (const c of CASOS) {
    test(`${c.nombre}: error y salida 1`, () => {
      const r = contra(c.reescritura);
      assert.equal(r.code, 1, r.out + r.err);
      assert.match(r.out, /error {2}fidelidad-de-datos/u);
      assert.match(r.out, c.ver);
      assert.equal(r.err, '');
    });
  }

  test('con --pasada humanizar también bloquea', () => {
    const r = contra(FIEL.replace('1.200', '1.300'), ORIGINAL, ['--pasada', 'humanizar']);
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /fidelidad-de-datos/u);
  });

  test('la reescritura puede llegar por la entrada estándar', () => {
    const r = corre(['--contra', archivo(ORIGINAL)], FIEL.replace('1.200', '1.300'));
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /fidelidad-de-datos/u);
  });
});

describe('--contra: una reescritura fiel pasa', () => {
  test('salida 0 y sin hallazgos', () => {
    const r = contra(FIEL);
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /sin hallazgos/u);
    assert.equal(r.err, '');
  });

  test('con --pasada humanizar no hay errores de fidelidad', () => {
    const r = contra(FIEL, ORIGINAL, ['--pasada', 'humanizar']);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
  });

  test('el texto contra sí mismo es fiel', () => {
    assert.equal(contra(ORIGINAL).code, 0);
  });

  test('un texto con viñetas, siglas y guiones contra sí mismo no da hallazgos de fidelidad', () => {
    // Una viñeta abre oración y una sigla con guion («NSR-10») no se corta a medias.
    const t = ['- El Gobierno aprobó la NSR-10 en 2010.', '- La Ley 400 de 1997 fijó el Fondo del Eje Cafetero.', '', '# La reconstrucción', '', 'Según la OMS, Armenia perdió 1.185 casas.'].join('\n');
    assert.doesNotMatch(contra(t, t).out, /fidelidad-de-datos|parrafos-conservados/u);
  });

  test('el cambio de comillas de la cita no es un cambio de la cita', () => {
    // La base rechaza las inglesas como primer nivel; lo que se prueba es que la
    // comparación no las lea como una cita cambiada.
    const r = contra(FIEL.replace('«La vida no es la que uno vivió»', '“La vida no es la que uno vivió”'));
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
  });

  test('«7%» y «7 %» son la misma cantidad', () => {
    // La base exige el espacio; lo que se prueba es que la comparación no lo lea
    // como una cantidad cambiada.
    assert.doesNotMatch(contra(FIEL.replace('7 %', '7%')).out, /fidelidad-de-datos/u);
  });
});

describe('--contra: el original que no se puede usar sale con 2', () => {
  test('un original que no existe', () => {
    const r = corre([archivo(FIEL), '--contra', join(dir, 'no-existe.txt')]);
    assert.equal(r.code, 2);
    assert.match(r.err, /no-existe\.txt/u);
    assert.match(r.err, /original/u);
    assert.equal(r.out, '', 'no se mide nada');
  });

  test('un original que no es UTF-8', () => {
    const r = corre([archivo(FIEL), '--contra', archivo(Buffer.from(ORIGINAL, 'utf16le'))]);
    assert.equal(r.code, 2);
    assert.match(r.err, /UTF-16|UTF-8/u);
    assert.equal(r.out, '');
  });

  test('un original vacío no tiene nada que conservar y no se acepta', () => {
    const r = corre([archivo(FIEL), '--contra', archivo('  \n')]);
    assert.equal(r.code, 2);
    assert.match(r.err, /vacío/u);
    assert.equal(r.out, '');
  });

  test('--contra sin valor', () => {
    const r = corre([archivo(FIEL), '--contra']);
    assert.equal(r.code, 2);
    assert.match(r.err, /--contra necesita/u);
  });

  test('--contra mide una sola reescritura', () => {
    const r = corre([archivo(FIEL), archivo(FIEL), '--contra', archivo(ORIGINAL)]);
    assert.equal(r.code, 2);
    assert.match(r.err, /una sola/u);
    assert.equal(r.out, '');
  });
});

describe('D12: se conserva el número de párrafos', () => {
  const fusion = FIEL.replace('\n\n', ' ');
  const dividida = FIEL.replace('. Gabriel', '.\n\nGabriel');

  test('un párrafo de menos se reporta como aviso provisional', () => {
    const r = contra(fusion);
    assert.match(r.out, /warning {2}parrafos-conservados/u);
    assert.match(r.out, /2 párrafos/u);
    assert.match(r.out, /1 párrafo\b/u);
    assert.doesNotMatch(r.out, /error {2}/u);
    assert.equal(r.code, 0, 'solo avisa: la cifra es provisional');
  });

  test('un párrafo de más también se reporta', () => {
    const r = contra(dividida);
    assert.match(r.out, /warning {2}parrafos-conservados/u);
    assert.match(r.out, /3 párrafos/u);
  });

  test('el mismo número de párrafos no avisa', () => {
    assert.doesNotMatch(contra(FIEL).out, /parrafos-conservados/u);
  });
});

describe('sin --contra no cambia nada', () => {
  test('un texto con una cifra distinta no menciona la fidelidad', () => {
    const r = corre([archivo(FIEL.replace('1.200', '1.300'))]);
    assert.equal(r.code, 0);
    assert.doesNotMatch(r.out, /fidelidad-de-datos|parrafos-conservados/u);
  });

  test('la ayuda documenta la opción y las categorías', () => {
    const r = corre(['--help']);
    assert.equal(r.code, 0);
    assert.match(r.out, /--contra <original>/u);
    assert.match(r.out, /fidelidad-de-datos/u);
    for (const palabra of ['cifras', 'fechas', 'unidades', 'nombres propios', 'citas']) {
      assert.match(r.out, new RegExp(palabra, 'u'));
    }
  });
});

describe('qué extrae cada categoría', () => {
  const e = (t: string): Extraccion => extraer(t);

  test('cifras: dígitos con sus separadores y los cardinales escritos con letra', () => {
    const x = e('Pagó 1.200 y 35,5 en tres cuotas, con 2024-05-01 de plazo y 3D.');
    assert.deepEqual(x.numeros, ['1.200', '35,5', 'tres']);
  });

  test('fechas: día y mes, mes y año, ISO, numérica y siglos', () => {
    const x = e('El 3 de mayo de 2020, en agosto de 1999, el 2021-02-03 y el 4/5/2010, en el siglo XX.');
    assert.deepEqual(x.fechas, ['3 de mayo de 2020', 'agosto de 1999', '2021-02-03', '4/5/2010', 'siglo XX']);
    assert.deepEqual(x.numeros, [], 'lo que ya es una fecha no se cuenta otra vez como cifra');
  });

  test('unidades: la cifra pegada a su unidad, con o sin espacio', () => {
    const x = e('Midió 15 km, pesó 7kg, subió un 7 % y costó $ 40 y 20 USD en tres años.');
    assert.deepEqual(x.unidades, ['15 km', '7kg', '7 %', '$ 40', '20 USD', 'tres años']);
    assert.deepEqual(x.numeros, []);
  });

  test('nombres propios: mayúscula a mitad de oración, un conector corta la racha, y siglas', () => {
    const x = e('Hoy habló Gabriel García Márquez en el Banco de la República junto a la OMS.');
    assert.deepEqual(x.nombres, ['Gabriel García Márquez', 'Banco', 'República', 'OMS']);
  });

  test('nombres propios: la palabra común que abre la oración no es nombre; un nombre solo, ambiguo', () => {
    const x = e('Además, Ana llegó. Según Ana Pérez, todo salió bien. Bogotá es grande.');
    assert.deepEqual(x.nombres, ['Ana', 'Ana Pérez']);
    assert.deepEqual(x.dudosos, ['Bogotá'], 'una palabra que solo abre oración se reporta aparte, no se descarta');
  });

  test('citas: lo que va entre comillas latinas, inglesas o rectas, sin el signo de cierre', () => {
    const x = e('Dijo «no se va», luego “sí vuelve”. Y "nunca más." terminó.');
    assert.deepEqual(x.citas, ['no se va', 'sí vuelve', 'nunca más']);
  });

  test('lo citado no se cuenta como cifra ni como nombre', () => {
    const x = e('Escribió «Ana llegó a las 5» ayer.');
    assert.deepEqual(x.numeros, []);
    assert.deepEqual(x.nombres, []);
    assert.deepEqual(x.citas, ['Ana llegó a las 5']);
  });
});

describe('la política de severidad cubre las reglas comparativas', () => {
  test('fidelidad-de-datos es error declarado por pérdida de datos', () => {
    assert.equal(REGLAS_COMPARATIVAS['fidelidad-de-datos']?.severity, 'error');
    assert.equal(ERRORES_COMPARATIVOS['fidelidad-de-datos'], 'datos');
  });

  test('parrafos-conservados es un aviso provisional', () => {
    const r = REGLAS_COMPARATIVAS['parrafos-conservados'];
    assert.equal(r?.severity, 'warning');
    assert.equal(r?.calibracion, 'provisional');
    assert.ok('parrafos-conservados' in PROVISIONALES_COMPARATIVAS);
  });

  test('fidelidad-dudosa es un aviso provisional', () => {
    const r = REGLAS_COMPARATIVAS['fidelidad-dudosa'];
    assert.equal(r?.severity, 'warning');
    assert.equal(r?.calibracion, 'provisional');
    assert.ok('fidelidad-dudosa' in PROVISIONALES_COMPARATIVAS);
    assert.ok(!('fidelidad-dudosa' in ERRORES_COMPARATIVOS));
  });

  test('canario: subir fidelidad-dudosa a error rompe la política', () => {
    const copia = Object.values(REGLAS_COMPARATIVAS).map((r) =>
      r.id === 'fidelidad-dudosa' ? { ...r, severity: 'error' as const } : r,
    );
    assert.ok(violacionesComparativas(copia).some((v) => v.includes('fidelidad-dudosa')));
  });

  test('ninguna violación', () => {
    assert.deepEqual(violacionesComparativas(Object.values(REGLAS_COMPARATIVAS)), []);
  });

  test('canario: rebajar la fidelidad a warning rompe la política', () => {
    const copia = Object.values(REGLAS_COMPARATIVAS).map((r) =>
      r.id === 'fidelidad-de-datos' ? { ...r, severity: 'warning' as const } : r,
    );
    assert.ok(violacionesComparativas(copia).some((v) => v.includes('fidelidad-de-datos')));
  });

  test('canario: subir los párrafos a error rompe la política', () => {
    const copia = Object.values(REGLAS_COMPARATIVAS).map((r) =>
      r.id === 'parrafos-conservados' ? { ...r, severity: 'error' as const } : r,
    );
    assert.ok(violacionesComparativas(copia).some((v) => v.includes('parrafos-conservados')));
  });
});

describe('la documentación enuncia la opción y la política', () => {
  const leer = (f: string) => readFileSync(join(import.meta.dirname, '..', f), 'utf8').replace(/\s+/gu, ' ');

  for (const f of ['README.md', 'AGENTS.md', 'CONTRIBUTING.md']) {
    test(`${f} nombra --contra y fidelidad-de-datos`, () => {
      const t = leer(f);
      assert.match(t, /--contra/u);
      assert.match(t, /fidelidad-de-datos/u);
    });
  }

  test('docs/verificar.md, que AGENTS.md enlaza, documenta cada categoría y los códigos de salida', () => {
    const t = leer('docs/verificar.md');
    for (const c of ['Cifras', 'Fechas', 'Unidades', 'Nombres propios', 'Citas']) assert.match(t, new RegExp(`\\| ${c} \\|`, 'u'));
    assert.match(t, /sale con 2 y no mide nada/u);
    assert.match(t, /parrafos-conservados/u);
    assert.match(t, /fidelidad-dudosa/u);
  });

  test('CONTRIBUTING.md documenta la excepción comparativa', () => {
    assert.match(leer('CONTRIBUTING.md'), /ERRORES_COMPARATIVOS/u);
  });
});

describe('correcciones de la revisión nativa (A–G)', () => {
  const malo = (rees: string, orig: string) => {
    const r = contra(rees, orig);
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /fidelidad-de-datos/u);
  };
  const limpio = (rees: string, orig: string) => {
    const r = contra(rees, orig);
    assert.equal(r.code, 0, r.out + r.err);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
  };

  test('A: un segundo --contra sale con 2 antes de leer nada', () => {
    const r = corre([archivo('Hola.'), '--contra', join(dir, 'no-existe.txt'), '--contra', archivo('Hola.')]);
    assert.equal(r.code, 2);
    assert.match(r.err, /--contra/u);
    assert.equal(r.out, '');
  });

  test('B: --contra con --enrutar sale con 2 en los dos órdenes, sin enrutar', () => {
    for (const args of [
      ['--contra', 'x.txt', '--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si'],
      ['--enrutar', 'proposito=comunicar-formal,comunidadAfectada=si', '--contra', 'x.txt'],
    ]) {
      const r = corre(args);
      assert.equal(r.code, 2);
      assert.match(r.err, /--contra/u);
      assert.equal(r.out, '');
    }
  });

  test('C: el signo unario se conserva y el rango no se confunde', () => {
    malo('Hizo −5 °C.', 'Hizo 5 °C.');
    malo('Hizo 5 °C.', 'Hizo -5 °C.');
    malo('Cayó 3 %.', 'Cayó -3 %.');
    limpio('Hizo −5 °C.', 'Hizo −5 °C.');
    limpio('Cuesta de 5-10 pesos.', 'Cuesta de 5-10 pesos.');
    malo('Cuesta de 5-11 pesos.', 'Cuesta de 5-10 pesos.');
  });

  test('D: los identificadores alfanuméricos coinciden en extracción y búsqueda', () => {
    limpio('El sensor mide CO2.', 'El sensor mide CO2.');
    limpio('Cumple ISO9001.', 'Cumple ISO9001.');
    malo('El sensor mide CO3.', 'El sensor mide CO2.');
  });

  test('E: un cardinal compuesto es una sola expresión', () => {
    const x = extraer('Llegaron dos mil tres personas.');
    assert.deepEqual([...x.numeros, ...x.unidades], ['dos mil tres']);
    malo('Llegaron tres mil dos personas.', 'Llegaron dos mil tres personas.');
  });

  test('F: la palabra que abre la oración no se pega al nombre', () => {
    limpio('Ana Pérez llegó.', 'Llegó Ana Pérez.');
    malo('Llegó Ana Gómez.', 'Llegó Ana Pérez.');
  });

  test('G: la cantidad escrita con letra lleva su unidad', () => {
    malo('La ruta mide tres metros.', 'La ruta mide tres kilómetros.');
    malo('La ruta mide tres.', 'La ruta mide tres kilómetros.');
    limpio('La ruta mide tres kilómetros.', 'La ruta mide tres kilómetros.');
  });
});

describe('falsos positivos y negativos de la revisión T9 (1–15)', () => {
  const malo = (rees: string, orig: string) => {
    const r = contra(rees, orig);
    assert.equal(r.code, 1, `${orig} → ${rees}\n${r.out}${r.err}`);
    assert.match(r.out, /fidelidad-de-datos/u);
    return r;
  };
  const limpio = (rees: string, orig: string) => {
    const r = contra(rees, orig);
    assert.equal(r.code, 0, `${orig} → ${rees}\n${r.out}${r.err}`);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
  };

  test('1: un nombre de pila cambiado al abrir la oración bloquea', () => {
    malo('Pedro Pérez anunció el plan.', 'Juan Pérez anunció el plan.');
    limpio('Ana Pérez llegó.', 'Llegó Ana Pérez.');
  });

  test('2: «treinta y un» no es «treinta»', () => {
    malo('Hizo treinta viajes.', 'Hizo treinta y un viajes.');
    limpio('Hizo treinta y un viajes.', 'Hizo treinta y un viajes.');
  });

  test('3: las citas intercambiadas entre dos nombres avisan, no bloquean (D2)', () => {
    const r = contra('Según Luis, «sí». Según Ana, «no».', 'Según Ana, «sí». Según Luis, «no».');
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /warning {2}fidelidad-dudosa/u);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
    assert.match(r.out, /sí/u);
    limpio('Según Ana, «sí». Según Luis, «no».', 'Según Ana, «sí». Según Luis, «no».');
    limpio('Ana dijo «sí». Luis, «no».', 'Según Ana, «sí». Según Luis, «no».');
  });

  test('4: un nombre solo al abrir la oración avisa, una palabra común no', () => {
    const r = contra('Pereira creció este año.', 'Armenia creció este año.');
    assert.equal(r.code, 0, r.out + r.err);
    assert.match(r.out, /warning {2}fidelidad-dudosa/u);
    assert.match(r.out, /Armenia/u);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
    limpio('Hubo calma.', 'Hoy hubo calma.');
    limpio('El equipo avanzó rápido.', 'Rápido avanzó el equipo.');
  });

  test('5: un cambio de mayúsculas no es un cambio de nombre', () => {
    limpio('Informe anual', 'Informe Anual');
    limpio('Resumen de resultados', 'Resumen De Resultados');
    limpio('Aviso: cerramos hoy.', 'Aviso: Cerramos hoy.');
    limpio('esto: silencio.', 'esto: Silencio.');
    limpio('Hablé con ana pérez.', 'Hablé con Ana Pérez.');
  });

  test('6: la fecha movida de sitio no cambia', () => {
    limpio('Marzo de 2023 fue la fecha.', 'Fue en marzo de 2023.');
    malo('Abril de 2023 fue la fecha.', 'Fue en marzo de 2023.');
  });

  test('7: un sustantivo contable no es una unidad', () => {
    limpio('Se registraron 12 asistentes.', 'Se registraron 12 personas.');
    malo('Se registraron 12 m.', 'Se registraron 12 km.');
    malo('Se registraron 13 asistentes.', 'Se registraron 12 personas.');
  });

  test('8: una abreviatura equivale a su expansión y no es un nombre', () => {
    limpio('Lo vio el doctor Pérez.', 'Lo vio el Dr. Pérez.');
    limpio('Visitó Estados Unidos.', 'Visitó EE. UU.');
    assert.ok(!extraer('Lo vio el Dr. Pérez.').nombres.includes('Dr'));
    assert.ok(!extraer('Visitó EE. UU.').nombres.includes('EE'));
    malo('Lo vio el doctor Gómez.', 'Lo vio el Dr. Pérez.');
  });

  test('9: mismo valor, mismo dato; otro valor o palabras bloquean', () => {
    limpio('Vendió 1200.', 'Vendió 1.200.');
    limpio('Vendió 1 200.', 'Vendió 1.200.');
    limpio('Vendió 1 200.', 'Vendió 1.200.');
    limpio('Vendió 1 200.', 'Vendió 1200.');
    limpio('Vendió 35,50 USD.', 'Vendió 35,5 USD.');
    malo('Vendió 1.300.', 'Vendió 1.200.');
    malo('Vendió mil doscientos.', 'Vendió 1.200.');
  });

  test('10: un guion entre dos cifras es un rango', () => {
    limpio('Abre del 5 a 10.', 'Abre del 5-10.');
    limpio('Fue en 2020 y 2021.', 'Fue en 2020-2021.');
    malo('Abre del 5 a 11.', 'Abre del 5-10.');
  });

  test('11: el menos de U+2212 y el guion son el mismo signo', () => {
    limpio('Hizo -5 °C.', 'Hizo −5 °C.');
    limpio('Hizo −5 °C.', 'Hizo -5 °C.');
    malo('Hizo 5 °C.', 'Hizo −5 °C.');
  });

  test('12: la jerarquía de comillas anidadas no es un cambio', () => {
    limpio('«Dijo “hola” ayer»', '“Dijo «hola» ayer”');
    malo('«Dijo “chao” ayer»', '“Dijo «hola» ayer”');
  });

  test('13: una reescritura vacía contra un original con contenido sale con 1', () => {
    const r = contra('', 'Hubo calma.');
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /fidelidad-de-datos/u);
    assert.match(r.out, /la reescritura está vacía/u);
  });

  test('14: cinco mil cifras repetidas en los dos textos se comparan sin explotar', () => {
    const texto = Array.from({ length: 5000 }, (_, k) => `${(k % 7) + 3} ${k % 2 === 0 ? 'km' : 'barcos'} y 1.200`).join('\n') + '\n';
    const r = spawnSync(process.execPath, [CLI, archivo(texto), '--contra', archivo(texto)], {
      encoding: 'utf8',
      timeout: 60000,
    });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /fidelidad-de-datos/u);
  });

  test('15: el identificador con sufijo es una sola pieza', () => {
    assert.ok(extraer('Cumple NSR-10 y ABC-20.').nombres.includes('NSR-10'));
    malo('Cumple NSR-20 y ABC-10.', 'Cumple NSR-10 y ABC-20.');
    limpio('Cumple NSR-10 y ABC-20.', 'Cumple NSR-10 y ABC-20.');
  });
});

describe('fidelidad-dudosa: lo ambiguo avisa y no bloquea (D2)', () => {
  const dudosa = (rees: string, orig: string) => {
    const r = contra(rees, orig);
    assert.equal(r.code, 0, `${orig} → ${rees}\n${r.out}${r.err}`);
    assert.doesNotMatch(r.out, /error {2}/u);
    assert.doesNotMatch(r.out, /fidelidad-de-datos/u);
    return r;
  };

  test('un nombre que solo abre oración y que la heurística del verbo descartaba se reporta', () => {
    const r = dudosa('Se firmó el acta.', 'Barceló firmó el acta.');
    assert.match(r.out, /warning {2}fidelidad-dudosa/u);
    assert.match(r.out, /«Barceló»/u);
  });

  test('un nombre nuevo solo al abrir la oración también avisa', () => {
    const r = dudosa('Barceló firmó el acta.', 'Se firmó el acta.');
    assert.match(r.out, /warning {2}fidelidad-dudosa/u);
    assert.match(r.out, /«Barceló»/u);
  });

  test('la atribución de una cita que cambia de nombre avisa', () => {
    const r = dudosa('Ana le dijo a Luis: «Sí».', 'A Luis le dijo Ana: «Sí».');
    assert.match(r.out, /warning {2}fidelidad-dudosa/u);
  });

  test('una palabra común que abre la oración y cambia de palabra no bloquea', () => {
    dudosa('Coches circulaban por la avenida.', 'Automóviles circulaban por la avenida.');
  });

  test('el mismo texto, con los mismos nombres al abrir oración, no avisa', () => {
    const t = 'Barceló firmó el acta. Armenia creció este año.';
    const r = contra(t, t);
    assert.equal(r.code, 0);
    assert.match(r.out, /sin hallazgos/u);
  });

  test('un nombre que también aparece a mitad de oración sigue bloqueando', () => {
    const r = contra('Se firmó el acta.', 'Barceló firmó el acta. Lo dijo Barceló.');
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /error {2}fidelidad-de-datos/u);
  });

  test('un nombre dentro de una racha al abrir oración sigue bloqueando', () => {
    const r = contra('Pedro Pérez anunció el plan.', 'Juan Pérez anunció el plan.');
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /error {2}fidelidad-de-datos/u);
  });

  test('una cifra y una cita alterada siguen bloqueando aunque haya avisos', () => {
    const r = contra('Se firmó el acta por 12 USD: «no».', 'Barceló firmó el acta por 10 USD: «sí».');
    assert.equal(r.code, 1, r.out + r.err);
    assert.match(r.out, /fidelidad-dudosa/u);
    assert.match(r.out, /error {2}fidelidad-de-datos/u);
  });
});

describe('canario: relajar la comparación hace fallar un caso', () => {
  /** Los casos que la comparación con ese extractor no detecta como error. */
  const sinDetectar = (extractor: (t: string) => Extraccion): string[] =>
    CASOS.filter(
      (c) => !compararConOriginal(ORIGINAL, c.reescritura, extractor).some((f) => f.rule === 'fidelidad-de-datos'),
    ).map((c) => c.nombre);

  test('la comparación real detecta todos los casos', () => {
    assert.deepEqual(sinDetectar(extraer), []);
  });

  test('sin cifras, fechas ni unidades se cuelan los datos numéricos', () => {
    const relajado = (t: string): Extraccion => ({ ...extraer(t), numeros: [], fechas: [], unidades: [] });
    const cuelan = sinDetectar(relajado);
    for (const caso of ['una cifra cambiada', 'una fecha cambiada', 'una unidad cambiada']) {
      assert.ok(cuelan.includes(caso), `el canario no hizo fallar «${caso}»`);
    }
  });

  test('sin nombres se cuelan los nombres', () => {
    const relajado = (t: string): Extraccion => ({ ...extraer(t), nombres: [] });
    assert.ok(sinDetectar(relajado).includes('un nombre cambiado'));
  });

  test('sin citas se cuela la cita alterada', () => {
    const relajado = (t: string): Extraccion => ({ ...extraer(t), citas: [] });
    assert.ok(sinDetectar(relajado).includes('una cita alterada'));
  });
});
