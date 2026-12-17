// La política de severidad como dato, y la función que la comprueba.
//
// Vive en un módulo llano porque dos sitios la leen: el test que la hace
// cumplir sobre las reglas reales y el canario que la rompe a propósito sobre
// copias. Escrita en los dos, se habrían desincronizado.
//
// La política (D1, D2 y L19 de la propuesta de rediseño):
//
//   - Solo es `error` una falta objetiva: un carácter invisible, un artefacto de
//     chatbot, una falta normativa o una pérdida de datos.
//   - La frecuencia de un rasgo de estilo es `warning` provisional hasta tener
//     P5 y P95 sobre un corpus humano por género. Una sola aparición no prueba
//     nada.
//   - Las prohibiciones de casa que el usuario decidió mantener bloqueantes están
//     declaradas en `CASA`, cada una con su motivo: la raya (L19) y cuatro más
//     (L44). Una prohibición de casa nueva no se agrega sin discutirla.
//   - Los errores de APA solo corren con el perfil `apa` (D14) y son faltas
//     normativas que el programa afirma con certeza. Lo que depende del texto de
//     El Manual Moderno, que no se verificó, o de una decisión de quien escribe,
//     es `warning` provisional.

import type { ReglaComparativa } from '../src/fidelidad.ts';
import type { Rule } from '../src/rules.ts';

export type Motivo = 'invisible' | 'artefacto' | 'normativa' | 'datos' | 'casa' | 'agregado';

/** Reglas que bloquean porque su falta es objetiva, y por qué. */
export const ERRORES_DECLARADOS: Record<string, Motivo> = {
  'sin-portadores-invisibles': 'invisible',
  'artefactos-de-chatbot': 'artefacto',
  'avisos-de-corte': 'artefacto',
  // Sus patrones («excelente pregunta», «es un punto magnífico») son el catálogo
  // 24 a 26 de «Comunicación y relleno»: texto de respuesta de chatbot, no un
  // gusto de registro. C5 lo deja en error si es artefacto.
  'tono-servil': 'artefacto',
  'artefacto-de-canal': 'artefacto',
  'punto-y-coma-mayuscula': 'normativa',
  'punto-y-coma-espaciado': 'normativa',
  'signos-de-apertura': 'normativa',
  'puntuacion-dentro-de-comillas': 'normativa',
  // U4 (C23, C24): faltas de la Ortografía que el patrón decide por la forma.
  'puntos-suspensivos': 'normativa',
  'puntos-suspensivos-espaciados': 'normativa',
  'etc-con-puntos-suspensivos': 'normativa',
  'dos-puntos-tras-preposicion': 'normativa',
  'comillas-de-primer-nivel': 'normativa',
  'haber-impersonal': 'normativa',
  'mayusculas-de-calendario': 'normativa',
  'dequeismo-y-queismo': 'normativa',
  // Las prohibiciones de casa declaradas a la política: `no-raya` por L19 y las
  // otras cuatro por L44. Cada una con su motivo en `CASA`.
  'no-raya': 'casa',
  'markdown-en-entrega': 'casa',
  'emojis-y-hashtags': 'casa',
  'espanol-peninsular': 'casa',
  'tratamiento-de-usted': 'casa',
  // C11, decisión del usuario en L19: «el racimo bloquea a las 3 señales». Lo que
  // bloquea es la coincidencia de señales que sueltas son `warning`, no una de
  // ellas. Sus umbrales son provisionales y la regla lo declara.
  'racimo-de-senales': 'agregado',
  // U8: errores del perfil APA. Una abreviatura mal escrita, una cita de cuarenta
  // palabras en línea, un DOI sin su forma, un límite de autores: el programa los
  // afirma sin depender del texto de El Manual Moderno. Solo corren con APA.
  'apa-et-al-escritura': 'normativa',
  'apa-citas-numero-de-autores': 'normativa',
  'apa-cita-larga-en-linea': 'normativa',
  'apa-bloque-punto-final': 'normativa',
  'apa-doi-formato': 'normativa',
  'apa-autores-en-referencia': 'normativa',
};

/**
 * Las prohibiciones de casa que bloquean, y por qué. Una regla de esta lista es
 * una decisión del usuario y no una norma de la RAE ni una prueba de que un texto
 * sea de IA: se puede discutir y se puede levantar, pero solo con una decisión
 * escrita. `no-raya` es la primera (L19) y las otras cuatro son de L44.
 *
 * `numeros-en-espanol` y `mayusculas-de-titulo` no están: el usuario decidió que
 * no bloquean ni corren, porque el contexto del pedido decide el formato.
 */
export const CASA: Record<string, string> = {
  'no-raya': 'decisión del usuario L19',
  'markdown-en-entrega': 'decisión del usuario L44',
  'emojis-y-hashtags': 'decisión del usuario L44',
  'espanol-peninsular': 'decisión del usuario L44',
  'tratamiento-de-usted': 'decisión del usuario L44',
};

