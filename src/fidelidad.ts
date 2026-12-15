// La fidelidad de una reescritura contra su original (`--contra <original>`).
//
// Humanizar reescribe un texto de arriba abajo, y esa es la operación donde una
// cifra se corrompe sin que nadie lo vea. Las demás reglas miran un texto; esta
// mira dos. Extrae del original lo que no admite paráfrasis (cifras, fechas,
// cantidades con su unidad, nombres propios y citas) y exige que la reescritura
// lo traiga idéntico y no traiga nada de esos tipos que el original no tenga.
//
// Es extracción por patrones sobre el texto, en CPU: sin embeddings, sin modelo
// y sin GPU. Eso fija su límite y lo dice en cada categoría: un patrón no
// entiende lo que lee. Cada decisión del patrón que puede dar un falso
// positivo o uno negativo está comentada donde se toma, porque esa es la
// información que no se recupera leyendo el código.
//
// Lo que NO hace: no cuenta apariciones (un dato que estaba dos veces y ahora
// está una no se señala; el que cambia de valor sí), no juzga si el cambio
// «mejora» el texto y no ve un dato escrito con otras palabras. «1.200» y
// «mil doscientos» son dos formas y se señalan: la skill pide conservar la
// forma, y una conversión de formato es una decisión del autor, no del
// reescritor.

import type { Finding } from './check.ts';
import type { Calibracion, Severity } from './rules.ts';
import { enNfc, lineAt, positionAt, splitParagraphs } from './text.ts';

/**
 * Una regla que compara dos textos.
 *
 * No es una `Rule` de `rules.ts`: aquellas miran un texto y reclaman un ítem de
 * checklist; esta necesita el original y vive de la opción `--contra`. Su
 * severidad la vigila `evals/severidad.ts` igual que la de las demás.
 */
export type ReglaComparativa = {
  id: string;
  severity: Severity;
  calibracion?: Calibracion;
  /** Sección de la skill que enuncia lo que la regla hace cumplir. */
  source: string;
};

export const REGLAS_COMPARATIVAS: Record<string, ReglaComparativa> = {
  // C30. Un cambio, una pérdida o una invención de estos datos es pérdida de
  // datos: una de las cuatro faltas objetivas que bloquean (D2).
  'fidelidad-de-datos': {
    id: 'fidelidad-de-datos',
    severity: 'error',
    source: 'humanizar-espanol, sección 6',
  },
  // D2: solo las faltas objetivas bloquean. Lo que depende de una heurística
  // ambigua avisa: un nombre que solo abre oración (la terminación «-ó» o la
  // palabra común pueden clasificarlo mal) y quién dice una cita (el nombre más
  // cercano es una suposición). Se reporta, no se descarta.
  'fidelidad-dudosa': {
    id: 'fidelidad-dudosa',
    severity: 'warning',
    calibracion: 'provisional',
    source: 'humanizar-espanol, sección 6',
  },
  // D12 conserva el número de párrafos. La propuesta no le da severidad, así que
  // avisa como provisional: fundir dos párrafos puede ser un arreglo legítimo.
  'parrafos-conservados': {
    id: 'parrafos-conservados',
    severity: 'warning',
    calibracion: 'provisional',
    source: 'humanizar-espanol, sección 6',
  },
};

/** Lo que se extrae de un texto, tal como está escrito (con los espacios colapsados). */
export type Extraccion = {
  numeros: string[];
  fechas: string[];
  unidades: string[];
  nombres: string[];
  /**
   * Candidatos a nombre cuya clasificación es ambigua: una palabra suelta que
   * solo aparece al abrir oración, o que la heurística de verbo descartó.
   * No están en `nombres`: se comparan aparte y solo avisan.
   */
  dudosos: string[];
  citas: string[];
  /** «nombre → cita»: cada cita con el nombre propio que la precede en su oración. */
  atribuciones: string[];
};

/**
 * `vocabulario` son las palabras que aparecen en minúscula en cualquiera de los
 * dos textos: una palabra en mayúscula cuya forma en minúscula está ahí no es un
 * nombre. Un extractor que lo ignora sigue siendo válido.
 */
export type Extractor = (texto: string, vocabulario?: ReadonlySet<string>) => Extraccion;

const ESP = '[ \\u00a0\\u202f\\u2009]';
const NO_LETRA = '(?<![\\p{L}\\p{N}])';
const NO_SIGUE = '(?![\\p{L}\\p{N}])';

/** Un marcador que rompe los nombres: lo que ya se extrajo no se vuelve a leer. */
const HUECO = '\u0001';

