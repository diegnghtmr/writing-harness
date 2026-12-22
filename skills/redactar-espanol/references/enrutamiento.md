# Enrutamiento de tono

## 2. El tono, al redactar

Encima de las reglas de la base se elige primero una categoría funcional y
después, dentro de ella, exactamente una skill de tono, que decide la forma y
la manera de presentar la información. Una categoría existe solo si tiene
corpus y tonos medidos.

| Categoría | Propósito | Qué hace por el lector | Tonos |
|---|---|---|---|
| `divulgacion` | explicar, informar | Explica algo a alguien ajeno al oficio. | `divulgacion-de-fundamentos-writing`, `divulgacion-para-actuar-writing`, `divulgacion-de-mecanismo-writing`, `divulgacion-de-actualidad-writing`, `divulgacion-por-lo-concreto-writing` |
| `argumentacion` | argumentar | Defiende una idea frente a otra. | `argumentacion-con-adversario-writing`, `argumentacion-contra-doctrina-writing` |
| `critica-y-ensayo` | interpretar | Interpreta una obra, una época o un asunto: el ensayo sobre un tema. | `critica-de-personaje-writing`, `critica-de-epoca-writing` |
| `instruccion` | instruir | Enseña un método paso a paso. | `instruccion-de-metodo-writing` |
| `comunicacion-formal` | comunicar-formal | Cartas, correos, y leyes explicadas al público. | `comunicacion-formal-civica-writing`, `comunicacion-formal-impersonal-writing` |
| `investigacion` | investigar | Informes, tesis y marcos teóricos. | `investigacion-con-evidencia-writing` |

### 2.1. Los tonos, su uso y su voz

| Skill de tono | Cuándo se usa | Voz |
|---|---|---|
| `divulgacion-por-lo-concreto-writing` | Texto que le explica algo a un lector que no es del oficio, entrando por algo concreto: guiones de video, ensayos didácticos, material de clase, blogs, pódcast. La filosofía y la cultura son de donde salió el corpus, y la misma forma sirve para cualquier asunto que se le pueda contar a alguien sentado enfrente. | Conversacional, interpelación de usted, entrada por algo concreto y glosa constante |
| `argumentacion-contra-doctrina-writing` | Exposición que sostiene una tesis contra otra: lecciones magistrales, cursos, análisis sistemáticos de un autor o una doctrina, economía y filosofía política. | Analítica y adversarial, «nosotros» de autor, sin interpelación al lector |
| `critica-de-epoca-writing` | Diagnóstico epocal y ensayo filosófico breve, construido por oposición de conceptos. | Aforística, sin dato empírico, capítulo corto |
| `instruccion-de-metodo-writing` | Texto que le entrega al lector un método para que lo ejecute: guías, manuales de procedimiento, protocolos de estudio y de trabajo, rutinas, cursos. | Oración corta, imperativo sostenido, pasos numerados que terminan en una instrucción |
| `divulgacion-para-actuar-writing` | Divulgación tecnológica y educativa que busca mover a alguien a actuar. | El mecanismo antes del juicio, cifra repartida, imperativo frecuente |
| `divulgacion-de-mecanismo-writing` | Divulgación técnica de un mecanismo difícil para público general. | Reducción del problema a su versión mínima, entusiasmo repartido |
| `divulgacion-de-fundamentos-writing` | Fundamentos de cualquier campo antes que la receta práctica, o explicación de un concepto, una teoría, un proceso o una materia de estudio. La computación es donde se midió el tono, y la forma sirve para el campo que sea. | El nombre después del fenómeno, caso de ingeniería en vez de analogía |
| `divulgacion-de-actualidad-writing` | Texto que parte de un acontecimiento concreto y reciente, que le pone fecha de caducidad: explicadores de noticias, análisis de coyuntura, boletines, hilos informativos. Que el hecho sea internacional o económico es de donde se midió, no lo que la forma exige. Si el asunto es atemporal, conceptual o académico, corresponde otro tono. | Entrada por el hecho, alternancia brusca de longitud, como mucho un apodo burlón por pieza |
| `comunicacion-formal-civica-writing` | Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma: control político, rendiciones de cuentas, denuncias documentadas, derecho explicado a quien no es jurista. El derecho y la gestión pública son el dominio del corpus, y la forma se sostiene con cualquier materia que alguien tenga que explicarle a la gente a la que le toca. | «Ustedes» para lo colectivo y «usted» para el caso individual, definición por negación, imperativo de mirar más cifra |
| `critica-de-personaje-writing` | Análisis de un personaje de ficción a partir de un concepto que lo nombra. | Conceptual, segunda del plural, corrección de la lectura corriente en la apertura |
| `argumentacion-con-adversario-writing` | Texto que sostiene una tesis contra quien la niega: ensayo polémico, alegato, réplica, crítica de una disciplina o de una práctica. | Tesis en la primera oración, adversario con turno de palabra, concesión antes de la refutación |
| `investigacion-con-evidencia-writing` | Texto que sostiene cada afirmación con evidencia de más de una clase: informes de investigación, marcos teóricos, metodologías, análisis de resultados, monografías, tesis, trabajos de grado, estados del arte. | Impersonal sin primera persona, oración larga que sostiene dato y consecuencia, la cita conserva la voz de quien habló |
| `comunicacion-formal-impersonal-writing` | Texto de voz impersonal, o que se dirige a alguien sin tuteo ni complicidad: tesis, artículos, ensayos, marcos teóricos, informes, documentación, manuales, comunicaciones institucionales, propuestas, memorandos, cartas y correos formales. Relato de lo que le pasó al propio usuario, en primera persona del singular. | Impersonal, económica, oraciones breves. Sin tuteo ni complicidad con quien lee. En el relato propio, primera persona del singular |

