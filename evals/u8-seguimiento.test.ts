import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../src/check.ts';

const medir = (s: string) => check(s, { pasadas: ['apa'] });

test('U8.2: código, rutas, TeX y marcadores no son negrita', () => {
  for (const s of ['super().__init__()', '__init__.py', '**/foo\ndist/**/foo', 'a^{**}\nb^{**}', '[__]\n[__]', '|__|__|', 'x**2 * y**2']) {
    assert.deepEqual(check(s).filter(f => f.rule === 'markdown-en-entrega'), [], s);
  }
});

test('U8.4: las fechas reales no son apellidos', () => {
  for (const s of ['(en Abril, 2020)', 'En el mes de Abril (2023) nevó.', 'Lo publicaron el 15 de Abril (2020).', 'Durante Mayo, J. López viajó.', 'Se suspendió el Lunes (2020 personas).', 'en Abril', 'en Abril de 2020']) {
    for (const findings of [check(s), medir(s)]) {
      assert.ok(findings.some(f => f.rule === 'mayusculas-de-calendario'), s);
    }
  }
});

test('U8.3: un apellido compuesto no equivale a su prefijo', () => {
  for (const [cita, ref] of [['García Pérez', 'García Pérez López'], ['de la Fuente', 'de la Fuente García'], ['van der Berg', 'van der Berg López']]) {
    const s = `El dato (${cita}, 2017) cambió.\n\nReferencias\n\n${ref}, A. (2017). *Estudio*. Editorial.`;
    assert.equal(medir(s).filter(f => f.rule === 'apa-correspondencia').length, 2, s);
  }
});

const deCalendario = (s: string) => [check(s), medir(s)].map((r) => r.filter((f) => f.rule === 'mayusculas-de-calendario').length);

test('T45 U8.4: una lista de meses o días es una fecha, no una lista de autores', () => {
  for (const [s, n] of [
    ['Marzo y Abril (2020) fueron los meses más lluviosos.', 1],
    ['Se cancelaron las clases de dos meses (Marzo y Abril, 2020).', 1],
    ['El horario semanal (Lunes y Martes, 2024) cambió.', 1],
    ['El primer trimestre (Enero, Febrero y Marzo, 2020) fue seco.', 2],
    ['La lluvia de Enero, Febrero y Marzo (2020) fue escasa.', 3],
    ['El horario semanal (lunes y Martes, 2024) cambió.', 1],
    ['El plazo (enero, febrero y Marzo, 2020) venció.', 1],
    ['Cerró entre marzo y Abril (2020).', 1],
  ] as const) {
    assert.deepEqual(deCalendario(s), [n, n], s);
  }
});

test('T45 U8.4: dentro del paréntesis, un lugar y un mes no son dos autores', () => {
  assert.deepEqual(deCalendario('El encuentro (Bogotá, Abril, 2020) fue breve.'), [1, 1]);
});

test('T45 U8.4: la cita con un apellido de calendario sigue sin marcarse', () => {
  for (const s of [
    'El dato (García Márquez y Abril, 2020) cambió.\n\nReferencias\n\nGarcía Márquez, A., y Abril, B. (2020). Estudio. Editorial.',
    '(Pérez, López y Abril, 2020)',
    '(Pérez, Abril y López, 2020)',
    '(por ejemplo, Abril, 2020)',
    'Pérez y Abril (2020) lo midieron.',
    // Tras una coma de la prosa no se sabe si es autor o mes: no se bloquea.
    'En su estudio sobre Colombia, Abril (2020) midió la pobreza.',
    'Como Pérez, Abril (2020) halló diferencias.',
    'En enero, Domingo (2020) publicó su libro.',
  ]) {
    assert.deepEqual(deCalendario(s), [0, 0], s);
  }
});

test('T45 U8.3: un apellido simple no equivale a uno compuesto', () => {
  const avisos = (cita: string, ...refs: string[]) =>
    medir([`El dato (${cita}, 2020) cambió.`, 'Referencias', ...refs].join('\n\n')).filter((f) => f.rule === 'apa-correspondencia').length;
  const compuesto = 'García Márquez, A. (2020). *Estudio*. Editorial.';
  const simple = 'García, B. (2020). *Libro*. Editorial.';
  assert.equal(avisos('García', compuesto), 2);
  assert.equal(avisos('García', simple, compuesto), 1);
  assert.equal(avisos('García Márquez', simple), 2);
  assert.equal(avisos('García', simple), 0);
  assert.equal(avisos('García Márquez', compuesto), 0);
});

test('T45 U8.3: el apellido con partícula coincide con su propia referencia', () => {
  for (const nombre of ['dos Santos', 'das Neves', 'du Pont', 'della Porta', 'ten Have']) {
    for (const cita of [`Según ${nombre} (2020), la tasa cayó.`, `La tasa cayó (${nombre}, 2020).`]) {
      const s = [cita, 'Referencias', `${nombre}, A. (2020). *Estudio*. Editorial.`].join('\n\n');
      assert.deepEqual(medir(s).filter((f) => f.rule === 'apa-correspondencia'), [], cita);
    }
  }
});

