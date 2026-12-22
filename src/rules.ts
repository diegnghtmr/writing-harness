// Las reglas como datos.
//
// Cada regla es un objeto plano y tipado, sin comportamiento y sin build. Es la
// misma decisión que se tomó con `ChartTheme` en open-slide, y por el mismo
// motivo: una regla tiene que poder leerse, compararse y exportarse sin
// ejecutar nada.
//
// `checklist` es lo que ata cada regla a la prosa que la enuncia. El test de
// correspondencia falla si una regla reclama un ítem que ya no existe en el
// SKILL.md, y falla si un ítem de la prosa no lo reclama nadie. Sin esa atadura
// las dos representaciones divergen, que es exactamente el bicho que ya nos
// mordió con la raya y con el punto y coma.

import { type CategoriaId, validarCategorias } from './categorias.ts';

/**
 * Qué tan firme es la cifra o la lista que sostiene una regla.
 *
 * La política de severidad es esta: solo es `error` una falta objetiva, es
 * decir un carácter invisible, un artefacto de chatbot, una falta normativa o
 * una pérdida de datos. La frecuencia de un rasgo de estilo es `warning`, y
 * mientras sus umbrales no salgan de P5 y P95 sobre un corpus humano por género
 * lleva `calibracion: 'provisional'`. Una sola aparición de un giro no prueba
 * nada, y una cifra prestada no puede impedir una entrega. Cinco prohibiciones
 * de casa conservan `error` por decisión del usuario: la raya, el markdown, los
 * emojis y hashtags, el español peninsular y el tuteo. `evals/severidad.ts` hace
 * cumplir la política y `CONTRIBUTING.md` la explica.
 */
export type Calibracion = 'provisional' | 'calibrada';

export type Severity = 'error' | 'warning';

/**
 * Las prohibiciones de casa que bloquean, y por qué. Una regla de esta lista es
 * una decisión del usuario y no una norma de la RAE ni una prueba de que un texto
 * sea de IA: se puede discutir y se puede levantar (o rebajar a advertencia con
 * `--permitir`, solo cuando el usuario lo autoriza de forma explícita), pero
 * nunca sin decirlo. `no-raya` es la primera (L19) y las otras cuatro son de L44.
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
 * Referencia a lo que una skill declara y esta regla hace cumplir.
 *
 * Puede ser un ítem de checklist del SKILL.md o un patrón numerado de un
 * catálogo en `references/`. Una misma regla suele reclamar los dos, porque la
 * base y el catálogo de señales de IA describen la misma prohibición desde
 * lados distintos. Reclamarlos juntos es lo que prueba que hay una sola casa.
 */
export type ChecklistRef = {
  /** Carpeta de la skill, tal cual: `spanish-writing`, `comunicacion-formal-impersonal-writing`, ... */
  skill: string;
  /** Texto literal del ítem o del título del patrón, sin el número. */
  item: string;
};

/**
 * Arma un patrón a partir de una lista de frases literales.
 *
 * No se usa `\b`: con acentos, el límite de palabra de JavaScript trata la «ó»
 * como frontera y parte «inflación» por la mitad. Los lookarounds sobre
 * `\p{L}` sí respetan el español.
 */
function frases(lista: readonly string[]): RegExp {
  const alternativas = lista
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&').replace(/ /gu, '\\s+'))
    .join('|');
  return new RegExp(`(?<!\\p{L})(?:${alternativas})(?!\\p{L})`, 'giu');
}

/**
 * Para quién suena un tono, cuando eso decide si una palabra es legítima.
 *
 * `divulgacion` es lo que la categoría del mismo nombre explica a alguien que no
 * es del oficio (divulgacion-por-lo-concreto, divulgacion-de-mecanismo,
 * divulgacion-de-fundamentos, divulgacion-para-actuar y
 * divulgacion-de-actualidad). `formal` es todo
 * lo demás: lo que se escribe para un lector que espera el registro culto. Un
 * consecutivo como «por ende» es léxico propio del segundo y voz impostada en el
 * primero, y esa es la única decisión que hoy lee este campo.
 */
export type Registro = 'formal' | 'divulgacion';

export const REGISTROS: readonly Registro[] = ['formal', 'divulgacion'];

/**
 * Aspecto del texto que una regla gobierna, cuando otra capa puede relevarla.
 *
 * Existe uno solo y basta para lo que hay que resolver. `comunicacion-formal-impersonal-writing` §3.1
 * dice, por escrito, que cuando el usuario pide humanizar de forma explícita la
 * pasada decide el ritmo por encima del tono. Esa precedencia estaba declarada
 * en la prosa y no en el código, así que humanizar un texto académico producía
 * once errores de `oracion-maxima` y el arreglo que el propio verificador
 * proponía deshacía la humanización. Este campo es lo que hace cierta la frase.
 *
 * Solo se declara en la capa de tono. La base no cede nada: §3.1 dice que una
 * skill de tono nunca puede contradecirla, y una pasada tampoco.
 */
export type Dominio = 'ritmo-de-oracion' | 'ritmo-de-parrafo';

/**
 * Qué dominio gobierna cada clase de regla.
 *
 * Empezó siendo un dominio solo, `ritmo`, y era demasiado grueso. Metía en el
 * mismo saco el techo de oración, que `humanizar-espanol` sí releva porque su
 * §4 manda fundir cadenas de breves, y el techo de párrafo, sobre el que esa
 * skill no dice ningún número. El resultado se pudo reproducir: un párrafo de
 * cuatrocientas palabras perdía el `parrafo-maximo` de camus y ninguna regla de
 * la pasada lo miraba.
 *
 * Con dos dominios, una pasada releva lo que de verdad gobierna y deja en pie lo
 * demás. Hoy ninguna releva el párrafo.
 */
export const DOMINIO_POR_CLASE = {
  'sentence-length': 'ritmo-de-oracion',
  'sentence-length-spread': 'ritmo-de-oracion',
  'short-sentence-run': 'ritmo-de-oracion',
  'long-sentence-run': 'ritmo-de-oracion',
  'sentence-length-band': 'ritmo-de-oracion',
  'sentence-length-mean': 'ritmo-de-oracion',
  'paragraph-length': 'ritmo-de-parrafo',
  'paragraph-length-spread': 'ritmo-de-parrafo',
} as const satisfies Record<string, Dominio>;



type Common = {
  id: string;
  severity: Severity;
  /**
   * Si los umbrales de la regla ya salieron de un corpus humano por género.
   * Sin marca, la regla no lo declara. `assertRules` rechaza otro valor.
   */
  calibracion?: Calibracion;
  message: string;
  /** Qué hacer en su lugar. Va en la salida, porque señalar sin arreglar no sirve. */
  fix: string;
  /** Sección de la skill que enuncia la regla. */
  source: string;
  checklist: ChecklistRef[];
  /**
   * Qué aspecto gobierna, para que una pasada pueda relevarla.
   *
   * Obligatorio en toda regla de tono de las clases de `DOMINIO_POR_CLASE`, y
   * prohibido en cualquier otra. `assertDominios` lo comprueba en las dos
   * direcciones: una regla de ritmo sin marcar sobreviviría a la pasada y
   * volvería a pedir lo contrario que ella.
   */
  gobierna?: Dominio;
  /**
   * Solo corre cuando el tono pedido declara uno de estos registros.
   *
   * Sin tono no corre: corregir no aplica ningún tono y la forma ya es de su
   * autor, así que no hay registro del que opinar. Se declara en la base y no en
   * cada tono para que la regla viva una sola vez y `allRules` la vea.
   */
  registros?: readonly Registro[];
};

/** Un patrón que no debe aparecer en el texto entregado. */
export type PatternRule = Common & {
  kind: 'forbidden-pattern';
  /** Debe llevar los flags `g` y `u`. `assertRules` lo verifica. */
  pattern: RegExp;
  /**
   * Coincidencias literales que no son hallazgo, comparadas con mayúsculas.
   *
   * `frases()` compila sin distinguir mayúsculas, y eso hace que la sigla «TI»
   * coincida con el pronombre «ti» y «SOS» con el voseo «sos». La primera
   * solución fue descartar en el motor toda coincidencia de dos a cuatro letras
   * escrita enteramente en mayúsculas, y era demasiado ancha: dejaba escapar
   * «TÚ», «VOS», «SOIS» y «VEIS» de reglas que no admiten excepción. Esta lista
   * nombra las excepciones una por una y no toca nada más.
   */
  excepciones?: readonly string[];
  /**
   * Dónde del texto cuenta una coincidencia. Sin declararlo, en cualquier parte.
   *
   * `cierre` la acota a la primera oración del último párrafo, que es donde el
   * cierre se anuncia, y a la última oración del texto, que es donde se cierra.
   * La misma fórmula a mitad de un argumento es balance y no se marca. El
   * defecto era regular por palabra algo que solo existe por posición.
   */
  posicion?: 'cierre';
  /**
   * Tramos del texto donde esta regla no marca. Solo los pone un perfil, al
   * componerse la capa: `rulesFor` copia la regla de la base y le agrega los
   * tramos que el perfil levanta, y la base declarada nunca los trae. Una
   * coincidencia que cae dentro de cualquiera de ellos no es hallazgo.
   * Cada patrón lleva los flags `g` y `u`, y `assertRules` lo verifica.
   */
  exenciones?: readonly RegExp[];
};

/** Un techo de palabras por oración. Pertenece a la capa de tono. */
export type SentenceLengthRule = Common & {
  kind: 'sentence-length';
  max: number;
};

/**
 * Términos que por separado son legítimos y juntos son una firma.
 *
 * El catálogo lo dice con todas las letras sobre el vocabulario de IA: «No
 * están prohibidas de forma absoluta, pero su acumulación es una firma. Cuando
 * veas varias en un mismo pasaje, reescribe». Modelarlo como prohibición plana
 * contradiría el texto que dice hacer cumplir.
 */
export type DensityRule = Common & {
  kind: 'pattern-density';
  /** Debe llevar los flags `g` y `u`. */
  pattern: RegExp;
  /** Cuántos términos distintos tolera un mismo párrafo. Se marca al superarlo. */
  maxDistinct: number;
};

/** Un rango de palabras por párrafo. Pertenece a la capa de tono. */
export type ParagraphLengthRule = Common & {
  kind: 'paragraph-length';
  min?: number;
  max?: number;
};

/**
 * Cuánto tienen que diferir entre sí los párrafos de un texto.
 *
 * Existe porque una media y un piso no bastan para describir un ritmo, y el
 * defecto que cierra ocurrió: un texto escrito con esta clase de regla ausente
 * salió con ocho párrafos de entre 104 y 139 palabras, una variación del 9 %,
 * mientras el corpus del que salían esas cifras reparte los suyos entre 26 y
 * 301, con una variación del 48 %. Las dos medias eran parecidas; los dos
 * ritmos, no.
 *
 * Se mide con el coeficiente de variación, es decir, la desviación típica
 * dividida por la media, porque la comparación tiene que sobrevivir a que un
 * tono escriba párrafos de sesenta palabras y otro de doscientas. Una razón
 * entre el más largo y el más corto la decidirían dos párrafos solos; el
 * coeficiente los usa todos.
 */
export type ParagraphSpreadRule = Common & {
  kind: 'paragraph-length-spread';
  /** Coeficiente de variación mínimo, de 0 a 1. Se marca por debajo. */
  minVariation: number;
  /** Por debajo de esta cantidad de párrafos la cifra es ruido y no se mide. */
  minParagraphs: number;
};

/**
 * Cuántos párrafos tienen que abrir declarando su relación con el anterior.
 *
 * Existe porque el rasgo no se transmitía. Un tono que solo describe en prosa
 * «el 32 % de los párrafos abre con conector» produjo tres textos seguidos con
 * uno de cada ocho, y el defecto no se oye como error: se oye como una
 * exposición que pone los párrafos al lado en vez de encadenarlos.
 *
 * Se cuenta desde el segundo párrafo DE PROSA. El primero no tiene anterior con
 * el que relacionarse, y exigírselo sería contar un imposible en el denominador.
 *
 * «De prosa» no es un detalle: un lector señaló que con un título delante el
 * párrafo que se descarta ya no es el primero del documento. Es cierto y es lo
 * que se quiere. Un título no es una afirmación de la que se pueda discrepar, así
 * que el primer párrafo que viene detrás sigue sin tener anterior con el que
 * encadenar. Queda dicho acá porque el código lo hacía bien y el comentario lo
 * describía mal, que es la clase de desajuste que este repositorio persigue.
 */
export type ParagraphOpeningRatioRule = Common & {
  kind: 'paragraph-opening-ratio';
  /** Se prueba contra el arranque de cada párrafo. Sin flag `g`. */
  pattern: RegExp;
  /** Fracción mínima, de 0 a 1. Se marca por debajo. */
  minShare: number;
  /** Por debajo de esta cantidad de párrafos la proporción es ruido. */
  minParagraphs: number;
};

/**
 * Una racha de oraciones cortas seguidas. Es el staccato del patrón 32: una
 * frase breve destaca, una cadena de frases breves suena de fábrica.
 */
export type ShortSentenceRunRule = Common & {
  kind: 'short-sentence-run';
  /** Hasta cuántas palabras cuenta como oración corta. */
  shortWords: number;
  /** Cuántas cortas seguidas tolera. Se marca al superarlo. */
  maxRun: number;
};

/**
 * Una racha de oraciones largas seguidas. El reverso del staccato.
 *
 * `divulgacion-de-actualidad-writing` §4.2 lo dice como prohibición: «Nunca cuatro largas
 * seguidas». `divulgacion-de-mecanismo-writing` §6.4 lo dice como exigencia: «Dos oraciones
 * largas seguidas exigen una corta después». Son la misma forma vista desde los
 * dos lados, y ninguna clase de regla anterior la medía: `short-sentence-run`
 * caza la cadena de breves y dejaba pasar la cadena de largas, que es el
 * defecto contrario y también aplana el ritmo.
 */
export type LongSentenceRunRule = Common & {
  kind: 'long-sentence-run';
  /** Desde cuántas palabras cuenta como oración larga. */
  longWords: number;
  /** Cuántas largas seguidas tolera. Se marca al superarlo. */
  maxRun: number;
};

/**
 * Qué proporción del texto cae dentro de una banda de longitud.
 *
 * Es la clase que faltaba para hacer cumplir lo que las skills declaran con más
 * frecuencia y nadie medía. `divulgacion-para-actuar-writing` pide «una de cada tres oraciones
 * entre tres y diez palabras». `divulgacion-de-mecanismo-writing`, «las breves son alrededor de
 * una de cada cuatro». `divulgacion-de-actualidad-writing`, «la mitad del texto por debajo de
 * quince». `divulgacion-de-fundamentos-writing` da sus dos cuartiles. Todas son la misma medida
 * con distintos límites.
 *
 * Es advertencia y no error a propósito: una proporción sobre pocas oraciones
 * es ruido, y por eso `minSentences` existe. Un perfil que no se cumple no es
 * una falta, es una señal de que el texto no tiene la forma que dice tener.
 */
export type LengthBandRule = Common & {
  /** Límite inferior en palabras, inclusive. */
  min: number;
  /** Límite superior en palabras, inclusive. `Infinity` para no poner techo. */
  max: number;
  kind: 'sentence-length-band';
  /** Proporción mínima del total que tiene que caer dentro de la banda. */
  minShare?: number;
  /**
   * Proporción máxima, para las skills que declaran la banda como minoría.
   *
   * `critica-de-epoca-writing` §4 lo dice con las dos mitades: «La oración corta existe y es
   * minoría. Una de cada seis baja de diez palabras. No es el ritmo del texto,
   * es su acento». Con solo un piso, un texto hecho enteramente de frases cortas
   * pasaba, y ese es justo el defecto que la sección 15 llama letanía.
   */
  maxShare?: number;
  minSentences: number;
};

/**
 * La media de palabras por oración, dentro de la banda que la skill declara.
 *
 * Solo `divulgacion-de-fundamentos-writing` §10 la enuncia como rango cerrado, y con un motivo
 * medido: «Las medias por archivo van de 20,4 a 26,3, una banda muy estrecha
 * que ningún texto del corpus abandona». Una mediana la aproxima
 * `sentence-length-band`; una media no, porque la arrastra la cola.
 */
export type MeanLengthRule = Common & {
  kind: 'sentence-length-mean';
  min: number;
  max: number;
  minSentences: number;
};

/** Oraciones consecutivas que arrancan con la misma clase de fórmula. */
export type SentenceStartRunRule = Common & {
  kind: 'sentence-start-run';
  /** Se prueba contra el inicio de cada oración. Sin flag `g`. */
  pattern: RegExp;
  maxRun: number;
  /**
   * Además de la racha dentro del párrafo, avisa cuando el mismo conector abre
   * una oración en dos párrafos contiguos. `spanish-writing` §10.4 y el ítem 14
   * de su lista lo prometían y la medición solo miraba oraciones consecutivas.
   */
  entreParrafos?: boolean;
};

/** Párrafos que abren con una etiqueta breve. Es el patrón 37. */
export type ParagraphOpeningRule = Common & {
  kind: 'paragraph-opening';
  maxWords: number;
  /** Lo que hace de la apertura una etiqueta, normalmente la cópula. Sin flag `g`. */
  pattern: RegExp;
};

/**
 * Lo que el texto tiene que contener. Su ausencia es el defecto.
 *
 * Es el reverso de todas las demás. Un tono como fonda no se define solo por lo
 * que prohíbe: exige tuteo, preguntas retóricas y primera persona. Una regla que
 * solo sabe prohibir no puede comprobar eso.
 */
export type MustContainRule = Common & {
  kind: 'must-contain';
  /** Debe llevar los flags `g` y `u`. */
  pattern: RegExp;
  /** Cuántas coincidencias distintas hacen falta. */
  minDistinct: number;
  /** Solo se exige a textos de al menos esta cantidad de oraciones. */
  minSentences: number;
};

/** Proporción de oraciones que encajan en un patrón. */
export type RatioRule = Common & {
  kind: 'pattern-ratio';
  /** Se prueba contra cada oración. Sin flag `g`. */
  pattern: RegExp;
  /** Fracción máxima tolerada, de 0 a 1. */
  max: number;
  minSentences: number;
};

/**
 * Proporción mínima de oraciones que encajan en un patrón. El reverso de
 * `pattern-ratio`, y no una opción suya, porque la pregunta es otra: aquella
 * pone un techo a lo que sobra y esta un piso a lo que falta.
 *
 * Existe por el mismo hallazgo que `paragraph-length-spread`: lo que no se
 * pide, converge. Un tono cuyo corpus lleva punto y coma en una de cada cinco
 * oraciones, descrito solo en prosa y con la base poniéndole un techo, produjo
 * tres textos seguidos con una de cada treinta. La prosa decía «cabe holgado» y
 * el texto lo leyó como permiso, no como exigencia.
 *
 * El piso va deliberadamente lejos del techo de la base. Un tono que pidiera
 * lo que la base castiga sería un tono mal escrito, no una regla estricta.
 */
export type RatioFloorRule = Common & {
  kind: 'pattern-ratio-floor';
  /** Se prueba contra cada oración. Sin flag `g`. */
  pattern: RegExp;
  /** Fracción mínima, de 0 a 1. Se marca por debajo. */
  minShare: number;
  minSentences: number;
};

/**
 * Comillas inglesas usadas como primer nivel.
 *
 * No se puede con una regex: hay que recorrer el texto llevando la cuenta de si
 * se está dentro de unas angulares. En segundo nivel las inglesas son correctas,
 * y esa diferencia solo la ve un escaneo con estado.
 */
export type QuoteLevelRule = Common & {
  kind: 'quote-level';
};

/**
 * El texto debe alternar oraciones breves y largas, no igualarlas.
 *
 * Ni `comunicacion-formal-impersonal-writing` ni `divulgacion-por-lo-concreto-writing` declaran un número para esto: los dos
 * piden variar la longitud y ninguno dice cuánto. Los umbrales se toman
 * prestados del §4 de `humanizar-espanol`, que sí los fija: «oraciones breves
 * de seis a diez palabras junto a oraciones largas de veinticinco o más».
 *
 * Como el número es prestado y no declarado por el tono, estas reglas avisan y
 * no bloquean.
 */
export type LengthSpreadRule = Common & {
  kind: 'sentence-length-spread';
  /** Hasta cuántas palabras cuenta como breve. */
  shortWords: number;
  /** Desde cuántas cuenta como larga. */
  longWords: number;
  minSentences: number;
};

/**
 * Varias señales de estilo distintas en el mismo texto. Es la primera regla que
 * agrega a otras en vez de mirar el texto, y la única que bloquea por coincidencia.
 *
 * Existe por un principio de la investigación (R17): ninguna señal estilística
 * sola atribuye autoría ni justifica un bloqueo, y sí lo hace su coincidencia.
 * El catálogo de patrones de IA lo dice sobre el vocabulario: «No están prohibidas de
 * forma absoluta, pero su acumulación es una firma. Cuando veas varias en un
 * mismo pasaje, reescribe».
 *
 * **Pasaje.** Es una ventana deslizante de `ventana` párrafos consecutivos (3),
 * no el documento entero: la decisión D3 habla de señales que coinciden «en el
 * mismo pasaje». Se cuentan las reglas distintas de `senales` que dispararon
 * dentro de cada ventana y se reporta la peor. Tres señales repartidas en los
 * párrafos 1, 5 y 9 no se combinan. Si el texto tiene menos párrafos que la
 * ventana, la ventana es el texto entero. Una misma regla repetida veinte veces
 * cuenta una vez. Una señal que se mide sobre el documento y no tiene lugar
 * propio (como `humanizar-varia-longitud`, que es una estadística global) no
 * pertenece a ningún pasaje y no cuenta en ninguna ventana: su propio aviso
 * sigue donde estaba, pero no completa un racimo local.
 *
 * Con `reforzarEn` señales el aviso sube a «reforzado» y sigue siendo
 * `warning`. Con `bloquearEn` o más, el hallazgo es `error`, y por eso `severity`
 * de esta clase es siempre `error`: es la excepción declarada a la política de
 * severidad (L19). Cada señal suelta sigue siendo `warning`.
 *
 * Los dos umbrales son provisionales (D1) y la regla lo declara siempre.
 */
export type SignalClusterRule = Common & {
  kind: 'signal-cluster';
  /** Ids de las reglas que cuentan como señal. Cada una tiene que ser `warning`. */
  senales: readonly string[];
  /** Cuántas señales distintas refuerzan el aviso. */
  reforzarEn: number;
  /** Cuántas señales distintas bloquean. Mayor que `reforzarEn`. */
  bloquearEn: number;
  /** Párrafos consecutivos de la ventana deslizante. Provisional como los umbrales. */
  ventana: number;
};

/** Qué se mide sobre el documento entero en una `DocumentFrequencyRule`. */
export type MedidaDeDocumento =
  | 'dos-puntos'
  | 'conectores'
  | 'parrafos-con-conector'
  | 'dispersion-de-oracion';

export const MEDIDAS_DE_DOCUMENTO: readonly MedidaDeDocumento[] = [
  'dos-puntos',
  'conectores',
  'parrafos-con-conector',
  'dispersion-de-oracion',
];

/**
 * Una frecuencia medida sobre el documento entero, siempre provisional.
 *
 * Con `max` es un techo y avisa al superar su valor (el techo mismo no avisa).
 * Sin `max` solo cuenta: la investigación dice «calibrar» y no da cifra, y una
 * cifra inventada no puede ni avisar. Esas reglas informan el recuento y nunca
 * producen un hallazgo. Las filas R de la investigación no dan ninguna muestra
 * mínima, así que no hay pisos de palabras, párrafos ni oraciones sacados de
 * ella.
 *
 * Unidades: `dos-puntos` y `conectores`, por cada mil palabras;
 * `parrafos-con-conector`, fracción de párrafos de prosa de 0 a 1;
 * `dispersion-de-oracion`, desviación típica y coeficiente de variación de
 * las palabras por oración (no admite `max`: la señal es la dispersión baja).
 */
export type DocumentFrequencyRule = Common & {
  kind: 'document-frequency';
  medida: MedidaDeDocumento;
  max?: number;
  /**
   * Piso de cordura, no de investigación: entero positivo que evita medir sobre
   * una muestra degenerada (1 de 1 párrafo es el 100 %; una dispersión necesita
   * 2 oraciones). Se cuenta en palabras, párrafos u oraciones según la medida.
   */
  minimo: number;
  /** El inventario declarado de conectores. Solo las dos medidas de conectores. Flags `g` y `u`. */
  inventario?: RegExp;
};

/**
 * Las comprobaciones de APA que miran el texto como cita, referencia o bloque.
 * Cada una es una función de `src/apa.ts`: no se pueden expresar con un patrón
 * porque cruzan el cuerpo con la lista de referencias o cuentan palabras dentro
 * de una cita.
 */
export type ComprobacionApa =
  | 'et-al-escritura'
  | 'citas-numero-de-autores'
  | 'cita-larga-en-linea'
  | 'bloque-punto-final'
  | 'doi-formato'
  | 'autores-en-referencia'
  | 'et-al-tipografia'
  | 'conector-de-autores'
  | 'sin-fecha'
  | 'correspondencia'
  | 'sigla-corporativa'
  | 'localizador-ausente'
  | 'bloque-de-cita'
  | 'desambiguacion'
  | 'cita-sin-coma'
  | 'separador-decimal'
  | 'cursiva-en-prosa';

export const COMPROBACIONES_APA: readonly ComprobacionApa[] = [
  'et-al-escritura',
  'citas-numero-de-autores',
  'cita-larga-en-linea',
  'bloque-punto-final',
  'doi-formato',
  'autores-en-referencia',
  'et-al-tipografia',
  'conector-de-autores',
  'sin-fecha',
  'correspondencia',
  'sigla-corporativa',
  'localizador-ausente',
  'bloque-de-cita',
  'desambiguacion',
  'cita-sin-coma',
  'separador-decimal',
  'cursiva-en-prosa',
];

