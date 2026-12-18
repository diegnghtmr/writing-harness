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

function soloRefs(id: string): string {
  const dir = 'skills/' + id + '/references';
  return readdirSync(dir).filter(f => f.endsWith('.md')).sort()
    .map(f => readFileSync(dir + '/' + f, 'utf8')).join('\n').replace(/\s+/gu, ' ');
}

/** El texto de la skill y de sus referencias con las líneas ajustadas unidas. */
const plano = (id: string): string => skill(id).replace(/\s+/gu, ' ');

function contrato(id: string): string {
  const md = readFileSync('skills/' + id + '/SKILL.md', 'utf8');
  return md.slice(md.indexOf('## Contrato de uso'));
}

function referencias(id: string): string {
  const t = contrato(id);
  return t.split('### Referencias')[1]!.split('### Mapa')[0]!;
}

function pasos(id: string): string {
  return contrato(id).split('### Pasos')[1]!.split('### Entrega')[0]!;
}

function mapa(id: string): string {
  return contrato(id).split('### Mapa')[1]!.split('### Pasos')[0]!;
}

test('S7: confirmar también la edición', () => {
  assert.match(pasos('apa-espanol'), /Cuándo se carga \(sección 1\)/u);
  assert.match(soloRefs('apa-espanol'), /El perfil es la séptima edición, que es la vigente\. Si el usuario no dice la edición, se aplica esa\./u);
  assert.match(soloRefs('apa-espanol'), /quien tenga su edición o la guía de su institución lo confirma o lo cambia/u);
});

test('S7: revisar primero lo que no admite excepción', () => {
  assert.match(pasos('anti-slop-espanol'), /Qué se vigila y con qué severidad \(sección 2\)/u);
  assert.doesNotMatch(contrato('anti-slop-espanol'), /no admite excepción/iu);
  const refs = soloRefs('anti-slop-espanol');
  assert.match(refs, /\*\*No admiten excepción\.\*\*[^]*Se borran siempre\./u);
  assert.match(refs, /Releer buscando lo que quedó, empezando por lo que no admite excepción\./u);
  assert.match(refs, /Lo que no admite excepción no se entrega y no se nombra: se borró\./u);
});

for (const title of ['Categoría', 'Skill de tono']) {
  test('S7: cabecera de ' + title, () => {
    assert.ok(skill('redactar-espanol').split('\n').some((l, i, a) =>
      l.startsWith('| ' + title + ' |') && a[i + 1]?.startsWith('|---')));
  });
}

test('S7: gerundio de posterioridad conserva su excepción', () => {
  assert.match(pasos('spanish-writing'), /Reglas gramaticales obligatorias \(sección 4\)/u);
  assert.match(pasos('spanish-writing'), /Reglas para evitar anglicismos \(sección 5\)/u);
  assert.match(pasos('spanish-writing'), /Reglas de puntuación \(sección 6\)/u);
  assert.doesNotMatch(contrato('spanish-writing'), /gerundio de posterioridad/iu);
  const refs = soloRefs('spanish-writing');
  assert.match(refs, /Evitar el gerundio de posterioridad\./u);
  assert.match(refs, /Matiz: no es un error todo gerundio que llega después\. Se deja el que expresa una acción inmediata, casi simultánea, o una consecuencia directa de la principal/u);
});

test('S7: fundir cortas es permitido, no obligatorio', () => {
  assert.match(pasos('humanizar-espanol'), /Leer `references\/principios\.md` entera antes de escribir\./u);
  assert.doesNotMatch(contrato('humanizar-espanol'), /cortas seguidas|puede fundirlas/iu);
  const refs = soloRefs('humanizar-espanol');
  assert.match(refs, /si el texto viene de «comunicacion-formal-impersonal-writing» y trae cadenas de oraciones cortas, esta pasada puede fundirlas/iu);
  assert.doesNotMatch(refs, /no puede fundirlas/iu);
});

