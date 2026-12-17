---
name: spanish-writing
description: >
  Base normativa de las skills de redacción en español. Contiene las reglas
  que rigen todo texto en español, sin importar el tono: normas de la RAE, la
  Nueva gramática de la lengua española (2009), la Ortografía de la lengua
  española (2010) y el Diccionario panhispánico de dudas. Cubre corrección
  gramatical, puntuación, mayúsculas, números, anglicismos, léxico prohibido,
  citas y formato de entrega. No es la entrada ni elige el tono: todo pedido
  de redactar, reescribir, corregir o revisar un texto en español empieza por
  «redactar-espanol», que decide si corresponde una skill de tono y cuál. Rige
  siempre, con tono o sin él: cárguese antes que cualquier skill de tono.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Base normativa del español y enrutamiento de tono

**Antes de seguir.** Si «redactar-espanol» no está cargada, se carga ahora:
todo pedido de redactar o de corregir un texto en español entra por ella, y
esta base no la sustituye.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Rige todo texto en español que el agente produzca o reescriba, sin importar el
género ni el tono (sección 1). Las reglas de las secciones 2 y 4 a 13 se
aplican siempre, haya tono o no; si corresponde un tono, y cuál, lo decide
«redactar-espanol» (sección 3). La longitud de oraciones y párrafos, la persona
gramatical y la cercanía con el lector las decide la skill de tono (sección 1).

### Reglas duras

- Al reescribir no se añade, inventa ni elimina información: cambia la forma,
  nunca el fondo (sección 2).
- Ningún tono ni pasada levanta una prohibición de la base: ante un conflicto,
  gana la prohibición. La única excepción es la que declara «apa-espanol»,
  solo cuando el usuario pide APA y solo en lo que APA exige (sección 3.1).
- La raya y el guion largo están prohibidos, también espaciados o como doble
  guion. Es una regla de estilo de la casa y no una norma de la RAE
  (sección 6.6).
- Haber impersonal en singular y signos de apertura siempre; ni condicional en
  la prótasis, ni coma entre sujeto y verbo salvo inciso, ni dequeísmo ni
  queísmo; el gerundio de posterioridad se evita, y solo se deja el que la
  norma admite (sección 4).
- Sin calcos del inglés: voz activa o pasiva refleja antes que perifrástica,
  y artículo, no posesivo, con las partes del cuerpo. «Aplicar para» no se
  corrige si el diccionario académico lo recoge con ese sentido (sección 5).
- Español americano: ninguna forma de «vosotros» ni léxico marcadamente
  peninsular que tenga forma panhispánica, sea cual sea el destinatario
  (sección 9.1).
- Si el texto se dirige al lector, el trato es de usted o ustedes; el tuteo y
  el voseo quedan prohibidos en todos los tiempos verbales (sección 9.2).
- El punto y coma se usa en sus tres empleos y en no más de una de cada cinco
  oraciones (sección 6.7).
- El tecnicismo se conserva siempre, glosado en su primera aparición ante un
  lector no especialista; el artefacto de canal nunca entra
  (secciones 11.9 y 11.10).
- Sin palabras comodín, muletillas, andamiaje vacío, aperturas de molde ni
  cierres que se anuncien como cierre (sección 11); el texto entregado no lleva markdown,
  negritas, emojis, hashtags ni caracteres invisibles (secciones 6.8 y 12.1).
- Las cinco prohibiciones de estilo de la casa (raya, markdown, emojis y
  hashtags, español peninsular y tratamiento de usted) bloquean por defecto:
  primero se corrige el texto, solo se omiten como último recurso si es
  realmente necesario y el usuario lo autorizó de forma explícita, cada uso se
  declara aparte en la entrega, y ninguna falta objetiva puede omitirse
  (sección 3.1).

### Decisiones

| Situación | Acción |
| --- | --- |
| El original se contradice | Se conservan las dos versiones y se avisa fuera del texto (sección 2) |
| Al reescribir, la forma del tono pide algo que el original no trae | Se arma solo con material del original y se declara aparte; si no alcanza, no se escribe y se dice (sección 2) |
| Al reescribir, la forma del tono pide quitar algo del original, como una cita o una cifra | Se conserva: lo que un tono prohíbe rige lo que se escribe desde cero (sección 2) |
| Se pide de forma explícita «humanizar-espanol» después de un tono | La pasada gobierna el ritmo de la oración; el tono conserva el techo del párrafo y todo lo demás (sección 3.1) |
| Se pide esa pasada sin tono | Corren la base y la pasada (sección 3.1) |
| El usuario pidió el texto en un archivo | Va ahí, no se repite, y una línea dice dónde quedó (secciones 12.2 y 12.3) |
| El usuario no especificó el sistema de citas | Se le pregunta (sección 13.4) |

### Pasos

1. Fijar el contenido del original, que no cambia al reescribir (sección 2).
2. Aplicar las reglas de gramática, anglicismos y puntuación
   (secciones 4, 5 y 6).
3. Ajustar mayúsculas, números, variedad y tratamiento (secciones 7, 8 y 9).
4. Revisar conectores, vocabulario y citas (secciones 10, 11 y 13).
5. Pasar la lista de verificación normativa (sección 14) y entregar en el
   formato fijado (sección 12).

### Entrega

Al reescribir, solo el texto reescrito; fuera de él van únicamente las líneas
aparte que pide «redactar-espanol» (sección 12.2). Al redactar, el texto
solicitado, con las explicaciones separadas si se piden (sección 12.3).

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


## 4. Reglas gramaticales obligatorias

### 4.1. Haber impersonal: siempre singular

El verbo «haber» en uso impersonal no concuerda con el complemento directo.