export type ApaRule = Common & {
  kind: 'apa-check';
  comprobacion: ComprobacionApa;
};

/**
 * Las comprobaciones de APA que miran la estructura y maquetación de un
 * documento `.docx` o `.tex` (márgenes, interlineado, sangría, encabezados,
 * lista de referencias, tablas y figuras). Solo corren con `--pasada apa`
 * sobre archivos `.docx` o `.tex`.
 */
export type ComprobacionApaDocumento =
  | 'maquetacion'
  | 'encabezados'
  | 'referencias-estructura'
  | 'tablas-y-figuras';

export const COMPROBACIONES_APA_DOCUMENTO: readonly ComprobacionApaDocumento[] = [
  'maquetacion',
  'encabezados',
  'referencias-estructura',
  'tablas-y-figuras',
];

export type ApaDocumentoRule = Common & {
  kind: 'apa-documento';
  comprobacion: ComprobacionApaDocumento;
};

export type Rule =
  | PatternRule
  | SentenceLengthRule
  | DensityRule
  | ParagraphLengthRule
  | ParagraphSpreadRule
  | ShortSentenceRunRule
  | LongSentenceRunRule
  | LengthBandRule
  | MeanLengthRule
  | SentenceStartRunRule
  | ParagraphOpeningRule
  | ParagraphOpeningRatioRule
  | MustContainRule
  | RatioRule
  | RatioFloorRule
  | QuoteLevelRule
  | LengthSpreadRule
  | SignalClusterRule
  | DocumentFrequencyRule
  | ApaRule
  | ApaDocumentoRule;

/** Un tono es un conjunto de reglas propias más un nombre, registro y categoría. */
export type Tone = {
  id: string;
  /** Carpeta de la skill que lo declara. */
  skill: string;
  /** Categoría funcional a la que pertenece este tono (C33, §2.2). */
  categoria: CategoriaId;
  /** Para quién suena el tono. Lo leen las reglas con `registros`. */
  registro: Registro;
  rules: Rule[];
};

// Imperativo del voseo, solo y con pronombre. La lista no tenía ninguno, y el
// propio verificador sugería «ponela dentro del párrafo» sin que nada lo
// marcara. Van solo las formas que no son otra palabra: el imperativo de los
// verbos en -ir coincide con la primera persona del pretérito («escribí»,
// «salí», «pedí», «elegí»), así que de esos entran solo «decí» y «vení», cuyo
// pretérito es «dije» y «vine». «bebé» queda fuera porque es un sustantivo.
export const IMPERATIVOS_DEL_VOSEO = [
  'mirá',
  'usá',
  'buscá',
  'probá',
  'dejá',
  'sacá',
  'evitá',
  'cambiá',
  'pensá',
  'esperá',
  'avisá',
  'contá',
  'tomá',
  'andá',
  'poné',
  'hacé',
  'tené',
  'leé',
  'volvé',
  'decí',
  'vení',
  'ponela',
  'ponelo',
  'ponelas',
  'ponelos',
  'hacelo',
  'hacela',
  'decime',
  'decile',
  'decilo',
  'contame',
  'mostrame',
  'avisame',
  'dejame',
  'llamame',
  'esperame',
  'pasame',
  'mirala',
  'miralo',
  'sentate',
  'quedate',
];

// Marcas de tuteo y voseo. Se listan solo las inequívocas: «te» y «tu» quedan
// fuera porque aparecen en usos que no son interpelación directa.
//
// El voseo entra junto al tuteo. Las skills hablaban de «tutear», pero el ítem
// que esta lista hace cumplir pide «usted», y el voseo tampoco lo es. Dejarlo
// pasar habría abierto un agujero del tamaño de media Latinoamérica.
const MARCAS_DE_SEGUNDA_PERSONA = [
  // Tuteo
  'tú',
  'ti',
  'contigo',
  'tuyo',
  'tuya',
  'tuyos',
  'tuyas',
  'tienes',
  'puedes',
  'sabes',
  'quieres',
  'debes',
  'haces',
  'piensas',
  // El presente con que se le contesta a quien hizo un pedido. «mandas» queda
  // fuera porque también es sustantivo («las mandas del testamento»).
  'pides',
  'dices',
  'necesitas',
  'prefieres',
  'escribes',
  'usas',
  'fíjate',
  'acuérdate',
  // Pretérito. La lista no tenía ninguno, y un agente respondió «lo pediste» y
  // «lo solicitaste» sin que nada lo marcara. Van las formas con que se le
  // contesta a un usuario, una por una: ningún sufijo. «-iste» y «-aste»
  // habrían marcado «triste», «existe», «insiste», «consiste», «chiste»,
  // «contraste» y «desgaste».
  //
  // Quedan fuera dos formas que también son otra palabra. «viste» es además
  // «vestir» en tercera persona («se viste») y un sustantivo («de mucho
  // viste»). «diste» es además el subjuntivo de «distar» en primera y tercera
  // persona («aunque el resultado diste de lo previsto»).
  //
  // El voseo no necesita su propia tanda: su pretérito es el mismo del tuteo,
  // «vos pediste», así que estas formas lo cubren. La variante popular
  // «pedistes» no es norma de ninguno de los dos y no se lista.
  'pediste',
  'solicitaste',
  'dijiste',
  'quisiste',
  'hiciste',
  'escribiste',
  'mencionaste',
  'indicaste',
  'enviaste',
  'preguntaste',
  'elegiste',
  'nombraste',
  'fuiste',
  'estuviste',
  'tuviste',
  'pudiste',
  'supiste',
  'viniste',
  'pusiste',
  'trajiste',
  'leíste',
  'dejaste',
  'usaste',
  'compartiste',
  'pasaste',
  'adjuntaste',
  'señalaste',
  // Voseo
  'vos',
  'sos',
  'tenés',
  'podés',
  'sabés',
  'querés',
  'debés',
  'hacés',
  'pensás',
  'decís',
  'venís',
  'fijate',
  'acordate',
  ...IMPERATIVOS_DEL_VOSEO,
];

// Segunda persona del plural peninsular. Pronombre, posesivo y morfología
// verbal. El átono «os» no entra en esta lista: como palabra suelta es
// ambigua en textos que citan latín o siglas, y va aparte con su propio
// contexto.
const MARCAS_PENINSULARES = [
  'vosotros',
  'vosotras',
  'vuestro',
  'vuestra',
  'vuestros',
  'vuestras',
  'habéis',
  'tenéis',
  'sois',
  'podéis',
  'queréis',
  'hacéis',
  'estáis',
  'sabéis',
  'veis',
  'vais',
  // «venís» y «decís» son a la vez plural peninsular y voseo. Los cubre
  // `tratamiento-de-usted`, que los nombra por lo que son en América.
  'estabais',
  'teníais',
  'podíais',
  'seríais',
  'tendréis',
  'podréis',
  'seréis',
  'habréis',
  'hagáis',
  'tengáis',
  'seáis',
  'podáis',
  'sepáis',
  'queráis',
  // Imperativos de segunda del plural. El §9.1 de la base los nombra uno por
  // uno y esta lista no los tenía, así que la prosa declaraba una prohibición
  // que el dato no hacía cumplir. Es el defecto exacto que el gate existe para
  // encontrar, y se le escapó porque el gate ata regla e ítem, no regla y
  // contenido del ítem.
  //
  // No se usa un patrón de sufijo `-ad`, `-ed` ni `-id`: chocaría con
  // «verdad», «pared», «Madrid» y media lengua. Solo entran formas verbales
  // que no admiten otra lectura.
  'mirad',
  'fijaos',
  'fijaros',
  'apoyadlo',
  'apoyadla',
  'dadle',
  'dadme',
  'dadnos',
  'escribidme',
  'escuchad',
  'pensad',
  'recordad',
  'imaginad',
  'dejadme',
  'dejadlo',
  'venid',
  'poned',
  'haced',
  'tomad',
  'esperad',
  'perdonad',
  'sabed',
  'atended',
  'seguidme',
  'contadme',
  'decidme',
  'os lo',
  'os la',
  'os he',
  'os han',
  'os voy',
  'os dejo',
  'os cuento',
  'os digo',
  'os pido',
  'os quiero',
  'os invito',
  'os recuerdo',
  'os parece',
  'os gusta',
  'os haya',
  'se os',
];

// ---------------------------------------------------------------------------
// Capa base: rige siempre, con cualquier tono.
// ---------------------------------------------------------------------------

/**
 * El inventario declarado de conectores que miden las reglas de frecuencia (R50 y
 * R52). Son los trece de `conectores-de-molde-seguidos`, que el catálogo ya
 * declara como de molde. Es la única lista: el patrón de `conectores-de-molde-seguidos`
 * y el inventario de las frecuencias salen de ella.
 */
export const CONECTORES_DE_MOLDE = [
  'además',
  'asimismo',
  'por otro lado',
  'por su parte',
  'en este sentido',
  'cabe destacar que',
  'cabe señalar que',
  'por consiguiente',
  'de igual manera',
  'de igual forma',
  'en consecuencia',
  'no obstante',
  'sin embargo',
] as const;

/**
 * Las reglas que cuentan como señal del racimo: las filas C2 a C9 de la propuesta.
 * `evals/severidad.ts` comprueba que esta lista y esas filas coinciden.
 */
export const SENALES_DEL_RACIMO = [
  'inflacion-de-significancia',
  'atribuciones-vagas',
  'secciones-de-molde',
  'frases-de-relleno',
  'relleno-especulativo',
  'senalizacion',
  'notoriedad-y-cobertura',
  'exceso-de-atenuacion',
  'conclusiones-positivas',
  'gerundios-apilados',
  'staccato',
  'humanizar-varia-longitud',
  'apertura-de-etiqueta',
  'aperturas-retoricas',
  'andamiaje-vacio',
  'aperturas-de-molde',
  'vocabulario-de-ia',
  'paralelismos-negativos',
] as const;

// Evidencia de cita que exime a un apellido homónimo de un mes, día o estación
// (reglas `mayusculas-de-calendario` y `calendario-dudoso`). Ver sus comentarios.
const CAL = String.raw`(?:Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Setiembre|Octubre|Noviembre|Diciembre|Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo|Primavera|Verano|Otoño|Invierno)(?!\p{L})`;
const CAL_PARTICULA = String.raw`(?:de|del|la|las|los|van|von|der|den|da|do|di|le)`;
const CAL_APELLIDO = String.raw`(?:${CAL_PARTICULA}\s+)*\p{Lu}[\p{L}'’-]*`;
const CAL_ET_AL = String.raw`(?:,?\s+(?:\*\*|__|\*|_)?et\s+al\.(?:\*\*|__|\*|_)?)`;
const CAL_ANIO = String.raw`(?:\d{4}[a-z]?|s\.\s?f\.)`;
const CAL_LOCALIZADOR = String.raw`(?:pp?\.|párrs?\.|secc?\.|cap\.|fig\.|diap\.|min\.|§|\d{1,2}:\d{2})[^();\n]*`;
const CAL_COLA_ANIO = String.raw`${CAL_ANIO}(?:\s*,\s*(?:${CAL_ANIO}|${CAL_LOCALIZADOR}))*`;
const CAL_MAS_AUTORES = String.raw`(?:(?:\s+|,\s*|\s+(?:y|e|&)\s+)${CAL_APELLIDO}){0,5}${CAL_ET_AL}?`;
const CAL_PREFIJO_PAR = String.raw`(?:[Vv]éase|[Vv]er|[Cc]f\.|[Pp]\.\s?ej\.,?|[Pp]or\s+ejemplo,?|[Ee]\.\s?g\.,?|[Cc]omo\s+se\s+cit[óo]\s+en|[Cc]itado\s+en)\s+`;
const CAL_PREPOSICION_FECHA = String.raw`(?<!\p{L})(?:[Ee]n|[Dd]e|[Dd]el|[Ee]l|[Ll]a|[Ll]as|[Ll]os|[Dd]urante|[Dd]esde|[Hh]asta|[Ee]ntre|[Pp]ara|[Hh]acia|[Tt]ras)\s+`;
const CAL_AUTOR_PREVIO = String.raw`(?<!${CAL_PREPOSICION_FECHA})(?<!\p{Lu}[\p{L}'’-]*,\s*)(?<!\p{Lu}[\p{L}'’-]*\s+(?:y|e|&)\s+)(?:${CAL_APELLIDO}(?:,\s*|\s+(?:y|e|&)\s+)){1,5}`;
const CAL_INTRO_NARRATIVA = String.raw`(?<!\p{L})(?:[Ss]egún|[Dd]e\s+acuerdo\s+con|(?:(?:[Tt]al|[Aa]sí)\s+)?[Cc]omo\s+(?:señala|indica|afirma|propone|sostiene|explica|demuestra|muestra|advierte|plantea|observa|dice|apunta|concluye|refiere|expone|argumenta|destaca|describe|reporta|sugiere|documenta|analiza|registra|comprueba|confirma|establece|defiende|resume|cita|anota|recoge|menciona|señaló|indicó|afirmó|propuso|sostuvo|explicó|demostró|mostró|advirtió|planteó|observó|dijo|apuntó|concluyó|refirió|expuso|argumentó|destacó|describió|reportó|sugirió|documentó|analizó|registró|comprobó|confirmó|estableció|defendió|resumió|citó|anotó|recogió|mencionó)(?:n|ron)?)\s+`;
const CAL_EN_REFERENCIAS = String.raw`(?:^|\n)[ \t]{0,3}(?:#{1,6}[ \t]+)?(?:\*\*|\*|_)?(?:[Ll]ista de referencias|[Rr]eferencias)(?:\*\*|\*|_)?[ \t]*:?[ \t]*\r?\n(?:(?![ \t]{0,3}#{1,6}[ \t]+)[^\n]*\r?\n)*`;
const CAL_PREFIJO_REF = String.raw`${CAL_EN_REFERENCIAS}[ \t]*(?:(?:[-*+][ \t]+|\d+\.[ \t]+)?|(?:[-*+][ \t]+|\d+\.[ \t]+)?\p{L}[^\n]*,\s*\p{Lu}\.(?:[\s-]*\p{Lu}\.)*(?:,\s*(?:(?:y|e|&|\.{3}|\.\s\.\s\.|…)\s+)?|\s+(?:y|e|&)\s+))`;
const CAL_ADELANTE_REF = String.raw`${CAL}(?:\s+(?:(?:${CAL_PARTICULA}|y|e)\s+)*\p{Lu}[\p{L}'’-]*)*,\s*\p{Lu}\.(?:[\s-]*\p{Lu}\.)*[^\n()]*\(\s*${CAL_ANIO}(?:,[^)\n]*)?\)\.`;

// Lo que parece una lista de autores y es una fecha: dos palabras de calendario
// seguidas («Marzo y Abril») o, dentro del paréntesis, un nombre con coma antes
// del mes y el año («Bogotá, Abril, 2020»), que APA no admite como lista porque
// le falta la «y». Fuera del paréntesis esa coma puede ser de la prosa.
const CAL_SEP = String.raw`(?:\s*,\s*(?:(?:y|e|&)\s+)?|\s+(?:y|e|&)\s+)`;
const CAL_ES_FECHA = String.raw`(?<=(?<!\p{L})${CAL}${CAL_SEP})|(?=${CAL}${CAL_SEP}${CAL})|(?<=${CAL_APELLIDO},\s+)(?=${CAL}\s*,\s*${CAL_ANIO})`;

// Formas de cita que dejan la duda entre apellido y fecha.
const CAL_EN_PARENTESIS = String.raw`(?=${CAL}${CAL_MAS_AUTORES},\s*${CAL_COLA_ANIO}\s*[;)])`;
const CAL_CITA_DUDOSA =
  String.raw`${CAL_EN_PARENTESIS}(?<=(?:\(|;\s*)(?:${CAL_PREFIJO_PAR})?(?:${CAL_APELLIDO}(?:\s+${CAL_APELLIDO}){0,2}(?:,\s*|\s+(?:y|e|&)\s+)){0,5})|` +
  String.raw`(?=${CAL}${CAL_MAS_AUTORES}\s*\(\s*${CAL_COLA_ANIO}\s*\))(?<=${CAL_INTRO_NARRATIVA}|${CAL_AUTOR_PREVIO})`;

// Formas en las que solo puede ser un apellido: antes de «et al.» y en una referencia.
const CAL_ANTE_ET_AL = String.raw`${CAL}(?:\s+${CAL_APELLIDO}){0,3}${CAL_ET_AL}`;
const CAL_APELLIDO_SEGURO =
  String.raw`(?=${CAL_ANTE_ET_AL}\s*\(\s*${CAL_COLA_ANIO}\s*\))(?<!${CAL_PREPOSICION_FECHA})|` +
  String.raw`(?=${CAL_ADELANTE_REF})(?<=${CAL_PREFIJO_REF})`;

// Los dos patrones parten de las mismas formas: el error salta las citas y el
// aviso las recoge, salvo el apellido seguro. El aviso mira además la palabra
// pegada a «(» o «;», donde el error no llega.
const CAL_TRAS_PALABRA = String.raw`[\p{Ll},]\s+(?=${CAL})`;

const PATRON_CALENDARIO = new RegExp(
  String.raw`${CAL_TRAS_PALABRA}(?!(?!${CAL_ES_FECHA})(?:${CAL_CITA_DUDOSA}|${CAL_APELLIDO_SEGURO}))${CAL}`,
  'gu',
);

const PATRON_CALENDARIO_DUDOSO = new RegExp(
  String.raw`(?:${CAL_TRAS_PALABRA}(?:${CAL_CITA_DUDOSA})|[(;]\s*${CAL_EN_PARENTESIS})(?!${CAL_ES_FECHA})(?!${CAL_ANTE_ET_AL})${CAL}`,
  'gu',
);