Cada tono tiene además un registro, y el registro decide algunas palabras. Los
cinco de la categoría Divulgación, `divulgacion-por-lo-concreto-writing`,
`divulgacion-de-mecanismo-writing`, `divulgacion-de-fundamentos-writing`,
`divulgacion-para-actuar-writing` y `divulgacion-de-actualidad-writing`, le
hablan a quien no
es del oficio: ahí «por consiguiente» y «por ende» suenan impostados y conviene
«por tanto», «así que» o una oración que muestre la consecuencia. Los demás son
de registro formal, y en ellos esos consecutivos se usan con libertad.

### 2.2. El enrutamiento en dos pasos

Si el usuario no indica el tono, el enrutamiento decide en dos pasos a partir
del propósito principal del pedido (obligatorio), del registro (opcional:
«formal», «divulgacion» o «desconocido») y de los rasgos de forma, que toman
tres valores: «si», «no» o «desconocido». Omitir un rasgo equivale a
«desconocido», nunca a «no». El valor «desconocido» no suma puntos ni descarta
una exigencia que pueda cubrirse con el propósito. El valor «no» descarta esa
exigencia de forma explícita. El propósito «interpretar» cubre también el
ensayo sobre un asunto que no es una obra ni una época: sin rasgos de forma,
queda como «tono por decidir» en `critica-y-ensayo`. El propósito «otro» declara que el pedido queda fuera de
los propósitos de la tabla: nunca suma puntos ni satisface una cláusula de
propósito, así que con «otro» solo se reclama una categoría si hay rasgos de
forma explícitos en «si» (o un relato propio en registro formal).

El rasgo `fundamentos` vale «si» cuando el pedido pide explicar, resumir o
presentar un concepto, una teoría, un proceso o una materia de estudio, de
cualquier campo. No se marca en noticias, biografías, descripciones de lugares o
costumbres, guías de compra ni en textos con bibliografía o con datos propios
del autor.

Resumir un tema cuenta como propósito «explicar». Resumir un texto que el pedido
trae pegado es «otro», sin rasgos de forma, y se hace en el modo corregir, sin
tono. Acortar o retocar un texto propio del usuario, o un texto que no está a la
vista, sigue siendo «otro».

Queda fuera de catálogo, con propósito «otro» y sin rasgos de forma, el pedido
que solo corrige, traduce o retoca un texto sin pedir otro tono; el que no pide
un texto para que alguien lo lea, como código, archivos, diapositivas o
configuración; y el que pide un género que no está en la lista, como poesía o
cuento. Una presentación que explica un tema sí entra, con propósito «explicar».

Paso 1, categoría: se puntúan las seis categorías de la tabla anterior. Un
propósito coincidente (distinto de «otro») suma 4 puntos y 1 exigencia
cumplida. Cada rasgo de forma en «si» asociado a la categoría suma 2 puntos y
1 exigencia cumplida, con tres precisiones: el relato propio en Comunicación
formal no puntúa si el registro es de divulgación, suma 2 puntos cuando el
propósito ya es «comunicar-formal» y, si el propósito es distinto y el
registro es formal, suma 3 puntos con 1 exigencia cumplida, que ya incluyen el
punto del registro; el rasgo de mover a actuar en
Divulgación solo puntúa junto con mecanismo o divulgación en «si»; y el rasgo
de obra de ficción en Crítica y ensayo solo puntúa si el rasgo de personaje no
vale «no». El registro coincidente suma 1 punto de desempate únicamente si la
categoría ya tiene al menos un reclamo de propósito o de rasgo y no lo contó
ya el relato propio, y nunca crea un reclamo por sí solo. Si ninguna categoría reclama el pedido con puntuación
positiva, no hay ganadora por defecto: el pedido queda «fuera de catálogo» y
se pregunta al usuario qué categoría o tono quiere usar.