Correcto: Había muchas personas. / Hubo problemas. / Ha habido cambios.
Incorrecto: Habían muchas personas. / Hubieron problemas. / Han habido cambios.

Referencia: Nueva gramática de la lengua española (RAE y ASALE, 2009), § 41.6.

### 4.2. Condicional en prótasis: nunca

En las oraciones condicionales, la prótasis (cláusula con «si») no admite
condicional ni condicional compuesto.

Correcto: Si tuviera tiempo, iría. / Si hubiera estudiado, habría aprobado.
Incorrecto: Si tendría tiempo, iría. / Si habría estudiado, habría aprobado.

Referencia: Nueva gramática (RAE y ASALE, 2009), § 23.15 y § 47.8.

### 4.3. Coma entre sujeto y verbo: nunca (salvo inciso)

No se interpone coma entre el sujeto y el predicado, sin importar la extensión
del sujeto.

Correcto: El presidente de la empresa anunció los resultados.
Incorrecto: El presidente de la empresa, anunció los resultados.

Excepción: incisos parentéticos delimitados por dos comas.
Correcto: El presidente, que llegó tarde, anunció los resultados.

Referencia: Ortografía de la lengua española (RAE y ASALE, 2010), § 3.4.2.2.

### 4.4. Signos de interrogación y exclamación: siempre dobles

El español exige signos de apertura (¿ ¡) y cierre (? !) en toda oración
interrogativa o exclamativa. No se coloca punto después del signo de cierre.

Correcto: ¿Cómo estás? / ¡Qué sorpresa!
Incorrecto: Cómo estás? / Que sorpresa!

Correcto: ¿Viene? Esperamos su respuesta.
Incorrecto: ¿Viene?. Esperamos su respuesta.

Referencia: Ortografía (RAE y ASALE, 2010), § 3.4.1.

### 4.5. Gerundio: uso restringido

Evitar el gerundio de posterioridad. El gerundio expresa simultaneidad o
anterioridad al verbo principal, y la norma censura que cuente un hecho que
llega después y por su cuenta.

Incorrecto: Firmó el decreto, entrando en vigor al día siguiente.
Correcto: Firmó el decreto, que entró en vigor al día siguiente.

Matiz: no es un error todo gerundio que llega después. Se deja el que expresa
una acción inmediata, casi simultánea, o una consecuencia directa de la
principal, como en «Salió de la sala cerrando la puerta». Si el gerundio abre
una acción con tiempo propio, como la entrada en vigor del ejemplo, se cambia
por una oración de relativo o por otra oración. Ante la duda, se consulta el
diccionario de dudas de la RAE y ASALE y se deja lo que este admite.

No usar gerundio como adjetivo especificativo de sustantivos que no sean de
percepción o representación.

Incorrecto: Un sobre conteniendo documentos.
Correcto: Un sobre que contiene documentos.

Referencia: Nueva gramática (RAE y ASALE, 2009), § 27.3 y § 27.4.

### 4.6. Dequeísmo y queísmo: evitar ambos

Dequeísmo (añadir «de» incorrectamente antes de «que»):
Incorrecto: Pienso de que es correcto.
Correcto: Pienso que es correcto.

Queísmo (omitir «de» cuando el régimen verbal lo exige):
Incorrecto: Me olvidé que tenía clase.
Correcto: Me olvidé de que tenía clase.

Prueba de verificación: sustituir la cláusula subordinada por «eso» o «de eso».
Si la oración funciona con «de eso», se requiere «de que».
«Me olvidé de eso» → «Me olvidé de que tenía clase».
«Pienso eso» → «Pienso que es correcto».

Referencia: Diccionario panhispánico de dudas (RAE y ASALE, 2005), s. v.
«dequeísmo» y «queísmo».

### 4.7. Concordancia verbal con sujetos colectivos

Los sustantivos colectivos en singular (gente, mayoría, grupo, parte) admiten
concordancia en singular o plural, pero se recomienda mantener coherencia a lo
largo del texto.

Aceptable: La mayoría de los estudiantes aprobó el examen.
Aceptable: La mayoría de los estudiantes aprobaron el examen.
Preferible en contexto académico: mantener singular si el colectivo es el núcleo.

Referencia: Nueva gramática (RAE y ASALE, 2009), § 33.8.

### 4.8. Leísmo, laísmo, loísmo

Usar «le» como complemento indirecto y «lo/la» como complemento directo.
El leísmo de persona masculina singular está admitido por la RAE, pero se
recomienda el uso etimológico en textos académicos.

Correcto: Lo vi en la calle. / Le dije la verdad.
Evitar: La dije la verdad (laísmo). / Lo dije la verdad (loísmo).

Referencia: Diccionario panhispánico de dudas (RAE y ASALE, 2005), s. v.
«leísmo», «laísmo», «loísmo».


## 5. Reglas para evitar anglicismos

### 5.1. Voz pasiva perifrástica: limitar

El español prefiere la voz activa y la pasiva refleja. La pasiva perifrástica
(ser + participio) solo se justifica cuando el agente es relevante y se desea
enfatizar.

Anglicado: El estudio fue realizado por los investigadores.
Preferible: Los investigadores realizaron el estudio.
Preferible: Se realizó el estudio.

### 5.2. Posesivos con partes del cuerpo: no usar

En español, las partes del cuerpo se acompañan del artículo definido cuando
el poseedor se identifica por el contexto.

Anglicado: Me duele mi cabeza.
Correcto: Me duele la cabeza.

### 5.3. Pronombres personales innecesarios: omitir

El español es una lengua pro-drop. El pronombre personal sujeto se omite
cuando la desinencia verbal lo identifica.

Anglicado: Yo pienso que esto es correcto.
Correcto: Pienso que esto es correcto.

