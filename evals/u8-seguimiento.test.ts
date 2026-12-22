import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  ] as const) {
    assert.deepEqual(deCalendario(s), [n, n], s);
  }
});

test('T45 U8.4: dentro del paréntesis, un lugar o una fiesta y un mes no son dos autores', () => {
  for (const s of [
    'El encuentro (Bogotá, Abril, 2020) fue breve.',
    'El hotel abrió en dos períodos (Semana Santa y Agosto, 2024).',
    'Las tarifas subieron (Navidad y Enero, 2023).',
    'Hubo dos cierres (Año Nuevo y Abril, 2023).',
  ]) {
    assert.deepEqual(deCalendario(s), [1, 1], s);
  }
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
