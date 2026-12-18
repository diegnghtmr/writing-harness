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

/** El texto de la skill y de sus referencias con las líneas ajustadas unidas. */
const plano = (id: string): string => skill(id).replace(/\s+/gu, ' ');

test('S7: confirmar también la edición', () => {
  assert.ok(/confirmar[^.]{0,80}APA[^.]{0,40}edición/iu
    .test(skill('apa-espanol')));
});

test('S7: revisar primero lo que no admite excepción', () => {
  // La regla pasó a ser un puntero: el paso de releer apunta a la sección 2 y
  // la referencia guarda la regla completa, sin calificadores perdidos.
  const pasos = contrato('anti-slop-espanol').split('### Pasos')[1]!.split('### Entrega')[0]!;
  assert.match(pasos, /Releer[^\n]*\(secci[^)]*2[^)]*\)/u);
  const refs = plano('anti-slop-espanol');
  assert.match(refs, /\*\*No admiten excepción\.\*\*[^]*Se borran siempre\./u);
  assert.match(refs, /Lo que no admite excepción no se entrega y no se nombra: se borró\./u);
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
  // El contrato cita la cláusula completa de la referencia, con su excepción.
  const t = contrato('spanish-writing');
  assert.match(t, /Evitar el gerundio de posterioridad\. Matiz: no es un error todo gerundio que llega después\. Se deja el que expresa una acción inmediata, casi simultánea, o una consecuencia directa de la principal/u);
  assert.match(plano('spanish-writing'), /Se deja el que expresa una acción inmediata, casi simultánea, o una consecuencia directa de la principal/u);
});

test('S7: fundir cortas es permitido, no obligatorio', () => {
  const l = contrato('humanizar-espanol').split('\n')
    .find(x => /cortas seguidas/iu.test(x)) ?? '';
  assert.notEqual(l, '', 'falta la decisión de las cortas seguidas');
  assert.ok(/(?<!no )puede fundirlas/iu.test(l) && !/se funden/iu.test(l)
    && !/no puede fundirlas/iu.test(l));
});

test('S7: concreto, la interpelación es opcional', () => {
  assert.ok(/Exposición cerrada[^\n]*(puede desaparecer|es opcional)/iu
    .test(contrato('divulgacion-por-lo-concreto-writing')));
});

test('S7: concreto, el punto y coma se conserva en su empleo', () => {
  const t = contrato('divulgacion-por-lo-concreto-writing');
  assert.ok(/Punto y coma[^\n]*\|\s*Se conserva donde separa miembros con comas internas o une dos oraciones de relación estrecha, y se pasa a punto y seguido donde solo marcaba una pausa/iu
    .test(t));
  assert.doesNotMatch(t, /no usar[^\n]*punto y coma/iu);
});

test('S7: concreto, «de hecho» y «básicamente» con función real', () => {
  // La regla es un puntero a la sección 6.3, que guarda la cláusula completa.
  const t = contrato('divulgacion-por-lo-concreto-writing');
  assert.ok(/«De hecho», «básicamente»[^\n|]*\|\s*Ver \(sección 6\.3\)/iu.test(t));
  const r = plano('divulgacion-por-lo-concreto-writing');
  assert.match(r, /«de hecho» y «básicamente», que la base veda como muletillas: aquí se admiten solo con la función que cumplen en el original/iu);
  assert.doesNotMatch(t + r, /aunque tengan función/iu);
});

test('S7: mecanismo, solo se prohíben interpelaciones de plataforma', () => {
  // La regla es un puntero a las secciones 5.2, 5.3, 5.4 y 7; la referencia la guarda.
  const t = contrato('divulgacion-de-mecanismo-writing');
  assert.match(t, /interpelaciones: ver \(secciones 5\.2, 5\.3, 5\.4 y 7\)/iu);
  assert.doesNotMatch(t, /admitir[^\n]*interpelaciones/iu);
  const r = plano('divulgacion-de-mecanismo-writing');
  assert.match(r, /### 5\.4\. [^\n]*/u);
  assert.match(r, /Interpelaciones de plataforma\./u);
  assert.match(r, /La deixis no se traslada/u);
});

test('S7: para-actuar distingue dato no verificable de estudio y propio', () => {
  const t = contrato('divulgacion-para-actuar-writing');
  assert.ok(/Dato no verificable[^|\n]*\|[^\n]*lo sustituye por una observación propia o lo suprime/iu.test(t));
  assert.ok(/Dato de estudio[^|\n]*\|[^\n]*se nombra la institución o el autor/iu.test(t));
  assert.ok(/Dato propio[^|\n]*\|[^\n]*se marca como tal/iu.test(t));
});

test('S7: redactar quita lo que el pedido tampoco implica', () => {
  // El paso es un puntero a la sección 3; la referencia guarda la regla completa.
  const pasos = contrato('redactar-espanol').split('### Pasos')[1]!.split('### Entrega')[0]!;
  assert.match(pasos, /Releer contra el pedido \(sección 3\)/u);
  assert.match(plano('redactar-espanol'), /Se quita toda afirmación que el usuario no hizo y que su pedido no implica/u);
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
  assert.match(t, /y nunca de otro concepto técnico/iu);
  assert.match(t, /La analogía que se usa se sostiene\./iu);
});
test('S7: método conserva límites y plazos', () => {
  const t = contrato('instruccion-de-metodo-writing');
  // Los límites y plazos son punteros a 4.1, 9.1, 9.3 y 7.1; la referencia los guarda.
  assert.doesNotMatch(t, /sin intensificadores/iu);
  assert.match(t, /intensificadores y enlaces: ver \(secciones 4\.1, 9\.1 y 9\.3\)/iu);
  assert.match(t, /mostrar el procedimiento \(sección 7\.1\)/iu);
  const r = plano('instruccion-de-metodo-writing');
  assert.match(r, /pregunta dirigida al lector queda respondida en lo que sigue inmediatamente/iu);
  assert.match(r, /Al menos una vez por texto\./u);
});