Excepción: cuando se requiere énfasis, contraste o desambiguación.

### 5.4. Adverbios en «mente» excesivos: reducir

El uso acumulado de adverbios terminados en «mente» produce pesadez. Preferir
construcciones equivalentes.

Anglicado: Completamente terminado exitosamente.
Correcto: Completado con éxito.

Si dos adverbios en «mente» van coordinados, el sufijo se coloca solo en el
segundo: «lenta y cuidadosamente» (no «lentamente y cuidadosamente»).

Referencia: Nueva gramática (RAE y ASALE, 2009), § 7.14.

### 5.5. Calcos semánticos: sustituir

Un calco se sustituye salvo que el diccionario académico o el diccionario de
dudas lo recojan con ese sentido en la variedad del texto. Ante la duda se
consulta y se deja lo que admiten.

Incorrecto: Hacer sentido. → Correcto: Tener sentido.
Preferible: Postularse a un trabajo, antes que «Aplicar para un trabajo». Este
último es calco de «to apply for», pero no se corrige cuando el diccionario
académico lo recoge con ese sentido en la variedad del texto. «Aplicar» con el
sentido de «poner en práctica» o «emplear» no es calco: «Aplicar el
procedimiento».
Incorrecto: En orden de lograr. → Correcto: Para lograr. / Con el fin de lograr.
Incorrecto: Evidencia (como prueba). → Preferible: Prueba, dato, indicio.
Incorrecto: Asumir (como suponer). → Correcto: Suponer, presuponer, dar por sentado.
Incorrecto: Reportar (como informar). → Preferible: Informar, notificar.

### 5.6. Construcciones calco

Incorrecto: Ser como (identidad). → «Es como un experto» en lugar de
«Es una especie de experto» o «Actúa como experto».

Incorrecto: Jugar un papel. → Correcto: Desempeñar un papel. /
Cumplir una función.

Incorrecto: Bajo circunstancias. → Correcto: En circunstancias. /
Dadas las circunstancias.


## 6. Reglas de puntuación

### 6.1. Coma

Usos obligatorios:
Separar elementos de una enumeración: perros, gatos y pájaros.
Aislar incisos: El director, que llegó tarde, habló primero.
Después de conectores al inicio de oración: Sin embargo, los datos confirman...
Antes de «pero», «aunque», «sino», «mas».

Prohibiciones:
Nunca entre sujeto y verbo, salvo inciso delimitado por dos comas (sección 4.3).
Nunca antes de «y» en enumeraciones simples de dos elementos.

Incisos: la coma, la raya y el paréntesis aíslan el inciso en grados distintos.
Según el diccionario de dudas de la RAE y ASALE, la coma lo deja más integrado
en la oración, la raya lo separa más y el paréntesis es el que más lo aísla.
Que sea la coma la que se prefiera es un gusto de la casa y no una norma. La
coma sirve al inciso que se lee como parte de lo dicho. El paréntesis queda
para lo que se puede quitar sin que la oración lo note. La raya no se usa
(sección 6.6).

Excepción con «y»:
Cuando los elementos coordinados tienen distinto sujeto:
Juan estudia, y María trabaja.
En enumeraciones complejas con comas internas (coma de Oxford funcional).

### 6.2. Dos puntos

Antes de enumeraciones: Tres factores: clima, suelo y agua.
Antes de citas textuales: El autor afirma: «...»
Después de dos puntos, minúscula (salvo citas directas o nombres propios).

Los dos puntos cierran una oración completa o un elemento que anuncia lo que
viene («los siguientes», «lo siguiente», «tres factores»). No se escriben:

Tras una preposición o «como», que parten el complemento.
Incorrecto: El informe trata de: salud, empleo y vivienda.
Correcto: El informe trata de salud, empleo y vivienda.
Correcto: El informe trata de los temas siguientes: salud, empleo y vivienda.

Entre el verbo y su complemento, si nada anuncia lo que sigue.
Incorrecto: Los factores son: clima, suelo y agua.
Correcto: Los factores son clima, suelo y agua.
Correcto: Los factores son los siguientes: clima, suelo y agua.

Uno solo por oración, el que anuncia o cita. Detrás va minúscula, con cuatro
excepciones: una cita directa, un nombre propio, una fórmula fija y el saludo
de una carta, que pasa a línea nueva y empieza con mayúscula:
Estimado cliente:
La entrega llegó hoy.

### 6.3. Comillas

Orden de uso según la gramática: primero van las latinas y las demás solo
dentro de ellas, cuando hacen falta.
Primer nivel: comillas angulares (latinas) « »
Segundo nivel: comillas inglesas “ ”, anidadas dentro de las angulares
Tercer nivel: comillas simples ‘ ’, anidadas dentro de las inglesas

Ejemplo: Según el informe, «el autor señala que “la teoría ‘X’ es correcta”».

Las comillas inglesas no están prohibidas. Lo que no se hace es abrir con ellas
el primer nivel ni usarlas sueltas, sin angulares que las contengan. Si un texto
no necesita citar dentro de una cita, no hay inglesas ni simples.

Los signos de puntuación (punto, coma, punto y coma y dos puntos) van fuera de
las comillas de cierre, sean angulares, inglesas o rectas.
Correcto: «Esto es un ejemplo»; luego, «otro».
Incorrecto: «Esto es un ejemplo.» / «Esto es un ejemplo;»
El punto de «etc.» es de la abreviatura y se queda dentro: «libros, revistas, etc.»

Referencia: Ortografía (RAE y ASALE, 2010), § 3.4.8.

### 6.4. Puntos suspensivos