/**
 * Errores que hoy bloquean sin pertenecer a ninguna fila de C1 a C10, con la
 * unidad que los resuelve. La lista solo puede encoger: un id que ya no es
 * `error` la hace fallar, y un error nuevo que no está en ninguna lista también.
 */
export const ERRORES_PENDIENTES: Record<string, string> = {
  // Techos de tono que la prosa de cada tono declara con su propio número.
  'oracion-maxima': 'sin fila C (tono)',
  'parrafo-maximo': 'sin fila C (tono)',
  coloquialismos: 'sin fila C (tono)',
  'fonseca-cuatro-largas': 'sin fila C (tono)',
  'dotcsv-largas-seguidas': 'sin fila C (tono)',
  'han-oracion-maxima': 'sin fila C (tono)',
  'han-staccato': 'sin fila C (tono)',
  'han-cantidad-sin-cifra': 'sin fila C (tono)',
  'schiavenato-relleno-oral': 'sin fila C (tono)',
};

/** Las reglas de estilo que C1 a C10 y C26 dejan en `warning` provisional. */
export const PROVISIONALES: Record<string, string> = {
  'inflacion-de-significancia': 'C2',
  'atribuciones-vagas': 'C2',
  'secciones-de-molde': 'C2',
  'frases-de-relleno': 'C2',
  'relleno-especulativo': 'C2',
  senalizacion: 'C2',
  'notoriedad-y-cobertura': 'C2',
  'exceso-de-atenuacion': 'C2',
  'conclusiones-positivas': 'C2',
  'gerundios-apilados': 'C3',
  staccato: 'C4',
  'humanizar-varia-longitud': 'C4',
  'apertura-de-etiqueta': 'C4',
  'aperturas-retoricas': 'C4',
  'andamiaje-vacio': 'C6',
  'aperturas-de-molde': 'C7',
  'vocabulario-de-ia': 'C8',
  'paralelismos-negativos': 'C9',
  'pasiva-mecanica': 'C10',
  'punto-y-coma-abusado': 'C26',
  // U5: frecuencias de documento. Dos puntos y dispersión solo cuentan.
  'dos-puntos-frecuentes': 'C27',
  'densidad-de-conectores': 'C28',
  'parrafos-que-abren-con-conector': 'C28',
  'dispersion-de-oracion': 'C29',
  // U4: el diccionario o la variedad pueden recoger el giro, o el verbo y la
  // mayúscula pueden ser una pausa o un nombre propio que ninguna lista ve.
  'calcos-del-ingles': 'C22',
  'dos-puntos-tras-verbo': 'C23',
  'mayuscula-tras-dos-puntos': 'C23',
  // U3: se regulan por posición, por registro y entre párrafos, no por palabra.
  'cierres-anunciados': 'C12',
  'consecutivos-cultos-por-registro': 'C14',
  'conectores-de-molde-seguidos': 'C15',
  // U8: avisos del perfil APA. Dependen del texto de El Manual Moderno o de una
  // decisión de quien escribe, y por eso no bloquean.
  'apa-et-al-tipografia': 'R62',
  'apa-conector-de-autores': 'R62',
  'apa-sin-fecha': 'R62',
  'apa-cita-sin-coma': 'R59',
  'apa-correspondencia': 'R61',
  'apa-desambiguacion': 'R59',
  'apa-sigla-corporativa': 'R60',
  'apa-localizador-ausente': 'R64',
  'apa-bloque-de-cita': 'R63',
  'apa-separador-decimal': 'R75',
  'apa-cursiva-en-prosa': 'L49',
  // Ya eran warning y no tenían marca. Sus listas salen del catálogo y no de un
  // corpus humano, así que C1 las deja igual de provisionales.
  'lenguaje-promocional': 'C1',
  'evitacion-de-copula': 'C1',
  'abstraccion-comodin': 'C1',
  'tropos-de-autoridad': 'C1',
  'humanizar-uniformidad-larga': 'C1',
};

