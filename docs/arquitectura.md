# Arquitectura: cómo está hecho

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

Dieciocho skills de redacción en español y un verificador que mide si un texto las
cumple. Trece de esas skills son tonos. Las skills son prosa que se lee; el
verificador es un programa que cuenta. Lo que hace útil al conjunto es que las
dos mitades declaran las mismas reglas y un gate las obliga a no contradecirse.
# Parte II. Cómo está hecho

Esta parte no es un procedimiento. Es lo que hay que entender para que las dos
partes de arriba tengan sentido, y lo que hay que respetar en el modo mejorar.

## Las cuatro capas

| Capa | Qué decide | Cuándo corre |
|---|---|---|
| Base | Qué es correcto en español | Siempre |
| Anti-slop | Qué patrones de escritura automática se evitan | Siempre, casi todo como aviso |
| Tono | Cómo suena | Una al redactar, ninguna al corregir |
| Pasada | Qué se le hace a un texto ya escrito: el ritmo | Solo si el usuario la pide |
| Perfil | Cómo se cita y se listan las fuentes: APA en español | Solo si el usuario pide APA |

`redactar-espanol` no es una capa: no declara ninguna regla propia; decide si
corre un tono y cuál.

Se componen en `rulesFor`. La base nunca cede nada: `spanish-writing` §3.1 dice
que ninguna capa de encima puede contradecirla, y eso incluye a las pasadas. Hay
una sola excepción declarada, y es el perfil de APA, que se explica más abajo.

**El anti-slop no es una pasada.** Corre siempre (D4) y por eso vive en
`ANTI_SLOP`, no en `PASADAS`: no se pide, no releva nada y `--pasada anti-slop`
no existe. `assertDominios` rechaza que traiga una regla de ritmo, porque una
regla de ritmo siempre encendida pelearía con cualquier tono que pida otro.
Antes el catálogo entero era de la pasada, y las señales que solo ese catálogo
conocía no se medían mientras nadie pidiera humanizar. La frase «juega un papel crucial»
ya avisaba por `calcos-del-ingles`; ahora avisa además como inflación de
significancia.

**El racimo corre con la base.** `racimo-de-senales` sigue declarado en
`BASE_RULES`, y cuenta las señales que corren: las del anti-slop siempre, las de
ritmo solo con la pasada. Con tres señales distintas de anti-slop en un pasaje
bloquea sin pedir nada.

## El perfil de APA levanta de la base, y es la única capa que lo hace

`apa-espanol` se pide como una pasada (`--pasada apa`) pero no lo es: vive en
`PERFILES` y no en `PASADAS`. Una pasada es una capa de ritmo que releva al tono
y tiene su variante en la prueba final con agentes reales. El perfil no releva
nada ni tiene variante. `CAPAS_PEDIBLES` junta las dos listas, y es lo que
`--pasada` acepta.

Hace dos cosas. Trae sus reglas, que son de la clase `apa-check`: cada una es una
función de `src/apa.ts`, porque cruzan el cuerpo con la lista de referencias o
cuentan palabras dentro de una cita. Y levanta tramos de reglas de la base con
`levanta`, una lista de `Exencion`. `rulesFor` no cambia la regla declarada:
copia la de la base y le agrega `exenciones`, los patrones de los tramos donde no
marca. Sin pedir el perfil, la regla llega tal cual.

Tres decisiones que no se ven en el código:

- **Solo se levanta lo que es de casa.** Una exención nombra una regla que
  `src/rules.ts` declara en `CASA` (y `evals/severidad.ts` importa y vigila):
  una prohibición que el usuario decidió y que ninguna norma de la RAE respalda.
  Levantar una norma no es una excepción de APA sino un defecto de la skill, y
  `evals/apa.test.ts` lo vigila.
- **Se levanta el tramo, no la regla.** La semirraya solo en rangos numéricos
  sin espacios (páginas o años), y de Markdown los encabezados de nivel y la
  cursiva (con `apa-cursiva-en-prosa` avisando la cursiva decorativa en prosa),
  no la negrita fuera de encabezados ni la viñeta con rótulo en negrita. Una
  exención más ancha que su motivo deja pasar lo que APA no pide, y el canario
  de ese archivo lo prueba.
- **Un error de APA no depende del texto de El Manual Moderno.** La edición en
  español no se pudo leer, y todo lo que depende de ella (el conector «y», la
  cursiva de «et al.», «s. f.», la coma decimal) es un aviso provisional. Solo
  bloquean las faltas que el programa afirma con certeza: «et al.» mal escrita,
  una cita de cuarenta palabras en línea, un DOI sin su forma, un límite de
  autores, el punto tras la cita de un bloque, y el número de autores de una cita
  contra el de su entrada en la lista.

La limitación está dicha en la skill y vale repetirla: las comprobaciones de
texto leen texto plano y Markdown, donde una cita secundaria, una comunicación
personal o un apellido compuesto raro pueden dar un aviso que una persona
descarta. Solo con `--pasada apa`, el verificador lee además archivos `.docx` y
`.tex`: extrae su prosa para correr las reglas de texto (con posiciones por
número de párrafo base 1 en `.docx` y por línea exacta del archivo fuente en
`.tex`) y suma cuatro avisos provisionales de documento (`apa-maquetacion`,
`apa-encabezados`, `apa-referencias-estructura` y `apa-tablas-y-figuras`). Sin
`--pasada apa`, un `.docx` sale con código 2 sin medirse y un `.tex` se lee
como texto plano UTF-8. Siguen fuera los archivos `.bib` externos, la portada,
el encabezado de página, el diseño interno de bordes y las notas al pie.