/**
 * Cifra: dígitos con su separador de miles o decimal (`1.200`, `35,5`, `1 200`
 * con espacio duro). El espacio común NO junta miles: «en 2024 300 personas»
 * se leería como una sola cifra. Una cifra pegada a una letra («3D», «H2O»,
 * «COVID19») es una sigla, no una cantidad, y no se extrae.
 */
// El signo unario va con la cifra, salvo tras letra o dígito: «5-10» es un rango.
// Miles con espacio (común, duro, fino): «1 200» es 1200. Solo con un primer grupo de
// uno a tres dígitos y grupos de tres exactos: «en 2024 300 personas» son dos cifras.
const NUM = '[-−]?(?:\\d{1,3}(?:[ \\u00a0\\u202f\\u2009]\\d{3})+|\\d+)(?:[.,]\\d+)*';

const MES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre';

/**
 * Fecha: día y mes (con año o sin él), mes y año, ISO, numérica con barra,
 * guion o punto, y siglo en romanos. Un año suelto («en 2024») NO es fecha:
 * es una cifra. Los meses van en minúscula, como pide la Ortografía; «Marzo»
 * con mayúscula es un nombre propio o un error, y no se lee como fecha.
 */
const FECHAS = [
  `${NO_LETRA}\\d{1,2}(?:\\.º|º|°)?${ESP}+de${ESP}+(?:${MES})(?:${ESP}+(?:de|del)${ESP}+\\d{4})?${NO_SIGUE}`,
  `(?<![\\p{L}])(?:${MES})${ESP}+(?:de|del)${ESP}+\\d{4}${NO_SIGUE}`,
  `${NO_LETRA}\\d{4}-\\d{2}-\\d{2}${NO_SIGUE}`,
  `${NO_LETRA}\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}${NO_SIGUE}`,
  `${NO_LETRA}\\d{1,2}\\.\\d{1,2}\\.\\d{4}${NO_SIGUE}`,
  `(?<![\\p{L}])siglos?${ESP}+[IVXLCDM]+${NO_SIGUE}`,
].map((p, k) => new RegExp(p, k < 2 ? 'giu' : 'gu')); // los meses se comparan sin mirar la mayúscula; «siglo» no (mil ≠ M-I-L)

/**
 * Unidad: lista cerrada. Símbolos del SI y de uso común, monedas, y palabras de
 * medida que acompañan a una cifra. No hay sustantivos contables («personas»,
 * «veces», «puntos»): «12 personas» y «12 asistentes» son el mismo dato y solo la
 * cifra cuenta. Se dejó fuera cualquier símbolo de una sola
 * letra que sea también palabra o letra de uso común (A, B, V, W): «5 A la
 * derecha» no es una corriente.
 */
const UNIDAD_PALABRA =
  'por ciento|euros?|dólar(?:es)?|pesos|metros?|kilómetros?|kilogramos?|gramos?|litros?|toneladas?|horas?|' +
  'minutos?|segundos?|días?|semanas?|meses|años?|siglos?|billones';
// «mil», «millón» y «millones» son cardinales: con letra ya van dentro de la expresión numérica.
const UNIDAD_MILES = 'millones|millón|mil';
const UNIDAD =
  '%|‰|°C|°F|°|km/h|m/s|km²|m²|km|cm|mm|kg|mg|ml|Hz|kHz|MHz|GHz|KB|MB|GB|TB|kW|USD|EUR|COP|MXN|€|m|g|t|l|h|s|' +
  UNIDAD_PALABRA + '|' + UNIDAD_MILES;

/** Cantidad con unidad: la cifra con la unidad pegada o a un espacio. */
const CANTIDADES = [
  new RegExp(`${NO_LETRA}(?:US\\$|[$€£])${ESP}?${NUM}${NO_SIGUE}`, 'gu'),
  new RegExp(`${NO_LETRA}${NUM}${ESP}?(?:${UNIDAD})${NO_SIGUE}`, 'gu'),
];

const NUMEROS = new RegExp(`${NO_LETRA}${NUM}${NO_SIGUE}`, 'gu');

/**
 * Cardinales escritos con letra, de «dos» en adelante. «un», «una» y «uno» se
 * dejan fuera: son artículo y pronombre con más frecuencia que número, y
 * señalarlos daría falsos positivos en cualquier reescritura. «cero» entra.
 */