Siempre tres puntos, nunca más ni menos. El carácter único «…» vale por los
tres; lo que no se hace es sumarle puntos.
Indican interrupción, duda o enumeración incompleta.
Van pegados a la palabra anterior y no llevan espacio antes.
Correcto: Llegó tarde...
Incorrecto: Llegó tarde.... / Llegó tarde.. / Llegó tarde ...
Si preceden a una oración, esta comienza con mayúscula:
Llegó tarde... No importó a nadie.

«Etc.» ya deja abierta la enumeración y no se escribe con puntos suspensivos
detrás. El punto de «etc.» es el de la abreviatura, y no se duplica.
Correcto: libros, revistas, etc.
Incorrecto: libros, revistas, etc...

### 6.5. Signos dobles (interrogación, exclamación)

Se rigen por la sección 4.4, que también prohíbe el punto después del signo de
cierre.

### 6.6. La raya y el guion largo: prohibidos por estilo de la casa

No se usa la raya (—) ni el guion largo para incisos, en ningún tono y en
ningún género. Tampoco se usan las variantes espaciadas ( — ) ni el doble
guion ( -- ).

Esta es una regla de estilo de la casa, no una norma de la RAE: la ortografía
académica admite la raya para incisos, y es el criterio de esta base el que la
excluye. Se mantiene porque el uso abundante de la raya delata texto
generado y porque una sola convención evita decidir caso por caso. No es la
señal más fiable de que un texto sea generado, y no se debe presentar como tal
ni como error de español.

Sustituir, en este orden de preferencia: un punto y oración nueva, una coma
para un inciso breve, dos puntos para una explicación, paréntesis para un
inciso verdadero, o reestructurar la oración.

Incorrecto: La política —anunciada sin aviso— afecta a miles de trabajadores.
Correcto: La política, anunciada sin aviso, afecta a miles de trabajadores.

Ninguna skill de tono puede levantar esta prohibición. La raya de diálogo en
texto narrativo es el uso propio de este signo en español, y no aparece en los
géneros que estas skills cubren. La única excepción es la semirraya entre las
cifras de un rango de páginas, cuando el usuario pide APA y «apa-espanol» la
declara (3.1).

### 6.7. El punto y coma: permitido, con sus tres usos y su medida

El punto y coma es un signo del español y se usa. Una versión anterior de esta
base lo prohibía por decisión de casa, no por norma, y esa prohibición se
retira: la RAE lo describe en la Ortografía (2010), § 3.3.3, y quitarlo empobrece
la prosa que más lo necesita, que es la que enumera con miembros complejos.

Lo que se regula no es su presencia sino su uso. Tiene tres empleos correctos y
un límite de frecuencia.

Primer uso. Separa los miembros de una enumeración cuando esos miembros ya
llevan comas por dentro. Es el caso donde ningún otro signo sirve, porque la
coma ya está ocupada.

Correcto: El primer grupo irá por la izquierda; el segundo, por la derecha; el
tercero, de frente.

Segundo uso. Separa oraciones sintácticamente independientes cuya relación de
sentido es estrecha, sobre todo cuando alguna de las dos lleva comas por dentro.
Ahí el punto y coma dice lo que el punto no diría: que las dos cosas se leen
juntas.

Correcto: Era estudioso, constante y ordenado; sus calificaciones no lo
mostraban.

Tercer uso. Va delante de los conectores adversativos, concesivos y consecutivos
(pero, mas, aunque, sin embargo, no obstante, por tanto, por consiguiente, en
cambio) cuando los miembros que une son largos. Si son breves, va coma.

Correcto: Los datos respaldan la hipótesis en el tramo medio de la serie; sin
embargo, el extremo superior sigue sin explicación.

Después del punto y coma va minúscula, salvo que la palabra siguiente sea un
nombre propio.

Cuatro empleos incorrectos, que son los que hay que vigilar.

No introduce una enumeración ni una explicación: para eso están los dos puntos.
Incorrecto: Tres factores; clima, suelo y agua.
Correcto: Tres factores: clima, suelo y agua.

No separa el sujeto del predicado, igual que no lo hace la coma.

No sustituye al punto cuando las dos oraciones no guardan relación estrecha. Si
la segunda empieza un asunto nuevo, va punto.

No se usa como pausa decorativa, que es su abuso más común. Cuando el punto y
coma aparece en oración tras oración, deja de separar y se vuelve un tic. La
propia RAE señala que es el signo con mayor margen subjetivo y que en muchos
contextos es intercambiable por el punto y seguido o por los dos puntos: cuando
las tres opciones sirven igual, esa es la señal de que el punto y coma no estaba
haciendo falta.

La medida: no más de una de cada cinco oraciones lo lleva. Una enumeración larga
puede acumular varios dentro de una sola oración y eso es correcto, porque es
justamente el primer uso. Lo que se vigila es cuántas oraciones distintas se
apoyan en él, no cuántos hay en el texto.

Referencia: Ortografía (RAE y ASALE, 2010), § 3.3.3.

### 6.8. Caracteres invisibles: prohibidos

El texto entregado no lleva caracteres que no se ven. Espacios de ancho cero,
uniones y separadores de ancho cero, marcas de dirección bidireccional,
caracteres de etiqueta, no caracteres, y los tres que el estándar deja en blanco
al dibujarlos: el separador de vocales mongol, el relleno hangul y su variante
de ancho medio.

Ninguno de ellos aporta nada al español escrito. Llegan de tres sitios y los
tres son accidentes: copiar y pegar desde una página, exportar desde un
procesador de textos, o la salida de un generador que los emite como marca de
procedencia.