/** Lo que una colección de reglas incumple de la política. Vacío es cumplirla. */
export function violaciones(rules: readonly Rule[]): string[] {
  const out: string[] = [];
  const porId = new Map(rules.map((r) => [r.id, r]));

  for (const r of rules) {
    if (r.severity === 'error' && !(r.id in ERRORES_DECLARADOS) && !(r.id in ERRORES_PENDIENTES)) {
      out.push(`${r.id}: es error y no declara un motivo objetivo ni una unidad pendiente`);
    }
  }
  for (const [id, motivo] of Object.entries(ERRORES_DECLARADOS)) {
    const r = porId.get(id);
    if (r === undefined) out.push(`${id}: está declarada como error y la regla no existe`);
    else if (r.severity !== 'error') out.push(`${id}: es una falta de tipo ${motivo} y dejó de bloquear`);
    if (motivo === 'casa' && !(id in CASA)) out.push(`${id}: es de casa y no declara la decisión del usuario que la sostiene`);
    if (motivo === 'agregado' && r?.kind !== 'signal-cluster') {
      out.push(`${id}: solo un racimo de señales bloquea por agregado`);
    }
  }
  for (const id of Object.keys(CASA)) {
    if (ERRORES_DECLARADOS[id] !== 'casa') out.push(`${id}: está en CASA y no está declarada como de casa`);
  }
  for (const id of Object.keys(ERRORES_PENDIENTES)) {
    const r = porId.get(id);
    if (r === undefined || r.severity !== 'error') {
      out.push(`${id}: ya no es error, así que sale de la lista de pendientes`);
    }
  }
  for (const [id, fila] of Object.entries(PROVISIONALES)) {
    const r = porId.get(id);
    if (r === undefined) out.push(`${id}: la fila ${fila} nombra una regla que no existe`);
    else if (r.severity !== 'warning') out.push(`${id}: la fila ${fila} la quiere en warning y es ${r.severity}`);
    else if (r.calibracion !== 'provisional') out.push(`${id}: la fila ${fila} la quiere provisional y no lo declara`);
  }

  // El racimo es la única regla que bloquea por coincidencia, y sus señales son
  // exactamente las filas C2 a C9: ni una menos ni una de más.
  const filasDelRacimo = new Set(['C2', 'C3', 'C4', 'C6', 'C7', 'C8', 'C9']);
  const esperadas = Object.entries(PROVISIONALES)
    .filter(([, fila]) => filasDelRacimo.has(fila))
    .map(([id]) => id);
  for (const r of rules) {
    if (r.kind !== 'signal-cluster') continue;
    if (r.calibracion !== 'provisional') {
      out.push(`${r.id}: el racimo declara umbrales sin calibrar y no se marca provisional`);
    }
    for (const id of esperadas) {
      if (!r.senales.includes(id)) out.push(`${r.id}: no cuenta ${id}, que es una señal de C2 a C9`);
    }
    for (const id of r.senales) {
      if (!esperadas.includes(id)) out.push(`${r.id}: cuenta ${id}, que no es una señal de C2 a C9`);
    }
  }
  return out;
}

/**
 * Las reglas que comparan una reescritura contra su original (`--contra`).
 *
 * No son de `allRules()`: una regla de texto mira un texto y estas miran dos, así
 * que no declaran un ítem de checklist ni pasan por `assertRules`. Pero la
 * política de severidad las alcanza igual, y sin esta lista `fidelidad-de-datos`
 * sería un `error` fuera de todo registro.
 */
export const ERRORES_COMPARATIVOS: Record<string, Motivo> = {
  // C30: cambiar, perder o inventar una cifra, una fecha, una unidad, un nombre
  // propio a mitad de oración o el contenido de una cita es una pérdida de datos, y la política (D2) la cuenta
  // entre las cuatro faltas objetivas.
  'fidelidad-de-datos': 'datos',
};

/**
 * D12 conserva el número de párrafos y la propuesta no le asigna severidad
 * (C25 es «sin cambio»), así que entra como aviso provisional hasta que una
 * decisión diga otra cosa. Un párrafo fundido puede ser un arreglo legítimo.
 */
export const PROVISIONALES_COMPARATIVAS: Record<string, string> = {
  'parrafos-conservados': 'D12',
  // D2: lo que depende de una heurística ambigua (un nombre que solo abre
  // oración, la atribución de una cita) avisa; solo lo objetivo bloquea.
  'fidelidad-dudosa': 'D2',
};

/** Lo que una colección de reglas comparativas incumple de la política. */
export function violacionesComparativas(reglas: readonly ReglaComparativa[]): string[] {
  const out: string[] = [];
  const porId = new Map(reglas.map((r) => [r.id, r]));
  for (const r of reglas) {
    if (r.severity === 'error' && !(r.id in ERRORES_COMPARATIVOS)) {
      out.push(`${r.id}: es error y no declara un motivo objetivo`);
    }
  }
  for (const [id, motivo] of Object.entries(ERRORES_COMPARATIVOS)) {
    const r = porId.get(id);
    if (r === undefined) out.push(`${id}: está declarada como error y la regla no existe`);
    else if (r.severity !== 'error') out.push(`${id}: es una falta de tipo ${motivo} y dejó de bloquear`);
  }
  for (const [id, decision] of Object.entries(PROVISIONALES_COMPARATIVAS)) {
    const r = porId.get(id);
    if (r === undefined) out.push(`${id}: ${decision} nombra una regla que no existe`);
    else if (r.severity !== 'warning') out.push(`${id}: ${decision} la quiere en warning y es ${r.severity}`);
    else if (r.calibracion !== 'provisional') out.push(`${id}: ${decision} la quiere provisional y no lo declara`);
  }
  return out;
}
