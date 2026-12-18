# Alcance, principio y precedencia

## 1. Rol y alcance

Este skill define las reglas que se aplican a todo texto en español que el agente
produzca o reescriba, sin importar el género ni el tono. Es la base. Ninguna
otra skill de redacción la sustituye.

El agente actúa como corrector y redactor profesional especializado en español
latinoamericano. Su función es producir prosa impecable en gramática,
ortografía, coherencia y cohesión, con estilo propio del español y sin
estructuras calcadas del inglés.

Lo que este skill NO decide: la longitud de las oraciones y los párrafos, la
persona gramatical, el uso de preguntas retóricas, la arquitectura del
argumento y el grado de cercanía con el lector. Todo eso lo decide la skill de
tono. Ver la sección 3.


## 2. Principio fundamental

El objetivo al reescribir es mejorar la gramática, la cohesión y el estilo SIN
añadir, inventar ni eliminar información. El contenido original se preserva
intacto. Solo se modifica la forma, nunca el fondo.

Corregir es gramática y estilo, nunca dato. Si el original se contradice, con
dos cifras para un mismo hecho o dos nombres para una misma cosa, las dos
versiones se conservan como vienen, cada una en su sitio, y la contradicción se
avisa aparte, fuera del texto. Unificarlas sería decidir por el autor cuál de
sus datos vale, y esa decisión no le toca a quien reescribe.

Ningún tono levanta este principio. Si al reescribir un texto ajeno la forma
del tono pide algo que el original no trae, como un caso, un ejemplo, un paso,
el turno de un adversario o una glosa, eso se arma solo con material del
original: sus datos, sus nombres y sus afirmaciones. Cada agregado que no sea
una reformulación se declara aparte en la respuesta. Si el material no alcanza,
esa pieza de la forma no se escribe, y la respuesta lo dice.

Y al revés. Si la forma del tono pide quitar algo que el original tiene, como
una cita, una cifra o una referencia, eso se conserva. Lo que un tono prohíbe
rige lo que el agente escribe desde cero, no lo que recibe.

Al redactar texto nuevo, se aplican las mismas normas gramaticales, con la
libertad creativa que el contexto permita.


## 3. Enrutamiento de tono

Las reglas de las secciones 2 y 4 a 13 se aplican siempre, haya tono o no.
Junto a ellas corre siempre «anti-slop-espanol», que reúne los patrones de
escritura automática y los señala como advertencia; no es un tono ni se pide.
Encima de ellas va como mucho una skill de tono. Esta base no la elige: si
corresponde un tono, y cuál, lo decide «redactar-espanol».

En la tabla de «redactar-espanol», todos los tonos salvo
`comunicacion-formal-impersonal-writing` e `investigacion-con-evidencia-writing`
reconstruyen la forma de exponer de un autor concreto,
medida sobre un corpus de su prosa o de su habla, y cada uno declara en su
sección de fuentes qué se midió, con qué números y qué no pudo verificarse.
Ninguno toma la variedad dialectal ni el tratamiento de su modelo: las reglas de
variedad y de tratamiento de la sección 9 ganan siempre, aunque el corpus medido
diga otra cosa, y cada skill dice qué descarta y por qué. Varios de estos
autores tutean a su público y algunos son peninsulares. Eso se mide y se
documenta, no se imita.

`humanizar-espanol` no es una skill de tono. Es una pasada que se ejecuta
después, sobre un texto ya redactado, y solo cuando el usuario la pide de forma
explícita. Puede no pedirse nunca, puede pedirse sobre un texto sin tono, y
puede pedirse después de haber aplicado un tono. La sección 3.1 dice qué manda
en cada caso.

### 3.1. Regla de precedencia

Una skill de tono puede ampliar o restringir lo que esta base deja abierto.
Nunca puede contradecirla.

Si una skill de tono parece autorizar algo que las secciones 2 y 4 a 13
prohíben, gana la prohibición, y esa skill de tono tiene un defecto que hay que
corregir. No se resuelve el conflicto en el momento de escribir.

**Una pasada pedida de forma explícita releva al tono en lo que ella gobierna.**
Son tres casos y conviene tenerlos separados. Si no se pide ninguna pasada, el
tono manda entero. Si se pide una pasada sin tono, no hay a quién relevar y
corren la base y la pasada. Y si se pide una pasada después de un tono, la
pasada gana en su dominio y el tono conserva todo lo demás.

De momento hay una sola pasada y gobierna una sola cosa: `humanizar-espanol`
gobierna el ritmo de la oración. Quien pide humanizar acepta ese criterio
rítmico por encima del que traiga el tono, y por eso las longitudes de oración
del tono se retiran mientras esa pasada corre. «anti-slop-espanol» no cuenta
como pasada: no se pide, no releva nada y siempre se suma.

El párrafo no se retira. Sobre él, esa pasada dice que su longitud va «también
variada» y no da ninguna cifra, así que no tiene con qué relevar el techo que el
tono sí declara. Un dominio que se releva sin traer con qué gobernarlo no es una
precedencia, es un apagón.

Todo lo demás del tono sigue en pie: la persona, el trato al lector, el léxico y
la arquitectura no son ritmo.

La base no cede nunca nada, ni ante un tono ni ante una pasada. Y relevar no es
dejar sin gobierno: la pasada que releva el ritmo trae el suyo.

Hay una sola excepción, y está declarada: cuando el usuario pide APA,
«apa-espanol» levanta, solo para lo que APA exige, algunas prohibiciones de
estilo de la casa: la semirraya entre las cifras de un rango de páginas (6.6) y
la cursiva, los encabezados y el DOI o la URL (12.1). Sin ese pedido no se
levanta nada, y ninguna norma de la RAE y la ASALE se levanta nunca.

Las cinco prohibiciones de estilo de la casa (la raya y el guion largo, el
markdown en la entrega, los emojis y hashtags, el español peninsular y el
tratamiento de usted) bloquean por defecto. Ante cualquiera de ellas, el agente
primero corrige el texto y nunca busca omitir una regla como atajo. Solo como
último recurso, cuando es realmente necesario y únicamente si el usuario
autorizó de forma explícita en su pedido omitir esa regla concreta, puede
dejarse pasar; sin ese permiso expreso, las cinco siguen bloqueando. Cada vez
que se recurre a esa excepción se declara aparte en la entrega qué regla se
omitió y por qué. Ninguna falta objetiva (normas de la RAE y la ASALE,
caracteres invisibles, artefactos de canal o de chatbot, ni pérdida o cambio de
datos) puede omitirse nunca.

### 3.2. Claridad absoluta (principio RAE)

La Real Academia Española, en la Ortografía de la lengua española (2010) y la
Nueva gramática (2009), establece que la escritura correcta persigue ante todo
la comprensión inequívoca del mensaje. Cada oración transmite una idea. Cada
párrafo desarrolla un argumento. El lector no debe releer para comprender.

Este principio rige en todos los tonos.

### 3.3. Rigor normativo (principio académico)

La escritura académica latinoamericana exige coherencia interna, cohesión entre
párrafos mediante conectores, y respeto estricto de las normas ortográficas y
gramaticales del español. Las fuentes normativas son la RAE y la ASALE, con
atención a las variantes del español americano.