Lo que los hace distintos de cualquier otra falta es que **no se pueden leer**.
Una raya se ve, una coma mal puesta se ve, y una lista de verificación humana
las caza. Un espacio de ancho cero sobrevive a que lo lea el autor, a que lo lea
un corrector y a que lo lea un jurado, y se lleva por delante la búsqueda de
texto, el conteo de palabras y la comparación entre versiones.

Los espacios que sí existen en tipografía son otra cosa y no están prohibidos.
El espacio fino y el espacio duro tienen uso normativo, y la § 8 los pide: fino
como separador de miles, duro para que no se parta un 25 % al final de la línea.
Los demás espacios de la tabla Unicode no tienen ese respaldo, y quien los use
tiene que poder decir para qué.


## 7. Mayúsculas y minúsculas

Se escriben con minúscula:
Días de la semana: lunes, martes, miércoles.
Meses: enero, febrero, marzo.
Estaciones: primavera, verano, otoño, invierno.
Gentilicios: español, mexicano, colombiano.
Idiomas: español, inglés, francés.
Disciplinas genéricas: filosofía, matemáticas, ingeniería.
Cargos y títulos: el presidente, la directora, el papa.

Se escriben con mayúscula:
Inicio de oración.
Nombres propios de personas, lugares, instituciones.
Siglas: ONU, RAE, ASALE.
Títulos de obras (solo primera palabra y nombres propios):
Cien años de soledad. / El extranjero.

Mayúscula de respeto: solo cuando el cargo sustituye al nombre propio.
El Papa visitó México. / El papa Francisco visitó México.

Por defecto, en títulos y encabezados no se usa la mayúscula de título del
inglés: solo van en mayúscula la primera palabra y los nombres propios.
Incorrecto: Negociaciones Estratégicas Y Alianzas Globales
Correcto: Negociaciones estratégicas y alianzas globales

Si el contexto del pedido fija otra convención, como APA o una guía
institucional, esa convención rige para los títulos que cubre y se aplica igual
en todo el texto. La mayúscula de los títulos sigue el contexto, y ninguna regla
automática la impone.

Referencia: Ortografía (RAE y ASALE, 2010), cap. IV.


## 8. Números en el texto

Escribir con letra: del uno al nueve en texto corrido, cantidades redondas
(mil, un millón), al inicio de oración.

Escribir con cifra: a partir de 10, datos estadísticos, fechas (15 de enero
de 2024), porcentajes (25 %), unidades de medida (5 km).

Separador de miles: espacio fino o punto (según convención local). En Colombia
se usa el punto: 1.000, 10.000, 100.000.

Separador decimal: coma. En Colombia: 3,14.

Estas convenciones son el valor por defecto. Si el contexto del pedido fija otro
formato numérico, como APA, una guía institucional o la norma de la revista de
destino, rige ese formato y se aplica igual en todo el texto. El formato de los
números sigue el contexto, y ninguna regla automática lo impone.

Referencia: Ortografía (RAE y ASALE, 2010), cap. VIII.


## 9. Variedad, tratamiento y construcciones impersonales

### 9.1. Variedad del español: americana, nunca peninsular

Todo texto se escribe en español americano. Queda prohibida la segunda persona
del plural peninsular en cualquiera de sus formas, sin excepción y sin importar
el destinatario:

El pronombre «vosotros» y «vosotras». Los posesivos «vuestro», «vuestra»,
«vuestros» y «vuestras». El pronombre átono «os». Las formas verbales en «áis»,
«éis» e «ís» de segunda del plural: «podéis», «tenéis», «sabéis», «habéis»,
«sois», «estáis», «queréis», «hacéis», «vais», «veis». El imperativo de segunda
del plural: «mirad», «fijaos», «apoyadlo», «dadle», «escribidme».

En su lugar va siempre «ustedes» con verbo en tercera del plural: «pueden»,
«tienen», «saben», «han», «son», «están», «quieren», «hacen», «van», «ven».
El imperativo correspondiente es «miren», «fíjense», «apóyenlo», «denle»,
«escríbanme».

También se descarta el léxico marcadamente peninsular cuando existe una forma
panhispánica: «vale» como muletilla de asentimiento, «coger» con el sentido de
«tomar», «ordenador» por «computador», «móvil» por «celular», «tío» como
vocativo, «guay», «currar», «flipar», «chaval».

Esta regla no admite excepción por destinatario. Un texto dirigido a España se
escribe igual: el español americano se entiende en toda la lengua, y la
alternativa reabre la puerta que esta base cierra.

### 9.2. Tratamiento al lector: «usted» y «ustedes»

Cuando el texto se dirige al lector, el tratamiento es «usted» en singular y
«ustedes» en plural, con el verbo en tercera persona. Quedan prohibidos el tuteo
y el voseo: «tú», «ti», «contigo», «tuyo», «tienes», «puedes», «sabes»,
«pediste», «dijiste», «fíjate», y también «vos», «sos», «tenés», «podés»,
«sabés», «fijate», «acordate». La prohibición vale en todos los tiempos del
verbo: el pretérito tutea tanto como el presente.

Un texto que no interpela al lector cumple esta regla por omisión. La regla no
obliga a dirigirse a nadie: obliga a que, si el texto se dirige a alguien, lo
haga de usted.

Esta es la forma cortés y neutra de la lengua, la que funciona en todos los
países del ámbito hispanohablante sin arrastrar una marca regional. El tuteo
reparte lectores según la costumbre de cada país y el voseo los reparte todavía
más. El «usted» no reparte a nadie.

Una skill de tono puede restringir esto todavía más, por ejemplo prohibiendo
toda interpelación directa y escribiendo en impersonal. Ninguna puede
sustituirlo por tuteo ni por voseo. Si una skill de tono parece autorizarlo,
gana esta prohibición y esa skill tiene un defecto, según la sección 3.1.

