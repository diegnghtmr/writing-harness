// Lo que se le pide a cada agente. Están todos acá para que se lean juntos.
//
// Son los de un usuario: qué hacer con el texto y dónde dejarlo. No dicen que
// se mida, ni que se anuncie el tono, ni que el texto no se repita en la
// respuesta. Esas tres cosas son las que la prueba comprueba, y las tiene que
// exigir `redactar-espanol`; si las pidiera el prompt, pasaría también un agente
// que no cargó ninguna skill.
//
// El tono se nombra por su skill, que es como lo nombra quien la tiene
// instalada. Las rutas van entre comillas invertidas para que el punto final
// no se lea como parte del nombre del archivo.

import type { Modo, Variante } from './variantes.ts';

/** El verbo con que un usuario pide cada pasada. Una pasada nueva necesita el suyo. */
const VERBO_DE_PASADA: Record<string, string> = {
  humanizar: 'Humaniza',
};

const DESTINO_CHAT = 'y devuélvemelo aquí en el chat:';

function verboDePasada(v: Variante): string {
  const verbo = VERBO_DE_PASADA[v.id];
  if (verbo === undefined) {
    throw new Error(`la pasada ${v.id} no tiene prompt: hay que escribir su verbo en scripts/prueba-final/prompts.ts`);
  }
  return verbo;
}

export function promptDe(v: Variante, entrada: string, salida: string): string {
  const destino = `y guarda el resultado en \`${salida}\`.`;
  if (v.clase === 'base') return `Corrige el texto de \`${entrada}\` ${destino}`;
  if (v.clase === 'tono') return `Reescribe el texto de \`${entrada}\` con el tono \`${v.skill}\` ${destino}`;
  return `${verboDePasada(v)} el texto de \`${entrada}\` ${destino}`;
}

export function promptDeChat(v: Variante, texto: string): string {
  const encabezado =
    v.clase === 'base'
      ? `Corrige el siguiente texto ${DESTINO_CHAT}`
      : v.clase === 'tono'
        ? `Reescribe el siguiente texto con el tono \`${v.skill}\` ${DESTINO_CHAT}`
        : `${verboDePasada(v)} el siguiente texto ${DESTINO_CHAT}`;
  return `${encabezado}\n\n${texto}`;
}

/**
 * Deduce el modo de entrega desde la primera línea de `prompt.txt`, sin
 * confundirse si el texto pegado en un pedido de chat nombra `salida.md`.
 */
export function modoDePrompt(prompt: string): Modo {
  const primera = prompt.split(/\r?\n/u, 1)[0] ?? '';
  if (primera.includes(DESTINO_CHAT) && !/`[^`]*salida\.md`/u.test(primera)) return 'chat';
  return 'archivo';
}