test('S7: concreto, la interpelación es opcional', () => {
  assert.match(mapa('divulgacion-por-lo-concreto-writing'), /\| voz-y-ritmo\.md \| 6 \| Voz y registro \|/u);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing'), /exposición cerrada|interpelación/iu);
  assert.match(soloRefs('divulgacion-por-lo-concreto-writing'), /exposición cerrada[^\n.]*(puede desaparecer|es opcional)/iu);
});

test('S7: concreto, el punto y coma se conserva en su empleo', () => {
  assert.match(mapa('divulgacion-por-lo-concreto-writing'), /\| recursos\.md \| 12 \| Lo que el original hace y aquí no se copia \|/u);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing'), /punto y coma/iu);
  const refs = soloRefs('divulgacion-por-lo-concreto-writing');
  assert.match(refs, /Se conserva donde separa miembros con comas internas o une dos oraciones de relación estrecha, y se pasa a punto y seguido donde solo marcaba una pausa/iu);
  assert.doesNotMatch(refs, /no usar[^.]{0,30}punto y coma/iu);
});

test('S7: concreto, «de hecho» y «básicamente» con función real', () => {
  assert.match(mapa('divulgacion-por-lo-concreto-writing'), /\| voz-y-ritmo\.md \| 6 \| Voz y registro \|/u);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing'), /de hecho|básicamente/iu);
  const r = soloRefs('divulgacion-por-lo-concreto-writing');
  assert.match(r, /«de hecho» y «básicamente», que la base veda como muletillas: aquí se admiten solo con la función que cumplen en el original/iu);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing') + r, /aunque tengan función/iu);
});

