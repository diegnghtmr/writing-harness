import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const leer = (p: string) => readFileSync(p, 'utf8');
const tono = (id: string) => leer('skills/' + id + '-writing/SKILL.md');
const refs = (id: string) =>
  readdirSync('skills/' + id + '-writing/references')
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(f => leer('skills/' + id + '-writing/references/' + f))
    .join('\n')
    .replace(/\s+/gu, ' ');

test('S7: el cierre no excluye la reflexión abierta', () => {
  const pasos = tono('divulgacion-por-lo-concreto').split('### Pasos')[1]!.split('### Entrega')[0]!;
  assert.match(pasos, /5\.5/u);
  assert.doesNotMatch(pasos, /remate|entrega siguiente/iu);
  const r = refs('divulgacion-por-lo-concreto');
  assert.match(r, /renuncia declarada al cierre[^]*casi nunca\./u);
});

test('S7: no negar la atribución ni invertir la condición de pausa', () => {
  assert.doesNotMatch(tono('divulgacion-para-actuar'), /no nombrar la institución/iu);
  assert.doesNotMatch(tono('divulgacion-por-lo-concreto'), /solo si no marca pausa/iu);
  assert.doesNotMatch(tono('divulgacion-de-fundamentos'), /también de otro concepto técnico/iu);
  assert.doesNotMatch(tono('instruccion-de-metodo'), /no mostrar al menos una vez/iu);
  assert.doesNotMatch(refs('divulgacion-para-actuar'), /no nombrar la institución/iu);
  assert.doesNotMatch(refs('divulgacion-por-lo-concreto'), /solo si no marca pausa/iu);
  assert.doesNotMatch(refs('divulgacion-de-fundamentos'), /también de otro concepto técnico/iu);
  assert.doesNotMatch(refs('instruccion-de-metodo'), /no mostrar al menos una vez/iu);
  assert.match(refs('divulgacion-para-actuar'), /institución o (?:el )?autor/iu);
  assert.match(refs('divulgacion-por-lo-concreto'), /solo marcaba una pausa/iu);
  assert.match(refs('divulgacion-de-fundamentos'), /Ninguna de las diez sale de otro concepto técnico/iu);
  assert.match(refs('instruccion-de-metodo'), /Al menos una vez por texto\./u);
});
