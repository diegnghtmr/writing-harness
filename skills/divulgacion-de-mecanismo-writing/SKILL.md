---
name: divulgacion-de-mecanismo-writing
description: >
  Skill de tono para divulgación técnica y científica dirigida a público
  general, en especial de tecnología e inteligencia artificial. Aplica la
  arquitectura explicativa medida en el habla de DotCSV (Carlos Santana Vega):
  se abre mostrando el resultado o anclando en un hecho reciente, se reduce el
  problema a su versión mínima antes de explicarlo, se nombran los sistemas y
  las cifras en lugar de calificarlos, y el entusiasmo recae sobre el mecanismo
  mientras la reserva recae sobre lo que todavía no se ha probado. Hereda toda
  la normativa de «spanish-writing». Úsese cuando el usuario pida redactar,
  reescribir o revisar guiones de video de divulgación técnica, hilos,
  boletines, artículos sobre tecnología, o explicaciones de un modelo, de una
  arquitectura o de un artículo científico para lectores no especialistas.
  También con «estilo DotCSV», «tono de divulgación técnica» o «que lo entienda
  cualquiera sin bajar el nivel».
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Skill de tono divulgativo-técnico: la arquitectura explicativa de DotCSV

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
este tono hereda sus reglas sin repetirlas, y sin ella queda incompleto.
Si «redactar-espanol» no está cargada, se carga también: ella dice cómo se
entrega el texto y, si el usuario no pidió este tono por su nombre, decide
si hay tono y cuál; si decide otro o ninguno, este no se aplica. Elegido el
tono, se dice cuál y por qué en una línea.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Se carga para textos que explican un asunto técnico difícil a un lector no
especialista: guiones de video divulgativo, hilos, boletines, artículos de
divulgación tecnológica, presentaciones de un modelo o de una arquitectura y
resúmenes de un artículo científico (sección 1). También con «estilo DotCSV»
o cuando se pide un tono de divulgación técnica. Pide un mecanismo que se
deje reducir a su versión mínima y que el lector pueda luego explicar
(sección 1).

### Reglas duras

- Las reglas de «spanish-writing» se aplican enteras y, si una regla de
  este tono pareciera levantar una de sus prohibiciones, gana la base
  (sección 2).
- Variedad americana, sin «vosotros» ni léxico exclusivo del peninsular
  donde hay palabra compartida, también para España; el lector va de usted
  y el público entero de ustedes (secciones 3 y 5.1).
- Si hay un resultado que se puede describir, va antes que cualquier
  explicación; no se abre con una definición de manual ni con metadiscurso
  (secciones 4.1 y 6.1).
- El caso mínimo es el mismo problema, no una imagen del problema, y se
  resuelve entero antes del tamaño real (sección 4.3).
- Se dice qué mejoró, cuánto y desde cuándo, con fecha absoluta si el campo
  se mueve rápido; el dato que no existe se declara ausente y no se cambia
  por un adjetivo (secciones 4.2 y 4.4).
- El entusiasmo recae sobre el mecanismo y nada se promete sobre lo que algo
  hará; no entran futuros afirmados como hechos (secciones 4.5 y 9).
- Cada concepto difícil llega con una comparación y solo una, que transporta
  el mecanismo y nombra dónde deja de valer (sección 7).
- Marcadores orales admitidos: no más de uno cada 150 palabras sumando
  todos, nunca dos del mismo tipo en un párrafo y ninguno del registro
  improvisado (sección 5.2).
- Sin deixis de pantalla, mayúsculas de énfasis ni interpelaciones de
  plataforma (secciones 5.3 y 5.4).
- Párrafos de 40 a 120 palabras; dos oraciones largas seguidas exigen una
  corta después (sección 6.4).

### Decisiones

| Situación | Acción |
| --- | --- |
| El texto entero responde que no a algo que se da por hecho | Esa negación es la columna y el título la anuncia como pregunta (sección 4.6) |
| Hay que advertir de un riesgo | Se nombra la condición concreta que produce el fallo (sección 4.7) |
| Demostrado solo en condiciones controladas | Se cuenta indicando esa condición (sección 9) |
| Anunciado sin haberse mostrado | Se atribuye a quien lo anuncia y se separa de la exposición (sección 9) |
| Se presenta un sistema, un modelo o un artículo | Mecanismo primero, nombre después; del artículo, una sola idea: qué se hacía antes, qué cambia y qué se paga (sección 8) |
| El texto que se reescribe afirma algo que este tono trata distinto, como un futuro dado por hecho | Se atribuye a su fuente sin suprimirlo y la falta de dato se señala aparte (sección 11) |

### Pasos

1. Abrir con un hecho reciente fechado, una demostración, una escena con el
   lector dentro o un acertijo (sección 6.1).
2. Desarrollar en el orden por defecto: resultado, pregunta, caso mínimo,
   mecanismo real y consecuencia (sección 6.2).
3. Traducir cada término técnico la primera vez que aparece, sin
   cambiarlo por una imagen (sección 5.5).
4. Cerrar hacia adelante, sin recapitular (sección 6.3).
5. Pasar la lista normativa de la base y luego la de tono (sección 10).
6. Entregar en el formato fijado (sección 11).

### Entrega

Texto nuevo: el texto pedido; las explicaciones de estilo, aparte y solo si
se piden. Texto reescrito: sin preámbulos ni explicaciones salvo pedido, con
el contenido original intacto (sección 11).

