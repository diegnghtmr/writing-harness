// Entrega en chat (S10, T25).
//
// En un chat, el texto producido sale separado de la conversación: en un
// bloque cercado ```text ... ``` por defecto o, si el chat no admite bloques,
// entre las líneas fijas «INICIO DEL TEXTO» y «FIN DEL TEXTO», siempre un solo
// texto delimitado. Las reglas de la base, el tono, el anti-slop y APA rigen
// únicamente el texto delimitado; fuera de él la conversación es libre (tú y
// markdown admitidos), pero conserva las declaraciones obligatorias. Si el
// usuario pidió un archivo o documento, el texto va ahí tal cual y el chat
// solo indica dónde quedó junto con las declaraciones.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { TONE_IDS } from '../src/rules.ts';
import { SKILLS_DIR } from '../src/skills.ts';

const plano = (s: string): string => s.replace(/\s+/gu, ' ').trim();

function leerRef(skill: string, file: string): string {
  return readFileSync(join(SKILLS_DIR, skill, 'references', file), 'utf8');
}

function seccion(md: string, cabecera: RegExp): string {
  const lineas = md.replace(/\r\n/gu, '\n').split('\n');
  const idx = lineas.findIndex((l) => cabecera.test(l));
  assert.ok(idx !== -1, `no se encontró la sección ${cabecera}`);
  const nivel = /^(#+)\s/u.exec(lineas[idx]!)?.[1]?.length ?? 2;
  const finRel = lineas.slice(idx + 1).findIndex((l) => {
    const m = /^(#+)\s/u.exec(l);
    return m !== null && m[1]!.length <= nivel;
  });
  const fin = finRel === -1 ? lineas.length : idx + 1 + finRel;
  return lineas.slice(idx, fin).join('\n');
}

function formatoDeEntregaDe(skill: string): { file: string; texto: string } {
  const refDir = join(SKILLS_DIR, skill, 'references');
  for (const f of readdirSync(refDir).filter((n) => n.endsWith('.md')).sort()) {
    const md = readFileSync(join(refDir, f), 'utf8');
    if (/^##\s+\d+\.\s+Formato de entrega\s*$/mu.test(md)) {
      return { file: `references/${f}`, texto: seccion(md, /^##\s+\d+\.\s+Formato de entrega\s*$/u) };
    }
  }
  assert.fail(`${skill} no tiene sección «Formato de entrega» en references/`);
}

describe('S10: entrega en chat separada de la conversación', () => {
  const entregaBase = leerRef('spanish-writing', 'entrega-y-citas.md');
  const sec12 = seccion(entregaBase, /^##\s+12\.\s+Formato de entrega\s*$/u);
  const sec12_2 = seccion(entregaBase, /^###\s+12\.2\.\s+Formato de respuesta al reescribir\s*$/u);
  const sec12_3 = seccion(entregaBase, /^###\s+12\.3\.\s+Formato de respuesta al redactar\s*$/u);
  const sec12Plano = plano(sec12);
  const sec12_2Plano = plano(sec12_2);
  const sec12_3Plano = plano(sec12_3);

  test('spanish-writing §12 fija la delimitación en chat: bloque ```text, respaldo INICIO/FIN y un solo texto', () => {
    assert.match(sec12, /```text/u, '§12 debe indicar el bloque cercado ```text');
    assert.match(sec12Plano, /si el chat no admite bloques|si no admite bloques/iu, '§12 debe indicar la condición de respaldo');
    assert.match(sec12Plano, /INICIO DEL TEXTO/u, '§12 debe nombrar la línea fija «INICIO DEL TEXTO»');
    assert.match(sec12Plano, /FIN DEL TEXTO/u, '§12 debe nombrar la línea fija «FIN DEL TEXTO»');
    assert.match(sec12Plano, /un solo texto delimitado/iu, '§12 debe exigir exactamente un solo texto delimitado');
  });

  test('spanish-writing §12 acota las reglas al texto delimitado y deja libre la conversación con declaraciones', () => {
    assert.match(
      sec12Plano,
      /(base|reglas).*?(rigen|gobiernan).*?(únicamente|solo).*?texto delimitado/iu,
      '§12 debe declarar que las reglas rigen únicamente el texto delimitado',
    );
    assert.match(sec12Plano, /conversaci[oó]n.*?(libre|fuera)/iu, '§12 debe declarar libre la conversación fuera del texto');
    assert.match(sec12Plano, /t[uú]/iu, '§12 debe permitir el trato de tú fuera del texto delimitado');
    assert.match(sec12Plano, /markdown/iu, '§12 debe permitir markdown fuera del texto delimitado');
    assert.match(sec12Plano, /tono se us[oó]|tono.*por qu[eé]/iu, '§12 debe exigir declarar el tono y el motivo');
    assert.match(sec12Plano, /advertencias/iu, '§12 debe exigir declarar las advertencias que quedan');
    assert.match(sec12Plano, /omit|permiso/iu, '§12 debe exigir declarar las reglas omitidas con permiso');
    assert.match(sec12Plano, /APA|provisional/iu, '§12 debe exigir declarar los detalles provisionales de APA');
    assert.match(sec12Plano, /no se midi[oó]|no hubo verificador/iu, '§12 debe exigir declarar cuando el texto no se midió');
  });

  test('spanish-writing §12.2 aplica «sin preámbulos» solo al texto delimitado, no a todo el mensaje', () => {
    assert.doesNotMatch(
      sec12_2Plano,
      /El texto reescrito es la respuesta completa/iu,
      '§12.2 no debe decir que el texto reescrito es la respuesta completa',
    );
    assert.doesNotMatch(
      sec12_2Plano,
      /Entregar únicamente el texto reescrito\./iu,
      '§12.2 no debe ordenar entregar únicamente el texto reescrito sin acotar al texto delimitado',
    );
    assert.match(
      sec12_2Plano,
      /(texto delimitado|dentro del bloque|dentro de las marcas)/iu,
      '§12.2 debe acotar «sin preámbulos» al texto delimitado',
    );
    assert.match(
      sec12_2Plano,
      /sin pre[aá]mbulos/iu,
      '§12.2 conserva la prohibición de preámbulos dentro del texto delimitado',
    );
    assert.match(
      sec12_3Plano,
      /(texto delimitado|secci[oó]n 12)/iu,
      '§12.3 debe remitir al texto delimitado en chat',
    );
  });

  test('redactar-espanol modo-y-entrega.md §3.5 mantiene la bifurcación chat delimitado vs archivo + puntero', () => {
    const modoEntrega = leerRef('redactar-espanol', 'modo-y-entrega.md');
    const sec3 = seccion(modoEntrega, /^##\s+3\.\s+La entrega\s*$/u);
    const paso5Match = /^5\.\s+([\s\S]*?)(?=^6\.\s+)/mu.exec(sec3);
    assert.ok(paso5Match, 'no se encontró el paso 5 en §3');
    const paso5 = plano(paso5Match[1]!);

    assert.match(paso5, /```text/u, '§3.5 debe indicar el bloque cercado ```text en chat');
    assert.match(paso5, /INICIO DEL TEXTO.*FIN DEL TEXTO/u, '§3.5 debe incluir el respaldo INICIO/FIN');
    assert.match(paso5, /un solo texto delimitado|texto delimitado/iu, '§3.5 debe hablar del texto delimitado');
    assert.match(paso5, /archivo|documento/iu, '§3.5 debe mantener la rama de archivo/documento');
    assert.match(paso5, /sin repetirlo/iu, '§3.5 no debe repetir el texto en el chat cuando va a un archivo');
    assert.match(paso5, /secci[oó]n 12/iu, '§3.5 debe remitir a la sección 12 de la base');
    assert.doesNotMatch(paso5, /en prosa llana y con el formato de entrega de la base/iu, '§3.5 no debe pedir prosa llana sin delimitar en chat');
  });

  test('ningún tono, humanizar ni anti-slop §5 contradice la entrega delimitada en chat', () => {
    const revisadas = [
      ...TONE_IDS.map((id) => `${id}-writing`),
      'humanizar-espanol',
      'anti-slop-espanol',
    ];
    for (const skill of revisadas) {
      const { file, texto } = formatoDeEntregaDe(skill);
      const t = plano(texto);
      assert.doesNotMatch(
        t,
        /por s[ií] solo,\s*es la respuesta/iu,
        `${skill} (${file}) no debe decir que el texto por sí solo es la respuesta`,
      );
      assert.doesNotMatch(
        t,
        /es la respuesta completa/iu,
        `${skill} (${file}) no debe decir que el texto es la respuesta completa`,
      );
      assert.doesNotMatch(
        t,
        /entrega únicamente la versión final humanizada,\s*sin preámbulos/iu,
        `${skill} (${file}) debe acotar «únicamente la versión final» al texto delimitado`,
      );
      if (skill !== 'anti-slop-espanol') {
        assert.match(
          t,
          /(texto delimitado|secci[oó]n 12)/iu,
          `${skill} (${file}) debe remitir a la sección 12 de la base o acotar la entrega al texto delimitado`,
        );
      } else {
        assert.match(
          t,
          /(texto delimitado|secci[oó]n 12)/iu,
          `anti-slop-espanol (${file}) debe acotar §5 al texto delimitado o remitir a la sección 12 de la base`,
        );
      }
    }
  });

  test('anti-slop guia.md §2 acota la prohibición de frases de asistente al texto delimitado', () => {
    const guia = leerRef('anti-slop-espanol', 'guia.md');
    const sec2 = plano(seccion(guia, /^##\s+2\.\s+Qu[eé] se vigila y con qu[eé] severidad\s*$/u));
    assert.match(
      sec2,
      /\*\*No admiten excepci[oó]n\.\*\*.*?(texto delimitado|dentro del bloque|fuera del texto delimitado)/iu,
      'guia.md §2 debe acotar las frases de asistente al texto delimitado',
    );
    assert.match(
      sec2,
      /conversaci[oó]n.*?(fuera|permit|libre)/iu,
      'guia.md §2 debe distinguir la conversación fuera del texto delimitado',
    );
  });

  test('apa-espanol perfil.md acota la entrega y las declaraciones provisionales al exterior del texto delimitado', () => {
    const perfil = plano(leerRef('apa-espanol', 'perfil.md'));
    assert.match(
      perfil,
      /\*\*Entrega\.\*\*.*?(texto delimitado|secci[oó]n 12)/iu,
      'apa-espanol perfil.md debe remitir a la sección 12 o al texto delimitado',
    );
  });

  test('humanizar-espanol §9 conserva «después del texto» fuera del texto delimitado para el detalle de los cambios', () => {
    const sec9 = plano(formatoDeEntregaDe('humanizar-espanol').texto);
    assert.match(
      sec9,
      /borrador,\s*los tells detectados y el resumen de cambios.*?fuera del texto delimitado.*?despu[eé]s del texto/iu,
      'humanizar-espanol §9 debe ubicar borrador, tells y resumen fuera del texto delimitado y después del texto',
    );
    assert.match(
      sec9,
      /conversaci[oó]n libre/iu,
      'humanizar-espanol §9 debe mantener el detalle en la conversación libre',
    );
  });

  test('redactar-espanol modo-y-entrega.md §3.7 exige cada contradicción «en una línea aparte» fuera del texto delimitado', () => {
    const modoEntrega = leerRef('redactar-espanol', 'modo-y-entrega.md');
    const sec3 = seccion(modoEntrega, /^##\s+3\.\s+La entrega\s*$/u);
    const paso7Match = /(?:^|\n)7\.\s+([\s\S]*?)(?=\n\n|$)/u.exec(sec3);
    assert.ok(paso7Match, 'no se encontró el paso 7 en §3');
    const paso7 = plano(paso7Match[1]!);
    assert.match(
      paso7,
      /en una l[ií]nea aparte,\s*fuera del texto delimitado,\s*cada contradicci[oó]n.*?dos versiones que se conservaron/iu,
      '§3.7 debe declarar cada contradicción en una línea aparte, fuera del texto delimitado, conservando las dos versiones',
    );
  });

  test('los 11 tonos restaurados y critica-de-epoca mandan fuera del texto delimitado las explicaciones pedidas al reescribir', () => {
    const tonos = [
      'argumentacion-con-adversario',
      'argumentacion-contra-doctrina',
      'comunicacion-formal-civica',
      'comunicacion-formal-impersonal',
      'critica-de-epoca',
      'critica-de-personaje',
      'divulgacion-de-actualidad',
      'divulgacion-de-fundamentos',
      'divulgacion-de-mecanismo',
      'divulgacion-para-actuar',
      'divulgacion-por-lo-concreto',
      'instruccion-de-metodo',
    ];
    for (const id of tonos) {
      const { file, texto } = formatoDeEntregaDe(`${id}-writing`);
      assert.match(
        plano(texto),
        /Al reescribir[^.]*?cualquier explicaci[oó]n que (?:pida|solicite) el usuario va fuera del texto delimitado,\s*en la conversaci[oó]n libre\./iu,
        `${id}-writing (${file}) debe aclarar al reescribir que cualquier explicación pedida por el usuario va fuera del texto delimitado, en la conversación libre`,
      );
    }
  });
});
