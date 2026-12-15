// Las dos reglas de error del anti-slop que bloqueaban español corriente (D2).
//
// La capa corre en cada pedido, así que solo puede ser `error` lo objetivo.
// Cada caso se mide sin pasada y con `humanizar`, y se compara el conjunto
// exacto de reglas que bloquean: `[regla]` si el caso bloquea y `[]` si no.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { check } from '../src/check.ts';

const PASADAS: ReadonlyArray<readonly string[]> = [[], ['humanizar']];

const errores = (texto: string, pasadas: readonly string[]): string[] => [
  ...new Set(check(texto, { pasadas: [...pasadas] }).filter((f) => f.severity === 'error').map((f) => f.rule)),
];

function bloquea(regla: string, texto: string): void {
  for (const pasadas of PASADAS) {
    assert.deepEqual(errores(texto, pasadas), [regla], `${texto} [${pasadas.join(',') || 'sin pasada'}]`);
  }
}

function noBloquea(texto: string): void {
  for (const pasadas of PASADAS) {
    assert.deepEqual(errores(texto, pasadas), [], `${texto} [${pasadas.join(',') || 'sin pasada'}]`);
  }
}

describe('avisos-de-corte: solo el aviso de corte de un modelo bloquea', () => {
  test('los avisos reales bloquean', () => {
    for (const t of [
      'Hasta mi última actualización, el puente seguía en obras.',
      'Mi última actualización es anterior a esa fecha, así que no puedo confirmarlo.',
      'Según mis datos de entrenamiento, la ley no ha cambiado.',
      'Mi fecha de corte de conocimiento impide responder eso.',
      'Según la información disponible hasta marzo, el puente seguía abierto.',
      'Según la información disponible en mi última actualización, no puedo consultar resultados en tiempo real.',
    ]) {
      bloquea('avisos-de-corte', t);
    }
  });

  test('«mi fecha de corte» suelta es español corriente', () => {
    noBloquea('El banco cambió mi fecha de corte al día quince de cada mes.');
  });

  test('una fuente identificada no es un aviso de corte', () => {
    noBloquea('Según la información disponible en el registro civil, la boda fue en mayo.');
  });
});

describe('relleno-especulativo: avisa, no bloquea', () => {
  const frases = [
    'Aunque los detalles son escasos, la obra fue larga.',
    'El autor mantiene un perfil bajo.',
    'Ella prefiere mantener su vida privada.',
    'Probablemente creció en el norte.',
    'Se cree que el puente es del siglo XIX.',
  ];

  test('cada frase es una advertencia y ningún error', () => {
    for (const t of frases) {
      for (const pasadas of PASADAS) {
        const f = check(t, { pasadas: [...pasadas] });
        const propios = f.filter((x) => x.rule === 'relleno-especulativo');
        assert.ok(propios.length >= 1, `${t} no dispara relleno-especulativo`);
        assert.deepEqual([...new Set(propios.map((x) => x.severity))], ['warning'], t);
        assert.deepEqual(errores(t, pasadas), [], t);
        assert.equal(f.filter((x) => x.rule === 'avisos-de-corte').length, 0, t);
      }
    }
  });
});

describe('tono-servil: el elogio que abre la respuesta bloquea, el sintagma no', () => {
  test('un complemento que sigue al sintagma no es adulación', () => {
    noBloquea('Es un punto magnífico para observar las aves al amanecer.');
    noBloquea('Es una gran pregunta para el examen de historia.');
  });

  test('el elogio con cierre sí bloquea', () => {
    for (const t of [
      '¡Esa es una excelente pregunta! Con gusto le explico cómo funciona.',
      'Esta es una gran pregunta. Vamos por partes.',
      '¡Excelente pregunta! Los factores son tres.',
      'Es una gran pregunta. Vamos por partes.',
      '¡Qué gran pregunta! Hay dos causas.',
      'Excelente pregunta, el dato importa.',
    ]) {
      bloquea('tono-servil', t);
    }
  });

  test('lo que ya pasaba sigue pasando', () => {
    noBloquea('La gran pregunta sigue sin respuesta.');
    noBloquea('El guía señaló un punto magnífico para ver las aves del estuario.');
  });
});