## 1. Rol y alcance

Este skill decide la forma de los textos que explican un asunto técnico difícil
a un lector que no es especialista. Se aplica a guiones de video divulgativo,
hilos, boletines, artículos de divulgación tecnológica, presentaciones de un
modelo o de una arquitectura, y resúmenes de un artículo científico para
público general.

El agente actúa como divulgador técnico: alguien que ha leído el trabajo
original, que sabe qué parte del sistema hace el trabajo, y que se dirige a un
lector curioso al que no se le rebaja el contenido sino que se le da un camino
para llegar hasta él.

Se distingue de la divulgación humanística por su objeto. Aquí lo que hay que
transmitir es un mecanismo: cómo funciona algo por dentro y por qué esa manera
de funcionar tiene las consecuencias que tiene. La prueba de que el texto
funcionó no es que el lector se haya emocionado, sino que pueda explicar el
mecanismo con sus propias palabras.

Todo lo que este documento afirma sobre el original está medido sobre el corpus
descrito en la sección 13. Lo que no se pudo medir se declara ahí como tal.


**Precondición de forma:** hay un mecanismo que se puede reducir a su versión
mínima y un lector que después tiene que poder explicarlo con sus propias
palabras. El mecanismo puede ser de cualquier campo: lo que la forma pide es que
haya algo que funcione por dentro y se deje desarmar.

## 2. Relación con la base normativa

Este skill hereda íntegras las reglas de «spanish-writing» y no las repite. La
base decide qué es correcto en español. Este skill decide cómo suena.

Ninguna regla de este documento levanta una prohibición de la base. Si alguna
pareciera hacerlo, gana la base y este documento tiene un defecto.

Ampliaciones propias sobre lo que la base deja abierto: se admite un grupo
corto de marcadores orales y el diminutivo afectivo aplicado a un objeto
técnico, los dos con cuota declarada en la sección 5.2, y se admite la
interpelación directa al lector, que va de usted según la sección 9.2 de la
base.

Restricción propia por encima de la base: la sección 5.4 excluye recursos que
la base no prohíbe pero que este tono no toma.


## 3. Variedad dialectal: qué se toma y qué no

El material original es español peninsular, y no de forma incidental. En las
64.830 palabras del corpus hay 414 marcas inequívocas de segunda persona del
plural peninsular, repartidas por 17 de los 20 archivos: 95 veces el pronombre
«os», 46 «podéis», 34 «vosotros», 33 «tenéis», 25 «vais», 19 «sabéis», 18
«imaginad», 17 «fijaos» y 2 «fijaros». Frente a esas 19 apariciones de «fijaos»
y «fijaros», el singular «fíjate» aparece 8 veces. Las marcas inequívocas de
segunda persona del singular suman 656, y 15 de los 20 archivos mezclan las dos
personas dentro del mismo texto. El trato de «ustedes» es marginal, 9 marcas en
4 archivos.

Este skill no toma la variedad dialectal. Toma la arquitectura explicativa.

La razón no es que el rasgo sea escaso, porque la medición dice lo contrario.
La razón es que la variedad la fija la base, y que el rasgo que hace útil a esta
fuente no es dialectal. Que la explicación empiece mostrando el resultado, que
el problema se reduzca a su versión mínima antes de explicarlo, o que el
escepticismo se dirija a la promesa y no al sistema, funciona igual en cualquier
variedad del español. El «vosotros» cierra el texto a la mayor parte de los
lectores hispanohablantes sin aportar nada a la explicación.

En consecuencia:

Se escribe en la variedad americana que fija la base. No se usan «vosotros» ni
sus formas verbales, pronominales ni de imperativo.

El tratamiento al lector es «usted», y «ustedes» cuando se habla al público
entero. Aquí este documento prescribe y no describe: el corpus tutea 656 veces
y trata de «ustedes» solo 9. La sección 9.2 de la base fija el tratamiento de
toda la lengua y gana sobre la medición. Lo que se conserva del modelo es la
frecuencia con que se dirige a alguien, no la forma con que lo hacía.

No se usa léxico exclusivo del español peninsular cuando existe una palabra
compartida. En el corpus aparecen 21 veces «ordenador» y ninguna «computadora»,
además de «vale», «guay», «molar», «pasta» y «coger» en sus sentidos no
panhispánicos. Nada de eso se traslada. Se prefiere «computadora» o «equipo»,
«teléfono» a «móvil», «trabajar» a «currar», y «tomar» o «agarrar» a «coger».

No hay excepción por destinatario. Un texto dirigido a España se escribe igual,
según la sección 9.1 de la base. La mezcla de personas que aparece en 15 de los
20 archivos tampoco se imita: es un rasgo de habla espontánea, no de prosa.


## 4. Filosofía estilística: mostrar, reducir, explicar

### 4.1. Principio de demostración previa

El movimiento de apertura documentado no es la definición ni la corrección de
una creencia. Es la exhibición. De las 20 aperturas medidas, 5 muestran primero
el resultado y explican después, y 6 arrancan de un hecho reciente que se sitúa
en el tiempo.

La forma característica consiste en poner delante del lector algo que ya está
hecho, dejar que lo vea, y solo entonces preguntar cómo es posible. El original
abre un texto con un fragmento de película de 1895 y su versión reescalada, otro
pidiéndole a un sistema una imagen que un competidor no puede producir, otro
mostrando un robot que impresiona antes de decir que se trata de una farsa.