export const BASE_RULES: Rule[] = [
  {
    id: 'no-raya',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Raya, semirraya y el doble guion que la imita. El guion simple entre
    // palabras («teórico-práctico») es legítimo y queda fuera a propósito.
    pattern: /[—–]|(?<![\p{L}\d-])--(?![\p{L}\d-])/gu,
    message: 'La raya y el guion largo están prohibidos por estilo de la casa, en todo tono y todo género. No es una norma de la RAE.',
    fix: 'Sustituir por punto y oración nueva, coma para un inciso breve, dos puntos para una explicación, o paréntesis.',
    source: 'spanish-writing §6.6',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿No queda ninguna raya ni guion largo en el texto?',
      },
      // El catálogo de señales de IA la declara por su cuenta. Es la misma
      // prohibición, y esta regla la hace cumplir para las dos.
      { skill: 'anti-slop-espanol', item: 'La raya (—) calcada del inglés: elimínala' },
    ],
  },
  // Los portadores invisibles son el único defecto del catálogo que no se
  // detecta leyendo, y por eso son el caso más claro de algo que solo una
  // máquina puede vigilar. Van en la base y no en la pasada: un carácter de
  // ancho cero está mal se haya pedido humanizar o no, y la pasada solo corre
  // cuando el usuario la nombra.
  //
  // Se parten en dos reglas y la línea que las separa es normativa, no de
  // gusto. Lo que no se ve nunca hace falta en español y es error. Los espacios
  // que sí existen en tipografía son advertencia, porque el contexto decide, y
  // dos de ellos quedan fuera del patrón: la § 9 de la base pide el fino como
  // separador de miles y el duro para que no se parta un «25 %». Una regla que
  // los marcara estaría contradiciendo a la capa que dice ser.
  {
    id: 'sin-portadores-invisibles',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Ancho cero y uniones, marcas y aislamientos bidireccionales, blando y
    // CGJ, los tres que el estándar dibuja en blanco, los caracteres de
    // etiqueta y los no caracteres de todos los planos.
    // Van con escape y no con el carácter puesto, y no es estilo: pegados de
    // verdad, esta línea se vería como un par de corchetes vacíos y nadie
    // podría revisar qué prohíbe ni notar que alguien le quitó uno.
    pattern: new RegExp(
      '[\\u200B-\\u200F\\u2060-\\u2065\\uFEFF\\u00AD\\u034F\\u061C]' +
        '|[\\u202A-\\u202E\\u2066-\\u2069]' +
        '|[\\u180E\\u180F\\u3164\\uFFA0]' +
        '|[\\u{E0000}-\\u{E007F}]' +
        '|[\\uFDD0-\\uFDEF\\uFFFE\\uFFFF]',
      'gu',
    ),
    message:
      'Carácter invisible en esta columna. No se ve al leerlo, y rompe la búsqueda, el conteo de palabras y la comparación entre versiones.',
    fix: 'Borrarlo. No se sustituye por nada: si el hueco pedía un espacio, va un espacio normal.',
    source: 'spanish-writing §6.8',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿No queda ningún carácter invisible: ancho cero, marca bidireccional, etiqueta, no carácter o espacio exótico sin uso normativo?',
      },
      // El catálogo de señales de IA lo declara por su cuenta, igual que la
      // raya. Una prohibición, una regla, dos skills que la enuncian.
      { skill: 'anti-slop-espanol', item: 'Caracteres invisibles: bórralos' },
    ],
  },
  {
    id: 'espacio-exotico',
    kind: 'forbidden-pattern',
    severity: 'warning',
    // Todo lo que ocupa como un espacio sin serlo, menos los dos que la norma
    // pide. U+2009 (fino) y U+00A0 (duro) están deliberadamente fuera del
    // rango: el primero por el separador de miles, el segundo por el «25 %».
    // El rango salta del U+2008 al U+200A a propósito: en medio está el fino.
    pattern: new RegExp('[\\u2000-\\u2008\\u200A\\u202F\\u205F\\u3000]', 'gu'),
    message:
      'Espacio que no es el espacio normal y que la norma no pide acá. Suele venir de copiar y pegar.',
    fix: 'Sustituir por un espacio normal, o decir en la entrega por qué este texto lo necesita.',
    source: 'spanish-writing §6.8',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿No queda ningún carácter invisible: ancho cero, marca bidireccional, etiqueta, no carácter o espacio exótico sin uso normativo?',
      },
    ],
  },
  // El punto y coma estuvo prohibido y ya no lo está. La prohibición era una
  // decisión de casa, no una norma, y la RAE lo describe en la Ortografía
  // (2010) § 3.3.3. Lo que se mide ahora es el uso, en tres reglas: dos de
  // forma, que son inequívocas, y una de frecuencia, que es la que vigila el
  // abuso.
  {
    id: 'punto-y-coma-mayuscula',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Después de punto y coma va minúscula, salvo nombre propio. Un patrón
    // amplio del tipo `;\s+\p{Lu}` marcaría «...; España decidió otra cosa»,
    // que es correcto. Por eso solo entran palabras que nunca abren un nombre
    // propio, con la misma lógica con que `coloquialismos` dejó fuera «de una».
    //
    // La primera versión de esta lista traía los artículos y los indefinidos, y
    // eso era el mismo error que dice evitar: «El Salvador», «La Habana», «Los
    // Andes», «Al Pacino», «El extranjero», «Un mundo feliz». El artículo es
    // justamente la palabra que más nombres propios y más títulos abre en
    // español. Fuera los doce: El, La, Los, Las, Un, Una, Unos, Unas, Al, Del,
    // De y Lo.
    pattern:
      /;\s+(?:Es|Son|Era|Eran|Se|No|Sin|Por|Para|Esto|Esta|Este|Estos|Estas|Eso|Esa|Ese|Cuando|Aunque|Pero|Además|Ahora|Le|Les|Su|Sus|Si|Que|Como|Más|Menos|También|Tampoco|Todo|Toda|Todos|Todas|Nunca|Siempre|Hay|Hubo|Nada|Nadie|Cada|Otro|Otra|Otros|Otras|Tras|Desde|Hasta|Entre|Sobre|Bajo|Ante)(?!\p{L})/gu,
    message: 'Mayúscula después de punto y coma.',
    fix: 'Va minúscula, salvo nombre propio. Si lo que sigue es una oración nueva y sin relación estrecha con la anterior, el signo correcto es el punto.',
    source: 'spanish-writing §6.7',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿El punto y coma va seguido de minúscula y pegado a la palabra anterior?',
      },
    ],
  },
  {
    id: 'punto-y-coma-espaciado',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Espacio delante, o ninguno detrás. El punto y coma al final de línea es
    // legítimo y por eso el segundo caso exige una letra pegada.
    pattern: /\s;|;(?=\p{L})/gu,
    message: 'Espaciado incorrecto del punto y coma.',
    fix: 'Va pegado a la palabra anterior y separado de la siguiente por un espacio: «no es pobreza; es precisión».',
    source: 'spanish-writing §6.7',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿El punto y coma va seguido de minúscula y pegado a la palabra anterior?',
      },
    ],
  },
  {
    id: 'punto-y-coma-abusado',
    kind: 'pattern-ratio',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: /;/u,
    // Se cuentan oraciones que lo llevan, no apariciones. La diferencia
    // importa: una enumeración de miembros con comas internas acumula quince
    // punto y coma dentro de una sola oración y es el primer uso correcto del
    // §6.7. Una regla que contara apariciones por párrafo marcaría justo el
    // caso bueno.
    //
    // El techo sale de medir el §6.7 contra prosa que lo usa bien: el
    // catálogo de `anti-slop-espanol` va en 0,066 y esta base en 0,003. Un
    // quinto deja sitio de sobra y solo se alcanza cuando el signo dejó de
    // separar y se volvió pausa decorativa. Por ser un número elegido y no
    // declarado por la RAE, avisa en vez de bloquear.
    max: 0.2,
    minSentences: 8,
    message: 'El punto y coma aparece en más de una de cada cinco oraciones.',
    fix: 'Dejarlo donde separa miembros con comas internas o une dos oraciones de relación estrecha. En el resto, punto y oración nueva, o dos puntos si el segundo miembro explica al primero.',
    source: 'spanish-writing §6.7',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿El punto y coma aparece en no más de una de cada cinco oraciones?',
      },
    ],
  },
  {
    id: 'andamiaje-vacio',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'es importante destacar que',
      'es importante señalar que',
      'cabe destacar que',
      'cabe señalar que',
      'cabe resaltar que',
      'cabe mencionar que',
      'vale la pena mencionar que',
      'vale la pena destacar que',
      'resulta fundamental subrayar que',
      'resulta importante destacar que',
    ]),
    message: 'Andamiaje vacío: anuncia que algo importa en lugar de decirlo.',
    fix: 'Suprimir la fórmula sin sustituto. «Es importante destacar que los datos muestran una caída» es «Los datos muestran una caída».',
    source: 'spanish-writing §11.7',
    checklist: [
      { skill: 'spanish-writing', item: '¿El vocabulario evita las palabras y expresiones prohibidas?' },
      { skill: 'anti-slop-espanol', item: 'Andamiaje vacío' },
    ],
  },
  {
    id: 'aperturas-de-molde',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'en la actualidad',
      'hoy en día',
      'a lo largo de la historia',
      'desde tiempos inmemoriales',
      'en un mundo cada vez más',
      'en un mundo donde',
      'en la era digital',
    ]),
    message: 'Apertura de molde: una generalidad de calendario en vez del asunto.',
    fix: 'Empezar por lo concreto. Si el dato es de 2019, decir 2019.',
    source: 'spanish-writing §11.8',
    checklist: [
      { skill: 'spanish-writing', item: '¿No hay introducciones genéricas ni cierres que se anuncien como cierre?' },
      { skill: 'anti-slop-espanol', item: 'Aperturas de molde' },
    ],
  },
  {
    id: 'cierres-anunciados',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // Por posición y no por palabra (D5). «En suma» no está: es válida en
    // cualquier posición, y la regla no la mide.
    posicion: 'cierre',
    pattern: frases([
      'en conclusión',
      'para concluir',
      'para cerrar',
      'en resumen',
      'en síntesis',
      'para finalizar',
      'en definitiva',
      'resumiendo',
    ]),
    message: 'Cierre anunciado: la fórmula abre el último párrafo o cierra el texto para declarar que cierra.',
    fix: 'El último párrafo cierra por su contenido. Retomar la idea central sin anunciarse.',
    source: 'spanish-writing §11.5',
    checklist: [
      { skill: 'spanish-writing', item: '¿No hay introducciones genéricas ni cierres que se anuncien como cierre?' },
      { skill: 'anti-slop-espanol', item: 'Cierres anunciados' },
      { skill: 'divulgacion-por-lo-concreto-writing', item: '¿Se evitó recapitular lo dicho y anunciar el cierre como cierre?' },
      {
        skill: 'argumentacion-contra-doctrina-writing',
        item: '¿El cierre remata en una consecuencia breve, sin recapitular ni anunciarse como cierre?',
      },
    ],
  },
  {
    id: 'signos-de-apertura',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Mira hacia atrás buscando el signo de apertura sin cruzar otro cierre.
    // Así «¿Vienes? Esperamos» no arrastra el ¿ a la oración siguiente.
    pattern: /(?<![¿¡][^?!¿¡]{0,300})[?!]/gu,
    message: 'Signo de cierre sin su apertura. El español exige ¿ y ¡.',
    fix: 'Abrir la interrogación o la exclamación donde empieza, no donde empieza la oración.',
    source: 'spanish-writing §4.4',
    checklist: [{ skill: 'spanish-writing', item: '¿Los signos ¿ y ¡ tienen apertura?' }],
  },
  {
    id: 'puntuacion-dentro-de-comillas',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Cubre las tres clases de comilla de cierre y los cuatro signos que van
    // fuera: punto, coma, punto y coma y dos puntos. Dos casos no se marcan. El
    // punto de «etc.» es de la abreviatura y no de la oración (K15), y los tres
    // puntos de una cita truncada son de la cita. La comilla recta solo cuenta
    // como de cierre si lo que sigue es un espacio o un signo: pegada a una
    // letra, abre, y marcarla sería un falso positivo.
    pattern: /(?<!\.\.|\betc)[.,;:][»”]|(?<!\.\.|\betc)[.,;:]"(?=[\s).,;:]|$)/gmu,
    message: 'La puntuación va fuera de las comillas de cierre.',
    fix: 'Correcto: «Esto es un ejemplo». Incorrecto: «Esto es un ejemplo.» El punto de «etc.» sí se queda dentro, porque es de la abreviatura.',
    source: 'spanish-writing §6.3',
    checklist: [
      { skill: 'spanish-writing', item: '¿La puntuación va fuera de las comillas de cierre?' },
    ],
  },
  {
    id: 'puntos-suspensivos',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Tres puntos, ni dos ni cuatro. El carácter «…» vale por los tres y se
    // acepta; lo que no se acepta es sumarle puntos. Un rango entre cifras
    // («1..10») y una ruta relativa («../») llevan dos puntos y no son esto.
    pattern: /(?<![\d./])\.{2}(?![\d./])|\.{4,}|…[.…]|\.…/gu,
    message: 'Los puntos suspensivos son exactamente tres, nunca dos ni cuatro o más.',
    fix: 'Escribir «...» o «…», sin sumar un punto: «Llegó tarde...» y no «Llegó tarde....».',
    source: 'spanish-writing §6.4',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los puntos suspensivos son exactamente tres, pegados a la palabra anterior, y sin «etc.» delante?',
      },
    ],
  },
  {
    id: 'puntos-suspensivos-espaciados',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Mira hacia atrás por una palabra y un espacio. Tras una coma («uno, dos,
    // ...»), tras un signo de apertura o al comienzo de la línea el espacio no
    // sobra, y por eso no se marca.
    pattern: /(?<=[\p{L}\p{N}][ \t]+)(?:\.{3}(?!\.)|…)/gu,
    message: 'Los puntos suspensivos van pegados a la palabra anterior.',
    fix: 'Quitar el espacio: «Llegó tarde...» y no «Llegó tarde ...».',
    source: 'spanish-writing §6.4',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los puntos suspensivos son exactamente tres, pegados a la palabra anterior, y sin «etc.» delante?',
      },
    ],
  },
  {
    id: 'etc-con-puntos-suspensivos',
    kind: 'forbidden-pattern',
    severity: 'error',
    // «Etc.» ya cierra la enumeración. Los puntos suspensivos dicen lo mismo, y
    // escribir los dos repite la abreviatura.
    pattern: /\betc\.{2,}|\betc\.?…/gu,
    message: '«Etc.» no lleva puntos suspensivos: la abreviatura ya deja la enumeración abierta.',
    fix: 'Dejar uno solo: «libros, revistas, etc.» o «libros, revistas...», sin sumar «etc.» a los puntos.',
    source: 'spanish-writing §6.4',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los puntos suspensivos son exactamente tres, pegados a la palabra anterior, y sin «etc.» delante?',
      },
    ],
  },
  {
    id: 'dos-puntos-tras-preposicion',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Una preposición o «como» pegada a los dos puntos no puede cerrar una
    // oración: el complemento queda partido. La preposición solo cuenta si
    // alguna palabra la precede en la línea, porque «De:» y «Para:» al
    // comienzo de una línea son etiquetas de encabezado. Tampoco se marca la letra suelta
    // de una opción cuando la precede el sustantivo que la rotula («opción a:»).
    pattern:
      /(?<=[\p{L},][ \t]+)(?<!\b(?:opción|caso|tipo|grupo|plan|clase|punto|parte|versión|figura|tabla|anexo|apartado|inciso|sección)[ \t]+)\b(?:a|ante|bajo|con|contra|de|del|desde|durante|en|entre|hacia|hasta|mediante|para|por|según|sin|sobre|tras|al|como)(?=:)/gu,
    message: 'Dos puntos tras una preposición o «como»: parten el complemento del resto de la oración.',
    fix: 'Quitar los dos puntos («trata de salud, empleo y vivienda»), o completar la oración con un anunciador antes de ellos («trata de los temas siguientes: salud, empleo y vivienda»).',
    source: 'spanish-writing §6.2',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los dos puntos van tras una oración completa o un anunciador, sin preposición ni verbo pegados, y con minúscula detrás?',
      },
    ],
  },
  {
    id: 'dos-puntos-tras-verbo',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // Advertencia y no error. Que un verbo copulativo o de contenido cierre la
    // oración con dos puntos es lo que la Ortografía desaconseja, pero no se
    // puede decir con una lista de formas si ahí hay una pausa discursiva que
    // el texto quiere. Los verbos de habla («dijo:», «afirma:») no están en la
    // lista, porque ante una cita los dos puntos son lo correcto.
    pattern:
      /(?<=\p{L}[ \t]+)\b(?:es|son|era|eran|fue|fueron|será|serán|sería|serían|está|están|estaba|estaban|estuvo|incluye|incluyen|incluía|incluían|contiene|contienen|consta|constan|compone|componen|comprende|comprenden|forman|tiene|tienen|hay|hubo|había|existe|existen|requiere|requieren|necesita|necesitan)(?=:)/gu,
    message:
      'Dos puntos entre el verbo y su complemento. Sin un elemento que anuncie («los siguientes», «lo siguiente», «tres factores»), el verbo queda separado de lo que completa.',
    fix: 'Quitar los dos puntos («los factores son clima, suelo y agua»), o anunciar la enumeración antes de ellos («los factores son los siguientes: clima, suelo y agua»).',
    source: 'spanish-writing §6.2',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los dos puntos van tras una oración completa o un anunciador, sin preposición ni verbo pegados, y con minúscula detrás?',
      },
    ],
  },
  {
    id: 'mayuscula-tras-dos-puntos',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // Advertencia: tras dos puntos va minúscula salvo cita, nombre propio,
    // fórmula o saludo epistolar, y ninguna regla distingue un nombre propio de
    // una palabra común. Por eso solo se marcan las palabras gramaticales, que
    // no son nombre propio. Los dos puntos al final de la línea (el saludo de
    // una carta) y los que abren una cita angular quedan fuera por cómo está
    // escrito el patrón.
    pattern:
      /(?<=\p{Ll}:[ \t]+)(?:El|La|Los|Las|Un|Una|Unos|Unas|Lo|Se|Es|Son|Y|O|Que|Si|No|En|De|Del|Al|Con|Por|Para|Sin|Su|Sus|Mi|Tu|Este|Esta|Estos|Estas|Ese|Esa|Eso|Esto|Cuando|Como|Hay|Ya|Pero)(?![\p{L}\p{N}])/gu,
    message: 'Mayúscula tras dos puntos. Detrás va minúscula, salvo una cita, un nombre propio, una fórmula o el saludo de una carta.',
    fix: 'Pasar a minúscula la palabra que sigue a los dos puntos: «hay una razón: la lluvia no paró».',
    source: 'spanish-writing §6.2',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los dos puntos van tras una oración completa o un anunciador, sin preposición ni verbo pegados, y con minúscula detrás?',
      },
    ],
  },
  {
    id: 'haber-impersonal',
    kind: 'forbidden-pattern',
    severity: 'error',
    // «Habían llegado» y «hubieron terminado» son perfectos legítimos, así que
    // solo se marca el impersonal seguido de cuantificador o sustantivo, que es
    // donde la concordancia sobra.
    pattern:
      /\bhan\s+habido\b|\bhabrían\s+habido\b|\b(?:habían|hubieron)\s+(?:muchos|muchas|varios|varias|algunos|algunas|pocos|pocas|unos|unas|bastantes|demasiados|demasiadas|más|menos|dos|tres|cuatro|cinco|problemas|casos|personas|razones|motivos)\b/giu,
    message: 'El «haber» impersonal no concuerda: va siempre en singular.',
    fix: '«Había muchas personas», «hubo problemas», «ha habido cambios».',
    source: 'spanish-writing §4.1',
    checklist: [{ skill: 'spanish-writing', item: '¿«Haber» impersonal está en singular?' }],
  },
  {
    id: 'calcos-del-ingles',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // Advertencia y no error (C22). Son calcos reconocidos, pero un diccionario
    // o la variedad del texto pueden recoger alguno con el sentido de que se
    // trate, y entonces es correcto. La lista decide por la forma, no por el
    // sentido, así que avisa.
    pattern: frases([
      'hacer sentido',
      'hace sentido',
      'hacen sentido',
      'hizo sentido',
      'en orden de',
      'bajo circunstancias',
      'bajo estas circunstancias',
      'jugar un papel',
      'juega un papel',
      'juegan un papel',
      'jugó un papel',
    ]),
    message:
      'Calco del inglés. Se deja si el diccionario académico o el diccionario de dudas lo recoge con ese sentido en la variedad del texto; si no, se sustituye.',
    fix: 'Salvo que lo recoja el diccionario con ese sentido: «tener sentido», «para lograr», «en estas circunstancias», «desempeñar un papel».',
    source: 'spanish-writing §5.5 y §5.6',
    checklist: [{ skill: 'spanish-writing', item: '¿No hay calcos del inglés?' }],
  },
  {
    id: 'aplicar-para',
    kind: 'forbidden-pattern',
    // Advertencia y no error: «aplicar para» es calco de «to apply for», pero
    // el diccionario académico puede recogerlo con ese sentido, y entonces es
    // correcto. Decidirlo depende de la variedad y del sentido, no de la forma.
    severity: 'warning',
    pattern: frases(['aplicar para', 'aplicó para', 'aplicaron para', 'aplicaré para']),
    message:
      '«Aplicar para» es calco de «to apply for» cuando significa «solicitar»; es correcto si el diccionario académico lo recoge con ese sentido en la variedad del texto, y no lo es si solo quiere decir «emplear».',
    fix: 'Si el sentido es «solicitar un puesto o una beca», valorar «postularse a». Si lo recoge el diccionario, dejarlo.',
    source: 'spanish-writing §5.5',
    checklist: [{ skill: 'spanish-writing', item: '¿No hay calcos del inglés?' }],
  },
  {
    id: 'pasiva-perifrastica',
    kind: 'forbidden-pattern',
    // Advertencia: §5.1 la limita, no la prohíbe. Se justifica cuando el agente
    // es relevante y se quiere enfatizar.
    severity: 'warning',
    pattern:
      /\b(?:fue|fueron|es|son|era|eran|será|serán|ha\s+sido|han\s+sido)\s+\p{L}+(?:ado|ada|ados|adas|ido|ida|idos|idas)\s+por\b/giu,
    message: 'Pasiva perifrástica: el español prefiere la activa o la pasiva refleja.',
    fix: '«El estudio fue realizado por los investigadores» es «Los investigadores realizaron el estudio» o «Se realizó el estudio».',
    source: 'spanish-writing §5.1',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Se prefiere voz activa o pasiva refleja sobre la pasiva perifrástica?',
      },
    ],
  },
  {
    id: 'mayusculas-de-calendario',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Solo cuando va precedido de palabra o coma, para no marcar el inicio de
    // oración, donde la mayúscula sí corresponde. Tampoco marca un apellido
    // homónimo («Abril», «Mayo», «Domingo») cuando hay evidencia de cita: un año
    // o «s. f.» que cierra un paréntesis de autor y año, que empieza en el apellido
    // o en una lista previa de autores; «Según/de acuerdo con/como señala» más el
    // nombre y «(2020)»; «et al.»; o una entrada «Apellido, I.» dentro de «Referencias». Un
    // paréntesis con año sin más no basta, y la preposición o el artículo de fecha
    // («en», «de», «el», «durante»...) delante lo anulan: «el 15 de Abril (2020)».
    // También lo anula una lista de fechas (`CAL_ES_FECHA`): «Marzo y Abril (2020)».
    pattern: PATRON_CALENDARIO,
    message: 'Meses, días y estaciones van en minúscula en español.',
    fix: '«15 de enero de 2024», «el lunes pasado», «en invierno».',
    source: 'spanish-writing §7',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Las mayúsculas son correctas (meses, días, gentilicios en minúscula)?',
      },
    ],
  },
  {
    id: 'calendario-dudoso',
    kind: 'forbidden-pattern',
    severity: 'warning',
    // Las citas que `mayusculas-de-calendario` no bloquea: «(Carnaval y Agosto,
    // 2024)» tiene la forma de «(Pérez y Agosto, 2024)» y ningún patrón las separa.
    pattern: PATRON_CALENDARIO_DUDOSO,
    message:
      'Puede ser un apellido o una fecha. Si es una fecha, va en minúscula; si es un apellido, se deja como está.',
    fix: '«(Carnaval y agosto, 2024)» si es una fecha; «(Pérez y Abril, 2019)» queda igual si es un apellido.',
    source: 'spanish-writing §7',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Las mayúsculas son correctas (meses, días, gentilicios en minúscula)?',
      },
    ],
  },
  {
    id: 'dequeismo-y-queismo',
    kind: 'forbidden-pattern',
    severity: 'error',
    pattern: frases([
      // Dequeísmo: «de» donde el verbo no lo rige.
      'pienso de que',
      'creo de que',
      'opino de que',
      'considero de que',
      'dijo de que',
      'resulta de que',
      'me dijo de que',
      'pensamos de que',
      'creemos de que',
      // Queísmo: falta el «de» que el régimen exige.
      'me olvidé que',
      'se olvidó que',
      'nos olvidamos que',
      'estoy seguro que',
      'estamos seguros que',
      'me acuerdo que',
      'se dio cuenta que',
      'me di cuenta que',
      'a pesar que',
      'con el fin que',
      'en caso que',
    ]),
    message: 'Dequeísmo o queísmo.',
    fix: 'Sustituir la cláusula por «eso» o «de eso». Si funciona con «de eso», hace falta «de que».',
    source: 'spanish-writing §4.6',
    checklist: [{ skill: 'spanish-writing', item: '¿No hay dequeísmo ni queísmo?' }],
  },
  // `numeros-en-espanol` y `mayusculas-de-titulo` se retiraron por decisión del
  // usuario (L44, corrección): el formato de los números y la mayúscula de los
  // títulos los decide el contexto del pedido, como APA o una guía institucional,
  // y no el verificador. Ninguna corre en la capa base. El separador decimal de
  // APA lo mide `apa-separador-decimal`, solo con esa capa.
  {
    id: 'comillas-de-primer-nivel',
    kind: 'quote-level',
    severity: 'error',
    message: 'Comillas inglesas usadas como primer nivel.',
    fix: 'El primer nivel son las angulares « ». Las inglesas quedan para el segundo, anidadas dentro de aquellas.',
    source: 'spanish-writing §6.3',
    checklist: [
      { skill: 'spanish-writing', item: '¿Las comillas son angulares « » como primer nivel, con las inglesas solo anidadas dentro?' },
    ],
  },
  {
    id: 'markdown-en-entrega',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Negrita, cursiva con asteriscos, encabezados y viñetas con rótulo. El
    // guion de viñeta suelto queda fuera: en prosa entregada es un guion.
    pattern: /\*\*[^*\n]+\*\*|(?<!\*)\*[^*\n]+\*(?!\*)|^#{1,6}\s|^\s*[-*+]\s+\*\*/gmu,
    message: 'Markdown en el texto entregado: negrita, cursiva, encabezado o lista con rótulo.',
    fix: 'Convertir a prosa corrida. «- **Rendimiento:** mejora» es «La actualización mejora el rendimiento».',
    source: 'spanish-writing §12.1',
    checklist: [
      { skill: 'spanish-writing', item: '¿No hay markdown, asteriscos ni negritas?' },
      { skill: 'anti-slop-espanol', item: 'Abuso de negrita' },
      { skill: 'anti-slop-espanol', item: 'Listas con encabezado en negrita y dos puntos' },
      // catedra lo repite en su propia lista. Es la misma prohibición. fonda
      // dejó de repetirlo al reescribirse, porque duplicaba el ítem 10 de la
      // base, así que ahí no queda nada que reclamar.
      { skill: 'argumentacion-contra-doctrina-writing', item: '¿No hay markdown ni asteriscos en el texto entregado?' },
    ],
  },
  {
    id: 'conectores-de-molde-seguidos',
    kind: 'sentence-start-run',
    severity: 'warning',
    calibracion: 'provisional',
    entreParrafos: true,
    // El catálogo lo dice de las «oraciones consecutivas», y la base repite que
    // no se arranca dos veces seguidas con un conector formal. Por eso el techo
    // de racha es 1: se marca a partir de la segunda.
    maxRun: 1,
    // Sale de la misma lista que el inventario de las reglas de frecuencia, para
    // que las dos no se separen.
    pattern: new RegExp(`^(?:${CONECTORES_DE_MOLDE.join('|')})\\b`, 'iu'),
    message: 'Conectores de molde al inicio de oraciones consecutivas, o el mismo conector abriendo oraciones en párrafos contiguos.',
    fix: 'Variar el conector, moverlo dentro de la oración o suprimirlo. Muchas transiciones son implícitas: la oración siguiente retoma un término de la anterior.',
    source: 'spanish-writing §10.4',
    checklist: [
      { skill: 'spanish-writing', item: '¿Los conectores son variados y no se repiten en párrafos contiguos?' },
      { skill: 'anti-slop-espanol', item: 'Conectores de molde al inicio de oración' },
      // La mitad de este ítem la hace cumplir esta regla y la otra mitad
      // `investigacion-con-evidencia-conectores-variados`: aquella exige el repertorio ancho
      // y esta impide encadenar dos del mismo molde. El ítem pide las dos cosas
      // en una sola frase, así que lo reclaman las dos reglas.
      {
        skill: 'investigacion-con-evidencia-writing',
        item: '¿Los conectores son muchos y variados, sin que ninguno se repita al abrir dos oraciones seguidas?',
      },
    ],
  },
  {
    id: 'consecutivos-cultos-por-registro',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // Solo en divulgación (D6). En un registro formal «por consiguiente» y «por
    // ende» son léxico propio y se usan con libertad.
    registros: ['divulgacion'],
    pattern: frases(['por consiguiente', 'por ende']),
    message: 'Consecutivo culto en un registro de divulgación: suena impostado.',
    fix: 'Usar «por tanto», «así que», o una oración que muestre la consecuencia sin conector.',
    source: 'spanish-writing §10.4',
    checklist: [
      { skill: 'spanish-writing', item: '¿Los conectores son variados y no se repiten en párrafos contiguos?' },
    ],
  },
  {
    id: 'emojis-y-hashtags',
    kind: 'forbidden-pattern',
    // Un emoji real, o una almohadilla seguida de letra. `#1` es una
    // numeración legítima y queda fuera a propósito.
    pattern: /\p{Extended_Pictographic}|(?<![\p{L}\d])#\p{L}/gu,
    severity: 'error',
    message: 'Emojis y hashtags están prohibidos en todo texto entregado.',
    fix: 'Suprimirlos. Si el emoji cargaba sentido, decirlo con palabras.',
    source: 'spanish-writing §12.1',
    checklist: [
      { skill: 'spanish-writing', item: '¿No hay emojis ni hashtags?' },
      { skill: 'anti-slop-espanol', item: 'Emojis' },
    ],
  },
  {
    id: 'artefacto-de-canal',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Casi todos los corpus de tono son habla grabada para un canal, y traen
    // encima una capa que pertenece al medio y no al autor. Doce skills la
    // descartaban cada una por su cuenta, con su propia lista. Acá vive una
    // vez, en la base, porque la prueba del §11.10 no depende del tono: si la
    // frase deja de tener sentido leída en una página, era del canal.
    //
    // La deixis de pantalla («acá vemos», «este gráfico») no entra: en un
    // texto con figuras numeradas es legítima, y distinguir las dos exige leer
    // el documento entero.
    pattern: frases([
      'suscríbete',
      'suscríbanse',
      'suscribirse al canal',
      'dale like',
      'denle like',
      'dale un me gusta',
      'denle un me gusta',
      'la campanita',
      'activen la campanita',
      // «en los comentarios» a secas quedó fuera: marcaba «el editor puso sus
      // objeciones en los comentarios del manuscrito», que no tiene nada que
      // ver con un canal. Lo mismo con «código de descuento», legítimo en
      // cualquier texto sobre comercio. Se conservan las formas que solo
      // existen para gestionar un canal.
      'en los comentarios del video',
      'déjenlo en los comentarios',
      'comenten abajo',
      'coméntenme',
      'nos vemos en el próximo',
      'hasta el próximo video',
      'bienvenidos al canal',
      'bienvenidos a un nuevo',
      'en el video de hoy',
      'en este video',
      'en el video de la semana pasada',
      'el video de hoy',
      'link en la descripción',
      'enlace en la descripción',
      'lo dejo en la descripción',
      'lo dejo abajo',
      'patrocinado por',
      'gracias a nuestro patrocinador',
      'el patrocinador de hoy',
      'quédense hasta el final',
      'quédate hasta el final',
      'aviso de spoiler',
      'alerta de spoiler',
      'sin spoilers',
      // Quedaron fuera «antes de empezar», «ahora les cuento» y «ya les voy a
      // contar». En un ensayo son marcadores de discurso legítimos, y una
      // regla que marca lo legítimo se deja de leer.
    ]),
    message: 'Artefacto de canal: pertenece al video, no al texto.',
    fix: 'Suprimirlo. Si cargaba una idea del argumento, decirla sin la referencia al canal. La prueba: si la frase pierde sentido leída en una página, era del canal.',
    source: 'spanish-writing §11.10',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿El texto quedó libre de artefactos de canal: saludo, despedida, petición de apoyo, patrocinio, deixis de pantalla y promesa de revelación?',
      },
      {
        // Es el corpus donde más pesa: diecinueve de sus veinte piezas cierran
        // con la liturgia del canal y trae 142 apariciones en total.
        skill: 'instruccion-de-metodo-writing',
        item: '¿El texto quedó libre de los artefactos de canal del modelo: saludo, credencial de presentación, petición de apoyo y despedida?',
      },
    ],
  },
  {
    id: 'espanol-peninsular',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Vivió un tiempo dentro de `catedra`, que era la única skill que lo
    // declaraba. Subió a la base cuando el §9.1 lo convirtió en norma de toda
    // la lengua, y desde entonces reclama los dos ítems.
    //
    // Solo entra la morfología, que no admite duda. El léxico del §9.1
    // («vale», «coger», «tío») queda fuera a propósito: «coger» es corriente
    // en varios países americanos, «vale» tiene usos que no son muletilla y
    // «tío» es un pariente antes que un vocativo. Marcarlos produciría el
    // falso positivo que hace que se deje de leer la salida.
    pattern: frases(MARCAS_PENINSULARES),
    message: 'Segunda persona del plural peninsular. El español de esta base es americano.',
    fix: 'Pasar a «ustedes» con verbo en tercera del plural: «pueden», «tienen», «son», «están». El imperativo es «miren», «fíjense», «denle».',
    source: 'spanish-writing §9.1',
    // Seis skills lo declaran además de la base, porque seis modelos medidos
    // eran peninsulares o mezclaban. Todas describen la misma prohibición y una
    // sola regla las reclama: es lo que prueba que hay una casa y no seis.
    checklist: [
      { skill: 'spanish-writing', item: '¿No hay formas de «vosotros» ni léxico peninsular?' },
      {
        skill: 'argumentacion-contra-doctrina-writing',
        item: '¿No se usa español peninsular (sin «vosotros», sin «coger» con sentido de «tomar», sin «vale» como muletilla)?',
      },
      {
        skill: 'divulgacion-de-fundamentos-writing',
        item: '¿La interpelación al lector es sostenida y de usted, sin tuteo, sin «vos» y sin ninguna forma de «vosotros»?',
      },
      {
        skill: 'divulgacion-de-mecanismo-writing',
        item: '¿Se evitan el «vosotros» y el léxico peninsular, sin excepción, y el lector queda tratado de usted?',
      },
      {
        skill: 'divulgacion-de-actualidad-writing',
        item: '¿Están ausentes el tuteo, que en el material medido solo aparece en bloques de autopromoción, y toda forma de «vosotros»?',
      },
      {
        skill: 'comunicacion-formal-civica-writing',
        item: '¿Queda descartado el tuteo al público y también el «vosotros»?',
      },
      // Estas dos enuncian la prohibición entera en un solo ítem, así que las
      // reclaman las dos reglas. `solitario` la declaraba desde hace tiempo y
      // no la reclamaba nadie: quedaba anotada como criterio, es decir como
      // algo que solo una persona puede juzgar, cuando dos reglas ya la medían.
      {
        skill: 'argumentacion-con-adversario-writing',
        item: '¿El lector queda tratado de usted o de ustedes, sin tuteo, sin voseo y sin ninguna forma peninsular?',
      },
      {
        skill: 'instruccion-de-metodo-writing',
        item: '¿El lector queda tratado de usted o de ustedes, sin tuteo, sin voseo y sin ninguna forma peninsular?',
      },
    ],
  },
  {
    id: 'tratamiento-de-usted',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Antes eran dos reglas de tono, `camus-sin-tuteo` y `catedra-sin-tuteo`,
    // porque solo esos dos tonos renunciaban a interpelar. Al volverse norma
    // de la base, una sola regla las sustituye y reclama los tres ítems. Tres
    // reglas idénticas habrían marcado tres veces cada «tú».
    pattern: frases(MARCAS_DE_SEGUNDA_PERSONA),
    // «TI» es tecnologías de la información y «SOS» es una señal de auxilio.
    // Las dos son corrientes en la clase de texto que estas skills producen.
    excepciones: ['TI', 'SOS'],
    message: 'Tuteo o voseo. El tratamiento al lector es «usted» o «ustedes».',
    fix: 'Pasar a «usted» con verbo en tercera del singular, o suprimir la interpelación y escribir en impersonal.',
    source: 'spanish-writing §9.2',
    // Diez skills declaran el tratamiento. Ninguna lo declara igual, porque
    // cada modelo medido trataba a su público a su manera, y todas terminan en
    // la misma prohibición. La regla cubre la mitad prohibitiva de cada ítem;
    // la mitad que pide sostener la interpelación es criterio y no la cubre
    // nadie, igual que pasaba cuando esto vivía dentro de camus.
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿El tratamiento al lector es «usted» o «ustedes», sin tuteo ni voseo?',
      },
      {
        skill: 'comunicacion-formal-impersonal-writing',
        item: '¿Se usa tercera persona o primera del plural, o primera del singular si es el relato del propio usuario o la correspondencia formal que él firma, sin tutear al lector?',
      },
      { skill: 'argumentacion-contra-doctrina-writing', item: '¿Domina el «nosotros» de autor, sin «tú» ni «usted»?' },
      {
        skill: 'critica-de-personaje-writing',
        item: '¿El público recibe tratamiento de «ustedes», sin alternar con el tuteo ni con el vos?',
      },
      {
        skill: 'critica-de-personaje-writing',
        item: '¿La generalización va con «uno» y no queda ninguna marca de «tú», ni siquiera impersonal?',
      },
      {
        skill: 'divulgacion-de-fundamentos-writing',
        item: '¿La interpelación al lector es sostenida y de usted, sin tuteo, sin «vos» y sin ninguna forma de «vosotros»?',
      },
      {
        skill: 'divulgacion-de-mecanismo-writing',
        item: '¿Se evitan el «vosotros» y el léxico peninsular, sin excepción, y el lector queda tratado de usted?',
      },
      {
        skill: 'divulgacion-de-actualidad-writing',
        item: '¿Están ausentes el tuteo, que en el material medido solo aparece en bloques de autopromoción, y toda forma de «vosotros»?',
      },
      {
        skill: 'divulgacion-para-actuar-writing',
        item: '¿El tratamiento es «ustedes» por defecto, «usted» en el consejo directo y «uno» en el paso intermedio, sin ningún «tú»?',
      },
      {
        skill: 'comunicacion-formal-civica-writing',
        item: '¿Queda descartado el tuteo al público y también el «vosotros»?',
      },
      {
        skill: 'divulgacion-de-mecanismo-writing',
        item: '¿Se reserva la primera persona del plural para el recorrido y el trato de usted para el lector?',
      },
      // Las mismas dos de la regla anterior: un solo ítem que prohíbe el tuteo,
      // el voseo y lo peninsular a la vez.
      {
        skill: 'argumentacion-con-adversario-writing',
        item: '¿El lector queda tratado de usted o de ustedes, sin tuteo, sin voseo y sin ninguna forma peninsular?',
      },
      {
        skill: 'instruccion-de-metodo-writing',
        item: '¿El lector queda tratado de usted o de ustedes, sin tuteo, sin voseo y sin ninguna forma peninsular?',
      },
    ],
  },
  {
    // C11. Lo que bloquea es la coincidencia y no cada señal, que sigue en
    // `warning`. El 2, el 3 y la ventana de 3 párrafos son provisionales: los dos
    // primeros vienen de R17 y de L19, y la ventana es la lectura de «en el mismo
    // pasaje» de D3. Todos son provisionales hasta calibrar P5 y P95 por género: un bloqueo de esta regla
    // puede ser un falso positivo y una persona tiene que mirarlo antes de dar el
    // texto por malo.
    id: 'racimo-de-senales',
    kind: 'signal-cluster',
    severity: 'error',
    calibracion: 'provisional',
    senales: SENALES_DEL_RACIMO,
    reforzarEn: 2,
    bloquearEn: 3,
    ventana: 3,
    message: 'Coinciden varias señales de estilo distintas en el mismo texto.',
    fix: 'Reescribir donde coinciden, empezando por la señal más fuerte, sin sustituir una por otra. Ninguna por sí sola prueba nada: lo que pesa es la coincidencia.',
    source: 'anti-slop-espanol, patrón 7',
    checklist: [{ skill: 'anti-slop-espanol', item: 'Vocabulario de IA en español' }],
  },
  {
    // C27. R34 dice «calibrar» y no da cifra: solo cuenta, y no produce hallazgo.
    id: 'dos-puntos-frecuentes',
    kind: 'document-frequency',
    medida: 'dos-puntos',
    severity: 'warning',
    calibracion: 'provisional',
    minimo: 1,
    message: 'Frecuencia de dos puntos y de rótulos en negrita con dos puntos, por cada mil palabras.',
    fix: 'Informativo: sin umbral hasta calibrar P95 sobre un corpus humano del género.',
    source: 'spanish-writing §6.2',
    checklist: [
      {
        skill: 'spanish-writing',
        item: '¿Los dos puntos van tras una oración completa o un anunciador, sin preposición ni verbo pegados, y con minúscula detrás?',
      },
      { skill: 'anti-slop-espanol', item: 'Listas con encabezado en negrita y dos puntos' },
    ],
  },
  {
    // C28 (R52). La densidad de conectores del inventario declarado. La cifra es
    // la provisional del consolidado: 25 por cada mil palabras, pendiente de P95.
    // R52 no da muestra mínima y no se inventa una: el piso de 1 palabra solo
    // evita dividir por cero.
    id: 'densidad-de-conectores',
    kind: 'document-frequency',
    medida: 'conectores',
    severity: 'warning',
    calibracion: 'provisional',
    max: 25,
    minimo: 1,
    inventario: frases(CONECTORES_DE_MOLDE),
    message: 'Densidad de conectores de molde por encima de la provisional de 25 por cada mil palabras.',
    fix: 'Quitar los conectores que no dicen nada nuevo: muchas transiciones son implícitas porque la oración siguiente retoma un término de la anterior.',
    source: 'spanish-writing §10.4',
    checklist: [
      { skill: 'spanish-writing', item: '¿Los conectores son variados y no se repiten en párrafos contiguos?' },
      { skill: 'anti-slop-espanol', item: 'Conectores de molde al inicio de oración' },
    ],
  },
  {
    // C28 (R50). El 30 % es el provisional del consolidado. No choca con el piso
    // de 16 % de `investigacion-con-evidencia-parrafo-encadenado`: la banda de trabajo de ese
    // tono queda por debajo de este techo. R50 no da muestra mínima: el piso de 2
    // párrafos no sale de la investigación y solo evita que 1 de 1 sea el 100 %.
    id: 'parrafos-que-abren-con-conector',
    kind: 'document-frequency',
    medida: 'parrafos-con-conector',
    severity: 'warning',
    calibracion: 'provisional',
    max: 0.3,
    minimo: 2,
    inventario: frases(CONECTORES_DE_MOLDE),
    message: 'Más del 30 % de los párrafos abre con un conector de molde y coma.',
    fix: 'Dejar el conector solo en los párrafos que de verdad cambian de rumbo y abrir los demás con el asunto.',
    source: 'spanish-writing §10.4',
    checklist: [
      { skill: 'spanish-writing', item: '¿Los conectores son variados y no se repiten en párrafos contiguos?' },
      { skill: 'anti-slop-espanol', item: 'Conectores de molde al inicio de oración' },
    ],
  },
  {
    // C29. R12 dice «calibrar (P5)» y la cifra de Moyano-Moreno no es un punto de
    // corte, así que solo informa la desviación típica y el coeficiente de
    // variación. No es un objetivo de escritura.
    id: 'dispersion-de-oracion',
    kind: 'document-frequency',
    medida: 'dispersion-de-oracion',
    severity: 'warning',
    calibracion: 'provisional',
    // Una desviación necesita al menos 2 oraciones. No es un piso de investigación.
    minimo: 2,
    message: 'Dispersión de la longitud de oración del documento.',
    fix: 'Informativo: se compara contra la banda del género cuando haya P5. No es un objetivo de escritura.',
    source: 'anti-slop-espanol, patrón 32',
    checklist: [{ skill: 'anti-slop-espanol', item: 'Efectismo manufacturado, staccato y aforismos' }],
  },
];