El formato de los números y la mayúscula de título ya no los mide la base.
`numeros-en-espanol` y `mayusculas-de-titulo` se retiraron por decisión del
usuario (L44, corrección): el contexto del pedido decide ese formato, y el
verificador no lo impone. Solo el perfil de APA mide uno, el separador decimal,
como aviso provisional.

## Una pasada releva al tono en lo que gobierna

Las capas se componen en `rulesFor`. La base y el anti-slop siempre, el tono si
se pidió, las pasadas si se pidieron. Lo que no era cierto hasta hace poco es la última parte:
una pasada puede retirar reglas del tono.

Cada regla de tono declara qué dominio gobierna, y `DOMINIO_POR_CLASE` es la
única fuente de qué dominio le toca a cada clase: `ritmo-de-oracion` para las de
longitud, racha, banda y media, `ritmo-de-parrafo` para las de párrafo. Cada
pasada declara qué releva con `anula`. `evals/precedencia.test.ts` cubre las tres
combinaciones, porque el defecto vivía en la combinación y no en las piezas: sin
pasada, con pasada y sin tono, y con las dos.

El dominio empezó siendo uno solo y era demasiado grueso. Con `ritmo` a secas, la
pasada se llevaba el techo de párrafo del tono sin traer nada que midiera
párrafos, y un párrafo de cuatrocientas palabras pasaba limpio.

`assertDominios` falla en las dos direcciones. Una regla marcada con el dominio
equivocado sobrevive a una pasada que debería relevarla, o desaparece ante una
que no. Y una pasada que releva el ritmo de oración tiene que acotarlo por los
dos lados: si trae con qué cazar la cadena de breves y nada para la de largas,
relevar deja pasar la uniformidad contraria. Eso ocurrió: un texto de diecinueve
oraciones de treinta y cinco palabras seguidas salía limpio con la pasada puesta,
que es justo lo que su propio catálogo prohíbe.

El defecto que esto cierra no lo encontró una lectura del código. Lo encontró
escribir un texto humanizado y verlo salir con código 1, once veces por la misma
regla, con un arreglo propuesto que deshacía el trabajo.

## Un tono acota por forma, no por materia

Una skill de tono decide cómo suena un texto, no de qué trata. Cinco acotaban
por el objeto. Dos siguen en el repositorio: `critica-de-personaje` exigía una obra de ficción
y `divulgacion-de-fundamentos` un mecanismo de cómputo. Las otras tres, `sekkyoku`, `medicendai`
y `kenway`, se retiraron después y por otro motivo. Escrito así, quien pidiera
`critica-de-personaje` para un asunto real se topaba con una skill que se negaba a existir
para él, y eso contradice a la base: la lista de `redactar-espanol` se recorre
solo «si el usuario no indica el tono», y `spanish-writing` §3.1 dice que
ninguna skill de tono puede contradecirla.

Ahora todas cierran su sección 1 con una precondición de forma, que es lo
que la forma necesita para funcionar. Una figura que corregir. Unidades que
citar. Un orden dado de antemano. Algo con mérito y con defecto. Un mecanismo
que el lector usa a ciegas. Un procedimiento que el lector ejecuta. Nada de eso
es un tema, y cada una dice además de qué dominio salió su corpus, que es
distinto de dónde se puede usar.

`evals/alcance.test.ts` lo vigila en las dos direcciones. La entrada declara en
qué sección vive la precondición y el test la busca ahí, así que mover el
bloque sin mover la afirmación rompe, y al revés también.

Lo que ese gate no hace es leer la precondición y juzgarla. Distinguir una
condición de forma de una condición de tema es lectura, no expresión regular, y
una expresión regular que lo intentara daría verdes falsos. El gate obliga a
responder la pregunta; que la respuesta sea buena se revisa leyendo.

## La separación que hay que respetar

Las skills declaran reglas. El verificador las mide. **No se mencionan entre
sí.**

Ninguna skill nombra al verificador, ni a Node, ni a este repositorio, salvo
una única excepción: la skill de entrada, `redactar-espanol`, sí lo nombra,
porque es la única que describe cuándo se usa y cómo se entrega el texto. Una
skill tiene que servir en una máquina donde este verificador no existe, y el
verificador tiene que servir sobre un texto escrito sin ninguna skill cargada.
Lo único que comparten es el conjunto de reglas, y viven una sola vez, en
`src/rules.ts`.

Si alguna vez hace falta que una skill invoque una herramienta, la respuesta no
es agregarle la invocación. Es preguntarse por qué la herramienta no puede
correr desde afuera.

La misma regla vale para el proveedor. Las skills no nombran a ningún modelo ni
a ningún fabricante. Dicen «el agente» y describen qué papel cumple.

`evals/separacion.test.ts` lo comprueba en las dos direcciones y sin depender de
que nadie se acuerde.