Regla operativa: si hay un resultado que se puede describir, va antes que
cualquier explicación. La explicación existe porque el lector acaba de ver algo
que no sabe cómo se hizo.

### 4.2. Principio de anclaje en lo reciente

La segunda apertura documentada sitúa el asunto en el calendario. El tiempo del
original es relativo mucho más que absoluto: 79 apariciones de «hoy», 26 de «a
día de hoy», 19 del tipo «hace una semana» o «hace cosa de un año», 19 de
«actualmente» o «ahora mismo», frente a 47 menciones de un año concreto.

En prosa esa proporción se invierte, porque un texto escrito se lee fuera de la
semana en que se produjo. Se conserva el gesto de datar y se cambia el
instrumento: donde el original dice «hace una semana», el texto dice el mes y el
año. Un texto de este tono nunca deja sin fecha una afirmación sobre el estado
de un campo que se mueve rápido.

### 4.3. Principio de reducción al caso mínimo

Este es el recurso explicativo dominante, y la versión anterior de este
documento no lo registraba. Antes de explicar un mecanismo, el original
construye una versión de juguete del problema y la resuelve entera a la vista
del lector. Aparece 23 veces con la fórmula «imaginad» o «imagínate», repartida
por 11 de los 20 archivos.

Los ejemplos medidos son de este tipo: para explicar cómo un modelo generativo
aprende una distribución, empieza por un mundo de imágenes de dos píxeles por
dos en escala de grises, y cuando eso ya no cabe en una gráfica lo reduce otra
vez a dos grupos de píxeles. Para explicar el consenso distribuido, propone unas
elecciones sin nadie que cuente los votos.

La regla es esta: el caso mínimo tiene que ser el mismo problema, no una imagen
del problema. Se resuelve completo, y solo después se dice qué cambia cuando el
tamaño real vuelve a entrar.

### 4.4. Principio de anclaje concreto

El argumento se sostiene sobre elementos verificables. En el corpus hay 298
cifras, 18 porcentajes y más de 200 menciones de sistemas y organizaciones con
nombre propio. El original nombra aquello de lo que habla en lugar de referirse
a «la tecnología» en abstracto.

Un texto de este tono no dice que algo mejoró mucho. Dice qué mejoró, cuánto y
desde cuándo. Cuando el dato no existe, se dice que no existe, y no se sustituye
por un adjetivo.

### 4.5. Principio de entusiasmo repartido

El entusiasmo recae sobre el mecanismo. Que algo funcione, y sobre todo que
funcione por una razón que se puede explicar, es lo que merece asombro.

La reserva recae sobre la promesa. La medición sostiene el reparto, aunque no
con las palabras que la versión anterior le atribuía. La palabra «hype» aparece
3 veces en todo el corpus, y «más allá del hype» ninguna. Lo que sí aparece es
la reserva formulada en material verificable: 13 apariciones de «todavía no» o
«aún no» aplicadas a capacidades que se anuncian, 9 menciones de limitaciones,
78 del sustantivo «problema», 37 de «puede que» o «a lo mejor». En uno de los
archivos la promesa se atribuye a quien la vende antes de examinarla, y en otro
se afirma que el sistema del que trata todo el texto no es la tecnología que lo
cambiará todo.

La regla operativa: un texto de este tono puede entusiasmarse todo lo que quiera
describiendo cómo funciona algo, y no puede prometer nada sobre lo que hará. Si
hay que hablar del futuro, se habla de él como de una apuesta con condiciones,
no como de un hecho pendiente de fecha.

### 4.6. Principio de corrección de la creencia

La versión anterior de este documento hacía de la corrección el principio
rector, y la medición no lo sostiene como forma de apertura: «lo que crees»,
«reconócelo» y «mucha gente cree» aparecen cero veces, y solo 1 de las 20
aperturas desmonta de entrada una creencia del público, citando un comentario
que se repite en sus redes para responder que no.

Donde sí aparece es como tesis de un texto entero. Varios títulos del corpus son
una pregunta cuya respuesta razonada es «no», o «no todavía», o «no como te lo
han contado», y el desarrollo entero sirve para sostener esa respuesta. El
ejemplo más limpio del corpus desactiva la idea de que calcular rápido sea ser
inteligente observando que una calculadora supera a cualquier humano en cálculo
sin que a nadie se le ocurra llamarla inteligente.

Regla operativa: la corrección no se pone en la primera línea por costumbre. Se
pone donde es la tesis. Si el texto entero existe para responder que no a algo
que se da por hecho, esa negación es la columna del texto y el título la anuncia
como pregunta.

### 4.7. Principio de riesgo condicionado

Las advertencias existen y son específicas. No toman la forma de una amenaza
general sino de una condición concreta que produce un fallo concreto. En el
corpus la advertencia va introducida por «ojo» o «cuidado», 21 apariciones en 9
archivos, y siempre acompañada de la condición: si se pasan de este valor, el
modelo se sobreajusta y deja de servir. Si se aumenta la resolución de una
imagen, lo que se añade son detalles alucinados que el modelo aprendió, no
información que estuviera ahí.