test('S7: mecanismo, solo se prohíben interpelaciones de plataforma', () => {
  assert.match(mapa('divulgacion-de-mecanismo-writing'), /\| voz-y-estructura\.md \| 5 \| Voz y registro \|/u);
  assert.doesNotMatch(contrato('divulgacion-de-mecanismo-writing'), /interpelaciones|deixis/iu);
  const r = soloRefs('divulgacion-de-mecanismo-writing');
  assert.match(r, /### 5\.4\. /u);
  assert.match(r, /Interpelaciones de plataforma\./u);
  assert.match(r, /La deixis no se traslada/u);
});

test('S7: para-actuar distingue dato no verificable de estudio y propio', () => {
  assert.match(mapa('divulgacion-para-actuar-writing'), /\| estructura\.md \| 8 \| Manejo de datos y de citas \|/u);
  assert.doesNotMatch(contrato('divulgacion-para-actuar-writing'), /dato no verificable|dato de estudio|dato propio/iu);
  const r = soloRefs('divulgacion-para-actuar-writing');
  assert.match(r, /no puede verificar[^.]{0,120}(observación propia|suprime)/iu);
  assert.match(r, /estudio[^.]{0,120}institución o (?:el )?autor/iu);
  assert.match(r, /operación del propio autor[^.]{0,120}marca como tal/iu);
});

test('S7: redactar quita lo que el pedido tampoco implica', () => {
  assert.match(pasos('redactar-espanol'), /La entrega \(sección 3\)/u);
  assert.doesNotMatch(contrato('redactar-espanol'), /no implica/iu);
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
  assert.match(mapa('divulgacion-para-actuar-writing'), /\| estructura\.md \| 8 \| Manejo de datos y de citas \|/u);
  assert.doesNotMatch(contrato('divulgacion-para-actuar-writing'), /misma oración/iu);
  assert.match(soloRefs('divulgacion-para-actuar-writing'), /estudio[^.]{0,120}institución o (?:el )?autor[^.]{0,80}misma oración/iu);
});

test('S7: solo la pausa decorativa se cambia por punto', () => {
  assert.match(mapa('divulgacion-por-lo-concreto-writing'), /\| recursos\.md \| 12 \| Lo que el original hace y aquí no se copia \|/u);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing'), /punto y coma/iu);
  const r = soloRefs('divulgacion-por-lo-concreto-writing');
  assert.match(r, /Se conserva donde separa miembros con comas internas o une dos oraciones de relación estrecha, y se pasa a punto y seguido donde solo marcaba una pausa/iu);
  assert.doesNotMatch(r, /si no punto/iu);
});

test('S7: actualidad distingue el público del lector solo', () => {
  assert.match(mapa('divulgacion-de-actualidad-writing'), /\| rasgos\.md \| 5 \| Voz y persona \|/u);
  assert.doesNotMatch(contrato('divulgacion-de-actualidad-writing'), /ustedes|usted/iu);
  const r = soloRefs('divulgacion-de-actualidad-writing');
  assert.doesNotMatch(r, /siempre en «ustedes»/iu);
  assert.match(r, /lector solo[^.]{0,120}«usted»/iu);
});

test('S7: fundamento no toma analogías de otra técnica', () => {
  assert.match(mapa('divulgacion-de-fundamentos-writing'), /\| rasgos\.md \| 7 \| Ejemplo y analogía: la proporción medida \|/u);
  assert.doesNotMatch(contrato('divulgacion-de-fundamentos-writing'), /concepto técnico|ninguna de las diez|se sostiene/iu);
  const r = soloRefs('divulgacion-de-fundamentos-writing');
  assert.match(r, /Ninguna de las diez sale de otro concepto técnico\./u);
  assert.match(r, /Una sola se sostiene y se retoma más adelante/u);
});

test('S7: método conserva límites y plazos', () => {
  assert.match(pasos('instruccion-de-metodo-writing'), /El par mal dicho y bien dicho \(sección 7\.1\)/u);
  assert.doesNotMatch(contrato('instruccion-de-metodo-writing'), /sin intensificadores|al menos una vez/iu);
  const r = soloRefs('instruccion-de-metodo-writing');
  assert.match(r, /pregunta dirigida al lector queda respondida en lo que sigue inmediatamente/iu);
  assert.match(r, /Al menos una vez por texto\./u);
});

// Sondas S7 de L139 adaptadas a S9 (regla completa en references/, puntero sin texto normativo en SKILL.md).

test('S9/L139: APA conserva la excepción de comunicación personal', () => {
  assert.match(pasos('apa-espanol'), /Citas en el texto \(sección 3\)/u);
  assert.match(pasos('apa-espanol'), /Citas textuales \(sección 4\)/u);
  assert.doesNotMatch(contrato('apa-espanol'), /comunicación personal|salvo las comunicaciones/iu);
  const r = soloRefs('apa-espanol');
  assert.match(r, /Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se cita en el texto\. La correspondencia es uno a uno, salvo las comunicaciones personales\./u);
  assert.match(r, /¿Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se cita en el texto, salvo las comunicaciones personales\?/u);
});

test('S9/L139: instruccion-de-metodo conserva la anulación cuando el usuario nombra el tono', () => {
  assert.match(mapa('instruccion-de-metodo-writing'), /\| rasgos\.md \| 1 \| Rol y alcance \|/u);
  assert.doesNotMatch(contrato('instruccion-de-metodo-writing'), /precondición no se cumple|pidió este tono por su nombre/iu);
  const r = soloRefs('instruccion-de-metodo-writing');
  assert.match(r, /Si el usuario pidió este tono por su nombre, esta forma se aplica igual y la línea que anuncia el tono dice que la precondición no se cumple/u);
});

test('S9/L139: anti-slop conserva el orden de relectura (primero lo que no admite excepción)', () => {
  assert.match(pasos('anti-slop-espanol'), /Qué se vigila y con qué severidad \(sección 2\)/u);
  assert.doesNotMatch(contrato('anti-slop-espanol'), /empezando por lo que no admite excepción/iu);
  const r = soloRefs('anti-slop-espanol');
  assert.match(r, /Releer buscando lo que quedó, empezando por lo que no admite excepción\./u);
});

test('S9/L139: mecanismo conserva las cuatro aperturas (la demostración es solo una)', () => {
  assert.match(pasos('divulgacion-de-mecanismo-writing'), /Estructura del texto \(sección 6\)|Apertura \(sección 6\.1\)/u);
  assert.doesNotMatch(contrato('divulgacion-de-mecanismo-writing'), /demostración|acertijo|hecho reciente/iu);
  const r = soloRefs('divulgacion-de-mecanismo-writing');
  assert.match(r, /Cuatro aperturas medidas sobre los 20 archivos, de la más frecuente a la menos frecuente\./u);
  assert.match(r, /El hecho reciente situado en el tiempo, 6 casos\./u);
  assert.match(r, /La demostración, 5 casos\./u);
  assert.match(r, /La escena con el lector dentro, 3 casos\./u);
  assert.match(r, /El acertijo, 1 caso\./u);
  assert.match(r, /¿La apertura arranca con un hecho reciente situado en el tiempo, una demostración, una escena con el lector dentro o un acertijo, antes de definir nada\?/u);
});

test('S9/L139: concreto conserva «casi nunca» en la renuncia declarada al cierre', () => {
  assert.match(pasos('divulgacion-por-lo-concreto-writing'), /Digresión marcada \(sección 5\.4\)/u);
  assert.match(pasos('divulgacion-por-lo-concreto-writing'), /Cierre: se anuncia lo que viene o se remata corto \(sección 5\.5\)/u);
  assert.doesNotMatch(contrato('divulgacion-por-lo-concreto-writing'), /casi nunca|renuncia declarada/iu);
  const r = soloRefs('divulgacion-por-lo-concreto-writing');
  assert.match(r, /renuncia declarada al cierre[^]*casi nunca\./u);
});

test('T22/L144: las seis abreviaturas conflictivas movidas desde contratos viejos ya no contradicen su referencia', () => {
  assert.doesNotMatch(soloRefs('anti-slop-espanol'), /El texto trae una fórmula del catálogo una sola vez: se avisa y se decide por el contexto: a veces es la palabra exacta\./u);
  assert.doesNotMatch(soloRefs('comunicacion-formal-civica-writing'), /Título: casi siempre pregunta directa que nombra la cifra o el responsable; una sola palabra en mayúsculas/u);
  assert.doesNotMatch(soloRefs('divulgacion-de-mecanismo-writing'), /Desarrollar en el orden por defecto: resultado, pregunta, caso mínimo, mecanismo real y consecuencia\./u);
  assert.doesNotMatch(soloRefs('humanizar-espanol'), /Esta skill sin ellos es un resumen/u);
  assert.match(soloRefs('humanizar-espanol'), /Esta skill sin el catálogo de «anti-slop-espanol» \(`references\/patrones-de-ia\.md`\) ni `references\/que-preservar\.md` es un resumen/u);
  const flujoHum = readFileSync('skills/humanizar-espanol/references/flujo-y-verificacion.md', 'utf8');
  assert.ok(
    flujoHum.indexOf('Tercero, audítalo') < flujoHum.indexOf('Auditar el borrador con cinco comprobaciones'),
    'las cinco comprobaciones deben ir en el paso de auditoría, no antes del borrador',
  );
  assert.doesNotMatch(soloRefs('redactar-espanol'), /Leer entera la skill del tono y escribir con los hechos dados\./u);
});

test('S9: ningún SKILL.md contiene «Reglas duras» ni «Decisiones»', () => {
  const skills = readdirSync('skills').sort();
  const conViejo = skills.filter(id => /Reglas duras|Decisiones/u.test(contrato(id)));
  assert.deepEqual(conViejo, []);
});

test('S7: APA declara aparte cada detalle provisional aplicado', () => {
  assert.match(
    soloRefs('apa-espanol'),
    /aparte,\s*cada detalle provisional que se aplicó y cada aviso que quedó con su motivo\./iu,
  );
});