// ---------------------------------------------------------------------------
// Capa de tono: se elige exactamente una.
// ---------------------------------------------------------------------------

/** El mismo criterio para los cinco tonos que piden variar la longitud. */
function variaLongitud(id: string, skill: string, item: string, seccion: string): Rule {
  return {
    id,
    kind: 'sentence-length-spread',
    gobierna: 'ritmo-de-oracion',
    severity: 'warning',
    shortWords: 10,
    longWords: 25,
    minSentences: 6,
    message: 'Las oraciones están igualadas: falta contraste entre breves y largas.',
    fix: 'Alternar de verdad. Una oración de seis a diez palabras junto a otra de veinticinco o más, no todas en la misma banda.',
    source: `${skill} ${seccion}`,
    checklist: [{ skill, item }],
  };
}

/**
 * El enlace que puede abrir una unidad declarando su relación con la anterior.
 *
 * Vive una sola vez porque lo usan dos reglas, una sobre párrafos y otra sobre
 * oraciones, y dos copias de una lista de cincuenta alternativas se separan a la
 * primera corrección. Ya se separaron: una versión anterior tenía la de oración
 * con «según», «pese a» y «a pesar de» dentro y la de párrafo sin ellos, de modo
 * que el mismo texto encadenaba o no según qué regla lo mirase.
 *
 * Quedan fuera a propósito «según», «pese a» y «a pesar de»: enmarcan la oración
 * y no dicen nada sobre la anterior, así que premiarlos convertiría las dos
 * reglas en detectores de aperturas formales.
 *
 * Y queda fuera «en definitiva», que el corpus sí usa. La base la rechaza como
 * cierre anunciado con severidad error, y un tono no puede pedir lo que la base
 * castiga: un texto que cumpliera el piso con esa fórmula se ganaría un error
 * por cada vez que lo hiciera. `evals/colision.test.ts` corre ese cruce sobre
 * todas las clases de regla que premian, y esta entró por el hueco de que solo
 * miraba las de clase `must-contain`.
 */
const ENLACE_AL_FRENTE =
  /^(?:no obstante|sin embargo|empero|por el contrario|en contraste|en cambio|con todo|ahora bien|en consecuencia|por consiguiente|por ende|por tanto|por lo tanto|por ello|de manera que|de modo que|de tal manera que|de ah[íi] que|adem[áa]s|asimismo|adicionalmente|en efecto|de hecho|del mismo modo|igualmente|an[áa]logamente|correlativamente|por cierto|en primer lugar|por un lado|por otro lado|por otra parte|por [úu]ltimo|en suma|con todo ello|es decir|en otras palabras|dicho de otro modo|en pocas palabras|en este sentido|con ello|aun as[íi]|en atenci[óo]n a|de esta manera|de lo contrario)(?:,|\s)/iu;