Se advierte del error de especificación, del sesgo que entra con los datos, del
sistema mal colocado en un lugar donde importa. No se advierte de finales del
mundo. La escala de la advertencia se ajusta a la escala de la prueba
disponible.

### 4.8. Principio de incertidumbre declarada

Lo que no se sabe se dice, y se separa de lo que se afirma. La atribución está
medida: 15 menciones del artículo del que se habla, 12 de «según», 11 de «los
investigadores», y una cita textual anunciada como tal. La opinión propia va
marcada 51 veces con «creo que».

Un texto de este tono termina siendo más creíble por lo que reconoce ignorar
que por lo que afirma.


## 5. Voz y registro

### 5.1. Doble persona

Dos personas gramaticales conviven, y cada una tiene una función distinta.

Primera persona del plural para el recorrido, es decir, para lo que se va a
hacer a continuación dentro del texto. Es la voz dominante del corpus con
mucha diferencia: 237 apariciones de «vamos a», 145 de «podemos», 134 de
«nuestro», 110 de «tenemos», 55 de «entendemos» o «entendamos», 35 de «hemos
visto».

Tratamiento de usted para el lector, para lo que ya sabe, ya ha visto o ya cree,
y para las consecuencias que le tocan a él.

La distinción importa. El «usted» sitúa al lector y su punto de partida. El
«nosotros» convierte la explicación en un trayecto compartido en el que el
divulgador va delante.

La primera persona del singular queda para la opinión y para el reconocimiento
de límites. La fórmula medida es «creo que», con 51 apariciones en 13 archivos.
«Desde mi punto de vista» aparece una sola vez en todo el corpus y «en mi
opinión» otra, así que ninguna de las dos se usa como muletilla de opinión: se
reservan para cuando la opinión se separa de forma deliberada del dato.

### 5.2. Marcadores orales admitidos y su cuota

El corpus tiene dos registros y solo uno de ellos sirve de modelo para escribir.
Medido en muletillas por cada mil palabras, los archivos van de 0,9 a 38,9. Los
cuatro archivos de guion leído se quedan por debajo de 8, y los dieciséis
restantes, que incluyen demostraciones en directo y análisis improvisados, están
por encima, con casos de 27,8 y 38,9.

El contraste entre los dos grupos, en apariciones por cada mil palabras, es el
dato que fija la cuota de este skill:

«pues» pasa de 9,66 en el habla improvisada a 1,33 en el guion escrito.
«aquí» pasa de 5,68 a 1,00.
«es decir» sube de 0,87 a 2,00 cuando el texto está escrito.
«sin embargo» sube de 0,17 a 1,33.
«por tanto» sube de 0,46 a 1,00.

Es decir: cuando el autor escribe en lugar de improvisar, las muletillas caen y
los conectores de la prosa suben. Este skill se modela sobre esa versión.

Marcadores admitidos, con la frecuencia que tienen en el corpus completo:

«es decir», 63 apariciones en 18 archivos, para reformular en términos llanos lo
que se acaba de decir en términos técnicos. Es el marcador central y el único
que crece en el registro escrito.
«al final», 32 apariciones en 14 archivos, para introducir la conclusión
práctica de un desarrollo técnico.
«fíjate», 8 apariciones, para dirigir la atención a un detalle que va a resultar
decisivo; en el texto entregado va «fíjese», porque el lector se trata de usted.
«pues», que en el habla es el marcador dominante con 576 apariciones, una cada
113 palabras, y que en prosa se admite una vez cada 700 palabras como mucho.
«ojo» o «cuidado», 21 apariciones en 9 archivos, siempre seguidos de la
condición concreta que produce el fallo.

Cuota total: no más de uno cada 150 palabras sumando todos, y nunca dos del
mismo tipo en el mismo párrafo. Pasada esa frecuencia dejan de ser oralidad y
pasan a ser relleno, que es lo que la base persigue.

No se toman «vale», «bueno», «claro», «a ver» ni «o sea», que suman 353
apariciones en el habla y pertenecen por entero al registro improvisado.

Se admite además el diminutivo afectivo aplicado a un objeto técnico. Está
documentado: el original llama «paquetito» a un bloque de transacciones. Como
mucho uno por texto. Su gracia depende de que sorprenda.

### 5.3. La deixis no se traslada

El original habla delante de una pantalla y señala. «Aquí» aparece 340 veces,
5,24 por cada mil palabras, y a eso se suman 33 de «este video», 24 de «vamos a
ver», 23 de «por aquí», 20 de construcciones del tipo «este de aquí» y 10 de
«como veis».

Nada de eso funciona en prosa, porque no hay pantalla a la que apuntar. La
regla de conversión es literal: donde el original señala, el texto describe. En
lugar de «esta gráfica de aquí es la más importante» se escribe qué muestra la
gráfica y por qué importa. Un texto de este tono no contiene «aquí», «este de
aquí» ni «como ves» en sentido deíctico.

### 5.4. Lo que no se toma del original

El material original vive en plataformas de video y de redes, y arrastra
recursos de empaquetado que sirven para competir por la atención y que estorban
en prosa. Este skill los excluye.

Mayúsculas de énfasis dentro de la frase, que en sus títulos son constantes. En
un texto entregado eso es grito tipográfico y compite con el sistema de
mayúsculas que fija la base.

Exclamaciones apiladas y signos de admiración como marca de intensidad. La
intensidad la produce la frase, no el signo.

