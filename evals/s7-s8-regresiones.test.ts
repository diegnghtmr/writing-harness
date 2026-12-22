import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leer = (p: string) => readFileSync(p, 'utf8');
const tono = (id: string) => leer('skills/' + id + '-writing/SKILL.md');
test('S7: el cierre no excluye la reflexión abierta', () => {
  const t = tono('divulgacion-por-lo-concreto').split('### Pasos')[1].split('### Entrega')[0];
  assert.match(t, /5\.5/u);
  const cierre = t.split('\n').find(l => l.includes('5.5'))!;
  if (/remate|entrega siguiente/iu.test(cierre)) assert.match(cierre, /abiert|renunci/iu);
});
test('S7: no negar la atribución ni invertir la condición de pausa', () => {
  assert.doesNotMatch(tono('divulgacion-para-actuar'), /no nombrar la institución/iu);
  assert.doesNotMatch(tono('divulgacion-por-lo-concreto'), /solo si no marca pausa/iu);
  assert.doesNotMatch(tono('divulgacion-de-fundamentos'), /también de otro concepto técnico/iu);
  assert.doesNotMatch(tono('instruccion-de-metodo'), /no mostrar al menos una vez/iu);
});
