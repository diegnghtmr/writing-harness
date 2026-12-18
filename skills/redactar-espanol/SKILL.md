---
name: redactar-espanol
description: >
  Entrada de las skills de redacción en español. Decide si el pedido es
  redactar o corregir, si corresponde una skill de tono y cuál, y cómo se
  entrega el texto. Carga la base normativa «spanish-writing» y, cuando hay
  tono, la skill de ese tono. No contiene reglas de escritura: viven en la base
  y en cada tono. Úsese siempre que se pida escribir, redactar, reescribir,
  corregir, revisar, mejorar o pulir un texto en español, o traducir uno al
  español, con fórmulas como «redacta un texto», «escribe esto en español»,
  «corrige este texto», «revisa la redacción», «mejora este texto» o «traduce
  este texto al español», y cárguese antes que cualquier otra skill de
  redacción en español, incluida la base: es la que decide qué más se carga.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Entrada: modo, tono y entrega de un texto en español

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
sus reglas rigen todo texto en español, con tono o sin él, y esta skill no
agrega ninguna. Esta skill decide el modo, el tono y la entrega. Elegido el
tono, su skill se carga enseguida, antes de escribir una línea.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Se carga con cualquier pedido de corregir, revisar, mejorar, pulir,
reescribir o escribir un texto en español, o de traducir uno al español
(sección 1). Decide el modo, el tono y la entrega, y no agrega reglas de
escritura: las de «spanish-writing» rigen todo texto en español.

### Reglas duras

- Al corregir no se aplica ningún tono y rigen la base y el anti-slop; al
  redactar rigen esas dos y exactamente un tono (secciones 1 y 2).
- Traducir al español sin pedir un registro para la traducción es corregir
  (sección 1).
- El enrutamiento decide en dos pasos (categoría y tono) y nunca recurre a un
  respaldo automático: si ninguna categoría reclama el pedido, queda fuera de
  catálogo y se pregunta al usuario; si una categoría reclama el pedido pero
  ningún tono dentro de ella coincide, se conserva la categoría con tono por
  decidir y se pregunta al usuario qué tono de esa categoría aplicar
  (sección 2).
- La skill del tono elegido se lee entera, no su resumen (sección 3).
- Se escribe solo con los hechos que el usuario dio o que su pedido implica,
  sin inventar ni atenuar ninguno (sección 3).
- Un texto con errores no se entrega, y nunca se afirma una medición que no
  corrió (sección 3).
- El bloqueo es el comportamiento por defecto: primero se corrige el texto;
  omitir una prohibición de la casa es último recurso solo si es realmente
  necesario y el usuario lo permitió de forma explícita, cada uso se declara
  aparte en la entrega con qué regla se omitió y por qué, y ninguna falta
  objetiva puede omitirse (sección 3).
- «anti-slop-espanol» se carga siempre, junto a la base, y «humanizar-espanol»
  solo cuando el usuario pide humanizar con esas palabras (sección 1).
- «apa-espanol» se carga solo cuando el usuario pide APA, y solo entonces rigen
  sus reglas y sus excepciones a la base (sección 1).
- La línea del tono va aparte, fuera del texto, y nunca describe el texto como
  algo que no es (sección 3).

### Decisiones

| Situación | Acción |
| --- | --- |
| El modo no queda claro | Sin pedido de otra forma para el texto, se corrige (sección 1) |
| El usuario nombró un tono | Se aplica el nombrado y el enrutamiento no se recorre (sección 2) |
| No nombró ninguno | Se elige primero la categoría y luego el tono dentro de ella según los rasgos del pedido (sección 2) |
| Se pidió humanizar | «humanizar-espanol» se lee entera, con su guía de qué preservar y el catálogo de «anti-slop-espanol», antes de tocar el texto, y el resto del pedido decide el modo (sección 1) |
| No se pidió humanizar | «anti-slop-espanol» corre igual, con sus avisos, y «humanizar-espanol» no se carga (sección 1) |
| Se pidió APA | «apa-espanol» se lee entera y se suma a la base, al anti-slop y al tono si lo hay; el texto se mide con su perfil (sección 1) |
| No se pidió APA | «apa-espanol» no se carga y ninguna de sus excepciones actúa (sección 1) |
| El texto no cumple la precondición de forma del tono | La línea lo dice y nombra la condición que falla (sección 3) |
| Una categoría reclama el pedido, pero ningún tono dentro de ella coincide | Se conserva la categoría como «tono por decidir», se listan los tonos de esa categoría y se pregunta al usuario cuál aplicar, sin elegir ninguno en silencio (sección 2) |
| El pedido queda fuera de catálogo | Ninguna categoría lo reclama; no se elige ningún tono en silencio y se pregunta al usuario qué categoría o tono quiere usar (sección 2) |
| Modo corregir | La línea dice que no se aplicó tono porque la forma es de su autor (sección 3) |
| El usuario pidió un archivo o dio un documento | El texto va ahí y la respuesta dice dónde quedó, sin repetirlo (sección 3) |
| El verificador no aparece | Se siguen las instrucciones del proyecto para hallarlo; sin él, el texto no se mide y la entrega lo dice junto con lo que se intentó (sección 3) |