const calendario = (s: string) =>
  [check(s), medir(s)].map((r) => ['mayusculas-de-calendario', 'calendario-dudoso'].map((id) => r.filter((f) => f.rule === id).length));

const esperado = (casos: string[], errores: number, avisos: number) => {
  for (const s of casos) assert.deepEqual(calendario(s), [[errores, avisos], [errores, avisos]], s);
};

test('T46: lo que puede ser apellido o fecha avisa y no bloquea', () => {
  esperado([
    '(Carnaval y Agosto, 2024)',
    'El hotel abrió en dos períodos (Semana Santa y Agosto, 2024).',
    'Las tarifas subieron (Navidad y Enero, 2023).',
    'Hubo dos cierres (Año Nuevo y Abril, 2023).',
    'La tarifa subió en Fiestas Patrias y Agosto (2024).',
    'Se anotan el mes y el año (por ejemplo, Abril, 2020).',
    'Bogotá, Abril (2020) fue lluvioso.',
    'En su estudio sobre Colombia, Abril (2020) midió la pobreza.',
    '(Pérez y Abril, 2019)',
    'Según Abril (2020), el dato es claro.',
    '(Abril, 2020)',
    'El dato ( Abril, 2020) cambió.',
    '(marzo, 2019; Abril, 2020)',
    'Pérez y Abril (2020) lo midieron.',
  ], 0, 1);
});

test('T46: un apellido seguro no recibe ni error ni aviso', () => {
  esperado([
    'Abril et al. (2021) proponen un cambio.',
    'En este punto, Abril et al. (2021) proponen un cambio.',
    'El dato (Abril et al., 2021) cambió.',
    '(Pérez, 2019; Abril et al., 2021)',
    'Según Abril *et al.* (2021), el dato es claro.',
    'Referencias\n\nAbril, B. (2020). *Título*. Editorial.',
    'Referencias\n\nPérez, A., y Abril, B. (2020). *Título*. Editorial.',
    'Abril (2020) fue lluvioso.',
  ], 0, 0);
});

test('T46: la fecha segura sigue siendo error y no avisa', () => {
  esperado([
    '(en Abril, 2020)',
    'Lo publicaron el 15 de Abril (2020).',
    'Marzo y Abril (2020) fueron los meses más lluviosos.',
    'El encuentro (Bogotá, Abril, 2020) fue breve.',
    'El horario semanal (Lunes y Martes, 2024) cambió.',
  ], 1, 0);
});

test('T46: toda palabra que el error salta es apellido seguro o recibe el aviso', () => {
  const palabras = ['Enero', 'Abril', 'Setiembre', 'Lunes', 'Miércoles', 'Domingo', 'Invierno'];
  const dudosas = [
    'Según @ (2020), sube.',
    'Como señalan @ (s. f.), sube.',
    'Pérez y @ (2019) lo midieron.',
    'Bogotá, @ (2020) fue lluvioso.',
    'El dato (@, 2020) cambió.',
    'El dato (véase @, 2020) cambió.',
    'El dato (Pérez y @, 2019, p. 4) cambió.',
    'El dato (Pérez, @ y López, 2019) cambió.',
    'El dato (Carnaval y @, 2024) cambió.',
    'El dato (López, 2018; @, 2020) cambió.',
  ];
  const seguras = [
    'Según @ et al. (2021), sube.',
    'Lo midieron @ et al. (2021).',
    'El dato (@ et al., 2021) cambió.',
    'Referencias\n\n@, B. (2020). Título. Editorial.',
    'Referencias\n\nPérez, A., y @, B. (2020). Título. Editorial.',
  ];
  const fechas = [
    'Se publicó en @ (2020).',
    'El dato (en @, 2020) cambió.',
    'Nevó el 15 de @ (2020).',
    'El dato (Bogotá, @, 2020) cambió.',
  ];
  for (const palabra of palabras) {
    for (const [formas, errores, avisos] of [[dudosas, 0, 1], [seguras, 0, 0], [fechas, 1, 0]] as const) {
      esperado(formas.map((f) => f.replace('@', palabra)), errores, avisos);
    }
  }
});

