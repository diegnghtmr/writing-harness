// El puente entre el nombre vigente de una skill y la clave con la que se midió.
//
// `src/corpus.ts` y `src/mediciones.ts` guardan cada medición bajo el nombre de
// carpeta que la skill tenía el día que se midió. Los dos son el registro de una
// medición que ya no se puede rehacer, y su huella cubre el archivo entero: una
// edición a mano los rompe. Renombrar una skill no los toca.
//
// Lo que cambia es este puente. Cada gate que cruza un nombre vivo
// (`skillNames()`, `Tone.skill`) con una clave del manifiesto pasa por acá, y
// así el renombre se escribe en un solo sitio.
//
// Vive en un módulo llano, como `retiradas.ts` y `registro.ts`, porque lo leen
// varios gates y un `*.test.ts` importado vuelve a correr sus `describe`.
//
// Las claves son los nombres funcionales del rediseño (propuesta de
// arquitectura, §2.2). `camus` no aparece: no tiene corpus. Las retiradas
// tampoco: no se renombran. `evals/historico.test.ts` comprueba que de cada par
// viva exactamente uno, así que el puente sirve igual antes, durante y después
// del renombre.

/** Nombre vigente de la skill → clave con la que el manifiesto la registró. */
export const CLAVE_HISTORICA: Readonly<Record<string, string>> = {
  'divulgacion-por-lo-concreto-writing': 'fonda-writing',
  'divulgacion-de-mecanismo-writing': 'dotcsv-writing',
  'divulgacion-de-fundamentos-writing': 'bettatech-writing',
  'divulgacion-para-actuar-writing': 'freddy-writing',
  'divulgacion-de-actualidad-writing': 'fonseca-writing',
  'argumentacion-con-adversario-writing': 'solitario-writing',
  'argumentacion-contra-doctrina-writing': 'catedra-writing',
  'critica-de-personaje-writing': 'atenas-writing',
  'critica-de-epoca-writing': 'han-writing',
  'instruccion-de-metodo-writing': 'adria-sola-writing',
  'comunicacion-formal-civica-writing': 'schiavenato-writing',
  'investigacion-con-evidencia-writing': 'triangulacion-writing',
};

const SKILL_DE_CLAVE: ReadonlyMap<string, string> = new Map(
  Object.entries(CLAVE_HISTORICA).map(([skill, clave]) => [clave, skill]),
);

/**
 * La clave del manifiesto para una skill viva. Fuera del puente es la
 * identidad, que es lo que vale para toda skill que no se renombró y también
 * para las de nombre histórico mientras el renombre no llega.
 */
export function claveDeCorpus(skill: string): string {
  return CLAVE_HISTORICA[skill] ?? skill;
}

/**
 * La skill que hoy lee la prosa de una clave del manifiesto. Es la inversa de
 * `claveDeCorpus`, con una condición: devuelve el nombre nuevo, así que solo
 * resuelve a una carpeta existente después del renombre. Antes, quien lee prosa
 * por clave histórica usa `carpetaDeClave`.
 */
export function skillDeCorpus(clave: string): string {
  return SKILL_DE_CLAVE.get(clave) ?? clave;
}

/**
 * La carpeta viva que corresponde a una clave del manifiesto, la que exista de
 * las dos: el nombre nuevo o el histórico. El test del puente garantiza que
 * nunca existen las dos a la vez.
 */
export function carpetaDeClave(clave: string, vivas: ReadonlySet<string>): string {
  const nuevo = skillDeCorpus(clave);
  return vivas.has(nuevo) ? nuevo : clave;
}