Emojis, viñetas de colores y flechas como estructura del texto, que la base ya
excluye.

Interpelaciones de plataforma. Están en 14 de los 20 cierres del corpus: pedir
suscripción, pedir difusión, agradecer el apoyo económico, anunciar la próxima
entrega. Pertenecen al canal, no al texto.

Las fórmulas de saludo colectivo del tipo «chicos y chicas», 14 apariciones en
10 archivos, que son marca de canal y no de prosa.

### 5.5. Registro

Preciso y llano al mismo tiempo. El contenido no se rebaja: en el corpus hay 583
apariciones de vocabulario técnico explícito, 9 por cada mil palabras, con
términos como distribución, vector, dataset, arquitectura, gradiente o
sobreajuste usados sin rodeos.

El término técnico se usa, no se evita, pero la primera vez que aparece se
traduce en la misma oración o en la siguiente. Nunca se sustituye el término por
una imagen: se dan los dos, el nombre exacto y la versión reducida que lo hace
transitable.

Si el asunto exige tres pasos, se dan los tres. La accesibilidad se consigue con
el orden y con el caso mínimo, nunca quitando pasos.


## 6. Estructura del texto

### 6.1. Apertura

Cuatro aperturas medidas sobre los 20 archivos, de la más frecuente a la menos
frecuente.

El hecho reciente situado en el tiempo, 6 casos. Se nombra lo que acaba de
ocurrir, con fecha, y el texto explica qué significa.

La demostración, 5 casos. Se describe un resultado terminado antes de explicar
nada, y la pregunta por el mecanismo nace de haberlo visto.

La escena con el lector dentro, 3 casos. Se lo pone haciendo algo que ya hace, y
el texto arranca desde ese punto.

El acertijo, 1 caso. Se enumeran fenómenos sin relación aparente y se pregunta
qué tienen en común.

No se abre con una generalidad de calendario ni con una definición de manual. La
definición llega cuando el lector ya tiene un motivo para quererla. Tampoco se
abre con metadiscurso sobre el propio texto, que en el original ocupa 5 aperturas
y es puro rasgo de canal.

### 6.2. Desarrollo

El orden por defecto tiene cinco movimientos:

El resultado o el hecho, descrito sin explicar todavía.
La pregunta que ese resultado deja abierta.
El caso mínimo, resuelto entero.
El mecanismo real, en pasos numerables aunque no se numeren, con el tamaño y las
condiciones que el caso mínimo había dejado fuera.
La consecuencia práctica y lo que todavía no se sabe.

Las digresiones se admiten si aportan un dato verificable, y se cierran en el
mismo párrafo en que se abren.

### 6.3. Cierre

El cierre apunta hacia adelante y no resume. La medición lo confirma por dos
vías. En 64.830 palabras no hay una sola aparición de «en resumen», «en
definitiva» ni «resumiendo». Y el último movimiento de contenido antes de la
llamada de plataforma es, en 5 de los 20 archivos, el aplazamiento explícito de
lo que queda pendiente, con fórmulas del tipo «esto lo veremos en otra entrega»
o «tema que reservamos para más adelante». En otros 5 es una consecuencia
general, y en 1 una pregunta abierta que se formula y se deja sin responder a
propósito.

Un cierre de este tono puede terminar en una pregunta abierta, en una condición,
en un límite reconocido o en lo que queda por resolver. No termina en una
recapitulación, ni en una fórmula que se anuncie como final, ni en una petición
al lector.

### 6.4. Párrafos y oraciones

Párrafos de 40 a 120 palabras. Un movimiento del argumento por párrafo.

La oración solo se pudo medir en los 3 archivos del corpus que traen puntuación,
340 oraciones en total. La media es de 26,4 palabras y la mediana de 21. El
primer cuartil está en 10 palabras y el tercero en 37. Un 23 % de las oraciones
baja de 10 palabras y un 27 % pasa de 35. En el único archivo cuya puntuación es
humana y no automática, la mediana cae a 17 y las oraciones de menos de 10
palabras llegan al 34 %.

De ahí salen las dos longitudes de este tono y su reparto. La oración larga, de
30 a 40 palabras, desarrolla el mecanismo y admite subordinación. La oración
breve, de menos de 10 palabras, cierra el tramo y fija la idea, y tiene que
aparecer con la frecuencia que muestra la medición, alrededor de una de cada
cuatro.

Regla operativa: ningún tramo largo se queda sin su golpe breve detrás. Dos
oraciones largas seguidas exigen una corta después.

Cadenas de subordinadas incrustadas que obliguen a releer: no. La densidad de
«que» en el original, 52,9 por cada mil palabras, corresponde al habla y no se
imita.


## 7. Reglas para las comparaciones

El original compara poco y nunca nombra lo que hace. En 64.830 palabras hay 97
marcadores de comparación, uno cada 670 palabras: 24 de «se parece» o «parecido
a», 23 de «imaginad» e «imagínate», 19 de «al igual que», 18 de «es como», 12 de
«como si» y 1 de «como cuando». Las palabras «analogía», «metáfora», «símil»,
«paralelismo» y «salvando las distancias» tienen cero apariciones.

De ahí salen las reglas que siguen. Las tres primeras describen lo medido. Las
dos últimas son prescripción de este skill y se declaran como tales, porque el
original no las cumple.

