// S8 (T19): la guía AGENTS.md no puede contradecir a docs/ ni al diseño real.
// Cada prueba afirma la instrucción corregida, no la presencia de una palabra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const guia = readFileSync('AGENTS.md', 'utf8');
const plano = guia.replace(/\s+/gu, ' ');
const lee = (ruta: string) => readFileSync(ruta, 'utf8').replace(/\s+/gu, ' ');

test('S8: la lista de tono se busca en las referencias', () => {
  const guia = readFileSync('AGENTS.md', 'utf8');
  assert.doesNotMatch(guia, /final del `SKILL\.md` del tono/u);
  assert.match(guia, /lista de\s+verificación[^.]{0,160}references\//iu);
});

test('S8: se leen las referencias obligatorias de la skill antes de escribir', () => {
  assert.match(plano, /referencias obligatorias[^.]{0,200}antes de escribir/iu);
});

test('S8: la lista de la base y la del tono se aplican al final, y al corregir no hay tono', () => {
  assert.match(plano, /lista de verificación de la base[^.]{0,120}la del tono/iu);
  assert.match(plano, /al corregir[^.]{0,80}no hay tono/iu);
});

test('S8: PowerShell distingue la redirección UTF-16 (salida 2) de la tubería', () => {
  assert.match(plano, /Su `>` escribe UTF-16, que se rechaza\./u);
  assert.match(
    plano,
    /Su tubería es peor: cambia cada acento por `\?` antes de que el verificador reciba el texto, y un `\?` es UTF-8 válido, así que ese daño no se detecta\./u,
  );
  assert.match(plano, /UTF-16, que se rechaza\. Esa entrada sale con 2\./u);
});

test('S8: APA se activa también con el nombre de sus normas', () => {
  assert.match(plano, /con esa palabra o con el nombre de sus normas/u);
});

test('S8: --permitir conserva sus condiciones, verbatim de docs/usar.md', () => {
  const frase =
    'El bloqueo es el valor por defecto: primero se corrige el texto, y solo se usa como último recurso si es realmente necesario y el usuario permitió de forma explícita omitir esa prohibición de casa, declarando siempre en la entrega qué regla se omitió y por qué. Las faltas objetivas no se omiten nunca.';
  assert.ok(lee('docs/usar.md').includes(frase), 'la frase de referencia cambió en docs/usar.md');
  assert.ok(plano.includes(frase), 'AGENTS.md no lleva las condiciones de --permitir completas');
});

test('S8: el paso de enrutar termina también cuando no se enruta', () => {
  assert.match(plano, /Salida: sabes el tono[^.]{0,200}(por su nombre|pidieron)[^.]{0,200}corriges/iu);
});

test('S8: el paso de entregar tiene una condición de entrega cumplida', () => {
  assert.match(plano, /Salida: [^.]{0,160}entregado[^.]{0,260}(sin errores|paso 5)/iu);
});

test('S8: no quedan referencias obsoletas en los documentos', () => {
  const usar = lee('docs/usar.md');
  assert.doesNotMatch(usar, /una lista de verificación numerada al final\./u);
  assert.match(usar, /lista de verificación numerada[^.]{0,80}references\//u);
  assert.doesNotMatch(lee('docs/verificar.md'), /en las listas del `SKILL\.md`/u);
  const contrib = readFileSync('CONTRIBUTING.md', 'utf8').replace(/\s+/gu, ' ');
  assert.doesNotMatch(contrib, /cifras del README y de AGENTS\.md\./u);
  assert.doesNotMatch(contrib, /recuentos de `correspondencia`, del README y de `AGENTS\.md`/u);
  assert.doesNotMatch(contrib, /y en `AGENTS\.md`, con lo que no ve/u);
  assert.doesNotMatch(contrib, /Recuentos en `README\.md` y `AGENTS\.md`/u);
  assert.doesNotMatch(readFileSync('evals/codificacion.test.ts', 'utf8'), /AGENTS\.md, en «4\. Verificar»/u);
  assert.doesNotMatch(readFileSync('evals/documentacion.test.ts', 'utf8'), /parte I/iu);
});

test('S8: el permiso no remite a una prohibición ajena', () => {
  const guia = readFileSync('AGENTS.md', 'utf8');
  assert.doesNotMatch(guia, /`--permitir` rige la última prohibición/u);
  assert.match(guia, /`--permitir` rige la viñeta sobre `--permitir`/u);
});

test('S8: ningún documento ubica las listas de verificación en el SKILL.md', () => {
  for (const p of ['docs/usar.md', 'docs/verificar.md', 'README.md']) {
    const t = readFileSync(p, 'utf8');
    assert.doesNotMatch(t, /listas del SKILL\.md|lista de verificación del final de cada\s+skill/u, p);
  }
});

test('S9/T22: CONTRIBUTING.md describe el contrato S9 y la tabla de entrada en references/', () => {
  const contrib = lee('CONTRIBUTING.md');
  assert.doesNotMatch(contrib, /### Reglas duras|### Decisiones|Activación, Reglas duras, Decisiones/u);
  assert.match(contrib, /### Activación[^]*### Referencias[^]*### Mapa[^]*### Pasos[^]*### Entrega/u);
  assert.doesNotMatch(contrib, /`skills\/redactar-espanol\/SKILL\.md`: la fila de la tabla/u);
  assert.match(contrib, /`skills\/redactar-espanol\/references\/enrutamiento\.md`/u);
});

test('S9/T22: AGENTS.md paso 1 carga modo-y-entrega.md antes de decidir el modo', () => {
  assert.match(plano, /1\. \*\*Carga la skill de entrada\.\*\*[^]*redactar-espanol\/references\/modo-y-entrega\.md[^]*Salida: sabes el modo/u);
});

test('S9/T22: docs/usar.md indica leer entera cada referencia que lista cada capa', () => {
  const usar = lee('docs/usar.md');
  assert.match(usar, /Se leen además siempre, enteras y antes de escribir, cada capa y todas las referencias que lista/u);
});

test('S9/T23: CONTRIBUTING.md separa SKILL.md de references/ y marca references/ como obligatorio', () => {
  const contribRaw = readFileSync('CONTRIBUTING.md', 'utf8');
  const contrib = lee('CONTRIBUTING.md');
  const seccion1 = /### 1\. La skill([\s\S]*?)Siete cosas que un gate/u.exec(contrib)?.[1] ?? '';
  assert.ok(seccion1.length > 0, 'no se encontró la sección 1 de CONTRIBUTING.md');
  assert.doesNotMatch(
    seccion1,
    /`evals\/contrato-textual\.test\.ts`; la sección 1 con qué decide ese tono/u,
  );
  assert.match(
    seccion1,
    /En `references\/\*\.md` viven las secciones numeradas/u,
  );
  assert.doesNotMatch(contribRaw, /references\/\s+#\s+opcional:/u);
  assert.match(contribRaw, /references\/\s+#\s+obligatorio:/u);
});