export const TONES: Record<string, Tone> = {
  'comunicacion-formal-impersonal': {
    id: 'comunicacion-formal-impersonal',
    skill: 'comunicacion-formal-impersonal-writing',
    categoria: 'comunicacion-formal',
    registro: 'formal',
    rules: [
      {
        id: 'oracion-maxima',
        kind: 'sentence-length',
        gobierna: 'ritmo-de-oracion',
        severity: 'error',
        // comunicacion-formal-impersonal-writing §5.2 recomienda 25 y obliga a dividir por encima de 30.
        // El techo medible es 30; 25 es preferencia, no incumplimiento.
        max: 30,
        message: 'La oración supera las 30 palabras.',
        fix: 'Dividirla. La extensión recomendada es 25 palabras.',
        source: 'comunicacion-formal-impersonal-writing §5.2',
        checklist: [
          { skill: 'comunicacion-formal-impersonal-writing', item: '¿Las oraciones no superan las 30 palabras?' },
        ],
      },
      {
        id: 'parrafo-maximo',
        kind: 'paragraph-length',
        gobierna: 'ritmo-de-parrafo',
        severity: 'error',
        // §5.1 dice «Máximo: 150 palabras en casos excepcionales». Es un techo.
        max: 150,
        message: 'El párrafo supera las 150 palabras.',
        fix: 'Partirlo. La extensión recomendada es de 50 a 100 palabras.',
        source: 'comunicacion-formal-impersonal-writing §5.1',
        checklist: [
          { skill: 'comunicacion-formal-impersonal-writing', item: '¿Los párrafos tienen entre 50 y 150 palabras?' },
        ],
      },
      {
        id: 'parrafo-minimo',
        kind: 'paragraph-length',
        gobierna: 'ritmo-de-parrafo',
        // Advertencia y no error: §5.1 llama a 50 «extensión recomendada», no
        // mínimo. Un párrafo corto de transición es legítimo, un texto entero
        // de párrafos cortos no.
        severity: 'warning',
        min: 50,
        message: 'El párrafo queda por debajo de las 50 palabras recomendadas.',
        fix: 'Desarrollarlo o fundirlo con el vecino, salvo que sea una transición deliberada.',
        source: 'comunicacion-formal-impersonal-writing §5.1',
        checklist: [
          { skill: 'comunicacion-formal-impersonal-writing', item: '¿Los párrafos tienen entre 50 y 150 palabras?' },
        ],
      },
      variaLongitud(
        'comunicacion-formal-impersonal-varia-longitud',
        'comunicacion-formal-impersonal-writing',
        '¿Se varía la longitud de las oraciones en lugar de igualarlas?',
        '§5.2',
      ),
    ],
  },
  'divulgacion-por-lo-concreto': {
    id: 'divulgacion-por-lo-concreto',
    skill: 'divulgacion-por-lo-concreto-writing',
    categoria: 'divulgacion',
    registro: 'divulgacion',
    rules: [
      // Fonda es el único tono que se define por lo que exige y no por lo que
      // prohíbe. Sin `must-contain` sus tres ítems eran incomprobables.
      {
        id: 'divulgacion-por-lo-concreto-interpela',
        kind: 'must-contain',
        severity: 'warning',
        // El corpus de este modelo tutea, y hasta la sección 9.2 de la base
        // esta regla exigía tuteo. Lo que se conserva es la interpelación
        // sostenida, que es el rasgo del tono; lo que cambia es la forma, que
        // es de la base. Los imperativos de tercera admiten lectura de
        // subjuntivo subordinado, y eso solo produce falsos presentes: una
        // regla `must-contain` que se equivoca de más deja de avisar, no avisa
        // de más.
        pattern: frases([
          'usted',
          'ustedes',
          'fíjese',
          'fíjense',
          'piense',
          'piensen',
          'imagine',
          'imaginen',
          'observe',
          'observen',
          'considere',
          'consideren',
          'pregúntese',
          'pregúntense',
          'recuerde',
          'recuerden',
        ]),
        minDistinct: 2,
        minSentences: 6,
        message: 'El texto no interpela al lector, y este tono se dirige a él.',
        fix: 'Interpelar de usted y de forma sostenida, no una vez y nunca más: «fíjese en», «piense en», «como usted sabe».',
        source: 'divulgacion-por-lo-concreto-writing §6.1',
        checklist: [
          {
            skill: 'divulgacion-por-lo-concreto-writing',
            item: '¿Se interpela al lector de usted, con paso a «ustedes» solo al dirigirse al público?',
          },
        ],
      },
      {
        id: 'divulgacion-por-lo-concreto-primera-persona',
        kind: 'must-contain',
        severity: 'warning',
        // El ítem pide «el yo de quien escribe con su juicio y su opinión
        // asumida, y la duda solo donde es real», y esto se escribió como una lista cerrada de ocho frases.
        // Una prueba real lo delató: un texto con «yo pienso que», «me di
        // cuenta», «no estoy seguro» y «me parecería» quedaba reportado como
        // texto sin voz de autor. La última ni siquiera fallaba por olvido,
        // sino porque «me parece» iba con límite de palabra y «parecería»
        // sigue con letra.
        //
        // Ahora el patrón cubre el juicio y la duda que el ítem nombra, y
        // además el recorrido en plural. Se escribe a mano y no con
        // `frases()` porque hace falta la cola flexible de «me parec...».
        pattern:
          /(?<!\p{L})(?:yo|creo|creemos|pienso|opino|sostengo|considero|dudo|sospecho|reconozco|admito|me\s+parec\p{L}*|me\s+di\s+cuenta|me\s+consta|a\s+mi\s+juicio|a\s+mi\s+modo\s+de\s+ver|en\s+mi\s+opinión|para\s+mí|no\s+sé|no\s+estoy\s+segur[oa]|hemos\s+visto|volvamos\s+a|veamos|pasemos\s+a|podemos\s+preguntar|vamos\s+a\s+ver)(?!\p{L})/giu,
        minDistinct: 1,
        minSentences: 6,
        message: 'Falta la voz del autor: ni opinión en primera persona ni recorrido en plural.',
        fix: '«Creo que», «a mi juicio», «me parece», «no estoy seguro» para la posición y la duda propias. «Hemos visto», «volvamos a» para recorrer el argumento con el lector.',
        source: 'divulgacion-por-lo-concreto-writing §6.1',
        checklist: [
          {
            skill: 'divulgacion-por-lo-concreto-writing',
            item: '¿Aparece el yo de quien escribe con su juicio y su opinión asumida, y la duda solo donde es real?',
          },
        ],
      },
      variaLongitud(
        'divulgacion-por-lo-concreto-varia-longitud',
        'divulgacion-por-lo-concreto-writing',
        '¿Las oraciones van de 12 a 26 palabras, con alguna mínima de tres o cuatro que remacha lo dicho?',
        '§7',
      ),
    ],
  },
  'argumentacion-contra-doctrina': {
    id: 'argumentacion-contra-doctrina',
    skill: 'argumentacion-contra-doctrina-writing',
    categoria: 'argumentacion',
    registro: 'formal',
    rules: [
      {
        id: 'coloquialismos',
        kind: 'forbidden-pattern',
        severity: 'error',
        // «fíjate», que el §11.2 también nombra, ya lo marca la regla de base
        // `tratamiento-de-usted`; «¿te das cuenta?» no lo marca todavía ninguna
        // regla. Acá quedan los que no son de segunda persona. «O sea» entra porque la propia base lo
        // declara informal.
        // «De una» quedó fuera después de que marcara «dentro de una sociedad
        // mercantil». Como coloquialismo rioplatense existe, pero como
        // preposición más artículo aparece en cualquier párrafo, y una regla
        // que marca eso deja de leerse al tercer falso positivo.
        pattern: frases([
          'bueno pues',
          'o sea',
          'un montón',
          'ni modo',
          'qué chévere',
          'la verdad que',
          'a lo bestia',
        ]),
        message: 'Coloquialismo en un texto de cátedra.',
        fix: 'Sustituir por la formulación analítica. «O sea» es «es decir».',
        source: 'argumentacion-contra-doctrina-writing §11.2',
        checklist: [
          {
            skill: 'argumentacion-contra-doctrina-writing',
            item: '¿No hay coloquialismos, humor ni anécdotas personales?',
          },
        ],
      },
      {
        id: 'reformuladores-presentes',
        kind: 'must-contain',
        severity: 'warning',
        // §3.2 llama a la repetición pedagógica «obligatoria para toda idea
        // central», y §9.1 fija el patrón: formulación, reformulación con «es
        // decir», consecuencia con «por tanto». Por eso se piden dos distintos.
        pattern: frases([
          'es decir',
          'dicho de otro modo',
          'en otras palabras',
          'lo que significa que',
          'esto es',
          'por tanto',
          'por consiguiente',
          'de ahí que',
          'así pues',
        ]),
        minDistinct: 2,
        minSentences: 6,
        message: 'Faltan dispositivos de reformulación variados, que son el esqueleto de este tono.',
        fix: 'Formular la idea, reformularla con «es decir» o equivalente, y cerrar con la consecuencia con «por tanto».',
        source: 'argumentacion-contra-doctrina-writing §9.1',
        checklist: [
          {
            skill: 'argumentacion-contra-doctrina-writing',
            item: '¿Los dispositivos de reformulación («es decir», «por tanto») están presentes y variados?',
          },
        ],
      },
    ],
  },

  // Los tonos que siguen tuvieron sus reglas de ritmo mecanizadas. El verificador
  // los acepta, así que su capa base y su enrutamiento funcionan, y sus ítems
  // quedan registrados en la cobertura como lo que son: criterio sin medir.
  'divulgacion-para-actuar': {
    id: 'divulgacion-para-actuar',
    skill: 'divulgacion-para-actuar-writing',
    categoria: 'divulgacion',
    registro: 'divulgacion',
    rules: [
      {
        // §6.4: «Una de cada tres oraciones debe caer entre tres y diez
        // palabras. Es la proporción medida y es la que produce el ritmo».
        id: 'divulgacion-para-actuar-banda-corta',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 3,
        max: 10,
        minShare: 1 / 3,
        minSentences: 9,
        message: 'Faltan oraciones breves: este tono se dice en voz alta y su ritmo lo dan las cortas.',
        fix: 'Partir alguna larga y dejar el remate suelto. «Ahí están los datos». «Eso es todo, problema resuelto».',
        source: 'divulgacion-para-actuar-writing §6.4',
        checklist: [
          {
            skill: 'divulgacion-para-actuar-writing',
            item: '¿Una de cada tres oraciones cae entre tres y diez palabras?',
          },
        ],
      },
      variaLongitud(
        'divulgacion-para-actuar-varia-longitud',
        'divulgacion-para-actuar-writing',
        '¿Alternan oraciones largas y cortas en lugar de encadenar longitudes parecidas?',
        '§6.4',
      ),
    ],
  },
  'divulgacion-de-actualidad': {
    id: 'divulgacion-de-actualidad',
    skill: 'divulgacion-de-actualidad-writing',
    categoria: 'divulgacion',
    registro: 'divulgacion',
    rules: [
      {
        // §4.1: «El 52,6 % de las oraciones queda por debajo de 15 palabras».
        // La mediana medida es 14, así que la banda es la mitad del texto en 14
        // o menos. Se mide la proporción y no la mediana porque es lo que el
        // ítem enuncia, y porque una proporción dice dónde falla.
        id: 'divulgacion-de-actualidad-mitad-breve',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 14,
        minShare: 0.5,
        minSentences: 8,
        message: 'El texto no tiene la mitad de sus oraciones por debajo de quince palabras.',
        fix: 'Bajar la mediana partiendo periodos. Este registro vive por debajo de quince y se estira solo para enumerar.',
        source: 'divulgacion-de-actualidad-writing §4.1',
        checklist: [
          {
            skill: 'divulgacion-de-actualidad-writing',
            item: '¿La mediana de oración del texto queda cerca de 14 palabras, con la mitad del texto por debajo de 15?',
          },
        ],
      },
      {
        // §4.2, y lo dice como prohibición: «Nunca cuatro largas seguidas».
        id: 'divulgacion-de-actualidad-cuatro-largas',
        kind: 'long-sentence-run',
        gobierna: 'ritmo-de-oracion',
        severity: 'error',
        longWords: 30,
        maxRun: 3,
        message: 'Cadena de oraciones largas seguidas.',
        fix: 'Cortar con una breve que ordene. Dos o tres breves y después una larga, no cuatro largas en fila.',
        source: 'divulgacion-de-actualidad-writing §4.2',
        checklist: [
          {
            skill: 'divulgacion-de-actualidad-writing',
            item: '¿Se alternan tramos breves con una oración larga que ordena, sin cuatro largas seguidas ni una ristra de cortas fuera de un remate?',
          },
        ],
      },
    ],
  },
  'divulgacion-de-mecanismo': {
    id: 'divulgacion-de-mecanismo',
    skill: 'divulgacion-de-mecanismo-writing',
    categoria: 'divulgacion',
    registro: 'divulgacion',
    rules: [
      {
        // §6.4: «La oración breve, de menos de 10 palabras, cierra el tramo y
        // fija la idea», y el ítem pide que sean una de cada cuatro.
        id: 'divulgacion-de-mecanismo-un-cuarto-breve',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 9,
        minShare: 0.25,
        minSentences: 8,
        message: 'Faltan oraciones breves que cierren tramo: son una de cada cuatro en este registro.',
        fix: 'Después de cada tramo largo, una oración de menos de diez palabras que fije la idea.',
        source: 'divulgacion-de-mecanismo-writing §6.4',
        checklist: [
          {
            skill: 'divulgacion-de-mecanismo-writing',
            item: '¿Después de cada tramo largo hay una oración breve, y las breves son alrededor de una de cada cuatro?',
          },
        ],
      },
      {
        // §6.4: «Dos oraciones largas seguidas exigen una corta después».
        id: 'divulgacion-de-mecanismo-largas-seguidas',
        kind: 'long-sentence-run',
        gobierna: 'ritmo-de-oracion',
        severity: 'error',
        longWords: 30,
        maxRun: 2,
        message: 'Tres oraciones largas seguidas sin una breve que descargue.',
        fix: 'Meter la oración breve que el tramo pide. Dos largas seguidas ya exigen una corta después.',
        source: 'divulgacion-de-mecanismo-writing §6.4',
        checklist: [
          {
            skill: 'divulgacion-de-mecanismo-writing',
            item: '¿Después de cada tramo largo hay una oración breve, y las breves son alrededor de una de cada cuatro?',
          },
        ],
      },
    ],
  },
  // Fue durante mucho tiempo el único con reglas propias fuera de camus, fonda
  // y catedra, y por un
  // motivo: es el único cuyo corpus es prosa escrita por el autor. Los otros
  // doce se midieron sobre habla transcrita, donde la puntuación la pone el
  // transcriptor y ninguna cifra de oración es atribuible.
  'critica-de-epoca': {
    id: 'critica-de-epoca',
    skill: 'critica-de-epoca-writing',
    categoria: 'critica-y-ensayo',
    registro: 'formal',
    rules: [
      {
        id: 'critica-de-epoca-oracion-maxima',
        kind: 'sentence-length',
        gobierna: 'ritmo-de-oracion',
        severity: 'error',
        // Medido: máximo 40 palabras en 96 oraciones, mediana 16. La versión
        // anterior de la skill afirmaba un techo de 30 y la prosa real lo pasa
        // seis veces, así que el número es el medido y no el heredado.
        max: 40,
        message: 'La oración supera las 40 palabras.',
        fix: 'Partirla. La mediana medida del modelo es de 16 palabras y su mitad central va de 11 a 22.',
        source: 'critica-de-epoca-writing §4',
        checklist: [
          {
            skill: 'critica-de-epoca-writing',
            item: '¿Ninguna oración pasa de cuarenta palabras y la mitad central del texto se mantiene entre once y veintidós?',
          },
        ],
      },
      {
        // §4: «La oración corta existe y es minoría. Una de cada seis baja de
        // diez palabras. No es el ritmo del texto, es su acento».
        //
        // Son las dos mitades del ítem y por eso la regla trae piso y techo. El
        // piso se pone en la mitad de lo medido y el techo en el doble, que es
        // la banda dentro de la cual la cifra sigue describiendo un acento. Sin
        // el techo, la letanía que la sección 15 prohíbe pasaba entera.
        id: 'critica-de-epoca-banda-corta',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 9,
        minShare: 1 / 12,
        maxShare: 1 / 3,
        minSentences: 8,
        message: 'La proporción de oraciones breves se salió de la banda: acá son acento, no ritmo.',
        fix: 'Una de cada seis baja de diez palabras. Ni ninguna, que borra el acento, ni tantas que el texto se vuelva letanía.',
        source: 'critica-de-epoca-writing §4',
        checklist: [
          {
            skill: 'critica-de-epoca-writing',
            item: '¿Las oraciones de menos de diez palabras se quedan alrededor de una de cada seis, sin llegar a ser el ritmo del texto?',
          },
        ],
      },
      {
        id: 'critica-de-epoca-staccato',
        kind: 'short-sentence-run',
        gobierna: 'ritmo-de-oracion',
        severity: 'error',
        // Lo mismo que mide `staccato` en la pasada, con los mismos números,
        // pero reclamando el ítem de esta skill. La pasada solo corre cuando se
        // la pide, y este tono necesita el tope siempre: la racha máxima medida
        // en el modelo es de dos, y el defecto que más se le imita es
        // encadenarlas. Correr tono y pasada juntos marca una sola vez, porque la
        // precio de que cada capa haga cumplir lo suyo.
        shortWords: 10,
        maxRun: 2,
        message: 'Más de dos oraciones cortas seguidas.',
        fix: 'Fundirlas por subordinación o coordinación. Una frase breve golpea porque alrededor hay frases que no lo son.',
        source: 'critica-de-epoca-writing §15',
        checklist: [
          {
            skill: 'critica-de-epoca-writing',
            item: '¿No hay más de dos oraciones cortas seguidas sin una oración larga que las corte?',
          },
        ],
      },
      {
        id: 'critica-de-epoca-copula',
        kind: 'pattern-ratio',
        severity: 'warning',
        // La cópula es el motor de la frase sentenciosa, que es la caricatura
        // con que se imita a este autor. Medida real: 28,1 % de las oraciones.
        // El techo es la mitad, que es lo que el ítem pide con la palabra
        // «mayoría», y deja sitio de sobra sobre lo medido.
        //
        // Tres ramas, y cada una existe porque una versión anterior sin ella
        // salió mal. Vale la pena dejar el registro completo.
        //
        // Primera versión: una sola lista con dos filtros globales. Contaba «el
        // son cubano» y «esta era digital», que son sustantivos, e inflaba la
        // proporción.
        //
        // Segunda versión: un descarte por determinante previo aplicado a
        // TODOS los verbos, y un filtro de gerundio escrito `\p{L}+ndo`. Peor
        // que la primera. El determinante global mataba «Esta es la clave» y
        // «Este es el problema», que son justo la oración sentenciosa que la
        // regla existe para contar; el filtro `ndo` no describe un gerundio
        // sino cualquier palabra acabada en esas letras, así que «es profundo»
        // y «es blando» también salían.
        //
        // Esta versión reparte el filtro según lo que cada forma admite:
        //
        // Rama uno, sin filtro. «es», «fue», «fueron», «será», «serán» y
        // «eran» no son homógrafos de sustantivo y no forman perífrasis
        // progresiva. No hay nada que descartar.
        //
        // Rama dos, con determinante. «son» y «era» son las dos únicas formas
        // que coinciden con un sustantivo español, y solo ahí tiene sentido
        // mirar lo que va delante. Queda un residuo conocido: «esa era la
        // razón» se descarta y es cópula. Se acepta, porque el error va en la
        // dirección segura para una regla que mide un techo.
        //
        // Rama tres, con gerundio. La perífrasis progresiva es «estar» más
        // gerundio y nunca «ser» más gerundio, así que el filtro solo tiene
        // sentido sobre las formas de «estar». Por eso «es blando» vuelve a
        // contar, que es lo correcto.
        pattern: new RegExp(
          '(?<!\\p{L})(?:' +
            '(?:es|fue|fueron|será|serán|eran)' +
            '|(?<!(?:el|la|un|una|esta|este|esa|ese|del|al|otra|otro|nuestra|nuestro|su|sus)\\s)(?:son|era)' +
            '|(?:está|están|estaba|estaban)(?!\\s+\\p{L}*(?:ando|iendo|yendo)(?!\\p{L}))' +
            ')(?!\\p{L})',
          'iu',
        ),
        max: 0.5,
        minSentences: 8,
        message: 'Más de la mitad de las oraciones se apoyan en «ser» o «estar».',
        fix: 'Pasar a verbo pleno de acción, de transformación o de supresión. En el modelo, siete de cada diez oraciones lo hacen.',
        source: 'critica-de-epoca-writing §7',
        checklist: [
          {
            skill: 'critica-de-epoca-writing',
            item: '¿La mayoría de las oraciones se apoya en un verbo pleno y no en «ser» ni en «estar»?',
          },
        ],
      },
      {
        id: 'critica-de-epoca-cantidad-sin-cifra',
        kind: 'forbidden-pattern',
        severity: 'error',
        // El modelo no usa una sola cifra como prueba en 96 oraciones, y ese
        // es el rasgo: afirma sin medir. El defecto aparece cuando esa renuncia
        // se disfraza de cantidad, que es lo peor de los dos mundos.
        pattern: frases([
          'dimensiones epidémicas',
          'proporciones epidémicas',
          // El libro dice «dimensiones pandémicas», no «epidémicas». La regla
          // nació para cubrir esa aparición y no la cubría: el único ejemplo
          // que la skill cita como justificación se le escapaba entero.
          'dimensiones pandémicas',
          'proporciones pandémicas',
          'cada vez más',
          'cada vez menos',
          'de forma exponencial',
          'de manera exponencial',
          'a niveles nunca vistos',
          'como nunca antes',
          'una cantidad ingente',
          'un número incalculable',
          'incontables',
          'infinidad de',
        ]),
        message: 'Cantidad afirmada sin cifra.',
        fix: 'O se da la cifra, o se suprime la cuantificación y se afirma el cambio sin fingir que se midió.',
        source: 'critica-de-epoca-writing §9',
        checklist: [
          {
            skill: 'critica-de-epoca-writing',
            item: '¿El texto queda libre de cantidades sin cifra, del tipo «dimensiones epidémicas» o «cada vez más»?',
          },
        ],
      },
    ],
  },
  'divulgacion-de-fundamentos': {
    id: 'divulgacion-de-fundamentos',
    skill: 'divulgacion-de-fundamentos-writing',
    categoria: 'divulgacion',
    registro: 'divulgacion',
    rules: [
      {
        // §10: «Las medias por archivo van de 20,4 a 26,3, una banda muy
        // estrecha que ningún texto del corpus abandona».
        id: 'divulgacion-de-fundamentos-media-oracion',
        kind: 'sentence-length-mean',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 20,
        max: 26,
        minSentences: 10,
        message: 'La media de oración se salió de la banda que este registro no abandona.',
        fix: 'Si va corta, encadenar el razonamiento hasta su consecuencia. Si va larga, cortar las conclusiones y las definiciones.',
        source: 'divulgacion-de-fundamentos-writing §10',
        checklist: [
          {
            skill: 'divulgacion-de-fundamentos-writing',
            item: '¿La media de palabras por oración queda entre 20 y 26, con un cuarto del texto por debajo de 14 y un cuarto por encima de 31?',
          },
        ],
      },
      {
        id: 'divulgacion-de-fundamentos-cuartil-breve',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 13,
        minShare: 0.25,
        minSentences: 10,
        message: 'Falta el cuartil breve: un cuarto del texto va por debajo de catorce palabras.',
        fix: 'Las conclusiones y las definiciones van cortas. Ahí es donde este registro baja.',
        source: 'divulgacion-de-fundamentos-writing §10',
        checklist: [
          {
            skill: 'divulgacion-de-fundamentos-writing',
            item: '¿La media de palabras por oración queda entre 20 y 26, con un cuarto del texto por debajo de 14 y un cuarto por encima de 31?',
          },
        ],
      },
      {
        id: 'divulgacion-de-fundamentos-cuartil-largo',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 32,
        max: Number.POSITIVE_INFINITY,
        minShare: 0.25,
        minSentences: 10,
        message: 'Falta el cuartil largo: un cuarto del texto pasa de treinta y una palabras.',
        fix: 'Las unidades largas enumeran condiciones o encadenan un razonamiento hasta su consecuencia. Sin ellas el mecanismo no se explica.',
        source: 'divulgacion-de-fundamentos-writing §10',
        checklist: [
          {
            skill: 'divulgacion-de-fundamentos-writing',
            item: '¿La media de palabras por oración queda entre 20 y 26, con un cuarto del texto por debajo de 14 y un cuarto por encima de 31?',
          },
        ],
      },
    ],
  },
  'comunicacion-formal-civica': {
    id: 'comunicacion-formal-civica',
    skill: 'comunicacion-formal-civica-writing',
    categoria: 'comunicacion-formal',
    registro: 'formal',
    rules: [
      {
        id: 'comunicacion-formal-civica-relleno-oral',
        kind: 'forbidden-pattern',
        severity: 'error',
        // La sección 6.2 cuenta el habla del modelo y saca de ahí tres reglas
        // de traslado. La tercera elimina los rellenos que no articulan nada, y
        // es la que esta regla hace cumplir.
        //
        // De la lista de la sección entran solo los que no admiten otra
        // lectura. Quedan fuera «listo», «claro», «cierto» y «no sé», que son
        // adjetivo, adjetivo, sustantivo y afirmación legítima antes que
        // muletilla. «Es que» y «pues» entran solo en arranque de oración, que
        // es donde el §6.2 los sitúa; a mitad de frase «pues» es una
        // conjunción causal correcta y marcarla sería un error.
        pattern: new RegExp(
          '(?:^|(?<=[.!?…]["»)\\]]?\\s{1,3}))(?:[EeÉé]s que|[Pp]ues)(?!\\p{L})' +
            '|(?<!\\p{L})(?:[Oo] sea|[Dd]igamos|[Oo]bviamente|[Rr]ealmente|[Bb]ásicamente)(?!\\p{L})',
          'gmu',
        ),
        message: 'Relleno oral que no articula nada.',
        fix: 'Suprimirlo. Si la oración pierde el enlace, el enlace era «entonces», «pero» o «porque», que este tono sí conserva.',
        source: 'comunicacion-formal-civica-writing §6.2',
        checklist: [
          {
            skill: 'comunicacion-formal-civica-writing',
            item: '¿Están fuera los rellenos orales del modelo, del tipo «es que» de arranque, «pues», «o sea», «listo», «obviamente» y «realmente», y «entonces» quedó en una aparición cada quinientas palabras como máximo?',
          },
        ],
      },
      {
        id: 'comunicacion-formal-civica-palabra-repetida',
        kind: 'forbidden-pattern',
        severity: 'warning',
        // El ítem 16 nombra cinco cosas y esta regla cubre una: la repetición
        // inmediata de palabra, que en el habla es énfasis y en el texto es un
        // tropiezo. Las otras cuatro no se pueden medir hoy y conviene decirlo.
        //
        // Los emojis ya los marca la base. Los enlaces no se pueden marcar con
        // una regla de patrón, porque el motor protege las URL para no
        // lintearlas como prosa. Las mayúsculas enfáticas chocarían con las
        // siglas, que en un texto jurídico abundan. Y la grosería exige una
        // lista que cambia de país en país.
        //
        // Avisa en vez de bloquear: «muy muy» es un tropiezo casi siempre, y
        // casi siempre no es nunca.
        //
        // El separador es espacio horizontal y no `\s`. Con `\s` la regla
        // cruzaba el corte de párrafo y marcaba un título que acaba en una
        // palabra seguido del párrafo que empieza con esa misma palabra, que
        // es una coincidencia de maquetación y no una repetición. Se pierde
        // «muy\nmuy» partido por un salto de línea, y es un precio barato.
        pattern: /(?<!\p{L})(\p{L}{2,})[ \t]+\1(?!\p{L})/giu,
        message: 'Palabra repetida de inmediato.',
        fix: 'En el habla es énfasis y en el texto es un tropiezo. Suprimir la segunda, o cambiarla por la palabra que de verdad intensifica.',
        source: 'comunicacion-formal-civica-writing §5.5',
        checklist: [
          {
            skill: 'comunicacion-formal-civica-writing',
            item: '¿Quedan fuera del cuerpo del texto las marcas de redes y de habla, como emojis, mayúsculas enfáticas, groserías, repetición inmediata de palabra y enlaces?',
          },
        ],
      },
    ],
  },
  'critica-de-personaje': {
    id: 'critica-de-personaje',
    skill: 'critica-de-personaje-writing',
    categoria: 'critica-y-ensayo',
    registro: 'formal',
    rules: [
      variaLongitud(
        'critica-de-personaje-varia-longitud',
        'critica-de-personaje-writing',
        '¿El texto alterna tramos largos de análisis con golpes cortos de énfasis?',
        '§6',
      ),
    ],
  },
  'argumentacion-con-adversario': {
    id: 'argumentacion-con-adversario',
    skill: 'argumentacion-con-adversario-writing',
    categoria: 'argumentacion',
    registro: 'formal',
    rules: [
      {
        // §7.4 mide dos veces y las dos coinciden en esto: el 30,2 % de las
        // oraciones reconstruidas queda por debajo de 12 palabras, y el 25 % en
        // los pasajes declamados. Se toma el mínimo de las dos, que es lo que
        // se puede afirmar de cualquier texto de este tono.
        id: 'argumentacion-con-adversario-cuarto-breve',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 11,
        minShare: 0.25,
        minSentences: 8,
        message: 'Faltan oraciones breves: este tono golpea con ellas entre los periodos de argumento.',
        fix: 'Dejar caer la afirmación corta después del razonamiento largo, en lugar de igualar todas las oraciones.',
        source: 'argumentacion-con-adversario-writing §7.4',
        checklist: [
          {
            skill: 'argumentacion-con-adversario-writing',
            item: '¿Al menos una de cada cuatro oraciones queda por debajo de doce palabras, alternando con los periodos largos del argumento?',
          },
        ],
      },
      variaLongitud(
        'argumentacion-con-adversario-varia-longitud',
        'argumentacion-con-adversario-writing',
        '¿Al menos una de cada cuatro oraciones queda por debajo de doce palabras, alternando con los periodos largos del argumento?',
        '§7.4',
      ),
    ],
  },
  // El único cuyo corpus llegó partido en dos por la puntuación: ocho archivos
  // la traen y doce no traen ni un signo. Las dos reglas de longitud salen solo
  // de los ocho, y su §3 lo declara antes que ninguna cifra. Las otras dos no
  // dependen de la puntuación, y por eso son las que mandan.
  'instruccion-de-metodo': {
    id: 'instruccion-de-metodo',
    skill: 'instruccion-de-metodo-writing',
    categoria: 'instruccion',
    registro: 'formal',
    rules: [
      {
        // §4.1: «El 57,5 % queda en 14 o menos», y la proporción por archivo va
        // del 50,8 % al 67,9 %. Ninguno de los ocho baja de la mitad, así que
        // el piso es la mitad y no una media que se pueda compensar entre
        // tramos. Se mide la proporción y no la mediana porque una proporción
        // dice además dónde falla.
        id: 'instruccion-de-metodo-mitad-breve',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 0,
        max: 14,
        minShare: 0.5,
        minSentences: 8,
        message: 'El texto no tiene la mitad de sus oraciones en catorce palabras o menos.',
        fix: 'Partir periodos. Este registro avanza en unidades que caben en una respiración y se estira solo para enumerar o para encadenar una consecuencia.',
        source: 'instruccion-de-metodo-writing §4.1',
        checklist: [
          {
            skill: 'instruccion-de-metodo-writing',
            item: '¿La mitad de las oraciones queda en catorce palabras o menos, con la mediana cerca de doce?',
          },
        ],
      },
      {
        // §4.2: «Las medias por archivo van de 12,8 a 18,5 palabras». La banda
        // hace lo que la mediana no puede: la media la arrastra la cola, así
        // que una media dentro de la banda dice que las largas están y que no
        // se comieron el texto.
        id: 'instruccion-de-metodo-media-oracion',
        kind: 'sentence-length-mean',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 12,
        max: 19,
        minSentences: 10,
        message: 'La media de oración se salió de la banda que este registro no abandona.',
        fix: 'Si va corta, el texto se quedó en la instrucción suelta y falta explicar por qué el paso está ahí. Si va larga, dejó de mandar y volvió a exponer.',
        source: 'instruccion-de-metodo-writing §4.2',
        checklist: [
          {
            skill: 'instruccion-de-metodo-writing',
            item: '¿La media de palabras por oración queda entre doce y diecinueve, que es la banda que ningún archivo del corpus abandona?',
          },
        ],
      },
      {
        // El rasgo que define el tono y el mejor medido, porque no depende de
        // la puntuación: una marca de segunda persona cada 32,7 palabras sobre
        // las 63.402 completas.
        //
        // Lo que se comprueba no es que el texto hable del lector, sino que le
        // mande hacer algo. Por eso el patrón son imperativos de acción y no
        // los de consideración que pide `divulgacion-por-lo-concreto-interpela`: un texto que invita
        // a fijarse y a pensar cumple aquel tono y no cumple este.
        //
        // Van en usted porque la base lo exige en su §9.2, aunque el corpus
        // tutee sin excepción. Se traslada el imperativo, no su morfología.
        // Varias de estas formas coinciden con un subjuntivo subordinado, y eso
        // solo produce falsos presentes: una regla `must-contain` que se
        // equivoca de más deja de avisar, no avisa de más.
        //
        // El error contrario sí importa, y esta lista empezó cometiéndolo. Tenía
        // dieciocho verbos, todos traducidos uno a uno de los que el corpus usa
        // tuteando, y el primer texto que se escribió con este tono salió
        // marcado: era un método entero de cuatro pasos, con «busque», «pida»,
        // «consulte», «mire», «recorra», «lleve» y «pregunte», y la regla
        // reconoció uno solo. En un `must-contain` la lista corta no calla, que
        // sería barato: avisa en falso sobre un texto que hace justo lo que la
        // regla pide. No se puede derivar por morfología, porque el imperativo
        // de usted es el subjuntivo y cualquier sustantivo acabado en «e» lo
        // parecería, así que la lista se enumera y crece cuando se descubre que
        // le falta un verbo corriente de instrucción.
        id: 'instruccion-de-metodo-manda-hacer',
        kind: 'must-contain',
        severity: 'warning',
        pattern: frases([
          'empiece',
          'empiecen',
          'deje de',
          'dejen de',
          'anote',
          'anoten',
          'apunte',
          'apunten',
          'pregúntese',
          'pregúntense',
          'pregunte',
          'pregunten',
          'sustituya',
          'sustituyan',
          'reemplace',
          'reemplacen',
          'practique',
          'practiquen',
          'repita',
          'repitan',
          'elija',
          'elijan',
          'escriba',
          'escriban',
          'construya',
          'construyan',
          'defina',
          'definan',
          'pruebe',
          'prueben',
          'aplique',
          'apliquen',
          'mida',
          'midan',
          'grábese',
          'grábense',
          'busque',
          'busquen',
          'pida',
          'pidan',
          'consulte',
          'consulten',
          'revise',
          'revisen',
          'compare',
          'comparen',
          'mire',
          'miren',
          'lea',
          'lean',
          'recorra',
          'recorran',
          'lleve',
          'lleven',
          'localice',
          'localicen',
          'calcule',
          'calculen',
          'marque',
          'marquen',
          'guarde',
          'guarden',
          'cambie',
          'cambien',
          'ponga',
          'pongan',
          'saque',
          'saquen',
          'siga',
          'sigan',
          'decida',
          'decidan',
          'elimine',
          'eliminen',
          'dedique',
          'dediquen',
          'evite',
          'eviten',
          'recuerde',
          'recuerden',
          'tome',
          'tomen',
          'use',
          'usen',
          'haga',
          'hagan',
        ]),
        minDistinct: 2,
        minSentences: 6,
        message: 'El texto no le manda hacer nada al lector, y este tono le entrega un método.',
        fix: 'Terminar los pasos en imperativo de usted y con qué ejecutarlos: «anote», «sustituya», «practique». Pasarlo a «se recomienda» es perder el tono entero.',
        source: 'instruccion-de-metodo-writing §5.1',
        checklist: [
          {
            skill: 'instruccion-de-metodo-writing',
            item: '¿El texto le manda hacer algo al lector, con imperativo de usted y de forma sostenida, en lugar de exponerle el asunto y nada más?',
          },
        ],
      },
      {
        // El defecto propio de este registro, y el único de sus rasgos que la
        // skill prohíbe en vez de pedir. La §9.2 explica por qué: un texto que
        // ordena hacer algo tiende a prometer lo que pasará después, y la
        // promesa es el punto donde un método deja de poder juzgarse.
        //
        // La fórmula del corpus aparece 18 veces y es la primera de la lista.
        // Van las dos personas a propósito: la base ya prohíbe el tuteo, pero
        // «tu vida» no lleva marca de tuteo y se colaría entera.
        //
        // Avisa en vez de bloquear porque la primera admite lectura literal.
        // Un texto sobre una jerarquía, un videojuego o un sistema de grados
        // tiene niveles de verdad, y al que sube se lo dice sin vender nada.
        // Las demás no admiten esa lectura y podrían bloquear; separarlas en
        // dos reglas por eso sería partir en dos lo que la prosa declara junto.
        id: 'instruccion-de-metodo-promesa-inflada',
        kind: 'forbidden-pattern',
        severity: 'warning',
        pattern: frases([
          'al nivel superior',
          'a un nivel superior',
          'cambiará su vida',
          'cambiará tu vida',
          'le cambiará la vida',
          'te cambiará la vida',
          'transformar su vida',
          'transformar tu vida',
          'la vida que sueña',
          'la vida que sueñas',
          'la vida de sus sueños',
          'la vida de tus sueños',
          'nunca volverá a ser igual',
        ]),
        message: 'Promesa de transformación: nombra el destino en vez de lo que el método produce.',
        fix: 'Decir qué va a poder hacer el lector que hoy no puede, en cuánto tiempo y con qué trabajo. Siempre es más pequeño y siempre es comprobable.',
        source: 'instruccion-de-metodo-writing §9.2',
        checklist: [
          {
            skill: 'instruccion-de-metodo-writing',
            item: '¿Queda fuera la promesa de transformación, la que nombra el destino al que el método lleva en lugar de lo que el método produce?',
          },
        ],
      },
    ],
  },
  // El primer tono del repositorio cuyas reglas de ritmo piden longitud en vez
  // de acotarla. Los otros doce topan la oración por arriba o exigen una mitad
  // breve; este declara un piso de oraciones largas y un piso de párrafo,
  // porque su forma no afirma a secas: cada oración lleva el dato, la reserva
  // sobre el dato y la consecuencia.
  //
  // Las cuatro avisan y ninguna bloquea. El motivo está en su §3: el corpus es
  // un solo documento, y aunque sus cinco bloques concuerdan entre sí, eso
  // sostiene una banda y no una precisión. La convención de esta casa es que
  // una cifra que no se puede contrastar entre archivos avisa.
  'investigacion-con-evidencia': {
    id: 'investigacion-con-evidencia',
    skill: 'investigacion-con-evidencia-writing',
    categoria: 'investigacion',
    registro: 'formal',
    rules: [
      {
        // §4.1: «El 34,3 % de las oraciones del corpus supera las treinta
        // palabras». El piso declarado es del 20 %, bastante por debajo de lo
        // medido, para que la regla acuse a un texto que abandonó el registro y
        // no a uno que respiró.
        id: 'investigacion-con-evidencia-oracion-larga',
        kind: 'sentence-length-band',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 31,
        max: Infinity,
        minShare: 0.2,
        minSentences: 12,
        message: 'Faltan oraciones largas: este registro sostiene el dato, la reserva y la consecuencia en un mismo periodo.',
        fix: 'Unir por subordinación lo que quedó en afirmaciones sueltas. Una oración de este tono suele llevar de qué se afirma, con qué se sostiene y qué se sigue de ello.',
        source: 'investigacion-con-evidencia-writing §4.1',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Una de cada tres oraciones supera las treinta palabras, o al menos una de cada cinco?',
          },
        ],
      },
      {
        // §4.2: «La media del corpus es de 26,5 palabras por oración, y los tres
        // apartados largos la sostienen entre 25,6 y 27,6». La banda declarada
        // va de 21 a 32, más ancha que lo medido y a propósito: con un solo
        // documento detrás, apretarla sería confundir lo medido con lo sabido.
        id: 'investigacion-con-evidencia-media-oracion',
        kind: 'sentence-length-mean',
        gobierna: 'ritmo-de-oracion',
        severity: 'warning',
        min: 21,
        max: 32,
        minSentences: 12,
        message: 'La media de oración se salió de la banda de este registro.',
        fix: 'Por debajo, el texto se quedó en la afirmación suelta y no está confrontando nada. Por encima, el periodo dejó de tener juntas y hay que partirlo.',
        source: 'investigacion-con-evidencia-writing §4.2',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿La media de palabras por oración cae entre veintiuna y treinta y dos?',
          },
        ],
      },
      {
        // §4.3, y es un piso donde los demás tonos ponen techo. La mediana de
        // párrafo del corpus es 136 palabras y el piso declarado es 40, que solo
        // dos de sus 87 párrafos bajan. Un párrafo de esta forma abre con lo que
        // va a sostener, trae la evidencia, la confronta y recién concluye; en
        // 40 palabras eso no cabe.
        id: 'investigacion-con-evidencia-parrafo-desarrolla',
        kind: 'paragraph-length',
        gobierna: 'ritmo-de-parrafo',
        severity: 'warning',
        min: 40,
        message: 'Párrafo demasiado corto para desarrollar: este registro no enuncia por párrafo, desarrolla.',
        fix: 'Traer al párrafo la evidencia que sostiene lo que afirma, o fundirlo con el que lo continúa.',
        source: 'investigacion-con-evidencia-writing §4.3',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Los párrafos desarrollan, con ninguno por debajo de cuarenta palabras?',
          },
        ],
      },
      {
        // §8: el 36,4 % de las oraciones del corpus abre con conector y ninguno
        // domina; los diez más usados se reparten entre trece y seis
        // apariciones. Lo que se comprueba es la variedad y no la densidad,
        // porque la densidad sin variedad es la muletilla que la base ya
        // prohíbe con `conectores-de-molde-seguidos`.
        //
        // Las dos reglas empujan juntas y por eso esta no repite aquella: la
        // base impide encadenar dos del mismo molde, y esta exige que el
        // repertorio sea ancho. Un texto que cumpla las dos tiene que variar.
        //
        // Del repertorio quedan fuera «en síntesis» y «en definitiva», que el
        // corpus sí usa. La base los prohíbe como `cierres-anunciados` con
        // severidad error, así que listarlos aquí era pedir con una regla lo
        // que otra castiga. Se descubrió generando una frase por alternativa y
        // corriéndolas contra la base; el censo dio dos, las dos de este tono,
        // y `evals/colision.test.ts` impide que vuelva a pasar en cualquiera.
        id: 'investigacion-con-evidencia-conectores-variados',
        kind: 'must-contain',
        severity: 'warning',
        pattern:
          /\b(?:en consecuencia|por consiguiente|por ello|por tanto|por lo tanto|no obstante|sin embargo|además|de hecho|asimismo|en efecto|en otras palabras|en suma|del mismo modo|de manera que|de modo que|por ende|con ello|adicionalmente|en este sentido|por un lado|por otro lado|en primer lugar|por último)\b/giu,
        minDistinct: 5,
        minSentences: 12,
        message: 'El repertorio de conectores es demasiado estrecho para este registro.',
        fix: 'Variar la relación que cada paso declara con el anterior. Repetir el mismo enlace no es cohesión, es una muletilla con aspecto de método.',
        source: 'investigacion-con-evidencia-writing §6.1',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Los conectores son muchos y variados, sin que ninguno se repita al abrir dos oraciones seguidas?',
          },
        ],
      },
      {
        // §6.3, y es lo mejor medido de esa sección porque son ceros contados
        // sobre 12.239 palabras. La base ya prohíbe «cabe destacar que», «es
        // importante destacar que», «en conclusión» y las aperturas de
        // calendario, así que aquí solo quedan las cuatro que se le escapan y
        // que este registro tampoco usa jamás.
        //
        // Va como regla de tono y no como propuesta a la base porque «se
        // observa que» es prosa española legítima en registros que este arnés
        // no mide, y una prohibición general sería más de lo que hay medido.
        // Sobre los diecisiete documentos de prueba y sobre el corpus, las
        // cuatro dan cero, de manera que la regla no puede marcar en falso nada
        // de lo que hay escrito hoy.
        id: 'investigacion-con-evidencia-andamiaje',
        kind: 'forbidden-pattern',
        severity: 'warning',
        pattern: frases([
          'se observa que',
          'se puede observar',
          'se puede apreciar',
          'como podemos ver',
        ]),
        message: 'Andamiaje escolar: este registro no anuncia que mira, dice qué encontró.',
        fix: 'Nombrar el sujeto que dice algo y el verbo con que lo dice. «Se observa que el daño fue desigual» es «El registro muestra un daño desigual».',
        source: 'investigacion-con-evidencia-writing §7.4',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿El texto está libre del andamiaje escolar, sin «se observa que», sin «cabe destacar» y sin «en conclusión»?',
          },
        ],
      },
      {
        // §5.2: el corpus dice la causa con «ya que» treinta y cuatro veces y
        // con «porque» cinco, siete a uno. Medido por oraciones, «porque» cae
        // en el 0,8 % de las 589 del corpus.
        //
        // El techo va en el 12 %, quince veces por encima de lo medido, y no
        // es un número de adorno: el primer documento que este arnés escribió
        // en este tono usaba «porque» en el 18 % de sus oraciones y «ya que» en
        // ninguna, de modo que la regla existe porque el defecto ya ocurrió. Un
        // texto de doce oraciones aguanta uno sin que la regla diga nada.
        //
        // Solo acota «porque». No exige «ya que», porque una regla que obligue
        // a una palabra concreta produce prosa que la repite, que es el defecto
        // contrario y peor.
        id: 'investigacion-con-evidencia-causa-llana',
        kind: 'pattern-ratio',
        severity: 'warning',
        pattern: /(?<!\p{L})porque(?!\p{L})/iu,
        max: 0.12,
        minSentences: 12,
        message: 'La causa se dice casi siempre con «porque»: este registro la dice con «ya que» o «puesto que».',
        fix: 'Cambiar la mayoría por «ya que», «puesto que» o «dado que», y dejar «porque» para donde la causa sea la respuesta directa a un por qué.',
        source: 'investigacion-con-evidencia-writing §5.2',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿La causa se dice con «ya que» y la consecuencia con «de manera que», antes que con «porque» y «así que»?',
          },
        ],
      },
      {
        // §4.4. El corpus reparte sus 87 párrafos entre 26 y 301 palabras, con
        // un coeficiente de variación del 48 %: el 21 % baja de ochenta y el
        // 20 % pasa de doscientas. No es descuido, es el ritmo.
        //
        // El piso va en el 20 %, menos de la mitad de lo medido, y es el número
        // que hace falta para que un texto tenga al menos un párrafo que rompa
        // el patrón: siete párrafos de 120 palabras y uno de 40 dan un 24 %.
        //
        // Existe porque el defecto ocurrió y lo encontró una persona leyendo.
        // Con la media, la mediana y el piso declarados, y sin esta regla, un
        // texto escrito con este tono salió con ocho párrafos de entre 104 y
        // 139 palabras: variación del 9 %, la más baja de los dieciséis
        // documentos de prueba del arnés. Una media y un piso no describen un
        // ritmo, y lo que no se pide, converge.
        id: 'investigacion-con-evidencia-parrafo-disperso',
        kind: 'paragraph-length-spread',
        gobierna: 'ritmo-de-parrafo',
        severity: 'warning',
        minVariation: 0.2,
        minParagraphs: 6,
        message: 'Los párrafos miden todos casi lo mismo, y este registro alterna el que desarrolla con el que gira en tres líneas.',
        fix: 'Partir el más denso donde cambia de asunto, o dejar en un párrafo corto el giro que hoy va enterrado dentro de uno largo. Al menos uno tiene que romper el patrón.',
        source: 'investigacion-con-evidencia-writing §4.4',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Los párrafos difieren de tamaño entre sí, con al menos uno que rompa el patrón, en vez de medir todos casi lo mismo?',
          },
        ],
      },
      {
        // §7.5. El corpus glosa 63 veces entre paréntesis, una cada 194
        // palabras: casi una por párrafo. Es el rasgo más denso del apartado
        // conceptual y el que menos se transmitía: el texto escrito con este
        // tono antes de existir esta regla traía CERO, y los otros quince
        // documentos de prueba del arnés también.
        //
        // El patrón va sin ignorar mayúsculas a propósito. Con la bandera `i`,
        // `[a-z]` y `{Ll}` cazan mayúsculas en JavaScript, y entonces
        // «(Ibid., p. 19)» y «(Koffka, 1935, p. 83)» entraban como glosas. Sin
        // ella, el censo sobre el corpus descarta los 67 paréntesis de
        // referencia y se queda con las 35 glosas, que es lo que se quería.
        // Es el cuarto delator de este repositorio que marcaba de más antes de
        // afinarse.
        id: 'investigacion-con-evidencia-glosa',
        kind: 'must-contain',
        severity: 'warning',
        pattern: /\((?!(?:op|cit|ibid|vid|cf|pp?)\b)[a-záéíóúüñ][^)0-9]{3,60}\)/gu,
        minDistinct: 2,
        minSentences: 12,
        message: 'Ningún término se explica entre paréntesis, y este registro glosa casi en cada párrafo.',
        fix: 'Poner al lado del término su traducción llana, su forma en la lengua de origen o el nombre alterno con que se lo conoce, entre paréntesis y sin abrir oración.',
        source: 'investigacion-con-evidencia-writing §7.5',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Los términos que lo necesitan traen su glosa entre paréntesis, sin abrir oración para explicarlos?',
          },
        ],
      },
      {
        // §7.6. Noventa y siete adverbios en -mente, uno cada 126 palabras, y
        // 63 formas distintas para esas 97 apariciones: casi no se repiten.
        //
        // El piso pide cuatro distintos. Con la densidad del corpus, un texto de
        // novecientas palabras traería unos siete, así que cuatro deja sitio de
        // sobra. Al escribirse esta regla, el texto que el arnés producía con
        // este tono traía uno solo en 949 palabras, y ninguno de los otros
        // quince documentos de prueba pasaba de cuatro.
        id: 'investigacion-con-evidencia-adverbio-variado',
        kind: 'must-contain',
        severity: 'warning',
        pattern: /(?<!\p{L})[a-záéíóúüñ]{4,}mente(?!\p{L})/gu,
        minDistinct: 4,
        minSentences: 12,
        message: 'Faltan adverbios en -mente: este registro los reparte cada pocas líneas y casi nunca repite el mismo.',
        fix: 'Graduar con ellos lo que se afirma, dentro de la oración y no al principio: «requiere inexorablemente», «delimita ciertamente», «se organiza instantáneamente».',
        source: 'investigacion-con-evidencia-writing §7.6',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Los adverbios en -mente aparecen cada pocas líneas, dentro de la oración y sin repetirse?',
          },
        ],
      },
      {
        // §6.2. El 32,2 % de los párrafos del corpus abre con conector. Es el
        // rasgo que la prosa sola no logró transmitir: tres textos seguidos,
        // escritos con esta skill y sin esta regla, salieron con uno de cada
        // ocho, y el usuario lo encontró leyendo antes de que ninguna medición
        // lo mirara.
        //
        // El inventario es deliberadamente estrecho. Quedan fuera «según»,
        // «pese a» y «a pesar de», que enmarcan la oración pero no declaran
        // ninguna relación con el párrafo anterior, y premiarlos convertiría la
        // regla en un detector de aperturas formales.
        //
        // El piso va en el 16 %, la mitad de lo medido. Con él, los tres
        // bloques largos del corpus pasan holgados —conceptual 27 %, análisis
        // 40 %, corpus entero 32,2 %— y los dieciséis documentos de prueba del
        // arnés caen todos por debajo, entre 0 % y 13 %.
        //
        // Un bloque del corpus no lo alcanza: el metodológico, con 11 %. Queda
        // dicho en la §17.3 en vez de bajarle el piso a la regla, porque ese
        // apartado se apoya en el orden de los pasos y no en la relación entre
        // ellos, y avisarle no es acusarlo en falso.
        id: 'investigacion-con-evidencia-parrafo-encadenado',
        kind: 'paragraph-opening-ratio',
        severity: 'warning',
        pattern: ENLACE_AL_FRENTE,
        minShare: 0.16,
        minParagraphs: 6,
        message: 'Casi ningún párrafo abre declarando qué relación tiene con el anterior, y es lo que hace a este tono.',
        fix: 'Poner al frente de algún párrafo el enlace que dice qué hace con el anterior, y que al menos uno lo contradiga: «No obstante», «Por el contrario», «En consecuencia».',
        source: 'investigacion-con-evidencia-writing §6.2',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Al menos un párrafo abre contradiciendo al que acaba de terminar, y no todos abren con un enlace?',
          },
        ],
      },
      {
        // §5.5. El punto y coma aparece en el 18 % de las oraciones del corpus y
        // en el 21 % del apartado conceptual, que es de donde sale este tono.
        //
        // El piso va en el 8 %, una de cada doce, por dos razones que van
        // juntas. La primera es que deja sitio de sobra bajo el techo del 20 %
        // que pone `spanish-writing` §6.7: un tono no puede pedir lo que la
        // base castiga, así que la banda de trabajo es de una entre doce y una
        // entre cinco, y el extremo de arriba no es de este tono sino de la
        // base. La segunda es que discrimina: los cinco bloques del corpus caen
        // entre 10 % y 21 %, y los dieciséis documentos de prueba del arnés,
        // entre 0 % y 3 %.
        //
        // Es el mismo hallazgo que en la dispersión de párrafo. La prosa decía
        // que el registro «cabe holgado» bajo el techo de la base, y el texto lo
        // leyó como permiso en vez de como exigencia: tres corridas seguidas
        // dieron 5,1 %, 7,7 % y 7,3 %. Lo que no se pide, converge.
        id: 'investigacion-con-evidencia-punto-y-coma',
        kind: 'pattern-ratio-floor',
        severity: 'warning',
        pattern: /;/u,
        minShare: 0.08,
        minSentences: 12,
        message: 'Casi no hay punto y coma, y en este registro es la junta con que dos afirmaciones se leen juntas.',
        fix: 'Donde hoy hay punto entre dos afirmaciones que no se pueden leer por separado, poner punto y coma y seguir en minúscula. También va delante del gerundio o de la aposición que renombra lo dicho.',
        source: 'investigacion-con-evidencia-writing §5.5',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿El punto y coma aparece en al menos una de cada doce oraciones, uniendo lo que no se puede leer por separado?',
          },
        ],
      },
      {
        // §6. El rasgo central del tono y el último en mecanizarse, porque la
        // cifra estaba escrita desde la primera versión y ninguna regla la
        // exigía. Contado con este inventario, que es el estrecho de la §6.1, el
        // corpus abre con conector el 36 % de sus oraciones, el apartado
        // conceptual el 39 % y el analítico el 37 %. Es un redoble, no un
        // adorno: más de una de cada tres.
        //
        // Las cifras de este comentario dijeron 43 %, 49 % y 41 % mientras la
        // regla usaba el inventario ancho, que suma «según» y «pese a». Al
        // unificarla con la de párrafo en el estrecho se actualizó la §6 de la
        // skill y se olvidó este comentario, de modo que el código citaba una
        // medición que su propio patrón ya no producía. Lo encontraron dos
        // lectores independientes y va anotado porque es el defecto que este
        // repositorio existe para no cometer.
        //
        // La regla de párrafo no alcanzaba. Un texto puede acertar la apertura
        // de párrafo y dejar el interior sin encadenar, y eso fue exactamente
        // lo que pasó: 29 % de párrafos encadenados con 20 % de oraciones, la
        // mitad de lo medido, y el usuario lo vio leyendo.
        //
        // El piso va en el 25 %, algo más de la mitad de lo medido. Los tres
        // bloques largos del corpus pasan entre 41 % y 49 %, y los quince
        // documentos de prueba de los otros tonos caen entre 0 % y 9 %.
        //
        // No choca con `conectores-de-molde-seguidos`, que es de la base y es
        // error: aquella prohíbe dos seguidos de una lista de trece, y esta
        // pide una de cada cuatro repartidas. Una de cada cuatro sin dos
        // seguidas se escribe sin esfuerzo, y `investigacion-con-evidencia-conectores-variados`
        // ya obliga además a que sean cinco distintos.
        id: 'investigacion-con-evidencia-oracion-encadenada',
        kind: 'pattern-ratio-floor',
        severity: 'warning',
        pattern: ENLACE_AL_FRENTE,
        minShare: 0.25,
        minSentences: 12,
        message: 'Las oraciones van una detrás de otra sin decir qué relación tienen, y este registro lo declara casi en una de cada dos.',
        fix: 'Poner al frente de la oración el enlace que dice qué hace con la anterior: «Por ende», «Por consiguiente», «No obstante», «De hecho», «En este sentido». Sin dos seguidas y sin repetir el mismo.',
        source: 'investigacion-con-evidencia-writing §6',
        checklist: [
          {
            skill: 'investigacion-con-evidencia-writing',
            item: '¿Al menos una de cada cuatro oraciones abre declarando qué relación tiene con la anterior?',
          },
        ],
      },
    ],
  },
};

