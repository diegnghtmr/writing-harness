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
  assert.ok(/(?<!no )pueden fundirse/iu.test(l) && !/se funden/iu.test(l)
    && !/no pueden fundirse/iu.test(l));
});

test('S7: concreto, la interpelación es opcional', () => {
  assert.ok(/Exposición cerrada[^\n]*(puede desaparecer|es opcional)/iu
    .test(contrato('divulgacion-por-lo-concreto-writing')));
});

test('S7: concreto, el punto y coma se conserva en su empleo', () => {
  const t = contrato('divulgacion-por-lo-concreto-writing');
  assert.ok(/punto y coma[^\n]*\|\s*Conservarlo[^\n]*miembros[^\n]*oraciones/iu
    .test(t));
  assert.doesNotMatch(t, /no usar[^\n]*punto y coma/iu);
});

test('S7: concreto, «de hecho» y «básicamente» con función real', () => {
  const t = contrato('divulgacion-por-lo-concreto-writing');
  assert.ok(/«De hecho», «básicamente»[^\n|]*\|\s*Solo con función real/iu
    .test(t));
  assert.doesNotMatch(t, /aunque tengan función/iu);
});

test('S7: mecanismo, solo se prohíben interpelaciones de plataforma', () => {
  const t = contrato('divulgacion-de-mecanismo-writing');
  assert.ok(/\bsin [^\n]*ni interpelaciones de plataforma/iu.test(t));
  assert.doesNotMatch(t, /admitir[^\n]*interpelaciones/iu);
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
    const lineas = r.split('\n').filter(l => /`references\//u.test(l)
      && !/fuentes\.md/u.test(l));
    assert.ok(lineas.length > 0, id);
    for (const l of lineas) {
      assert.ok(/antes de (escribir|redactar)/u.test(l), id + ': ' + l);
      assert.ok(!/antes de entregar/u.test(l), id + ': ' + l);
    }
  }
  assert.ok(/modo-y-entrega\.md`: léela entera antes de redactar o corregir/u
    .test(contrato('redactar-espanol')));
});

test('S7: atribución del estudio en la misma oración', () => {
  const t = contrato('divulgacion-para-actuar-writing');
  assert.match(t, /estudio[^\n]*institución o (?:el )?autor[^\n]*misma oración/iu);
});
test('S7: solo la pausa decorativa se cambia por punto', () => {
  const t = contrato('divulgacion-por-lo-concreto-writing');
  assert.match(t, /punto y coma[^\n]*solo[^\n]*pausa/iu);
  assert.doesNotMatch(t, /si no punto/iu);
});
test('S7: actualidad distingue el público del lector solo', () => {
  const t = contrato('divulgacion-de-actualidad-writing');
  assert.doesNotMatch(t, /siempre en «ustedes»/iu);
  assert.match(t, /lector solo[^\n]*«usted»/iu);
});
test('S7: fundamento no toma analogías de otra técnica', () => {
  const t = contrato('divulgacion-de-fundamentos-writing');
  assert.match(t, /analogía[^\n]*(?:no técnica|nunca de otro concepto técnico)/iu);
  assert.match(t, /analogía[^\n]*(?:sostener|sostiene|sostenida)/iu);
});
test('S7: método conserva límites y plazos', () => {
  const t = contrato('instruccion-de-metodo-writing');
  assert.doesNotMatch(t, /sin intensificadores/iu);
  assert.match(t, /pregunta[^\n]*(?:inmediat|párrafo siguiente)/iu);
  assert.match(t, /mostrar al menos una vez/iu);
});