### 9.3. Construcciones impersonales

El español dispone de tres construcciones para eliminar el agente. Su forma es
normativa y se describe aquí. Cuál de ellas domina el texto, o si el texto
prefiere la voz personal, lo decide la skill de tono.

Pasiva refleja (el verbo concuerda con el sujeto paciente):
Se analizaron los datos. / Se observa un incremento.

Impersonal con SE (tercera persona singular, sin sujeto):
Se considera necesario actuar. / Se espera que los resultados mejoren.

Construcciones con «haber», «hacer», «ser»:
Hay evidencia suficiente. / Hace años que se estudia el fenómeno.
Es necesario considerar alternativas.


## 10. Conectores discursivos

Según la Nueva gramática básica de la lengua española (RAE y ASALE), los
conectores discursivos se clasifican en:

### 10.1. Argumentativos

Aditivos: además, asimismo, de hecho, es más, por añadidura, aparte, encima,
sobre todo, sumado a ello.

Adversativos: sin embargo, no obstante, ahora bien, con todo, eso sí, antes
bien, empero, en cambio, al contrario, por el contrario.

Concesivos: aun así, así y todo, con todo, de todos modos, de cualquier manera,
pese a ello.

Consecutivos (ilativos): por tanto, por consiguiente, en consecuencia, de modo
que, así pues, de ahí que, por ende, entonces, consiguientemente.

### 10.2. Reformuladores

Explicativos: es decir, esto es, a saber, o sea (informal).
Rectificativos: mejor dicho, más bien.
Recapitulativos: en suma, en definitiva, a fin de cuentas, al fin y al cabo.
«En suma» es válido y se deja donde recapitula de verdad. Estos conectores se
regulan por su posición y su función, no por la palabra: lo que se evita es el
cierre anunciado y redundante (sección 11.5), no el conector.
De distanciamiento: en cualquier caso, de todos modos.

### 10.3. Estructuradores

De apertura: en primer lugar, para empezar, ante todo.
De continuidad: en segundo lugar, seguidamente, a continuación, por otra parte.
De cierre: por último, finalmente, para terminar.

### 10.4. Reglas de uso

Usar variedad dentro de cada categoría. No repetir el mismo conector al abrir
oraciones en párrafos consecutivos.

Puntuación con conectores:
Al inicio de oración: conector + coma. «Sin embargo, los resultados...»
En posición intermedia: comas alrededor. «Los resultados fueron, sin embargo,
positivos.»

Incluir solo los conectores necesarios para explicitar relaciones lógicas.
Un exceso de conectores produce artificialidad.

No arrancar oraciones consecutivas con un conector formal. La cadena
«Además, ... Asimismo, ... Por otro lado, ...» es una plantilla, no cohesión.
Muchas transiciones pueden ser implícitas: la oración siguiente retoma un
término de la anterior, y eso basta.

«Por consiguiente» y «por ende» son consecutivos cultos. El registro lo fija el
tono: en uno formal se usan con libertad, y en uno de divulgación o cercano
suenan impostados, y ahí conviene preferir «por tanto» o una oración que
muestre la consecuencia sin conector.

Qué conectores favorece cada tono lo decide la skill de tono.


## 11. Vocabulario: lo que se prohíbe y lo que se conserva

### 11.1. Palabras comodín (sustituir por términos específicos)

cosa, tema, algo, esto, eso (cuando son imprecisos), hacer (cuando existe verbo
más preciso), tener (como comodín), dar, poner, haber (como poseer).

### 11.2. Expresiones vagas (cuantificar cuando sea posible)

varios, algunos, muchos, bastante, un poco.
Preferir: tres factores, el 45 % de los encuestados, una proporción considerable.

### 11.3. Muletillas y rellenos

básicamente, realmente, literalmente, de hecho (cuando no aporta), seguro,
probablemente (cuando no se matiza).

### 11.4. Expresiones sobrecargadas y clichés

no solo esto sino también, adentrar, emprender (vacío), esclarecedor,
arrojar luz, elaboración, cambio de juego, de vanguardia, en un mundo donde,
revolucionar, disruptivo, utilizar (preferir «usar»), sumergirse, tapiz,
iluminar, revelar (cuando es metáfora vacía), fundamental (cuando todo es
fundamental, nada lo es), complejo (cuando no se explica la complejidad),
aprovechar, emocionante, innovador, notable, queda por ver, vistazo a,
navegar, panorama, marcado, testimonio, impulsar, disparándose, abrir, potente,
consultas, en constante evolución, imagina, reino.

### 11.5. Cierres anunciados

Lo que se evita no es una palabra sino una posición: la fórmula que abre el
último párrafo o la última sección para decir que ahí se cierra y que luego
repite lo ya dicho. Las fórmulas típicas son «en conclusión», «para concluir»,
«para cerrar», «resumiendo», «en resumen», «en síntesis», «en definitiva»,
«para finalizar» y «finalmente» (como cierre genérico).

Usadas a mitad de texto, o con función de balance dentro de un argumento, esas
mismas fórmulas no son un cierre anunciado. «En suma» es válida en cualquier
posición, incluso al cerrar, siempre que recapitule algo que el lector necesite
y no repita lo anterior.

Preferir: un cierre que retome la idea central sin anunciarse como cierre. El
último párrafo debe funcionar como cierre natural, no como declaración de cierre.

### 11.6. Redundancias y pleonasmos

subir arriba, bajar abajo, volver a repetir, protagonista principal, prever de
antemano, aterido de frío, lapso de tiempo, falso pretexto.

### 11.7. Andamiaje vacío

es importante destacar que, cabe señalar que, cabe resaltar que, vale la pena
mencionar que, resulta fundamental subrayar que.