export const TONE_IDS = Object.keys(TONES);

// ---------------------------------------------------------------------------
// Capa de anti-slop: corre siempre, junto a la base, sin pedir nada.
//
// El catálogo de señales de IA pertenece a `anti-slop-espanol` (D4: «siempre,
// humanizar es cuando usamos el arnés completo de humanizar»). Vivía entero en
// la pasada `humanizar`, así que «juega un papel crucial» pasaba limpio
// mientras nadie pidiera humanizar. Ahora sus reglas no rítmicas corren con la
// base, casi todas como aviso provisional: una sola aparición no prueba nada.
//
// No es una pasada. Una pasada se pide, puede relevar al tono y se cuenta entre
// `PASADAS`; esta capa no se pide, no releva nada y no está en `PASADAS`, así
// que `--pasada anti-slop` no existe. Tampoco puede traer ritmo: lo declara
// `assertDominios`, porque una regla de ritmo siempre encendida pelearía con
// cualquier tono que pidiera otro.
//
// Cada regla cita el patrón del catálogo que hace cumplir. Las listas están
// tomadas literalmente de `references/patrones-de-ia.md`, que se movió con ellas.
// ---------------------------------------------------------------------------

const p = (n: string): ChecklistRef[] => [{ skill: 'anti-slop-espanol', item: n }];