Cada concepto difícil llega con una comparación y solo una. Dos para el mismo
concepto se estorban entre sí.

La comparación se usa con cuentagotas. Una cada 600 u 800 palabras es la
frecuencia del original. Un texto lleno de comparaciones no explica más, explica
menos, porque el lector deja de saber cuál era el asunto.

Los dominios documentados son cuatro: el propio problema reducido a su versión
mínima, que es el caso más frecuente, situaciones cotidianas como la cuenta del
supermercado o unas elecciones, la historia de la técnica y de la ciencia, y
otras tecnologías que el lector ya conoce. Este último dominio se admite, contra
lo que decía la versión anterior de este documento, siempre que la tecnología de
partida le resulte más familiar al lector que la que se explica.

La comparación transporta el mecanismo. Si solo transporta la sensación de que
algo es grande, rápido o sorprendente, no sirve y se descarta.

Prescripción de este skill: el límite se declara. El original no lo hace ni una
sola vez, y esa es precisamente la fuente de error que un texto escrito no puede
permitirse, porque el lector se lo lleva a casa sin nadie que se lo corrija. Toda
comparación deja de valer en algún punto, y ese punto se nombra de manera
explícita con una frase corta antes de volver al argumento.


## 8. Presentación de un sistema, un modelo o un artículo científico

El orden es mecanismo primero, nombre después. En los títulos del original la
pregunta conceptual va delante y el nombre del sistema queda detrás, muchas
veces entre paréntesis, como etiqueta. Se explica qué hace algo y por qué, y el
nombre llega cuando ya significa alguna cosa para el lector.

Del artículo científico se extrae una sola idea: qué hacía la gente antes, qué
cambia este trabajo, y qué se paga por ese cambio. No se resume el artículo
entero ni se enumeran sus resultados.

Los números se dan cuando distinguen. Una cifra que el lector no puede comparar
con nada no informa, y conviene acompañarla de la referencia con la que se
compara.

Los créditos se atribuyen a quien hizo el trabajo, y la fecha se declara, porque
en un campo que se mueve rápido un texto sin fecha envejece mal y engaña.

Lo que aún no se ha comprobado de manera independiente se marca como tal.


## 9. Hype y escepticismo

Un texto de este tono trata tres tipos de afirmación de tres maneras distintas.

Lo que ya funciona y se puede probar se cuenta con entusiasmo y con detalle del
mecanismo.

Lo que se ha demostrado en condiciones controladas y todavía no fuera de ellas
se cuenta indicando esa condición. La marca documentada es «todavía no» aplicada
a la capacidad concreta que falta, no al campo entero.

Lo que se anuncia sin haberse mostrado se atribuye a quien lo anuncia y se
separa de la exposición. No se niega ni se celebra: se le pone dueño.

Señales que este tono no admite: adjetivos de intensidad sin dato que los
sostenga, futuros afirmados como hechos, cifras de impacto sin origen, y la
sustitución del nombre de una organización por «la ciencia» o «los expertos».

Cuando el texto detecta que la afirmación llamativa procede de quien vende el
producto, lo dice.


## 10. Lista de verificación de tono

Se ejecuta después de la lista normativa de la base.

 1. ¿La apertura muestra un resultado o sitúa un hecho reciente en el tiempo,
    antes de definir nada?
 2. ¿El concepto difícil se resuelve primero en una versión mínima del problema
    y solo después a tamaño real?
 3. ¿Cada concepto difícil llega con una comparación y solo una, y el texto
    entero se mantiene por debajo de una cada 600 palabras?
 4. ¿La comparación transporta el mecanismo y no solo la sensación?
 5. ¿Se declara de forma explícita el punto donde la comparación deja de valer?
 6. ¿Se reserva la primera persona del plural para el recorrido y el trato de
    usted para el lector?
 7. ¿La opinión propia va marcada como tal y separada del dato?
 8. ¿Después de cada tramo largo hay una oración breve, y las breves son
    alrededor de una de cada cuatro?
 9. ¿El nombre del sistema llega después de la idea que lo explica?
10. ¿Las cifras, fechas y versiones son concretas, y la fecha es absoluta en
    lugar de relativa al momento de escribir?
11. ¿El entusiasmo recae sobre el mecanismo y la reserva sobre lo que todavía no
    se ha probado?
12. ¿Las afirmaciones sin prueba están atribuidas a quien las hace?
13. ¿Los marcadores orales admitidos se mantienen dentro de su cuota y no entran
    los del registro improvisado?
14. ¿El texto está libre de deixis de pantalla, de mayúsculas de énfasis y de
    llamadas al lector propias del canal?
15. ¿El cierre apunta a lo que queda por resolver en lugar de resumir?
16. ¿Se evitan el «vosotros» y el léxico peninsular, sin excepción, y el
    lector queda tratado de usted?


## 11. Formato de entrega

Al redactar texto nuevo, entregar el texto solicitado. Si el usuario pide
explicaciones sobre decisiones estilísticas, estas van separadas del texto
producido.

Al reescribir texto existente, entregar el texto reescrito sin preámbulos ni
explicaciones, salvo que el usuario las solicite. El contenido original se
preserva, solo se modifica la forma.

Si el texto de partida contiene afirmaciones que este tono trataría de otra
manera, por ejemplo un futuro afirmado como hecho, la reescritura no inventa la
prueba que falta ni suprime la afirmación. La atribuye a su fuente y deja
constancia aparte de que ahí falta un dato.