test('T46: el aviso no cambia el código de salida de la CLI', () => {
  const dir = mkdtempSync(join(tmpdir(), 't46-'));
  try {
    const archivo = join(dir, 'texto.md');
    writeFileSync(archivo, 'El dato es claro (Pérez y Abril, 2019).\n');
    const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
    const r = spawnSync(process.execPath, [cli, archivo], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /calendario-dudoso/u);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('T46: una fecha delante de otro autor con «et al.» avisa', () => {
  esperado([
    'El pasado Lunes García et al. (2020) publicaron sus resultados.',
    'Aquel Invierno Ruiz et al. (2021) recogieron las muestras.',
  ], 0, 1);
});

test('T46: una preposición delante de la lista no la convierte en fecha segura', () => {
  esperado([
    'La tarifa subió en Navidad y Enero (2024).',
    'El dato de Pérez y Abril (2020) cambió.',
    'En Bogotá, Abril (2020) entrevistó a diez familias.',
    'El dato (dos Santos y Abril, 2020) cambió.',
    'El dato ( Pérez y Abril, 2020) cambió.',
  ], 0, 1);
});

test('T46: pegado a «et al.» es un apellido aunque lo preceda una preposición', () => {
  esperado([
    'El estudio de Abril et al. (2021) confirma el dato.',
    'En la revisión de Abril *et al.* (2020) se halló un error.',
  ], 0, 0);
});

test('T46: basta el año detrás para dudar, sin fórmula ni localizador fijos', () => {
  esperado([
    'La autora Abril (2020) identificó tres grupos.',
    'En su estudio, Abril (2020) distingue dos grupos.',
    'La tabla (véase también Pérez y Abril, 2019) muestra el costo.',
    'Según Abril (2022, sección 2), la tasa se duplicó.',
    'La tasa se duplicó (Ríos y Abril, 2022, sección 2).',
    'Los dos picos fueron en esas fechas (el Carnaval y Enero, 2024).',
  ], 0, 1);
});

test('T46: «et al.» basta para el apellido, con localizador o sin año', () => {
  esperado([
    'La revisión de Abril et al. (2022, sección 2) aclara la duda.',
    'Ruiz (2022) analizó la muestra. Luego, Abril et al. repitieron la prueba.',
  ], 0, 0);
});

test('T46: con otro nombre detrás hay duda aunque preceda una preposición', () => {
  esperado(['La obra de Abril Pérez et al. (2020) es clara.', 'El 5 de Mayo García et al. (2023) presentaron el informe.'], 0, 1);
  esperado(['Según el informe de Abril (2020), no cambió.'], 1, 0);
});

test('T46: el paréntesis anidado o largo no cambia la duda', () => {
  const lista = Array.from({ length: 16 }, (_, i) => `González y Herrera, ${2000 + i}; `).join('');
  esperado([
    'Se verificó el dato (copia (a); Ríos y Abril, 2021).',
    'Se verificó el dato (copia (a); Abril, 2021).',
    `El dato (${lista}Ríos y Abril, 2023) cambió.`,
    `El dato (${lista}Abril, 2023) cambió.`,
    'Según Abril (2023; véase también Pérez, 2024), la cifra subió.',
  ], 0, 1);
});

test('T46: una cantidad con decimales no es un año', () => {
  esperado(['El pago del pasado Lunes (1250,50 euros) quedó registrado.', 'El coste (cada Viernes, 1234,56 euros) varía.'], 1, 0);
});

test('T46: el artículo o «al» pegado es fecha; «a» y «por» también presentan a un autor', () => {
  esperado(['La votación se aplazó al Lunes (2024).', 'El festival se celebró un Domingo (2023).', 'Llegó una Primavera (2021) especialmente seca.'], 1, 0);
  esperado(['El modelo propuesto por Abril (2020) es simple.', 'El texto cita a Abril (2020).'], 0, 1);
});

test('T46: tras la preposición, un segundo autor o la cita secundaria dejan la duda', () => {
  esperado(['El informe de Abril y García (2023) se publicó.', 'La cifra (como se citó en Abril, 2022) cambió.', 'La cifra (Pérez, 1990, citado en Abril, 2022) cambió.'], 0, 1);
  esperado(['El 15 de Abril, Pérez (2020) lo anunció.'], 1, 0);
});

test('T46: el año cierra también con punto o al final del texto', () => {
  esperado(['Fuente: Soto y Abril, 2021.', 'Fuente: Soto y Abril, 2021', 'Fuente: Soto y Abril, 2021\n', 'Fuentes: Prado, 2020; Abril, 2021.', 'Según Abril (2020,2021), sube.'], 0, 1);
});

test('T46: ningún número de decimales forma un año', () => {
  esperado(['La tasa del pasado Lunes, 1234,5678 pesos por dólar, se mantuvo.', 'La lectura del pasado Lunes (1234,56789 gramos) cambió.', 'Vinieron cada Lunes, 2020 personas en total.'], 1, 0);
});

test('T46: la cita secundaria es «citado en» y nada más', () => {
  esperado(['El estudio (Citado en Abril, 2020) confirma el dato.'], 0, 1);
  esperado(['El cambio se solicitó en Abril (2024).', 'Fue citado el Lunes (2024).'], 1, 0);
});