Paso 2, tono dentro de la categoría: se puntúan únicamente los tonos de la
categoría ganadora. Cada tono debe cumplir todas sus exigencias para ser
elegible (de lo contrario recibe 0 puntos). Una exigencia cumplida con rasgo en
«si» (o al menos un «si» en un grupo alternativo) suma 3 puntos y 1 exigencia
cumplida. Una exigencia cumplida por propósito permitido (cuando el rasgo no
vale «no») o por
propósito o registro obligatorio suma 2 puntos y 1 exigencia cumplida. Una vez
elegible, cada rasgo, propósito o registro adicional de apoyo no contado suma
1 punto sin sumar exigencias cumplidas. Dos tonos piden más que el propósito:
`divulgacion-por-lo-concreto-writing` exige el rasgo de divulgación en «si»
(un propósito de explicar o informar no basta, y sin él la categoría queda en
«tono por decidir») y `comunicacion-formal-impersonal-writing` exige el
propósito «comunicar-formal» (el relato propio solo suma 1 punto y no la
reclama por sí solo). Si ningún tono de la categoría
ganadora resulta elegible, esa categoría se conserva y nunca se borra ni se
elige un tono por descarte: el resultado queda como «tono por decidir», con la
lista de tonos de esa categoría, y se pregunta al usuario qué tono dentro de
ella quiere usar.

Desempate en ambos pasos: ante igual puntuación decide primero el mayor número
de exigencias cumplidas, luego la opción más estrecha y por último el orden
alfabético del identificador. En el paso 1, las seis categorías van de más
estrecha a más amplia en este orden: `critica-y-ensayo`, `argumentacion`,
`instruccion`, `investigacion`, `divulgacion` y `comunicacion-formal`. En el
paso 2, los trece tonos van de más estrecho a más amplio según la lista
numerada siguiente:

1. Si el asunto es un personaje de una obra de ficción,
   `critica-de-personaje-writing`.
2. Si la tesis se sostiene contra alguien que la niega y ese alguien tiene
   nombre, `argumentacion-con-adversario-writing`.
3. Si la tesis se sostiene contra otra doctrina, `argumentacion-contra-doctrina-writing`.
4. Si es un diagnóstico de la época por oposición de conceptos,
   `critica-de-epoca-writing`.
5. Si son los fundamentos de cualquier campo antes que la receta, o la
   explicación de un concepto, una teoría, un proceso o una materia de estudio,
   `divulgacion-de-fundamentos-writing`.
6. Si el lector recibe un método para ejecutarlo sobre sí mismo,
   `instruccion-de-metodo-writing`.
7. Si explica un mecanismo para mover a alguien a actuar, `divulgacion-para-actuar-writing`.
8. Si explica un mecanismo técnico a público general, `divulgacion-de-mecanismo-writing`.
9. Si hay evidencia de más de una clase sobre el mismo asunto y teoría con que
   leerla, `investigacion-con-evidencia-writing`.
10. Si el texto parte de un acontecimiento concreto y reciente, que le pone
    fecha de caducidad, `divulgacion-de-actualidad-writing`.
11. Si el texto le explica a una comunidad algo que la afecta y el autor firma
    lo que afirma, `comunicacion-formal-civica-writing`.
12. Si el texto le explica algo a un lector que no es del oficio, entrando por
    algo concreto, `divulgacion-por-lo-concreto-writing`.
13. Si el asunto admite voz impersonal, si el texto se dirige a alguien sin
    tuteo ni complicidad o si es el relato de lo que le pasó al propio usuario,
    en primera persona del singular, en comunicación formal,
    `comunicacion-formal-impersonal-writing`.

Los pasos 10 y 11 se cruzan sin que ninguno contenga al otro, y los separa por
dónde entra el texto: la forma de `divulgacion-de-actualidad-writing` entra por el hecho, así que
el paso 10 corresponde solo cuando el texto parte del acontecimiento, y cuando
parte de lo que una comunidad necesita saber sobre algo que la afecta, el hecho
es contexto y corresponde el paso 11.

### 2.3. Sin respaldo y precondición

**Sin respaldo automático.** Ninguno de los dos pasos elige por descarte. Si
ninguna categoría reclama el pedido, queda «fuera de catálogo» y se pregunta al
usuario qué categoría o tono quiere aplicar. Si una categoría reclama el pedido
pero ningún tono de ella coincide, se conserva esa categoría como «tono por
decidir», se muestran sus tonos y se pregunta al usuario cuál aplicar.

**La lista enruta, no cerca.** Algunas filas nombran el caso donde ese tono se
encuentra casi siempre, que es además el caso que midió su corpus, y otras
piden ya lo que su forma necesita. Ninguna dice qué se puede escribir con esa
forma. Un tono es una forma, y el enrutamiento la elige para cualquier asunto que
cumpla su precondición, que cada skill de tono declara al final de su sección 1.
Si el usuario pide un tono, ese tono se aplica y el enrutamiento no se recorre.
Aunque su precondición falle, el texto se escribe con ese tono y la línea del
tono declara la condición que no se cumple; nunca se rechaza el pedido ni se
responde con una pregunta.