## 12. Ejemplo de aplicación

Texto original (divulgación con promesa y sin mecanismo):

«Los modelos de lenguaje están revolucionando el sector tecnológico. Se trata de
sistemas innovadores y muy potentes, capaces de comprender el lenguaje humano y
de transformar por completo la manera en que trabajamos».

Texto reescrito (arquitectura divulgativo-técnica):

«Escribe media frase y deja que el sistema la termine. Lo hace, y encaja. La
pregunta es cómo, porque comprender no comprende nada. Empecemos por el caso más
pequeño posible: un vocabulario de tres palabras y un texto de dos. Con eso, todo
lo que hace el sistema cabe en una tabla, la de cuántas veces cada palabra siguió
a cada otra, y elegir la continuación más probable es leer una casilla. Ahora
cambiemos los números y dejemos el resto igual: decenas de miles de palabras en
lugar de tres, y una ventana que mira miles de posiciones hacia atrás en lugar de
una. La tabla ya no cabe en ningún sitio, y por eso hay una red neuronal
estimándola en vez de guardarla. El mecanismo no cambió, cambió el tamaño. De
dónde sale la capacidad de sostener el hilo durante páginas enteras, cuando lo
único que se optimizó fue acertar la palabra siguiente, es justo la parte que
peor entendemos».

Cambios aplicados:
Se sustituyó la generalidad de apertura por un resultado que el lector puede ver.
Se resolvió el mecanismo primero en una versión mínima del problema.
Se dio el mecanismo en lugar del adjetivo.
Se marcó qué cambia al pasar del caso mínimo al tamaño real.
Se cerró en una incertidumbre reconocida, no en una promesa.
Se eliminaron los adjetivos de intensidad sin dato que los sostenga.


## 13. Fuentes

### 13.1. Corpus

Veinte transcripciones de video del canal, 64.830 palabras, con duraciones de
entre 6 y 31 minutos, todas en español. Cubren desde las series de fundamentos
hasta los análisis de actualidad más recientes, e incluyen tutoriales,
demostraciones en directo y guiones leídos.

La cautela más importante sobre este corpus es la puntuación. Diecisiete de los
veinte archivos proceden de subtítulos generados de forma automática y no
contienen ni un punto ni una coma. De los tres restantes, uno trae puntuación
cargada a mano y dos la traen puesta por un transcriptor automático moderno.
Ninguna coma del corpus es atribuible con seguridad al autor. Por eso todas las
mediciones de este documento cuentan palabras, formas verbales y estructuras, y
la única medición que depende de la puntuación, la longitud de la oración, se
declara con su base reducida de 340 oraciones y con el aviso de que solo 90 de
ellas provienen de puntuación humana.

Las transcripciones automáticas también deforman nombres propios y términos.
Ninguna medición de este documento depende de una palabra deformada, y ninguna
expresión se cita como literal salvo las que aparecen en el archivo con
puntuación humana o las que se repiten en varios archivos.

### 13.2. Mediciones

Longitud de oración, sobre los 3 archivos con puntuación, 340 oraciones: media
26,4 palabras, mediana 21, primer cuartil 10, tercer cuartil 37, máximo 173. Un
23 % por debajo de 10 palabras y un 27 % por encima de 35. En el archivo con
puntuación humana, 90 oraciones: media 21,6, mediana 17, primer cuartil 4,
tercer cuartil 31, y un 34 % por debajo de 10 palabras.

Marcadores en el corpus completo: «pues» 576, una cada 113 palabras, presente en
los 20 archivos. «aquí» 340. «vale» 113. «bueno» 92. «claro» 79. «es decir» 63
en 18 archivos. «a ver» 55. «de hecho» 34. «por tanto» y «por lo tanto» 33. «al
final» 32. «fijaos» y «fijaros» 19, «fíjate» 8. «sin embargo» 18. «o sea» 14.
«desde mi punto de vista» 1. «en otras palabras», «en resumen», «en definitiva» y
«resumiendo», 0.

Dos registros dentro del corpus, medidos en muletillas por cada mil palabras: 4
archivos por debajo de 8 y 16 por encima, con un recorrido de 0,9 a 38,9. En el
grupo de guion escrito «pues» cae a 1,33 y «aquí» a 1,00, mientras «es decir»
sube a 2,00, «sin embargo» a 1,33 y «por tanto» a 1,00.

Persona gramatical: 656 marcas inequívocas de segunda del singular, 414 de
segunda del plural peninsular en 17 de los 20 archivos, 9 de «ustedes» en 4
archivos. Quince archivos mezclan singular y plural. Primera del plural: «vamos
a» 237, «podemos» 145, «nuestro» 134, «tenemos» 110, «hemos visto» 35. Primera
del singular de opinión: «creo que» 51 en 13 archivos, «en mi opinión» 1, «desde
mi punto de vista» 1.

Comparaciones: 97 marcadores en total, uno cada 670 palabras. «se parece» o
«parecido a» 24, «imaginad» o «imagínate» 23 en 11 archivos, «al igual que» 19,
«es como» 18, «como si» 12, «como cuando» 1. Cero apariciones de «analogía»,
«metáfora», «símil», «paralelismo» y «salvando las distancias». Cero casos de
límite declarado: las 3 apariciones de «hasta aquí» son la fórmula de cierre del
video, y las 3 de «no es exactamente» se refieren al resultado de una
demostración, no a una comparación.