### Pasos

1. Fijar el modo (sección 1).
2. Elegir, al redactar, la categoría y exactamente un tono (sección 2).
3. Leer entera la skill del tono y escribir con los hechos dados (sección 3).
4. Releer oración por oración y quitar lo que el usuario no afirmó ni su
   pedido implica (sección 3).
5. Medir, corregir y volver a medir. Las instrucciones del proyecto, en el
   `AGENTS.md` de la carpeta de trabajo, dicen cómo medir (sección 3).
6. Entregar con la línea del tono y las advertencias aparte. La línea del tono
   lleva el nombre exacto de la skill, la categoría y el porqué (sección 3).

### Entrega

Sin otro destino pedido, el texto medido va completo y tal cual en la
respuesta, con el formato de entrega de la base; guardarlo o medirlo no es
entregarlo. Aparte, cada advertencia con su motivo, cada contradicción del
original con sus dos versiones y cada agregado o pieza omitida de la forma
(sección 3).

## 1. El modo

| Pedido | Modo | Qué rige |
|---|---|---|
| Corregir, revisar, mejorar o pulir un texto que ya existe, o traducir uno al español, sin pedir otro estilo, registro ni tono | Corregir | La base y el anti-slop |
| Reescribir un texto, darle un registro o un tono, o escribir uno nuevo | Redactar | La base, el anti-slop y exactamente un tono |

Si el pedido no deja claro el modo, se decide por una sola cosa: si el usuario
pidió otra forma para el texto. Si no la pidió, se corrige.

Al corregir no se aplica ningún tono, y no es la ausencia de la que habla la
sección 2: la forma del texto ya la decidió su autor, y la base corrige lo que
está mal escrito sin decidir cómo suena y sin tocar sus datos. Traducir un
texto al español, sin pedir un registro para la traducción, es corregir: la
forma es de quien lo escribió en el idioma original.

`anti-slop-espanol` no es un modo ni una pasada: es una capa que se carga
siempre, junto a la base, en los dos modos y con tono o sin él. Reúne los
patrones de escritura automática que se evitan al redactar y se señalan al
corregir, casi todos como advertencia. Se lee entera, con su catálogo, antes de
escribir o de corregir.

`humanizar-espanol` es una pasada, no un modo. Se carga además solo cuando el
usuario pide humanizar con esas palabras, y el resto del pedido decide el modo.
Cargada, se lee entera, y después su guía de qué preservar y el catálogo de
«anti-slop-espanol», también enteros, antes de tocar el texto: su flujo empieza
por identificar en él cada patrón de ese catálogo. Pedir humanizar no apaga el
anti-slop: lo suma.

`apa-espanol` es un perfil, no un modo ni un tono. Se carga solo cuando el
usuario pide APA, con esa palabra o con el nombre de sus normas, y se suma a la
base, al anti-slop y al tono si lo hay: el tono decide cómo suena y el perfil,
cómo se cita. Un texto académico no pide APA por serlo. Cargado, se lee entero, y
es la única skill que levanta algo de la base, solo en lo que APA exige y solo
mientras el usuario lo pida. Sin ese pedido no se carga y ninguna de sus
excepciones actúa.


## 2. El tono, al redactar

Encima de las reglas de la base se elige primero una categoría funcional y
después, dentro de ella, exactamente una skill de tono, que decide la forma y
la manera de presentar la información. Una categoría existe solo si tiene
corpus y tonos medidos.

