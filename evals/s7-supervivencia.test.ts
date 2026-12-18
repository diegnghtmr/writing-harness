import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

function skill(id: string): string {
  const dir = 'skills/' + id;
  const refs = readdirSync(dir).includes('references')
    ? readdirSync(dir + '/references').map(f => 'references/' + f)
    : [];
  return ['SKILL.md', ...refs]
    .map(f => readFileSync(dir + '/' + f, 'utf8')).join('\n');
}

test('S7: confirmar también la edición', () => {
  assert.ok(/confirmar[^.]{0,80}APA[^.]{0,40}edición/iu
    .test(skill('apa-espanol')));
});

test('S7: revisar primero lo que no admite excepción', () => {
  assert.ok(/releer[^.]{0,75}(primero|empezando)[^.]{0,45}excepción/iu
    .test(skill('anti-slop-espanol')));
});

for (const title of ['Categoría', 'Skill de tono']) {
  test('S7: cabecera de ' + title, () => {
    assert.ok(skill('redactar-espanol').split('\n').some((l, i, a) =>
      l.startsWith('| ' + title + ' |') && a[i + 1]?.startsWith('|---')));
  });
}

function contrato(id: string): string {
  return readFileSync('skills/' + id + '/SKILL.md', 'utf8');
}

function referencias(id: string): string {
  const t = contrato(id);
  return t.slice(t.indexOf('### Referencias'));
}

test('S7: gerundio de posterioridad conserva su excepción', () => {
  assert.ok(/gerundio de posterioridad[^.;(]{0,80}salvo[^.;(]{0,80}(inmediata|consecuencia)/iu
    .test(contrato('spanish-writing')));
});

test('S7: fundir cortas es permitido, no obligatorio', () => {
  const l = contrato('humanizar-espanol').split('\n')
    .find(x => /cortas seguidas/u.test(x)) ?? '';
  assert.ok(/pueden fundirse/iu.test(l) && !/se funden/iu.test(l));
});

test('S7: concreto, la interpelación es opcional', () => {
  assert.ok(/Exposición cerrada[^\n]*(puede desaparecer|es opcional)/iu
    .test(contrato('divulgacion-por-lo-concreto-writing')));
});

test('S7: concreto, el punto y coma se conserva en su empleo', () => {
  assert.ok(/punto y coma[^\n]*miembros[^\n]*oraciones/iu
    .test(contrato('divulgacion-por-lo-concreto-writing')));
});

test('S7: concreto, «de hecho» y «básicamente» con función real', () => {
  assert.ok(/«De hecho», «básicamente»[^\n]*función/iu
    .test(contrato('divulgacion-por-lo-concreto-writing')));
});

test('S7: mecanismo, solo se prohíben interpelaciones de plataforma', () => {
  assert.ok(/interpelaciones de plataforma/iu
    .test(contrato('divulgacion-de-mecanismo-writing')));
});

test('S7: para-actuar distingue dato no verificable de estudio y propio', () => {
  const t = contrato('divulgacion-para-actuar-writing');
  assert.ok(/no verificable[^|\n]*\|[^\n]*sustituir[^\n]*suprimir/iu.test(t));
  assert.ok(/estudio[^|\n]*propio[^|\n]*\|[^\n]*nombrar[^\n]*marcar/iu.test(t));
});

test('S7: redactar quita lo que el pedido tampoco implica', () => {
  assert.ok(/quitar[^.]{0,60}no afirmó[^.]{0,40}implica/iu
    .test(contrato('redactar-espanol')));
});

test('S7: las referencias obligatorias se leen antes de escribir', () => {
  for (const id of ['critica-de-epoca', 'divulgacion-por-lo-concreto',
    'comunicacion-formal-civica', 'argumentacion-con-adversario',
    'investigacion-con-evidencia']) {
    const r = referencias(id + '-writing');
    assert.ok(/antes de (escribir|redactar)/u.test(r), id);
    assert.ok(!/antes de entregar/u.test(r), id);
  }
  assert.ok(/modo-y-entrega\.md`: léela entera antes de redactar o corregir/u
    .test(contrato('redactar-espanol')));
});