const CARDINALES = [
  'cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciséis|diecisiete|dieciocho|diecinueve',
  'veinte|veintiuno|veintiuna|veintiún|veintidós|veintitrés|veinticuatro|veinticinco|veintiséis|veintisiete|veintiocho|veintinueve',
  'treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento',
  'doscientos|doscientas|trescientos|trescientas|cuatrocientos|cuatrocientas|quinientos|quinientas|seiscientos|seiscientas|setecientos|setecientas|ochocientos|ochocientas|novecientos|novecientas',
  'mil|millón|millones',
].join('|');
// Un cardinal compuesto («dos mil tres», «treinta y cinco») es una sola expresión.
// «un», «una» y «uno» solo cuentan cuando cierran un compuesto con «y»: «treinta y un».
const CARDSEQ = `(?:${CARDINALES})(?:${ESP}+(?:y${ESP}+)?(?:${CARDINALES}))*(?:${ESP}+y${ESP}+(?:un|uno|una)(?![\\p{L}]))?`;
const NUMEROS_EN_LETRA = new RegExp(`(?<![\\p{L}])${CARDSEQ}(?![\\p{L}])`, 'giu');
// Cantidad escrita con letra y su unidad de palabra: «tres kilómetros».
const CANTIDAD_EN_LETRA = new RegExp(`(?<![\\p{L}])${CARDSEQ}${ESP}+(?:${UNIDAD_PALABRA})${NO_SIGUE}`, 'giu');

/**
 * Cita: lo que va entre comillas latinas, inglesas o rectas. Se compara el
 * contenido y no el signo: la jerarquía de comillas es decisión de la base, y
 * pasar «x» a “x” no cambia lo citado. Se ignora el punto o la coma final
 * dentro de las comillas, que la norma española deja fuera. Las comillas
 * simples no se leen: el apóstrofo las vuelve ambiguas. Una comilla recta sin
 * pareja en su línea no se extrae.
 */
const CITA_RECTA = /"([^"\n]*)"/gu;

/**
 * Las comillas curvas y latinas se leen con una pila, porque se anidan:
 * `“Dijo «hola» ayer”` y `«Dijo “hola” ayer»` son la misma cita con la
 * jerarquía invertida. Cada par da una cita, con las comillas de dentro
 * quitadas; la más externa tapa su texto para que no se lea otra vez.
 */
function citasCurvas(t: string): { i: number; fin: number; v: string; externa: boolean }[] {
  const pila: number[] = [];
  const pares: { i: number; fin: number; v: string; externa: boolean }[] = [];
  for (let k = 0; k < t.length; k++) {
    const c = t[k] as string;
    if (c === '«' || c === '“') pila.push(k);
    else if ((c === '»' || c === '”') && pila.length > 0) {
      const i = pila.pop() as number;
      pares.push({ i, fin: k + 1, v: limpiaCita(t.slice(i + 1, k)), externa: true });
    }
  }
  // Externa es la que ninguna otra contiene: una comilla que no cierra no las vuelve internas.
  for (const p of pares) p.externa = !pares.some((q) => q !== p && q.i < p.i && q.fin > p.fin);
  return pares;
}