| Categoría | Propósito | Qué hace por el lector | Tonos |
|---|---|---|---|
| `divulgacion` | explicar, informar | Explica algo a alguien ajeno al oficio. | `divulgacion-de-fundamentos-writing`, `divulgacion-para-actuar-writing`, `divulgacion-de-mecanismo-writing`, `divulgacion-de-actualidad-writing`, `divulgacion-por-lo-concreto-writing` |
| `argumentacion` | argumentar | Defiende una idea frente a otra. | `argumentacion-con-adversario-writing`, `argumentacion-contra-doctrina-writing` |
| `critica-y-ensayo` | interpretar | Interpreta una obra o una época. | `critica-de-personaje-writing`, `critica-de-epoca-writing` |
| `instruccion` | instruir | Enseña un método paso a paso. | `instruccion-de-metodo-writing` |
| `comunicacion-formal` | comunicar-formal | Cartas, correos, y leyes explicadas al público. | `comunicacion-formal-civica-writing`, `comunicacion-formal-impersonal-writing` |
| `investigacion` | investigar | Informes, tesis y marcos teóricos. | `investigacion-con-evidencia-writing` |

| Skill de tono | Cuándo se usa | Voz |
|---|---|---|
| `divulgacion-por-lo-concreto-writing` | Texto que le explica algo a un lector que no es del oficio, entrando por algo concreto: guiones de video, ensayos didácticos, material de clase, blogs, pódcast. La filosofía y la cultura son de donde salió el corpus, y la misma forma sirve para cualquier asunto que se le pueda contar a alguien sentado enfrente. | Conversacional, interpelación de usted, entrada por algo concreto y glosa constante |
| `argumentacion-contra-doctrina-writing` | Exposición que sostiene una tesis contra otra: lecciones magistrales, cursos, análisis sistemáticos de un autor o una doctrina, economía y filosofía política. | Analítica y adversarial, «nosotros» de autor, sin interpelación al lector |
| `critica-de-epoca-writing` | Diagnóstico epocal y ensayo filosófico breve, construido por oposición de conceptos. | Aforística, sin dato empírico, capítulo corto |
| `instruccion-de-metodo-writing` | Texto que le entrega al lector un método para que lo ejecute: guías, manuales de procedimiento, protocolos de estudio y de trabajo, rutinas, cursos. | Oración corta, imperativo sostenido, pasos numerados que terminan en una instrucción |
| `divulgacion-para-actuar-writing` | Divulgación tecnológica y educativa que busca mover a alguien a actuar. | El mecanismo antes del juicio, cifra repartida, imperativo frecuente |
| `divulgacion-de-mecanismo-writing` | Divulgación técnica de un mecanismo difícil para público general. | Reducción del problema a su versión mínima, entusiasmo repartido |
| `divulgacion-de-fundamentos-writing` | Fundamentos de informática y computación antes que la receta práctica. | El nombre después del fenómeno, caso de ingeniería en vez de analogía |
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

Si el usuario no indica el tono, el enrutamiento decide en dos pasos a partir
del propósito principal del pedido (obligatorio), del registro (opcional:
«formal», «divulgacion» o «desconocido») y de los rasgos de forma, que toman
tres valores: «si», «no» o «desconocido». Omitir un rasgo equivale a
«desconocido», nunca a «no». El valor «desconocido» no suma puntos ni descarta
una exigencia que pueda cubrirse con el propósito. El valor «no» descarta esa
exigencia de forma explícita (salvo en el relato propio dentro de comunicación
formal impersonal, donde «no» no impide enrutar por el propósito
«comunicar-formal»). El propósito «otro» declara que el pedido queda fuera de
los propósitos de la tabla: nunca suma puntos ni satisface una cláusula de
propósito, así que con «otro» solo se reclama una categoría si hay rasgos de
forma explícitos en «si» (o un relato propio en registro formal).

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
vale «no», o incluso con «no» en comunicación formal impersonal) o por
propósito o registro obligatorio suma 2 puntos y 1 exigencia cumplida. Una vez
elegible, cada rasgo, propósito o registro adicional de apoyo no contado suma
1 punto sin sumar exigencias cumplidas. Si ningún tono de la categoría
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
5. Si son fundamentos de computación antes que la receta, `divulgacion-de-fundamentos-writing`.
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


## 3. La entrega