Anuncian que algo importa en lugar de decirlo. Se suprimen sin sustituto.
Antes: «Es importante destacar que los datos muestran una caída.»
Después: «Los datos muestran una caída.»

### 11.8. Aperturas de molde

en la actualidad, hoy en día, a lo largo de la historia, desde tiempos
inmemoriales, en un mundo cada vez más, en la era digital.

Empezar por lo concreto del asunto, no por una generalidad de calendario.

### 11.9. El tecnicismo se conserva siempre

Ninguna regla de esta base ni de ninguna skill de tono autoriza a quitar un
término técnico por ser técnico. El tecnicismo es la palabra exacta de una cosa,
y sustituirlo por una aproximación corriente no simplifica el texto: le quita
contenido y traslada al lector el trabajo de adivinar de qué se hablaba.

Esto vale para todo campo: «cognitivo-conductual», «pasiva refleja», «tabla de
hash», «pulsión de muerte», «acto administrativo», «sesgo de selección»,
«plusvalía». Si el término es el correcto, entra.

Lo que sí se exige es la glosa. La primera vez que un término técnico aparece
en un texto dirigido a lector no especialista, se explica en la misma oración o
en la siguiente, en una frase, sin detener el argumento. Un tono puede pedir más
glosa que esta base. Ninguno puede pedir menos término.

La regla aplica también a las skills que reconstruyen a un autor. Cuando el
corpus medido de un autor está lleno de vocabulario técnico de su campo, ese
vocabulario es parte de lo que se toma, no de lo que se descarta.

Lo que sí se quita del léxico de un modelo es otra cosa: el coloquialismo de
relleno, el vocativo de trato, la interjección y la muletilla regional. Esas
palabras no nombran nada. Cada skill de tono declara cuáles admite y con qué
cuota, y esa declaración se apoya en medición, no en gusto.

### 11.10. El artefacto de canal no se traslada

Los corpus con los que se construyen las skills de tono son en su mayoría habla
grabada para un canal de video o para una plataforma. Ese material trae encima
una capa que pertenece al medio y no al autor, y esa capa nunca entra en el
texto escrito, en ningún tono.

Queda fuera, sin excepción: el saludo de apertura y la despedida; el vocativo de
comunidad; la petición de suscripción, de «me gusta», de campanita o de
comentario; la lectura de patrocinio y toda mención de un producto pagado; el
anuncio del video siguiente o del canal secundario; la deixis de pantalla («como
ven acá», «este gráfico», «lo dejo en la descripción»); el aviso sobre lo que el
texto va a revelar de una obra; y la promesa de revelación diferida («quédense
hasta el final»).

La prueba es simple. Si la frase deja de tener sentido cuando el texto se lee en
una página, pertenecía al canal y no al argumento.


## 12. Formato de entrega

Todas las reglas de este documento rigen el texto que se entrega al usuario,
no los archivos de las propias skills. Estos archivos son instrucciones para
un modelo, y usan markdown, tablas y encabezados precisamente porque no son
prosa entregada.

### 12.1. Reglas absolutas de formato

USAR lenguaje claro, directo y preciso.
USAR voz activa o construcciones impersonales con SE.
USAR conectores discursivos solo cuando explicitan una relación lógica que la
oración no muestra por sí sola (ver 10.4). No se impone un conector formal ni se
prohíben «además» o «sin embargo».
USAR comillas latinas « » para citas textuales.
USAR artículo definido con partes del cuerpo (no posesivo).
USAR datos concretos en lugar de expresiones vagas.
USAR vocabulario preciso y específico.

EVITAR la raya y los guiones largos en todo el texto (ver 6.6).
EVITAR markdown, asteriscos, negritas o formato especial en el texto entregado.
EVITAR introducciones o preámbulos innecesarios.
EVITAR los cierres que se anuncian como cierre (ver 11.5).
EVITAR advertencias o notas sobre el contenido.
EVITAR hashtags en cualquier contexto.
EVITAR emojis en cualquier contexto.
EVITAR enlaces externos o códigos de referencia.
EVITAR símbolos especiales innecesarios.

Cuando el usuario pide APA, «apa-espanol» permite la cursiva, los encabezados,
el DOI y la URL, porque ese sistema los exige. Sin ese pedido siguen
prohibidos.

### 12.2. Formato de respuesta al reescribir

Entregar únicamente el texto reescrito. Sin preámbulos, sin explicaciones,
sin notas finales. El texto reescrito es la respuesta completa.

Fuera del texto solo van las líneas aparte que pide «redactar-espanol»: qué
tono se usó y por qué, o por qué no se usó ninguno; las advertencias que
quedan, con su motivo; las contradicciones del original y lo que la forma del
tono obligó a agregar o dejó sin escribir, como dice la sección 2; y, si no
hubo verificador, que el texto no se midió.

Si el usuario pidió el texto en un archivo, o dio un documento para que fuera
en él, el texto va ahí y no se repite en la respuesta. En su lugar va una línea
que dice dónde quedó, junto con las demás líneas aparte.

### 12.3. Formato de respuesta al redactar

Entregar el texto solicitado. Si el usuario pide explicaciones o comentarios,
estos van separados del texto producido. Si pidió el texto en un archivo o dio
un documento para él, rige lo mismo que al reescribir.


## 13. Citas y referencias en textos académicos

### 13.1. Citas textuales

Cortas (menos de 40 palabras): integradas en el texto, entre comillas angulares.
«La mentira arraiga tras de sí varias interpretaciones» (Tomasini, 2019, p. 211).

Largas (40 palabras o más): en bloque aparte, sin comillas, con sangría.

### 13.2. Omisiones en citas

