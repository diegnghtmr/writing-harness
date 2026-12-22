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