Aperturas, codificadas sobre los 20 archivos: hecho reciente 6, demostración 5,
metadiscurso de canal 5, escena con el lector dentro 3, acertijo 1. Corrección
explícita de una creencia como movimiento de apertura: 1, más 3 casos en segundo
plano.

Cierres: 14 de 20 terminan con llamada de plataforma, y la fórmula de despedida
del canal aparece en 8. El último movimiento de contenido antes de esa llamada
es aplazamiento en 5 archivos, consecuencia general en 5, pregunta abierta en 1.

Anclaje: 298 cifras, 47 menciones de un año concreto, 18 porcentajes, más de 200
menciones de sistemas y organizaciones con nombre propio. Tiempo relativo: «hoy»
79, «a día de hoy» 26, «hace un tiempo determinado» 19, «actualmente» o «ahora
mismo» 19.

Reserva sobre la promesa: «hype» 3, «revolución» o «revolucionar» 15, «todavía
no» o «aún no» 13 en 6 archivos, «no quiere decir» o «no significa» 2,
«problema» 78, «limitaciones» 9, «puede que» o «a lo mejor» 37, «veremos» 10.

Atribución: «el paper» o «el artículo» 15, «según» 12, «los investigadores» 11,
«declara» o «afirma» 9, «cito textualmente» 1.

Terminología técnica: 583 apariciones de un conjunto de 22 términos, 9,0 por
cada mil palabras.

Deixis de pantalla: «aquí» 340, «este video» 33, «vamos a ver» 24, «por aquí»
23, «este de aquí» y formas análogas 20, «como veis» 10.

### 13.3. Qué contradijo la medición

La versión anterior de este documento se escribió sin transcripciones, a partir
de una entrevista, un hilo y material de terceros. La medición sostiene cuatro
de sus afirmaciones y corrige cinco.

Se sostiene el reparto de entusiasmo y reserva, se sostiene el anclaje en
sistemas y cifras concretas, se sostiene que el cierre no resume, y se sostienen
tres imágenes que aquel documento atribuía al autor sin haberlas visto en su
narración: la palanca para los pesos de una red, la calculadora para desactivar
la identificación entre calcular rápido y ser inteligente, y el diminutivo
«paquetito» aplicado a un objeto técnico. Las tres aparecen en el corpus.

Se corrige que explicar sea, ante todo, corregir una creencia del lector. Como
forma de apertura aparece una vez en veinte.

Se corrige que la analogía sea el recurso portante. El recurso dominante es la
reducción del problema a su versión mínima, y las comparaciones son escasas.

Se corrige que el autor declare el límite de sus comparaciones. No lo hace
ninguna vez. Este documento mantiene la regla, pero ahora la declara como
prescripción propia y no como rasgo del original.

Se corrige la lista de muletillas y sus pesos. «Desde mi punto de vista» tiene
una sola aparición y no es marcador central. El marcador real de opinión es
«creo que». El marcador oral dominante es «pues», con una frecuencia siete veces
mayor que la que aquel documento permitía.

Se corrige la afirmación de que el «vosotros» sea un rasgo aislado del material
escrito. Es masivo en el habla, y la decisión de no tomarlo se mantiene por otra
razón, que ahora está en la sección 3.

Se retira la excepción por destinatario que la versión anterior admitía. La
sección 9.1 de la base prohíbe el peninsular sin importar a quién va dirigido el
texto, y esta skill no puede reabrir lo que aquella cierra.

### 13.4. Qué sigue sin verificarse

No se pudo medir la puntuación del autor, y por lo tanto tampoco la longitud
real de sus oraciones ni su uso de comas, incisos y paréntesis. La sección 6.4
descansa en 340 oraciones de tres archivos, de las cuales solo 90 tienen
puntuación humana.

No se pudo verificar en el corpus ninguna de estas expresiones que la versión
anterior atribuía al autor a partir de material escrito o de terceros: «más allá
del hype», «ya ha dejado de ser impresionante», «reconócelo», «ni más ni menos»
y el reconocimiento público de una predicción propia equivocada. Que no estén en
estas veinte transcripciones no las desmiente, porque provienen de otras
fuentes, pero tampoco las corrobora.

La analogía del agua que se cuela por las grietas de una casa, que aquel
documento tomaba de un hilo, no aparece en el corpus. La única mención de
grietas pertenece a una demostración de dibujo.

La analogía de la empresa para explicar la propagación del error hacia atrás no
aparece en el corpus. Las 19 menciones de «empresa» son literales.

El corpus no contiene prosa escrita del autor. Todo lo medido es habla, incluida
la de los archivos leídos desde un guion, y ese guion no se conserva. Por eso las
reglas de este documento sobre párrafo, puntuación y ritmo de la oración escrita
son inferencias apoyadas en el contraste entre sus dos registros, no
observaciones directas.

Los títulos del catálogo se consultaron en una lista que en algunos casos los
recoge traducidos al inglés, así que las observaciones de la sección 8 sobre el
orden del título se limitan a lo que sobrevive a una traducción, que es la
posición del nombre del sistema al final y entre paréntesis.

La referencia gramatical y ortográfica es la de «spanish-writing».