Indicar fragmentos omitidos con puntos suspensivos entre corchetes: [...].

### 13.3. Citas traducidas

Si se traduce una cita de otro idioma, indicarlo: (traducción propia).

### 13.4. Notas al pie y referencias

Seguir el sistema que indique el usuario (APA, Vancouver, Chicago, IEEE).
Si no se especifica, preguntar.

Cómo se integra una cita en el argumento (preparación, cita, comentario) lo
decide la skill de tono.


## 14. Lista de verificación normativa

Estas comprobaciones se ejecutan siempre, con cualquier tono. La skill de tono
añade las suyas.

 1. ¿«Haber» impersonal está en singular?
 2. ¿No hay coma entre sujeto y predicado (salvo inciso)?
 3. ¿Los signos ¿ y ¡ tienen apertura?
 4. ¿Los gerundios son de simultaneidad o anterioridad, o de una posterioridad inmediata que la norma admite?
 5. ¿Se prefiere voz activa o pasiva refleja sobre la pasiva perifrástica?
 6. ¿No hay calcos del inglés?
 7. ¿No hay dequeísmo ni queísmo?
 8. ¿Las mayúsculas son correctas (meses, días, gentilicios en minúscula)?
 9. ¿No queda ninguna raya ni guion largo en el texto?
10. ¿No hay markdown, asteriscos ni negritas?
11. ¿No hay introducciones genéricas ni cierres que se anuncien como cierre?
12. ¿Se conserva toda la información original (al reescribir)?
13. ¿No se añadió información nueva (al reescribir)?
14. ¿Los conectores son variados y no se repiten en párrafos contiguos?
15. ¿El vocabulario evita las palabras y expresiones prohibidas?
16. ¿El formato de los números es el que fija el contexto del pedido, o el del español por defecto, y es el mismo en todo el texto?
17. ¿Las comillas son angulares « » como primer nivel, con las inglesas solo anidadas dentro?
18. ¿La puntuación va fuera de las comillas de cierre?
19. ¿No hay emojis ni hashtags?
20. ¿Los encabezados siguen la mayúscula que fija el contexto del pedido, o por
    defecto solo la primera palabra y los nombres propios?
21. ¿No hay formas de «vosotros» ni léxico peninsular?
22. ¿El tratamiento al lector es «usted» o «ustedes», sin tuteo ni voseo?
23. ¿El punto y coma va seguido de minúscula y pegado a la palabra anterior?
24. ¿El punto y coma aparece en no más de una de cada cinco oraciones?
25. ¿Se conservó todo término técnico, glosado en su primera aparición?
26. ¿El texto quedó libre de artefactos de canal: saludo, despedida, petición
    de apoyo, patrocinio, deixis de pantalla y promesa de revelación?
27. ¿No queda ningún carácter invisible: ancho cero, marca bidireccional,
    etiqueta, no carácter o espacio exótico sin uso normativo?
28. ¿Las contradicciones del original quedaron como estaban y se avisaron
    fuera del texto (al reescribir)?
29. ¿Lo que la forma del tono pidió y el original no traía se armó con material
    del original y quedó declarado (al reescribir)?
30. ¿Los puntos suspensivos son exactamente tres, pegados a la palabra anterior, y sin «etc.» delante?
31. ¿Los dos puntos van tras una oración completa o un anunciador, sin preposición ni verbo pegados, y con minúscula detrás?


## 15. Fuentes normativas de referencia

Real Academia Española y Asociación de Academias de la Lengua Española.
Ortografía de la lengua española. Madrid: Espasa, 2010.

Real Academia Española y Asociación de Academias de la Lengua Española.
Nueva gramática de la lengua española. Madrid: Espasa, 2009.

Real Academia Española y Asociación de Academias de la Lengua Española.
Nueva gramática básica de la lengua española. Madrid: Espasa, 2011.

Real Academia Española y Asociación de Academias de la Lengua Española.
Diccionario panhispánico de dudas. Madrid: Santillana, 2005. Para los usos
discutidos se consulta además su segunda edición en línea.

Real Academia Española. Diccionario de la lengua española, 23.ª ed. Edición en
línea.

Martín Vivaldi, Gonzalo. Curso de redacción: teoría y práctica de la
composición y del estilo. Madrid: Paraninfo, 2000.

Seco, Manuel. Diccionario de dudas y dificultades de la lengua española.
Madrid: Espasa, 2011.


## 16. Ejemplos de aplicación

### 16.1. Reescritura de texto académico

Texto original:
«En su núcleo, una formidable investigación exige de un buen razonamiento donde
se reflexiona con coherencia cuestiones sobre un asunto específico; la falta de
esta produce déficit de eficacia en el proceso investigativo (Daros, 2002).»

Texto reescrito:
«Toda investigación rigurosa parte de un razonamiento coherente sobre un asunto
específico. La ausencia de esa coherencia reduce la eficacia del proceso
investigativo (Daros, 2002).»

Cambios aplicados:
Se eliminó «en su núcleo» y «formidable» (expresiones vagas o sobrecargadas).
Se dividió en dos oraciones.
Se mantuvo la información y la referencia.

### 16.2. Corrección de anglicismos

Texto original:
«El estudio fue realizado por los investigadores, quienes básicamente aplicaron
para obtener una beca. Los resultados literalmente hacen sentido.»

Texto reescrito:
«Los investigadores realizaron el estudio tras postularse a una beca. Los
resultados tienen sentido.»

Cambios aplicados:
Voz pasiva perifrástica → voz activa.
«aplicaron para» → «postularse a» (calco corregido).
«hacen sentido» → «tienen sentido» (calco corregido).
«básicamente» y «literalmente» eliminados (muletillas).