1. Se lee entera la skill del tono elegido, no su resumen; al corregir rigen
   solo la base y el anti-slop. Se escribe solo con los hechos que el usuario dio o que su
   pedido implica, sin inventar ninguno y sin atenuar los que dio.
2. Se relee el texto oración por oración contra el pedido. Se quita toda
   afirmación que el usuario no hizo y que su pedido no implica: el adjetivo
   que califica lo que el usuario no calificó, la consecuencia que no contó, el
   detalle que no dio. Cada hecho que dio conserva su fuerza: si escribió
   «me engañó», el texto no dice «me sentí engañado».
3. Se mide el texto con el verificador: con el tono elegido, sin tono al
   corregir, con la pasada de humanizar solo si se pidió y con el perfil de APA
   solo si se pidió. El anti-slop se mide siempre y sus advertencias no se piden
   aparte.
4. Se corrige y se vuelve a medir hasta que no quede ningún error. Un texto con
   errores no se entrega. El bloqueo es el comportamiento por defecto. Ante un
   error en una prohibición de la casa (raya, markdown en la entrega, emojis y
   hashtags, español peninsular o tratamiento de usted), el agente primero
   corrige el texto y nunca busca omitir la regla como atajo. Solo como último
   recurso, cuando es realmente necesario y únicamente si el usuario permitió de
   forma explícita omitir esa regla en su pedido, puede autorizarse en el
   verificador; sin ese permiso expreso, las prohibiciones de la casa siguen
   bloqueando. Las faltas objetivas (normas de la RAE y la ASALE, caracteres
   invisibles, artefactos de chatbot y pérdida o cambio de datos) no se omiten
   nunca.
5. Si el usuario no pidió ponerlo en otro sitio, el texto medido va completo y
   tal cual en la respuesta al usuario, en prosa llana y con el formato de
   entrega de la base. En ese caso, guardarlo en un archivo, aunque sea para
   medirlo, no es entregarlo, y medirlo tampoco: la tarea no termina hasta que
   el texto está en la respuesta. Si el usuario pidió guardarlo en un archivo,
   o dio un documento para que fuera en él, el texto va ahí tal cual y la
   respuesta dice dónde quedó, sin repetirlo. En los dos casos, la respuesta
   lleva la línea del tono y las advertencias que queden.
6. Elegido el tono, se dice cuál y por qué en una línea. La línea incluye el
   nombre exacto de la skill y la categoría. Si el usuario lo nombró, el porqué
   es su pedido. Si no,
   es la categoría y el tono que reclamaron el pedido con sus rasgos. Si el
   pedido quedó con «tono por decidir», se informa la categoría ganadora con
   sus tonos disponibles y se pregunta al usuario cuál aplicar antes de
   redactar. Si quedó fuera de catálogo, no se inventa ningún tono: se pregunta
   al usuario qué categoría o tono quiere usar antes de redactar. Si el texto no
   cumple la precondición de forma del tono, la línea lo dice y nombra la
   condición que falla, para que el usuario pueda pedir otro. Pasa sobre todo
   cuando el usuario nombró el tono, porque entonces el enrutamiento no se
   recorrió. La línea nunca describe el texto como algo que no es. Una decisión
   que no se puede rebatir no es una decisión. Esa línea va aparte, fuera del
   texto. Al corregir, dice que no se aplicó ningún tono y por qué: la forma es
   de su autor.
7. Cada advertencia que quede se nombra aparte, con el motivo por el que el
   contexto la justifica. También va en una línea aparte cada contradicción
   que traiga el original, con las dos versiones que se conservaron. Y lo mismo
   cada agregado que la forma del tono pidió y el original no decía, y cada
   pieza de esa forma que no se escribió porque el original no daba con qué. Si
   se omitió alguna prohibición de la casa con permiso explícito del usuario,
   también se declara aparte qué regla se omitió y por qué.

Que el verificador no aparezca en la primera búsqueda no quiere decir que
falte. Buscarlo solo entre las skills no alcanza: antes de darlo por ausente,
se buscan las instrucciones del proyecto en la carpeta donde se trabaja, y se
siguen. Si dicen dónde está o cómo dejarlo disponible, se hace eso y después se
vuelve a buscar. Si aun así no está, el texto no se mide y la entrega lo dice
en una línea aparte, junto con lo que se intentó. Nunca se afirma una medición
que no corrió.