const limpiaCita = (c: string) => colapsa(c.replace(/[«»“”"‘’]/gu, '')).replace(/[.,;]+$/u, '');

/**
 * Abreviaturas conocidas: valen lo que su expansión y nunca son un nombre. Se
 * expanden antes de extraer, así que «Dr. Pérez» y «doctor Pérez» coinciden y
 * el punto de «Dr.» no cierra la oración.
 */
const TRATAMIENTOS: Record<string, string> = {
  Dr: 'doctor', Dra: 'doctora', Sr: 'señor', Sra: 'señora', Srta: 'señorita', Prof: 'profesor', Profa: 'profesora',
  Ing: 'ingeniero', Lic: 'licenciado', Arq: 'arquitecto', Gral: 'general', Cnel: 'coronel', Sto: 'santo', Sta: 'santa',
  Mons: 'monseñor', Fr: 'fray', Excmo: 'excelentísimo', Ilmo: 'ilustrísimo',
};
const RE_TRATAMIENTO = new RegExp(`(?<![\\p{L}\\p{N}])(${Object.keys(TRATAMIENTOS).join('|')})\\.`, 'gu');
const RE_EEUU = /(?<![\p{L}\p{N}])EE\.?[ \t\u00a0]*UU(\.)?(?![\p{L}\p{N}])/gu;

export function normalizaAbreviaturas(t: string): string {
  return t
    .replace(RE_EEUU, (m, punto: string | undefined, off: number) => {
      // Si el punto de «UU.» también cerraba la oración, se conserva como cierre.
      const cierra = punto !== undefined && /^(?:[ \t\u00a0]*(?:\n|$)|[ \t\u00a0]+\p{Lu})/u.test(t.slice(off + m.length));
      return `Estados Unidos${cierra ? '.' : ''}`;
    })
    .replace(RE_TRATAMIENTO, (_m, a: string) => TRATAMIENTOS[a] as string);
}

/** Palabras que abren oración sin ser nombre: funcionales y los verbos más comunes. */
const COMUNES = new Set(
  (
    'el la los las lo un una unos unas al del a ante bajo con contra de desde durante en entre hacia hasta mediante para por según sin sobre tras ' +
    'y e o u ni pero sino aunque porque pues que como cuando donde mientras si cuyo cuya ' +
    'además también tampoco entonces ahora hoy ayer mañana luego después antes siempre nunca ya aún aun todavía así bien mal muy más menos casi ' +
    'solo sólo quizá quizás acaso aquí allí ahí acá allá cerca lejos pronto tarde temprano apenas incluso asimismo igualmente finalmente ' +
    'inicialmente actualmente recientemente primero segundo tercero luego mismo misma tal tan ' +
    'yo tú vos él ella ello nosotros nosotras vosotros vosotras ellos ellas me te se nos os le les mi tu su mis tus sus nuestro nuestra nuestros nuestras ' +
    'este esta esto estos estas ese esa eso esos esas aquel aquella aquello aquellos aquellas ' +
    'todo toda todos todas algo alguien alguno alguna algunos algunas ninguno ninguna nadie nada cada otro otra otros otras mucho mucha muchos muchas ' +
    'poco poca pocos pocas varios varias tanto tanta tantos tantas ambos ambas cualquier ' +
    'qué quién quiénes cuál cuáles cuánto cuánta cuántos cuántas cómo dónde cuándo quien ' +
    'es son era eran fue fueron será serán sería está están estaba estaban estuvo hay había hubo habrá ha han he has hemos ' +
    'tiene tienen tenía tuvo hizo hace hacen dijo dice dicen puede pueden debe deben va van iba ve ven vio dio da dan sabe saben ' +
    'ser estar haber tener hacer decir poder deber ir ver dar saber hubiera hay'
  ).split(/\s+/u),
);
/** Una forma verbal por su terminación: «Llegó», «Cerramos», «Anunciaron». */
const esComun = (min: string) => COMUNES.has(min) || (min.length >= 5 && /(?:ó|aron|ieron|aba|aban|amos|ará|erá|irá|arán|erán|irán)$/u.test(min));

const PALABRA = "\\p{Lu}[\\p{L}\\p{N}'’-]*(?<![-'’])";
/**
 * Nombre propio: una racha de palabras en mayúscula seguidas, con solo espacio
 * entre ellas. Un conector en minúscula («de», «de la») CORTA la racha: «Banco
 * de la República» son dos nombres, «Banco» y «República». Se probó unirlos y
 * dio falsos positivos en cuanto el reescritor movía una coma («la empresa
 * Acme de Bogotá» contra «Acme, la empresa de Bogotá»), porque la racha
 * dependía de qué palabra caía al lado. Se pierde el orden de las piezas y se
 * gana no marcar una reescritura fiel.
 */
const NOMBRES = new RegExp(`${NO_LETRA}${PALABRA}(?:[ \\t\\u00a0]+${PALABRA})*`, 'gu');

const colapsa = (s: string) => s.replace(/[\s  ]+/gu, ' ').trim();

/** Sustituye cada coincidencia por huecos, para que no se lea otra vez ni una un nombre con otro. */
function recoge(t: string, re: RegExp): { texto: string; hallazgos: { i: number; m: RegExpExecArray }[] } {
  const hallazgos: { i: number; m: RegExpExecArray }[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    hallazgos.push({ i: m.index, m });
  }
  let texto = t;
  for (const { i, m: x } of hallazgos) texto = texto.slice(0, i) + HUECO.repeat(x[0].length) + texto.slice(i + x[0].length);
  return { texto, hallazgos };
}

/** ¿La palabra en `i` abre una oración? */
function abreOracion(t: string, i: number): boolean {
  let j = i - 1;
  let salto = false;
  // Se retrocede sobre espacios y signos de apertura juntos: en una lista o un
  // titular («- El Gobierno», «# La ley») el salto de línea queda detrás del
  // marcador, y mirarlo antes dejaba cada viñeta como si fuera mitad de oración.
  while (j >= 0 && /[ \t\u00a0\u202f\r\n¿¡([{\-–*#>•·|]/u.test(t[j] as string)) {
    if (t[j] === '\n') salto = true;
    j--;
  }
  if (salto || j < 0) return true;
  const c = t[j] as string;
  // Las abreviaturas conocidas ya se expandieron: cualquier punto cierra la oración.
  return /[.!?…]/u.test(c);
}

/** Identificador con sufijo («NSR-10», «ISO-9001»): una sola pieza, no una sigla y una cifra. */
const IDENTIFICADOR = new RegExp(`${NO_LETRA}\\p{Lu}{2,}(?:-\\d+)+${NO_SIGUE}`, 'gu');

/** Las palabras que aparecen en minúscula en alguno de los textos. */
export function vocabularioDe(...textos: string[]): Set<string> {
  const v = new Set<string>();
  for (const t of textos) for (const m of normalizaAbreviaturas(t).matchAll(/(?<![\p{L}])\p{Ll}+(?![\p{L}])/gu)) v.add(m[0]);
  return v;
}

const esSigla = (s: string) => /^\p{Lu}{2,}$/u.test(s);

export const extraer: Extractor = (original, vocabulario) => {
  const { text } = enNfc(original);
  const todo: Extraccion = { numeros: [], fechas: [], unidades: [], nombres: [], dudosos: [], citas: [], atribuciones: [] };
  let t = normalizaAbreviaturas(text);

  // Cada categoría se lee sobre lo que las anteriores dejaron: lo citado no
  // cuenta como cifra ni como nombre, una fecha no se cuenta otra vez como cifra
  // y una cantidad no deja su número suelto.
  const citas: { i: number; v: string }[] = [];
  const curvas = citasCurvas(t);
  for (const c of curvas) if (c.v !== '') citas.push({ i: c.i, v: c.v });
  for (const c of curvas.filter((x) => x.externa)) t = t.slice(0, c.i) + HUECO.repeat(c.fin - c.i) + t.slice(c.fin);
  {
    const r = recoge(t, CITA_RECTA);
    t = r.texto;
    for (const { i, m } of r.hallazgos) {
      const v = limpiaCita(m[1] as string);
      if (v !== '') citas.push({ i, v });
    }
  }
  citas.sort((a, b) => a.i - b.i);
  todo.citas = citas.map((c) => c.v);

  const paso = (res: RegExp[]): string[] => {
    const hallados: { i: number; v: string }[] = [];
    for (const re of res) {
      const r = recoge(t, re);
      t = r.texto;
      for (const { i, m } of r.hallazgos) hallados.push({ i, v: colapsa(m[0]) });
    }
    return hallados.sort((a, b) => a.i - b.i).map((h) => h.v);
  };

  // Los identificadores van antes que las cifras, o «NSR-10» y «NSR-20» dejarían
  // las mismas piezas sueltas y un intercambio de sufijos pasaría limpio.
  const candidatos: { i: number; fin: number; v: string; inicial?: boolean }[] = [];
  const descartados: string[] = [];
  for (const { i, m } of recoge(t, IDENTIFICADOR).hallazgos) candidatos.push({ i, fin: i + m[0].length, v: m[0] });
  t = recoge(t, IDENTIFICADOR).texto;

  todo.fechas = paso(FECHAS);
  todo.unidades = paso([...CANTIDADES, CANTIDAD_EN_LETRA]);
  todo.numeros = paso([NUMEROS, NUMEROS_EN_LETRA]);

  for (const { m, i } of recoge(t, NOMBRES).hallazgos) {
    const toks: { s: string; i: number }[] = [];
    for (const k of m[0].matchAll(/[^ \t ]+/gu)) toks.push({ s: k[0], i: i + (k.index as number) });
    const inicial = abreOracion(t, i);
    let tramo: { s: string; i: number }[] = [];
    const vuelca = () => {
      const ultimo = tramo[tramo.length - 1];
      if (ultimo !== undefined) {
        // Una palabra suelta que abre la oración es ambigua: puede ser un nombre o una palabra común.
        const suelta = tramo.length === 1 && tramo[0] === toks[0] && inicial && !esSigla(ultimo.s);
        candidatos.push({ i: (tramo[0] as { i: number }).i, fin: ultimo.i + ultimo.s.length, v: tramo.map((x) => x.s).join(' '), inicial: suelta });
      }
      tramo = [];
    };
    toks.forEach((tk, n) => {
      const min = tk.s.toLowerCase();
      // Una palabra común corta la racha: la que abre la oración si es funcional o
      // verbo («Llegó Ana Pérez»), y cualquiera cuya minúscula está en alguno de
      // los dos textos («Informe Anual» contra «Informe anual»). Una sigla nunca.
      const enVocabulario = vocabulario?.has(min) ?? false;
      const comun = !esSigla(tk.s) && (enVocabulario || (n === 0 && inicial && esComun(min)));
      // Descartada solo por su terminación («Barceló»), sin estar en la lista ni en
      // minúscula en ningún texto: la heurística puede haberse equivocado.
      if (comun && n === 0 && inicial && !enVocabulario && !COMUNES.has(min)) descartados.push(tk.s);
      if (comun) vuelca();
      else tramo.push(tk);
    });
    vuelca();
  }
  candidatos.sort((a, b) => a.i - b.i);
  // Una palabra que solo abre oración (en este texto) no bloquea: pasa a `dudosos`.
  const aMitad = new Set(candidatos.filter((c) => c.inicial !== true).map((c) => c.v.toLowerCase()));
  const dudosos = new Map<string, string>();
  for (const v of [...candidatos.filter((c) => c.inicial === true).map((c) => c.v), ...descartados]) {
    if (!aMitad.has(v.toLowerCase()) && !dudosos.has(v.toLowerCase())) dudosos.set(v.toLowerCase(), v);
  }
  todo.nombres = candidatos.filter((c) => c.inicial !== true || aMitad.has(c.v.toLowerCase())).map((c) => c.v);
  todo.dudosos = [...dudosos.values()];

  // Cada cita con el nombre propio más cercano que la precede en su oración.
  for (const c of citas) {
    let previo: (typeof candidatos)[number] | undefined;
    for (const n of candidatos) if (n.fin <= c.i) previo = n;
    if (previo === undefined || /[.!?…\n]/u.test(t.slice(previo.fin, c.i))) continue;
    todo.atribuciones.push(`${previo.v} → ${c.v}`);
  }
  return todo;
};

/**
 * El valor de una cifra: «1.200», «1200» y «1 200» son el mismo dato. El punto
 * con tres dígitos tras él es de miles («1.200»); con otra cantidad, decimal
 * («35.5»). La coma es decimal salvo que se repita. El signo se conserva, y el
 * menos de U+2212 es el mismo que el guion.
 */
export function claveNumero(s: string): string {
  const negativo = /^[-−]/u.test(s);
  let c = s.replace(/^[-−]/u, '').replace(/[    ]/gu, '');
  const punto = c.split('.').length - 1;
  const coma = c.split(',').length - 1;
  let entera: string;
  let decimal = '';
  if (punto > 0 && coma > 0) {
    const sep = c.lastIndexOf('.') > c.lastIndexOf(',') ? '.' : ',';
    const otro = sep === '.' ? ',' : '.';
    c = c.split(otro).join('');
    [entera, decimal = ''] = c.split(sep) as [string, string?];
  } else if (punto > 0) {
    if (punto > 1 || /^[1-9]\d{0,2}\.\d{3}$/u.test(c)) entera = c.split('.').join('');
    else [entera, decimal = ''] = c.split('.') as [string, string?];
  } else if (coma > 1) {
    entera = c.split(',').join('');
  } else {
    [entera, decimal = ''] = c.split(',') as [string, string?];
  }
  entera = entera.replace(/^0+(?=\d)/u, '');
  decimal = decimal.replace(/0+$/u, '');
  const v = decimal === '' ? entera : `${entera}.${decimal}`;
  return negativo && !/^0(?:\.0*)?$/u.test(v) ? `-${v}` : v;
}

const RE_NUM = new RegExp(NUM, 'u');

/** La clave con la que se comparan dos datos de la misma categoría. */
const CLAVES: Record<keyof Extraccion, (s: string) => string> = {
  numeros: (s) => (/^[-−]?\d/u.test(s) ? claveNumero(s) : s.toLowerCase()),
  // «7 %» y «7%», «15 km» y «15km»: el espacio entre la cifra y la unidad no es un dato.
  fechas: (s) => s.replace(/\s+/gu, '').toLowerCase(),
  unidades: (s) => (/^\p{L}/u.test(s) ? s.toLowerCase() : s.replace(RE_NUM, (n) => claveNumero(n))).replace(/\s+/gu, ''),
  // Se comparan buscando el nombre en el otro texto, no con la lista del otro:
  // ver `buscaNombre`.
  nombres: (s) => s.toLowerCase(),
  dudosos: (s) => s.toLowerCase(),
  citas: (s) => s,
  atribuciones: (s) => s.toLowerCase(),
};

const ETIQUETA: Record<keyof Extraccion, string> = {
  numeros: 'la cifra',
  fechas: 'la fecha',
  unidades: 'la cantidad con unidad',
  nombres: 'el nombre propio',
  dudosos: 'el posible nombre',
  citas: 'la cita',
  atribuciones: 'la atribución',
};

const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/** El patrón que encuentra `item` en un texto, con cualquier espacio entre sus palabras y sin mirar la mayúscula. */
const patronDe = (item: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapa(item).replace(/ /gu, '\\s+')}(?![\\p{L}\\p{N}])`, 'iu');

const parrafos = (n: number) => `${n} ${n === 1 ? 'párrafo' : 'párrafos'}`;

/**
 * Compara la reescritura con el original y devuelve lo que no se conservó.
 *
 * `extractor` se puede cambiar para probar que cada categoría importa: el
 * canario de `evals/fidelidad.test.ts` lo relaja y comprueba que la
 * comparación deja de ver el cambio que debía ver.
 */
export function compararConOriginal(original: string, reescritura: string, extractor: Extractor = extraer): Finding[] {
  const o = enNfc(original).text;
  const r = enNfc(reescritura);
  const on = normalizaAbreviaturas(o);
  const rn = normalizaAbreviaturas(r.text);
  const findings: Finding[] = [];
  const regla = REGLAS_COMPARATIVAS['fidelidad-de-datos'] as ReglaComparativa;
  const primera = r.fuente.split('\n').find((l) => l.trim() !== '')?.trim() ?? '';

  // Sin nada que comparar, lo único que se puede decir es que no hay nada.
  if (rn.trim() === '' && on.trim() !== '') {
    return [
      {
        rule: regla.id,
        severity: regla.severity,
        line: 1,
        column: 1,
        excerpt: primera,
        message: 'Se perdieron todos los datos del original: la reescritura está vacía.',
        fix: 'Escribe la reescritura con los datos del original; una reescritura vacía no conserva nada.',
        source: regla.source,
      },
    ];
  }

  const vocabulario = vocabularioDe(o, r.text);
  const xo = extractor(o, vocabulario);
  const xr = extractor(r.text, vocabulario);

  const donde = (item: string) => {
    const m = patronDe(item).exec(r.text);
    if (m === null) return { line: 1, column: 1, excerpt: primera };
    const enElOriginal = r.aOriginal(m.index);
    const { line, column } = positionAt(r.fuente, enElOriginal);
    return { line, column, excerpt: lineAt(r.fuente, enElOriginal).trim() };
  };

  const falta = (cat: keyof Extraccion, item: string): Finding => ({
    rule: regla.id,
    severity: regla.severity,
    line: 1,
    column: 1,
    excerpt: primera,
    message: `Falta en la reescritura ${ETIQUETA[cat]} «${item}» del original, o cambió.`,
    fix: `Devuelve ${ETIQUETA[cat]} «${item}» tal como está en el original.`,
    source: regla.source,
  });
  const sobra = (cat: keyof Extraccion, item: string): Finding => ({
    rule: regla.id,
    severity: regla.severity,
    ...donde(cat === 'atribuciones' ? (item.split(' → ')[1] ?? item) : item),
    message: `La reescritura trae ${ETIQUETA[cat]} «${item}» que el original no tiene.`,
    fix: `Quita ${ETIQUETA[cat]} «${item}» o devuelve el dato del original en su lugar.`,
    source: regla.source,
  });

  const dudosa = REGLAS_COMPARATIVAS['fidelidad-dudosa'] as ReglaComparativa;
  const FIX_DUDOSO = 'Si es un nombre o un dato, devuélvelo como en el original; si es una palabra común, ignora el aviso.';
  const faltaDudoso = (item: string): Finding => ({
    rule: dudosa.id,
    severity: dudosa.severity,
    line: 1,
    column: 1,
    excerpt: primera,
    message: `Falta en la reescritura «${item}», que en el original solo aparece al abrir una oración: puede ser un nombre propio o una palabra común.`,
    fix: FIX_DUDOSO,
    source: dudosa.source,
  });
  const sobraDudoso = (item: string): Finding => ({
    rule: dudosa.id,
    severity: dudosa.severity,
    ...donde(item),
    message: `La reescritura trae «${item}» al abrir una oración y el original no lo tiene: puede ser un nombre propio inventado o una palabra común.`,
    fix: FIX_DUDOSO,
    source: dudosa.source,
  });

  for (const cat of Object.keys(CLAVES) as (keyof Extraccion)[]) {
    if (cat === 'atribuciones') continue;
    if (cat === 'dudosos') {
      // Se busca en el otro texto sin mirar la mayúscula: la palabra puede haber pasado a otra posición.
      const vistosD = new Set<string>();
      for (const item of xo.dudosos ?? []) {
        if (vistosD.has(item.toLowerCase())) continue;
        vistosD.add(item.toLowerCase());
        if (!patronDe(item).test(rn)) findings.push(faltaDudoso(item));
      }
      const nuevosD = new Set<string>();
      for (const item of xr.dudosos ?? []) {
        if (nuevosD.has(item.toLowerCase())) continue;
        nuevosD.add(item.toLowerCase());
        if (!patronDe(item).test(on)) findings.push(sobraDudoso(item));
      }
      continue;
    }
    const clave = CLAVES[cat];
    const listaO = xo[cat] ?? [];
    const listaR = xr[cat] ?? [];
    // Las claves se calculan una vez por lado: comparar cada dato contra la lista
    // entera del otro texto era cuadrático en los textos con cifras repetidas.
    const claveO = new Set(listaO.map(clave));
    const claveR = new Set(listaR.map(clave));
    const enTexto = new Map<string, boolean>();
    const esta = (item: string, claves: Set<string>, lado: 'o' | 'r') => {
      if (cat !== 'nombres') return claves.has(clave(item));
      const k = `${lado}\u0000${item}`;
      let v = enTexto.get(k);
      if (v === undefined) {
        v = patronDe(item).test(lado === 'o' ? on : rn);
        enTexto.set(k, v);
      }
      return v;
    };
    const vistos = new Set<string>();
    for (const item of listaO) {
      const k = clave(item);
      if (vistos.has(k)) continue;
      vistos.add(k);
      if (!esta(item, claveR, 'r')) findings.push(falta(cat, item));
    }
    const nuevos = new Set<string>();
    for (const item of listaR) {
      const k = clave(item);
      if (nuevos.has(k)) continue;
      nuevos.add(k);
      if (!esta(item, claveO, 'o')) findings.push(sobra(cat, item));
    }
  }

  // Una cita atribuida a otro nombre es otro dato. Solo se compara cuando los dos
  // textos atribuyen la misma cita: si el reescritor la deja sin nombre delante
  // («Ana dijo «sí»» contra ««Sí», dijo Ana») no se puede saber, y no se señala.
  const porCita = (lista: string[]) => {
    const m = new Map<string, Set<string>>();
    for (const a of lista) {
      const [n = '', ...c] = a.split(' → ');
      const q = c.join(' → ');
      const set = m.get(q) ?? new Set<string>();
      set.add(n.toLowerCase());
      m.set(q, set);
    }
    return m;
  };
  const pO = porCita(xo.atribuciones ?? []);
  const pR = porCita(xr.atribuciones ?? []);
  for (const [q, nombresO] of pO) {
    const nombresR = pR.get(q);
    if (nombresR === undefined || [...nombresO].some((n) => nombresR.has(n))) continue;
    // El nombre más cercano es una suposición: cambiar de dueño avisa, no bloquea.
    findings.push({
      rule: dudosa.id,
      severity: dudosa.severity,
      ...donde(q),
      message: `La cita «${q}» parece haber pasado de ${[...nombresO].map((n) => `«${n}»`).join(', ')} a ${[...nombresR].map((n) => `«${n}»`).join(', ')}; la atribución se deduce del nombre más cercano.`,
      fix: `Comprueba que la cita «${q}» sigue siendo de quien la dice en el original.`,
      source: dudosa.source,
    });
  }

  const nO = splitParagraphs(o).length;
  const nR = splitParagraphs(r.text).length;
  if (nO !== nR) {
    const p = REGLAS_COMPARATIVAS['parrafos-conservados'] as ReglaComparativa;
    findings.push({
      rule: p.id,
      severity: p.severity,
      line: 1,
      column: 1,
      excerpt: primera,
      message: `El original tiene ${parrafos(nO)} y la reescritura ${parrafos(nR)}. Cifra provisional (D12): fundir o partir un párrafo puede ser legítimo.`,
      fix: `Conserva los ${nO} párrafos del original, o confirma que el cambio es intencional.`,
      source: p.source,
    });
  }

  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}