const SENALES_DE_ANTI_SLOP: Rule[] = [
  {
    id: 'inflacion-de-significancia',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'juega un papel crucial',
      'juega un papel fundamental',
      'juega un papel clave',
      'constituye un pilar',
      'marca un antes y un después',
      'representa un hito',
      'refleja una tendencia más amplia',
      'deja una huella imborrable',
      'sienta las bases de',
    ]),
    message: 'Inflación de significancia: infla la importancia de un detalle.',
    fix: 'Decir qué hizo, cuándo y con qué efecto. Si el instituto se fundó en 1989, eso es el dato.',
    source: 'anti-slop-espanol, patrón 1',
    checklist: p('Inflación de significancia, legado y tendencias amplias'),
  },
  {
    id: 'lenguaje-promocional',
    kind: 'forbidden-pattern',
    // Advertencia y no error: «fascinante» o «imponente» pueden ser la palabra
    // exacta en un texto concreto. El catálogo los llama «palabras a vigilar»,
    // no prohibidas.
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'rico patrimonio cultural',
      'vibrante',
      'imponente',
      'impresionante',
      'fascinante',
      'enclavado en el corazón de',
      'enclavada en el corazón de',
      'de visita obligada',
      'joya escondida',
      'belleza sin igual',
    ]),
    message: 'Lenguaje promocional: pierde el tono neutro.',
    fix: 'Sustituir por lo que se puede comprobar. En vez de «vibrante enclave», decir qué tiene.',
    source: 'anti-slop-espanol, patrón 4',
    checklist: p('Lenguaje promocional o publicitario'),
  },
  {
    id: 'atribuciones-vagas',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'los expertos señalan',
      'los expertos creen',
      'los expertos coinciden',
      'diversos estudios demuestran',
      'según algunos observadores',
      'se ha comprobado que',
      'es bien sabido que',
    ]),
    message: 'Atribución vaga: adjudica una opinión a una autoridad sin nombre.',
    fix: 'Nombrar la fuente con año y obra, o suprimir la afirmación.',
    source: 'anti-slop-espanol, patrón 5',
    checklist: p('Atribuciones vagas y comodines'),
  },
  {
    id: 'secciones-de-molde',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'a pesar de sus logros',
      'pese a estos desafíos',
      'pese a estos retos',
      'de cara al futuro',
    ]),
    message: 'Sección de molde: el apartado formulaico de retos con repunte optimista.',
    fix: 'Decir qué pasó y cuándo. El tráfico aumentó tras abrir tres parques en 2015.',
    source: 'anti-slop-espanol, patrón 6',
    checklist: p('Secciones de molde «Retos y perspectivas futuras»'),
  },
  {
    id: 'vocabulario-de-ia',
    kind: 'pattern-density',
    severity: 'warning',
    calibracion: 'provisional',
    // El catálogo es explícito: «No están prohibidas de forma absoluta, pero su
    // acumulación es una firma. Cuando veas varias en un mismo pasaje». Por eso
    // se mide por párrafo y por términos distintos, no por aparición suelta.
    maxDistinct: 2,
    pattern: frases([
      'fomentar',
      'potenciar',
      'abordar',
      'panorama',
      'ámbito',
      'en aras de',
      'matices',
      'entramado',
      'tejido social',
      'crisol',
      'sumergirse',
      'adentrarse en',
      'desentrañar',
      'arrojar luz',
      'piedra angular',
      'de vanguardia',
      'robusto',
      'integral',
      'holístico',
      'sinergia',
      'paradigma',
      'multifacético',
      'invaluable',
      'crucial',
      'pivotal',
      'subrayar',
      'realzar',
    ]),
    message: 'Acumulación de vocabulario de IA en un mismo párrafo.',
    fix: 'Reescribir con vocabulario llano y preciso. Una de estas palabras no dice nada; tres seguidas son una firma.',
    source: 'anti-slop-espanol, patrón 7',
    checklist: p('Vocabulario de IA en español'),
  },
  {
    id: 'evitacion-de-copula',
    kind: 'forbidden-pattern',
    // Advertencia: «constituye» y «representa» tienen usos legítimos que solo
    // el contexto distingue. La regla señala, no sentencia.
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases(['se erige como', 'se posiciona como', 'funge como', 'se alza como']),
    message: 'Evitación de la cópula: rodea un «es» simple con una construcción recargada.',
    fix: 'Usar «es» o «tiene». La galería es el espacio del colectivo y tiene cuatro salas.',
    source: 'anti-slop-espanol, patrón 8',
    checklist: p('Evitación de la cópula «ser» o «estar»'),
  },
  {
    id: 'abstraccion-comodin',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'diversos aspectos',
      'múltiples factores',
      'en términos de',
      'a nivel de',
      'distintas perspectivas',
      'una serie de elementos',
    ]),
    message: 'Abstracción comodín: nombra una categoría en vez del concepto.',
    fix: 'Sustituir por los conceptos concretos. La interacción social depende de la confianza y la reciprocidad.',
    source: 'anti-slop-espanol, patrón 18',
    checklist: p('Abstracción comodín'),
  },
  {
    id: 'artefactos-de-chatbot',
    kind: 'forbidden-pattern',
    severity: 'error',
    pattern: frases([
      'espero que esto te sea de ayuda',
      'espero que te sirva',
      'tienes toda la razón',
      'quieres que',
      'te gustaría que',
      'aquí tienes',
      'avísame si',
    ]),
    message: 'Artefacto de conversación: texto de respuesta de chatbot pegado como contenido.',
    fix: 'Suprimirlo. El contenido empieza donde empieza el contenido.',
    source: 'anti-slop-espanol, patrón 24',
    checklist: p('Artefactos de conversación con el chatbot'),
  },
  {
    id: 'avisos-de-corte',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Solo el aviso de corte de un modelo. «Según la información disponible en el
    // registro civil» nombra una fuente, y «mi fecha de corte» a secas es la del
    // banco o la de la tarjeta: ninguna de las dos es un resto del chatbot.
    pattern: new RegExp(
      `${frases([
        'hasta mi última actualización',
        'según la información disponible hasta',
        'según mis datos de entrenamiento',
        'mi fecha de corte de conocimiento',
      ]).source}|(?<!\\p{L})mi\\s+última\\s+actualización(?:,|\\s+(?:de\\s+(?:conocimiento|datos)|es|fue|llega|data|se\\s+detiene)(?!\\p{L}))`,
      'giu',
    ),
    message: 'Aviso de corte de conocimiento: texto de respuesta de chatbot pegado como contenido.',
    fix: 'Suprimirlo. Si el dato puede estar vencido, decir de qué fecha es y quién lo da.',
    source: 'anti-slop-espanol, patrón 25',
    checklist: p('Avisos de corte de conocimiento y relleno especulativo'),
  },
  {
    id: 'relleno-especulativo',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'aunque los detalles son escasos',
      'mantiene un perfil bajo',
      'prefiere mantener su vida privada',
      'probablemente creció en',
      'se cree que',
    ]),
    message: 'Relleno especulativo: disfraza una conjetura de hecho.',
    fix: 'Decir qué no se sabe, o suprimir la frase. Nunca inventar el relleno.',
    source: 'anti-slop-espanol, patrón 25',
    checklist: p('Avisos de corte de conocimiento y relleno especulativo'),
  },
  {
    id: 'tono-servil',
    kind: 'forbidden-pattern',
    severity: 'error',
    // Solo al abrir una oración y solo si el elogio cierra: así abre la
    // respuesta el chatbot que adula («¡Excelente pregunta!», «Es una gran
    // pregunta.»). Con un complemento detrás («un punto magnífico para observar
    // las aves») es un sintagma corriente, y esta capa corre siempre.
    pattern:
      /(?:^|(?<=[.!?…]\s+)|(?<=\n))[¡¿]?(?:(?:esa|esta)\s+es\s+una?\s+|qué\s+|es\s+una?\s+|muy\s+)?(?:excelente\s+pregunta|gran\s+pregunta|punto\s+magnífico)(?=\s*(?:[!.,…?]|$))/giu,
    message: 'Tono servil: adula al lector en vez de responderle.',
    fix: 'Ir al punto. Los factores económicos que mencionas son pertinentes acá.',
    source: 'anti-slop-espanol, patrón 26',
    checklist: p('Tono servil o adulador'),
  },
  {
    id: 'frases-de-relleno',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'con el fin de lograr esto',
      'debido al hecho de que',
      'en el caso de que',
      'tiene la capacidad de',
      'en este momento',
    ]),
    message: 'Frase de relleno: dice con seis palabras lo que se dice con una.',
    fix: '«Debido al hecho de que llovía» es «porque llovía». «Tiene la capacidad de procesar» es «puede procesar».',
    source: 'anti-slop-espanol, patrón 27',
    checklist: p('Frases de relleno'),
  },
  {
    id: 'tropos-de-autoridad',
    kind: 'forbidden-pattern',
    // Advertencia: «en realidad» y «en el fondo» aparecen sueltos en prosa
    // legítima. El delator es el racimo, no la aparición.
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'la verdadera pregunta es',
      'en el fondo',
      'en esencia',
      'lo que de verdad importa',
      'el meollo del asunto',
    ]),
    message: 'Tropo de autoridad: simula cortar el ruido para llegar a una verdad profunda.',
    fix: 'Decir la cosa sin ceremonia. Lo que sigue a estas fórmulas suele ser un punto corriente.',
    source: 'anti-slop-espanol, patrón 30',
    checklist: p('Tropos de autoridad persuasiva'),
  },
  {
    id: 'senalizacion',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'vamos a explorar',
      'desglosemos esto',
      'esto es lo que necesitas saber',
      'adentrémonos en',
      'sin más preámbulo',
    ]),
    message: 'Señalización: anuncia lo que va a hacer en lugar de hacerlo.',
    fix: 'Hacerlo. En vez de «vamos a explorar cómo funciona el caché», explicar cómo funciona.',
    source: 'anti-slop-espanol, patrón 31',
    checklist: p('Señalización y anuncios'),
  },
  {
    id: 'notoriedad-y-cobertura',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'ha sido reseñado en numerosos medios',
      'cuenta con una amplia presencia en redes',
      'reconocido a nivel nacional e internacional',
      'de renombre internacional',
      'ampliamente reconocido',
      'goza de gran prestigio',
    ]),
    message: 'Énfasis indebido en notoriedad: enumera medios y prestigio sin contexto.',
    fix: 'Sustituir por lo que dijo, dónde y cuándo. «En una entrevista de 2024 en El País sostuvo que…».',
    source: 'anti-slop-espanol, patrón 2',
    checklist: p('Énfasis indebido en notoriedad y cobertura mediática'),
  },
  {
    id: 'exceso-de-atenuacion',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'podría posiblemente',
      'posiblemente podría',
      'tal vez podría',
      'quizás podría',
      'tal vez tendría',
      'quizás tendría',
      'podría llegar a ser',
      'podría eventualmente',
    ]),
    message: 'Exceso de atenuación: dos o tres capas de duda sobre la misma afirmación.',
    fix: 'Dejar una sola. «La política puede afectar a los resultados».',
    source: 'anti-slop-espanol, patrón 28',
    checklist: p('Exceso de atenuación'),
  },
  {
    id: 'conclusiones-positivas',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    pattern: frases([
      'el futuro es prometedor',
      'vienen tiempos emocionantes',
      'un paso en la dirección correcta',
      'camino hacia la excelencia',
      'sin duda seguirá creciendo',
      'el futuro se presenta prometedor',
    ]),
    message: 'Conclusión positiva genérica: un repunte optimista que no dice nada.',
    fix: 'Sustituir por el hecho concreto. «La empresa prevé abrir dos sedes más el año próximo».',
    source: 'anti-slop-espanol, patrón 29',
    checklist: p('Conclusiones positivas genéricas'),
  },
  {
    id: 'pasiva-mecanica',
    kind: 'pattern-ratio',
    severity: 'warning',
    calibracion: 'provisional',
    // El catálogo no prohíbe la pasiva refleja: dice que el español académico
    // la usa con naturalidad y que el defecto es «su uso mecánico y repetido en
    // cada oración». El umbral traduce ese «en cada oración» a dos tercios, y
    // por ser una lectura y no un número declarado, se marca como advertencia.
    pattern: /^\s*se\s+\p{L}+|\b(?:fue|fueron|es|son|era|eran)\s+\p{L}+(?:ado|ada|ados|adas|ido|ida|idos|idas)\b/iu,
    max: 0.66,
    minSentences: 4,
    message: 'Pasiva e impersonal en cadena.',
    fix: 'Alternar con la voz activa donde aclare quién hace qué. «Se observó un incremento al analizar los datos».',
    source: 'anti-slop-espanol, patrón 13',
    checklist: p('Pasiva e impersonal mecánico excesivos'),
  },
  {
    id: 'gerundios-apilados',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // El delator es la posición: el gerundio colgado tras una coma, al final de
    // la oración, para añadir hondura falsa. Uno de estos verbos al inicio de
    // una oración es prosa normal y queda fuera.
    pattern:
      /,\s*(?:destacando|reflejando|subrayando|contribuyendo a|consolidándose como|posicionándose como)\b|,\s*lo que pone de manifiesto\b/giu,
    message: 'Gerundio apilado: cuelga un participio de presente para simular profundidad.',
    fix: 'Cortar la oración y decir quién hace qué. «La obra usa azules y verdes. El arquitecto los eligió para evocar la costa».',
    source: 'anti-slop-espanol, patrón 3',
    checklist: p('Gerundios apilados que simulan profundidad'),
  },
  {
    id: 'paralelismos-negativos',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // «no solo… sino también» tiene usos legítimos. El catálogo habla de abuso,
    // así que la regla señala y no sentencia.
    pattern: /\bno\s+solo\b[^.?!]{0,80}\bsino\b|\bno\s+se\s+trata\s+de\b[^.?!]{0,80}\bsino\b/giu,
    message: 'Paralelismo negativo: la construcción «no solo… sino» usada como molde.',
    fix: 'Afirmar directamente. «El ritmo intenso refuerza el tono agresivo de la canción».',
    source: 'anti-slop-espanol, patrón 9',
    checklist: p('Paralelismos negativos y negaciones de cola'),
  },
];

// ---------------------------------------------------------------------------
// Capa de pasada: opcional, se pide de forma explícita.
//
// `humanizar-espanol` no es un tono ni un catálogo: es una pasada sobre un texto
// ya redactado, y solo conserva el ritmo. Por eso estas reglas no corren solas:
// el verificador las aplica con `--pasada humanizar`, igual que la skill solo se
// activa cuando el usuario la pide con esas palabras (D4, D10).
//
// Los patrones 32, 33 y 37 que las enuncian viven en el catálogo de
// `anti-slop-espanol`, que es donde se movió: un hecho vive una sola vez. Aquí
// van las cinco señales que describen el ritmo (C4); el resto del catálogo
// corre siempre.
// ---------------------------------------------------------------------------

const RITMO_DE_HUMANIZAR: Rule[] = [
  {
    id: 'staccato',
    kind: 'short-sentence-run',
    severity: 'warning',
    calibracion: 'provisional',
    // El SKILL.md fija los dos números: «no encadenar más de dos oraciones
    // cortas» y «oraciones breves de seis a diez palabras».
    shortWords: 10,
    maxRun: 2,
    message: 'Racha de oraciones cortas seguidas.',
    fix: 'Fundir la mayoría en una o dos oraciones largas con subordinación, y dejar una breve suelta para el contraste.',
    source: 'anti-slop-espanol, patrón 32',
    checklist: p('Efectismo manufacturado, staccato y aforismos'),
  },
  {
    // La otra mitad del patrón 32, y sin ella la pasada relevaría al tono
    // dejando un hueco: «No elimines todas las cortas: el objetivo es el
    // contraste, no una nueva uniformidad de frases largas». `staccato` impide
    // la cadena de breves y esta impide la cadena de largas.
    id: 'humanizar-varia-longitud',
    kind: 'sentence-length-spread',
    severity: 'warning',
    calibracion: 'provisional',
    shortWords: 10,
    longWords: 25,
    minSentences: 6,
    message: 'Sin contraste de longitud: la pasada exige alternancia, no una banda nueva.',
    fix: 'Dejar breves de seis a diez palabras junto a largas de veinticinco o más. Fundir no es alargarlo todo.',
    source: 'anti-slop-espanol, patrón 32',
    checklist: p('Efectismo manufacturado, staccato y aforismos'),
  },
  {
    // La tercera pieza del patrón 32, y la que faltaba. `staccato` acota la
    // cadena de breves y `humanizar-varia-longitud` solo exige que las dos
    // bandas existan, así que una breve entre veinte bastaba para pasar. Un
    // juicio lo reprodujo: diecinueve oraciones de treinta y cinco palabras
    // seguidas salían limpias con la pasada puesta, que es exactamente lo que
    // el catálogo prohíbe: «el objetivo es el contraste, no una nueva
    // uniformidad de frases largas».
    //
    // Veinticinco es el umbral que la §4 fija para «larga». La cantidad de
    // seguidas no la declara ninguna prosa de esta pasada, así que avisa y no
    // bloquea, por la misma convención que el resto del archivo: un número
    // prestado no puede impedir una entrega. Las rachas que sí bloquean llevan
    // su cifra citada, como fonseca §4.2 con su «nunca cuatro largas seguidas».
    id: 'humanizar-uniformidad-larga',
    kind: 'long-sentence-run',
    severity: 'warning',
    calibracion: 'provisional',
    longWords: 25,
    maxRun: 3,
    message: 'Cadena de oraciones largas: fundir no es alargarlo todo.',
    fix: 'Dejar caer una breve. El catálogo pide contraste, y una sucesión de largas es tan de fábrica como una de cortas.',
    source: 'anti-slop-espanol, patrón 32',
    checklist: p('Efectismo manufacturado, staccato y aforismos'),
  },
  {
    id: 'apertura-de-etiqueta',
    kind: 'paragraph-opening',
    severity: 'warning',
    calibracion: 'provisional',
    maxWords: 10,
    // La cópula con sustantivo abstracto es la continuación más previsible que
    // existe. El catálogo lo llama «perplejidad mínima».
    pattern: /\b(?:es|son|era|eran|fue|fueron|será|serán|consiste en|se define como)\b/iu,
    message: 'Apertura de etiqueta: el párrafo abre con una frase corta y declarativa con cópula.',
    fix: 'Entrar en marcha: con una subordinada, un dato o una oración media que ya desarrolle la idea. Si hace falta una frase corta, va dentro del párrafo.',
    source: 'anti-slop-espanol, patrón 37',
    checklist: p('Apertura corta de etiqueta'),
  },
  {
    id: 'aperturas-retoricas',
    kind: 'forbidden-pattern',
    severity: 'warning',
    calibracion: 'provisional',
    // El catálogo incluye «Mira» en la lista. Queda fuera a propósito: como
    // palabra suelta es un verbo corriente y marcaría media prosa legítima.
    // Una regla que grita en falso deja de leerse.
    pattern: frases(['seamos sinceros', 'la verdad es que', 'el caso es que', 'honestamente']),
    message: 'Apertura retórica: falsa confidencia para fabricar cercanía.',
    fix: 'Decir la cosa sin preámbulo. «Que valga la pena depende de cuánto lo uses».',
    source: 'anti-slop-espanol, patrón 33',
    checklist: p('Aperturas retóricas conversacionales'),
  },
];

/**
 * La capa que corre siempre, junto a la base.
 *
 * Tiene la forma de una pasada sin su `anula`: nunca releva nada. Se declara
 * aparte y no dentro de `PASADAS` porque lo que define a una pasada es que se
 * pide, y esta no se pide.
 */
export type CapaSiempre = {
  id: string;
  skill: string;
  rules: Rule[];
};

/**
 * Las reglas de ritmo, por id: las que solo corren con la pasada `humanizar`.
 * Es la única lista de cuáles son. `assertDominios` la usa para impedir que una
 * esté en `ANTI_SLOP`, y los tests, para comprobar que la lista y la pasada
 * dicen lo mismo. No se deduce de la clase: `aperturas-retoricas` es un patrón
 * prohibido como cualquiera del anti-slop y solo su id lo distingue.
 */
export const IDS_DE_RITMO: ReadonlySet<string> = new Set([
  'staccato',
  'humanizar-varia-longitud',
  'humanizar-uniformidad-larga',
  'apertura-de-etiqueta',
  'aperturas-retoricas',
]);

export const ANTI_SLOP: CapaSiempre = {
  id: 'anti-slop',
  skill: 'anti-slop-espanol',
  rules: SENALES_DE_ANTI_SLOP,
};

export type Pasada = {
  id: string;
  skill: string;
  rules: Rule[];
  /**
   * Qué le releva a la capa de tono cuando esta pasada se pide.
   *
   * Releva, no apaga: la pasada trae sus propias reglas para lo que asume. Si
   * se llevara por delante `oracion-maxima` sin poner nada en su lugar, el
   * ritmo quedaría sin gobierno, que no es lo que ninguna de las dos skills
   * dice. `staccato` y `humanizar-varia-longitud` son lo que pone en su lugar.
   *
   * La base nunca entra acá. `spanish-writing` §3.1 dice que ninguna capa de
   * encima puede contradecirla, y una pasada es una capa de encima.
   */
  anula: readonly Dominio[];
};

export const PASADAS: Record<string, Pasada> = {
  humanizar: {
    id: 'humanizar',
    skill: 'humanizar-espanol',
    rules: RITMO_DE_HUMANIZAR,
    // `humanizar-espanol` §4: «variar el ritmo, y es la estrategia decisiva.
    // También es el punto donde esta skill se aparta de «comunicacion-formal-impersonal-writing»».
    // `comunicacion-formal-impersonal-writing` §3.1 dice lo mismo desde el otro lado.
    //
    // Solo el ritmo de oración. Sobre el párrafo, esa §4 dice «con la longitud
    // de los párrafos también variada» y no da ningún número, así que no tiene
    // con qué relevar el techo del tono y no lo releva.
    anula: ['ritmo-de-oracion'],
  },
};

export const PASADA_IDS = Object.keys(PASADAS);

// ---------------------------------------------------------------------------
// Perfil de APA: la única capa que levanta algo de la base.
//
// Se pide como una pasada (`--pasada apa`) y nunca corre sin pedirse (D14).
// Hace dos cosas que ninguna otra capa hace. Trae las reglas de APA, que miran
// citas, referencias y bloques. Y levanta, solo mientras corre, tramos de las
// prohibiciones de estilo de la casa que APA exige romper: la semirraya de los
// rangos numéricos sin espacios (páginas o años), y de Markdown los encabezados
// de nivel y la cursiva (la cursiva decorativa en prosa avisa como
// `apa-cursiva-en-prosa` y la negrita fuera de encabezados sigue bloqueando).
//
// Lo que levanta es siempre de casa y nunca una norma de la RAE y la ASALE. Esa
// frontera la hace cumplir `evals/apa.test.ts`: cada exención nombra una regla
// que `evals/severidad.ts` declara de casa. La base declarada no cambia: la
// exención se agrega a una copia, al componer la capa en `rulesFor`.
//
// No es una `Pasada` ni vive en `PASADAS`: una pasada es una capa de ritmo que
// releva al tono, y la prueba final con agentes corre una variante por cada una.
// Este perfil no releva nada ni tiene variante de esa prueba.

/** Un tramo del texto donde una regla de la base no marca, mientras corre el perfil. */
export type Exencion = {
  /** Id de una regla `forbidden-pattern` de la base. */
  regla: string;
  /** Los tramos que quedan fuera de la regla. Flags `g` y `u`. */
  tramos: RegExp;
  /** Por qué APA lo exige. Sale en el aviso de lo que el perfil levanta. */
  motivo: string;
};

export type Perfil = {
  id: string;
  skill: string;
  rules: Rule[];
  /** Reglas que solo corren sobre documentos con estructura (`.docx` y `.tex`). */
  documento?: ApaDocumentoRule[];
  levanta: readonly Exencion[];
};

const ITEM_APA = {
  autores: '¿Toda cita con tres o más autores usa «et al.» desde la primera, y la de uno o dos nombra a todos?',
  escritura: '¿«et al.» lleva siempre su punto, sin «et. al.» ni «et al» a secas?',
  tipografia: '¿«et al.» va siempre en cursiva, y no se sustituye por «y otros»?',
  conector: '¿Los autores se unen con «y», y nunca con «&», en las citas y en la lista?',
  sinFecha: '¿Toda obra sin fecha lleva «s. f.», y nunca «n.d.», «s/f» ni «s.f.»?',
  coma: '¿Autor y año van separados por coma en toda cita entre paréntesis?',
  correspondencia: '¿Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se cita en el texto, salvo las comunicaciones personales?',
  desambiguacion: '¿Dos obras que se abreviarían igual con «et al.» se distinguen añadiendo apellidos?',
  sigla: '¿El autor corporativo define su sigla en la primera cita, y la lista lleva su nombre completo?',
  localizador: '¿Toda cita textual lleva su localizador: «p.», «pp.», «párr.», sección o marca de tiempo?',
  larga: '¿Toda cita de 40 palabras o más va en bloque aparte, sin comillas, y la de menos va en el párrafo, entre comillas?',
  bloque: '¿El bloque de cita cierra con su punto antes del paréntesis y sin punto después?',
  autoresLista: '¿La lista trae hasta 20 autores completos y, con 21 o más, los 19 primeros, puntos suspensivos y el último, sin «et al.»?',
  doi: '¿El DOI es un enlace https://doi.org/..., sin «doi:» delante ni punto final?',
  decimal: '¿El separador decimal es la coma en todo el documento?',
  cursivaProsa: '¿La cursiva se reserva para títulos, «et al.» y referencias, sin énfasis decorativo en prosa ni negrita fuera de encabezados?',
  maquetacion: '¿La maquetación del documento usa márgenes de 2,54 cm, interlineado doble, sangría de primera línea de 1,27 cm, alineación a la izquierda y una fuente aceptada por APA?',
  encabezados: '¿Los encabezados tienen hasta cinco niveles, no saltan niveles y van sin numerar?',
  referenciasEstructura: '¿La lista de referencias abre con el título «Referencias», ordena sus entradas alfabéticamente por el primer autor y usa sangría francesa de 1,27 cm?',
  tablasYFiguras: '¿Cada tabla y cada figura lleva su número secuencial y su título?',
} as const;

const apa = (item: string) => [{ skill: 'apa-espanol', item }];

/**
 * Los errores de APA son faltas que el programa afirma con certeza y que no
 * dependen del texto de El Manual Moderno, que no se verificó (D13): una forma
 * de abreviatura, una cita de 40 palabras en línea, un DOI mal escrito. Todo lo
 * que depende de ese texto o de una decisión de quien escribe es `warning`
 * provisional.
 */
const REGLAS_APA: Rule[] = [
  {
    id: 'apa-et-al-escritura',
    kind: 'apa-check',
    comprobacion: 'et-al-escritura',
    severity: 'error',
    message: 'Mala escritura de «et al.», o «et al.» donde hay menos de tres autores.',
    fix: 'Escribir «et al.» con punto tras «al» y sin punto tras «et», solo desde tres autores. Con dos autores, los dos apellidos.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.escritura),
  },
  {
    id: 'apa-citas-numero-de-autores',
    kind: 'apa-check',
    comprobacion: 'citas-numero-de-autores',
    severity: 'error',
    message: 'La cita no escribe los autores como corresponde al número que da la lista de referencias.',
    fix: 'Con un autor, su apellido. Con dos, los dos. Con tres o más, el primer apellido y «et al.» desde la primera cita.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.autores),
  },
  {
    id: 'apa-cita-larga-en-linea',
    kind: 'apa-check',
    comprobacion: 'cita-larga-en-linea',
    severity: 'error',
    message: 'Una cita de 40 palabras o más va entre comillas dentro del párrafo.',
    fix: 'Pasarla a un bloque aparte, sin comillas, con sangría, y cerrarla con el punto antes de la cita.',
    source: 'apa-espanol §4',
    checklist: apa(ITEM_APA.larga),
  },
  {
    id: 'apa-bloque-punto-final',
    kind: 'apa-check',
    comprobacion: 'bloque-punto-final',
    severity: 'error',
    message: 'El bloque de cita debe cerrar con punto antes del paréntesis de la cita y sin punto después.',
    fix: 'Cerrar la oración con su punto, y luego el paréntesis de la cita, sin punto detrás.',
    source: 'apa-espanol §4',
    checklist: apa(ITEM_APA.bloque),
  },
  {
    id: 'apa-doi-formato',
    kind: 'apa-check',
    comprobacion: 'doi-formato',
    severity: 'error',
    message: 'DOI mal escrito: sin enlace https://doi.org/, con prefijo «doi:» o con punto final.',
    fix: 'Escribirlo como https://doi.org/10.xxxx/yyyy, sin prefijo y sin punto al final de la entrada.',
    source: 'apa-espanol §5',
    checklist: apa(ITEM_APA.doi),
  },
  {
    id: 'apa-autores-en-referencia',
    kind: 'apa-check',
    comprobacion: 'autores-en-referencia',
    severity: 'error',
    message: 'La lista de referencias usa «et al.» o escribe mal el límite de autores.',
    fix: 'Hasta 20 autores completos. Con 21 o más: los 19 primeros, puntos suspensivos y el último. Nunca «et al.» en la lista.',
    source: 'apa-espanol §5',
    checklist: apa(ITEM_APA.autoresLista),
  },
  {
    id: 'apa-et-al-tipografia',
    kind: 'apa-check',
    comprobacion: 'et-al-tipografia',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'El perfil escribe «et al.» en cursiva y no lo sustituye por «y otros». Depende de El Manual Moderno, que no se verificó.',
    fix: 'Escribir *et al.* en cursiva, siempre igual en todo el documento. Si la guía de destino pide otra tipografía, se mantiene en todas.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.tipografia),
  },
  {
    id: 'apa-conector-de-autores',
    kind: 'apa-check',
    comprobacion: 'conector-de-autores',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'El perfil une los autores con «y», no con «&». Depende de El Manual Moderno, que no se verificó.',
    fix: 'Sustituir «&» por «y» en las citas y en la lista. Si la guía de destino pide «&», se usa en todas partes.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.conector),
  },
  {
    id: 'apa-sin-fecha',
    kind: 'apa-check',
    comprobacion: 'sin-fecha',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Una obra sin fecha lleva «s. f.». Depende de El Manual Moderno, que no se verificó.',
    fix: 'Escribir «s. f.», con espacio, en la cita y en la lista, y no «n.d.», «s/f» ni «s.f.».',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.sinFecha),
  },
  {
    id: 'apa-cita-sin-coma',
    kind: 'apa-check',
    comprobacion: 'cita-sin-coma',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Autor y año sin coma entre ellos. Puede no ser una cita.',
    fix: 'Escribir la cita como «(Pérez, 2020)». Si el paréntesis no es una cita, ignora el aviso.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.coma),
  },
  {
    id: 'apa-correspondencia',
    kind: 'apa-check',
    comprobacion: 'correspondencia',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Una cita sin entrada en la lista, o una entrada que el texto no cita. Una cita secundaria o una comunicación personal puede justificarlo.',
    fix: 'Añadir la entrada que falta, quitar la que sobra, o dejarlo y decir por qué: una comunicación personal no va en la lista.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.correspondencia),
  },
  {
    id: 'apa-desambiguacion',
    kind: 'apa-check',
    comprobacion: 'desambiguacion',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Dos obras de la lista se abrevian igual con «et al.», y la cita no las distingue.',
    fix: 'Añadir apellidos a la cita, tantos como hagan falta para que cada obra tenga su forma.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.desambiguacion),
  },
  {
    id: 'apa-sigla-corporativa',
    kind: 'apa-check',
    comprobacion: 'sigla-corporativa',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Una sigla de autor corporativo sin definir, o una sigla como autor de la lista.',
    fix: 'La primera cita escribe el nombre completo y la sigla entre corchetes, y la lista lleva el nombre completo. Si la sigla es el nombre oficial, ignora el aviso.',
    source: 'apa-espanol §3',
    checklist: apa(ITEM_APA.sigla),
  },
  {
    id: 'apa-localizador-ausente',
    kind: 'apa-check',
    comprobacion: 'localizador-ausente',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Una cita textual con su cita al lado y sin localizador. Si lo entrecomillado es un término y no una cita, puede estar bien.',
    fix: 'Añadir el localizador a la cita: «(Pérez, 2020, p. 45)», o «párr.» o una marca de tiempo si no hay páginas.',
    source: 'apa-espanol §4',
    checklist: apa(ITEM_APA.localizador),
  },
  {
    id: 'apa-bloque-de-cita',
    kind: 'apa-check',
    comprobacion: 'bloque-de-cita',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Un bloque de cita de menos de 40 palabras, o un bloque entre comillas. Puede no ser una cita de APA.',
    fix: 'Integrar la cita corta en el párrafo, entre comillas, y quitar las comillas a la que va en bloque.',
    source: 'apa-espanol §4',
    checklist: apa(ITEM_APA.larga),
  },
  {
    id: 'apa-separador-decimal',
    kind: 'apa-check',
    comprobacion: 'separador-decimal',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'El perfil usa coma decimal. Depende de El Manual Moderno, que no se verificó.',
    fix: 'Escribir la coma, «3,14», en todo el documento. Un número de sección, de versión o de tabla no es un decimal: ignora el aviso.',
    source: 'apa-espanol §2',
    checklist: apa(ITEM_APA.decimal),
  },
  {
    id: 'apa-cursiva-en-prosa',
    kind: 'apa-check',
    comprobacion: 'cursiva-en-prosa',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Cursiva en prosa fuera de un título, de «et al.» o de la lista de referencias.',
    fix: 'Quitar la cursiva si es énfasis decorativo; dejarla solo en títulos de obras, «et al.», referencias o términos técnicos en su primera mención.',
    source: 'apa-espanol §8',
    checklist: apa(ITEM_APA.cursivaProsa),
  },
];

const REGLAS_APA_DOCUMENTO: ApaDocumentoRule[] = [
  {
    id: 'apa-maquetacion',
    kind: 'apa-documento',
    comprobacion: 'maquetacion',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Desviación en la maquetación APA del documento (provisional).',
    fix: 'Ajustar márgenes a 2,54 cm (1 in), interlineado doble, sangría de primera línea de 1,27 cm en el cuerpo, alineación a la izquierda y una fuente aceptada por APA.',
    source: 'apa-espanol §2',
    checklist: apa(ITEM_APA.maquetacion),
  },
  {
    id: 'apa-encabezados',
    kind: 'apa-documento',
    comprobacion: 'encabezados',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Problema en la jerarquía o numeración de encabezados APA (provisional).',
    fix: 'Usar hasta cinco niveles de encabezado, sin saltar niveles y sin numeración.',
    source: 'apa-espanol §2',
    checklist: apa(ITEM_APA.encabezados),
  },
  {
    id: 'apa-referencias-estructura',
    kind: 'apa-documento',
    comprobacion: 'referencias-estructura',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Problema en la estructura de la lista de referencias APA (provisional).',
    fix: 'Titular la sección «Referencias», ordenar las entradas alfabéticamente por el primer autor y aplicar sangría francesa de 1,27 cm.',
    source: 'apa-espanol §5',
    checklist: apa(ITEM_APA.referenciasEstructura),
  },
  {
    id: 'apa-tablas-y-figuras',
    kind: 'apa-documento',
    comprobacion: 'tablas-y-figuras',
    severity: 'warning',
    calibracion: 'provisional',
    message: 'Tabla o figura sin número secuencial o sin título en formato APA (provisional).',
    fix: 'Numerar cada tabla («Tabla 1») y cada figura («Figura 1») de forma secuencial y ponerle su título descriptivo (en LaTeX, con \\caption{...}).',
    source: 'apa-espanol §2',
    checklist: apa(ITEM_APA.tablasYFiguras),
  },
];

const SIN_NEGRITA = String.raw`(?:[^*\n]|\*(?!\*))*`;

export const PERFILES: Record<string, Perfil> = {
  apa: {
    id: 'apa',
    skill: 'apa-espanol',
    rules: REGLAS_APA,
    documento: REGLAS_APA_DOCUMENTO,
    levanta: [
      {
        // Un rango numérico sin espacios escrito con semirraya (páginas o años).
        // Fuera de ese tramo, la semirraya, la raya y el doble guion siguen marcándose.
        regla: 'no-raya',
        tramos: /\d+–\d+/gu,
        motivo: 'APA escribe con semirraya los rangos numéricos sin espacios, como páginas (pp. 10–20) o años (2019–2020)',
      },
      {
        // Encabezados de nivel (incluido su contenido) y cursiva con asteriscos
        // fuera de un tramo en negrita; la cursiva en prosa que no es título,
        // «et al.» ni referencia avisa como `apa-cursiva-en-prosa`. La negrita
        // fuera de encabezados y la viñeta con rótulo en negrita siguen bloqueando.
        regla: 'markdown-en-entrega',
        tramos: new RegExp(
          `^#{1,6}[ \\t]+[^\\n]*|(?:(?<=^(?:${SIN_NEGRITA}\\*\\*${SIN_NEGRITA}\\*\\*)*${SIN_NEGRITA})|(?![^\\n]*\\*\\*))(?<!\\*)\\*[^*\\n]+\\*(?!\\*)`,
          'gmu',
        ),
        motivo: 'APA exige encabezados de nivel (#) y cursiva en *et al.*, títulos y referencias; la cursiva decorativa en prosa avisa como apa-cursiva-en-prosa y la negrita fuera de encabezados sigue bloqueando',
      },
    ],
  },
};

export const PERFIL_IDS = Object.keys(PERFILES);

/** Todo lo que `--pasada` acepta: las pasadas de ritmo y los perfiles. */
export const CAPAS_PEDIBLES: Record<string, { id: string; skill: string }> = { ...PASADAS, ...PERFILES };
export const CAPA_IDS = Object.keys(CAPAS_PEDIBLES);

/** Todas las reglas declaradas, de cualquier capa. */
export function allRules(): Rule[] {
  return [
    ...BASE_RULES,
    ...ANTI_SLOP.rules,
    ...Object.values(TONES).flatMap((t) => t.rules),
    ...Object.values(PASADAS).flatMap((p2) => p2.rules),
    ...Object.values(PERFILES).flatMap((p3) => [...p3.rules, ...(p3.documento ?? [])]),
  ];
}

/**
 * Comprobaciones de forma sobre las propias reglas. Una regla mal declarada
 * falla en silencio al medir, así que se verifica antes de usarla.
 */
export function assertRules(rules: Rule[] = allRules()): void {
  const seen = new Set<string>();
  for (const r of rules) {
    if (seen.has(r.id)) throw new Error(`regla duplicada: ${r.id}`);
    seen.add(r.id);
    if (r.calibracion !== undefined && r.calibracion !== 'provisional' && r.calibracion !== 'calibrada') {
      throw new Error(`la regla ${r.id} declara una calibracion que no existe: ${String(r.calibracion)}`);
    }
    for (const reg of r.registros ?? []) {
      if (!REGISTROS.includes(reg)) {
        throw new Error(`la regla ${r.id} declara el registro ${String(reg)}, que no existe`);
      }
    }
    if (r.kind === 'forbidden-pattern' && r.posicion !== undefined && r.posicion !== 'cierre') {
      throw new Error(`la regla ${r.id} declara una posicion que no existe: ${String(r.posicion)}`);
    }
    if (r.checklist.length === 0) {
      throw new Error(`la regla ${r.id} no reclama ningún ítem de checklist`);
    }
    if (r.kind === 'forbidden-pattern' || r.kind === 'pattern-density' || r.kind === 'must-contain') {
      if (!r.pattern.flags.includes('g')) {
        throw new Error(`la regla ${r.id} necesita el flag g`);
      }
      if (!r.pattern.flags.includes('u')) {
        throw new Error(`la regla ${r.id} necesita el flag u`);
      }
    }
    if (r.kind === 'pattern-density' && r.maxDistinct < 1) {
      throw new Error(`la regla ${r.id} necesita un maxDistinct de al menos 1`);
    }
    // Estas dos se prueban con `.test` contra cada oración. Con el flag `g`,
    // `lastIndex` es estado compartido y el resultado alterna entre llamadas.
    if (
      r.kind === 'sentence-start-run' ||
      r.kind === 'paragraph-opening' ||
      r.kind === 'paragraph-opening-ratio' ||
      r.kind === 'pattern-ratio' ||
      r.kind === 'pattern-ratio-floor'
    ) {
      if (r.pattern.flags.includes('g')) {
        throw new Error(`la regla ${r.id} no puede llevar el flag g`);
      }
    }
    // Un piso fuera de (0, 1] no mide nada: en cero no marca nunca y por encima
    // de uno marca siempre, y las dos son una regla apagada con aspecto de
    // regla encendida.
    if (r.kind === 'paragraph-opening-ratio' || r.kind === 'pattern-ratio-floor') {
      if (r.minShare <= 0 || r.minShare > 1) {
        throw new Error(`la regla ${r.id} necesita una proporción entre 0 y 1`);
      }
    }
    // El piso de muestra, que las clases viejas ya tenían y las tres nuevas no.
    // Una proporción sobre dos párrafos o dos oraciones dispara o calla por
    // azar, y la propia documentación de cada tipo dice que por debajo de cierta
    // cantidad la cifra es ruido. Decirlo en el comentario y no comprobarlo es
    // como no decirlo.
    if (r.kind === 'paragraph-opening-ratio' || r.kind === 'paragraph-length-spread') {
      if (r.minParagraphs < 4) {
        throw new Error(`la regla ${r.id} necesita un piso de al menos cuatro párrafos`);
      }
    }
    if (r.kind === 'pattern-ratio-floor' && r.minSentences < 4) {
      throw new Error(`la regla ${r.id} necesita un piso de al menos cuatro oraciones`);
    }
    // Y la dispersión, que nunca se acotó: fuera de (0, 1] no mide nada, porque
    // un coeficiente de variación negativo no existe y uno mayor que uno exige
    // una desviación típica más grande que la media.
    if (r.kind === 'paragraph-length-spread' && (r.minVariation <= 0 || r.minVariation > 1)) {
      throw new Error(`la regla ${r.id} necesita una variación entre 0 y 1`);
    }
    if (r.kind === 'paragraph-length' && r.min === undefined && r.max === undefined) {
      throw new Error(`la regla ${r.id} necesita al menos un límite`);
    }
    if (r.kind === 'sentence-length-band') {
      if (r.min > r.max) throw new Error(`la regla ${r.id} tiene la banda al revés`);
      if (r.minShare === undefined && r.maxShare === undefined) {
        throw new Error(`la regla ${r.id} no declara ni piso ni techo de proporción: no mide nada`);
      }
      for (const share of [r.minShare, r.maxShare]) {
        if (share !== undefined && (share <= 0 || share > 1)) {
          throw new Error(`la regla ${r.id} necesita una proporción entre 0 y 1`);
        }
      }
      if (r.minShare !== undefined && r.maxShare !== undefined && r.minShare > r.maxShare) {
        throw new Error(`la regla ${r.id} pide más de lo que tolera`);
      }
      // Sin piso de oraciones, un texto de dos dispara o no dispara por azar.
      if (r.minSentences < 4) throw new Error(`la regla ${r.id} necesita un piso de al menos 4 oraciones`);
    }
    if (r.kind === 'sentence-length-mean') {
      if (r.min > r.max) throw new Error(`la regla ${r.id} tiene la banda al revés`);
      if (r.minSentences < 4) throw new Error(`la regla ${r.id} necesita un piso de al menos 4 oraciones`);
    }
    if (r.kind === 'long-sentence-run' && r.maxRun < 1) {
      throw new Error(`la regla ${r.id} tiene que tolerar al menos una oración larga`);
    }
    if (r.kind === 'forbidden-pattern') {
      for (const e of r.exenciones ?? []) {
        if (!e.flags.includes('g') || !e.flags.includes('u')) {
          throw new Error(`la regla ${r.id} declara una exención sin los flags g y u`);
        }
      }
    }
    if (r.kind === 'apa-check' && !COMPROBACIONES_APA.includes(r.comprobacion)) {
      throw new Error(`la regla ${r.id} declara una comprobación de APA que no existe: ${String(r.comprobacion)}`);
    }
    if (r.kind === 'apa-documento' && !COMPROBACIONES_APA_DOCUMENTO.includes(r.comprobacion)) {
      throw new Error(`la regla ${r.id} declara una comprobación de documento APA que no existe: ${String(r.comprobacion)}`);
    }
    if (r.kind === 'signal-cluster') assertRacimo(r);
    if (r.kind === 'document-frequency') assertFrecuencia(r);
  }
}

/**
 * La forma de un racimo. Una regla que agrega a otras falla en silencio si lo que
 * agrega no existe, así que se comprueba contra todas las reglas declaradas y no
 * contra las que el llamador pasó.
 */
function assertRacimo(r: SignalClusterRule): void {
  if (r.severity !== 'error') {
    throw new Error(`la regla ${r.id} es un racimo y bloquea: su severidad es error`);
  }
  if (r.calibracion !== 'provisional') {
    throw new Error(`la regla ${r.id} es un racimo y sus umbrales son provisionales hasta calibrar P5 y P95`);
  }
  if (!Number.isInteger(r.reforzarEn) || r.reforzarEn < 2) {
    throw new Error(`la regla ${r.id} necesita reforzar desde 2 señales: con una no hay coincidencia`);
  }
  if (!Number.isInteger(r.bloquearEn) || r.bloquearEn <= r.reforzarEn) {
    throw new Error(`la regla ${r.id} tiene que bloquear con más señales de las que bastan para reforzar`);
  }
  if (!Number.isInteger(r.ventana) || r.ventana < 1) {
    throw new Error(`la regla ${r.id} necesita una ventana de al menos 1 párrafo`);
  }
  if (new Set(r.senales).size !== r.senales.length) {
    throw new Error(`la regla ${r.id} repite una señal: contaría dos veces la misma`);
  }
  if (r.senales.length < r.bloquearEn) {
    throw new Error(`la regla ${r.id} nunca bloquearía: tiene menos señales que el umbral`);
  }
  const declaradas = new Map(allRules().map((x) => [x.id, x]));
  for (const id of r.senales) {
    const s = declaradas.get(id);
    if (s === undefined) throw new Error(`la regla ${r.id} cuenta la señal ${id}, que no existe`);
    if (s.severity !== 'warning') {
      throw new Error(`la regla ${r.id} cuenta la señal ${id}, que no es warning: una señal suelta no bloquea`);
    }
  }
}

/** La forma de una frecuencia de documento. */
function assertFrecuencia(r: DocumentFrequencyRule): void {
  if (!MEDIDAS_DE_DOCUMENTO.includes(r.medida)) {
    throw new Error(`la regla ${r.id} declara una medida que no existe: ${String(r.medida)}`);
  }
  if (r.severity !== 'warning' || r.calibracion !== 'provisional') {
    throw new Error(`la regla ${r.id} es una frecuencia de documento: warning y provisional hasta calibrar`);
  }
  if (!Number.isInteger(r.minimo) || r.minimo < 1) {
    throw new Error(`la regla ${r.id} necesita un piso de muestra que sea un entero positivo`);
  }
  if (r.max !== undefined) {
    if (!Number.isFinite(r.max) || r.max <= 0) {
      throw new Error(`la regla ${r.id} necesita un techo finito y mayor que cero`);
    }
    if (r.medida === 'parrafos-con-conector' && r.max > 1) {
      throw new Error(`la regla ${r.id} mide una fracción: el techo va entre 0 y 1`);
    }
    if (r.medida === 'dispersion-de-oracion') {
      throw new Error(`la regla ${r.id} no admite techo: la señal de la dispersión es la baja, y solo informa`);
    }
  }
  const usaInventario = r.medida === 'conectores' || r.medida === 'parrafos-con-conector';
  if (usaInventario && r.inventario === undefined) {
    throw new Error(`la regla ${r.id} mide conectores y no declara su inventario`);
  }
  if (!usaInventario && r.inventario !== undefined) {
    throw new Error(`la regla ${r.id} declara un inventario y su medida no lo usa`);
  }
  if (r.inventario !== undefined && (!r.inventario.flags.includes('g') || !r.inventario.flags.includes('u'))) {
    throw new Error(`la regla ${r.id} necesita el inventario con los flags g y u`);
  }
}

/**
 * Todo tono declara su registro, y el que declara existe.
 *
 * Una regla con `registros` se decide por ese campo, y un tono sin él quedaría
 * fuera de todas sin que nada lo dijera: «por ende» pasaría en silencio en un
 * tono de divulgación. Falla con el nombre del tono, que es lo que hay que
 * corregir.
 */
export function assertRegistros(): void {
  for (const tono of Object.values(TONES)) {
    if (!REGISTROS.includes(tono.registro)) {
      throw new Error(
        `el tono ${tono.id} declara el registro ${String(tono.registro)}, que no existe. Disponibles: ${REGISTROS.join(', ')}`,
      );
    }
  }
}

/**
 * Todo tono declara su categoría y coincide con la partición de `src/categorias.ts`.
 */
export function assertCategorias(): void {
  validarCategorias(TONES);
}

/**
 * Toda regla de ritmo de un tono está marcada, y nada más lo está.
 *
 * Falla en las dos direcciones a propósito. Sin la primera, una regla de ritmo
 * nueva sobreviviría a la pasada y seguiría pidiendo lo contrario que ella, que
 * es el defecto que este mecanismo existe para cerrar. Sin la segunda, marcar
 * una regla que no es de ritmo la haría desaparecer al pedir humanizar, y nadie
 * se enteraría hasta leer un texto al que le falta un control.
 *
 * Las pasadas quedan fuera: son las que relevan, no las relevadas. Y la base
 * también, porque no cede nada.
 */
export function assertDominios(): void {
  const dominioDe = (kind: Rule['kind']): Dominio | undefined =>
    (DOMINIO_POR_CLASE as Record<string, Dominio>)[kind];

  for (const tono of Object.values(TONES)) {
    for (const r of tono.rules) {
      const suyo = dominioDe(r.kind);
      if (suyo !== undefined && r.gobierna !== suyo) {
        throw new Error(
          `la regla ${r.id} de ${tono.id} es de clase ${r.kind}, que gobierna ${suyo}, y declara ${r.gobierna ?? 'nada'}. ` +
            'Sin declararlo bien sobrevive a una pasada que debería relevarla, o desaparece ante una que no.',
        );
      }
      if (suyo === undefined && r.gobierna !== undefined) {
        throw new Error(`la regla ${r.id} de ${tono.id} declara un dominio y su clase no gobierna ninguno`);
      }
    }
  }

  // El anti-slop corre siempre. Una regla de ritmo en él se aplicaría también a
  // quien nunca pidió humanizar, y pelearía con el tono que pida otro ritmo:
  // es exactamente lo que la pasada existe para decidir cuando se pide.
  for (const r of ANTI_SLOP.rules) {
    if (r.gobierna !== undefined) {
      throw new Error(`la regla ${r.id} del anti-slop no puede declarar dominio: no releva ni la relevan`);
    }
    if (IDS_DE_RITMO.has(r.id) || dominioDe(r.kind) !== undefined) {
      throw new Error(
        `la regla ${r.id} del anti-slop es de clase ${r.kind}, que es ritmo. ` +
          'El anti-slop corre siempre y el ritmo es de la pasada humanizar.',
      );
    }
  }

  for (const pasada of Object.values(PASADAS)) {
    for (const r of pasada.rules) {
      if (r.gobierna !== undefined) {
        throw new Error(`la regla ${r.id} de la pasada ${pasada.id} no puede declarar dominio: releva, no la relevan`);
      }
    }

    // Una pasada que releva un dominio tiene que traer con qué gobernarlo, y
    // por los dos lados. Antes bastaba con traer una regla cualquiera de la
    // familia, y con eso se coló el defecto que este gate existe para cerrar:
    // `staccato` acota la cadena de breves y nada acotaba la de largas, así que
    // un texto de diecinueve oraciones de treinta y cinco palabras seguidas
    // pasaba limpio. Es justo la «nueva uniformidad de frases largas» que el
    // patrón 32 de esa misma pasada prohíbe.
    for (const dominio of pasada.anula) {
      if (dominio !== 'ritmo-de-oracion') continue;
      const clases = new Set(pasada.rules.map((r) => r.kind));
      if (!clases.has('short-sentence-run')) {
        throw new Error(
          `la pasada ${pasada.id} releva el ritmo de oración y no acota la cadena de breves`,
        );
      }
      if (!clases.has('long-sentence-run')) {
        throw new Error(
          `la pasada ${pasada.id} releva el ritmo de oración y no acota la cadena de largas. ` +
            'Relevar solo por un lado deja pasar la uniformidad contraria.',
        );
      }
      if (!clases.has('sentence-length-spread')) {
        throw new Error(`la pasada ${pasada.id} releva el ritmo de oración y no exige contraste`);
      }
    }
  }

  for (const r of BASE_RULES) {
    if (r.gobierna !== undefined) {
      throw new Error(`la regla ${r.id} es de la base y la base no cede nada`);
    }
  }
}

/**
 * La forma de un perfil, y que lo que levanta existe.
 *
 * Una exención que nombra una regla inexistente se apaga en silencio: el perfil
 * parecería levantar algo y no levantaría nada. Una que nombra una regla que no
 * es un patrón no tendría dónde aplicarse. Y un perfil no puede relevar un
 * dominio, porque eso es de las pasadas.
 */
export function assertPerfiles(): void {
  for (const p of Object.values(PERFILES)) {
    if (p.rules.length === 0) throw new Error(`el perfil ${p.id} no trae ninguna regla`);
    for (const e of p.levanta) {
      const r = BASE_RULES.find((x) => x.id === e.regla);
      if (r === undefined) throw new Error(`el perfil ${p.id} levanta ${e.regla}, que no es una regla de la base`);
      if (r.kind !== 'forbidden-pattern') throw new Error(`el perfil ${p.id} levanta ${e.regla}, que no es un patrón prohibido`);
      if (!e.tramos.flags.includes('g') || !e.tramos.flags.includes('u')) {
        throw new Error(`el perfil ${p.id} declara una exención de ${e.regla} sin los flags g y u`);
      }
      if (e.motivo.trim() === '') throw new Error(`el perfil ${p.id} levanta ${e.regla} sin decir por qué`);
    }
    for (const r of p.rules) {
      if (r.gobierna !== undefined) throw new Error(`la regla ${r.id} del perfil ${p.id} no puede declarar dominio`);
    }
  }
  for (const id of PERFIL_IDS) {
    if (id in PASADAS) throw new Error(`el perfil ${id} repite el nombre de una pasada`);
  }
}
