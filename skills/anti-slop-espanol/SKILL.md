---
name: anti-slop-espanol
description: >
  Catálogo de patrones de escritura automática en español que se evitan en todo
  texto, con tono o sin él: andamiaje vacío, aperturas y cierres de molde,
  inflación de significancia, lenguaje promocional, vocabulario comodín,
  atribuciones vagas, relleno, atenuación excesiva, paralelismos de molde y
  restos de chatbot. Rige siempre, junto a «spanish-writing», sin que nadie
  lo pida: no es un tono ni una pasada, y no reescribe el texto entero. La
  reescritura profunda del ritmo, con el arnés completo, es de
  «humanizar-espanol», que solo se carga cuando el usuario lo pide.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Anti-slop: los patrones de IA que se evitan siempre

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
esta capa corre sobre sus reglas y nunca las sustituye.
Si «redactar-espanol» no está cargada, se carga también: ella decide si hay
tono y cómo se entrega el texto.
Después se lee entera `references/patrones-de-ia.md`, el catálogo en que se
apoya todo lo que sigue. Sin él esta skill es un resumen, y con un resumen no
se reconoce cada patrón.

Un texto automático no suele fallar por una falta grave sino por un goteo de
fórmulas que ningún autor eligió: la apertura que podría encabezar cualquier
texto, la palabra que suena importante y no dice nada, el cierre que repite lo
ya dicho. Esta skill es la lista de esas fórmulas. Se aplica siempre, a lo que
se escribe y a lo que se corrige, porque un texto sin esas marcas no necesita
que alguien pida «humanizarlo» para estar bien escrito.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Rige todo texto en español que se escriba, reescriba o corrija, haya tono o no
y se pida o no humanizar (sección 1). No se pide ni se desactiva: acompaña a la
base. No hace la reescritura del ritmo, que es de «humanizar-espanol» y solo se
carga cuando el usuario lo pide con esas palabras (sección 4).

### Reglas duras

- Los artefactos de conversación con un chatbot, los avisos de corte de
  conocimiento y el tono servil no se entregan nunca, y tampoco los caracteres
  invisibles (sección 2).
- Una señal aislada no prueba nada y se señala como advertencia, no como
  defecto: lo que pesa es la coincidencia de señales distintas (sección 2).
- Tres señales distintas en el mismo pasaje se reescriben antes de entregar,
  empezando por la más fuerte y sin cambiar una por otra (sección 2).
- Al reescribir, el contenido se conserva: se cambia la fórmula, no el dato
  (sección 3).
- Una advertencia que se deja se nombra aparte, con el motivo por el que el
  contexto la justifica (sección 5).
- Esta capa no decide el ritmo: las cadenas de oraciones breves, las aperturas
  de etiqueta y las aperturas retóricas son de «humanizar-espanol» (sección 4).

### Decisiones

| Situación | Acción |
| --- | --- |
| El texto trae una fórmula del catálogo una sola vez | Se avisa y se decide por el contexto: a veces es la palabra exacta (sección 2) |
| Una sola señal en el texto | Es una advertencia: se decide por el contexto (sección 2) |
| Dos señales distintas dentro de una ventana de 3 párrafos consecutivos | La advertencia se refuerza: se revisa ese pasaje y se decide si queda (sección 2) |
| Tres señales distintas dentro de una ventana de 3 párrafos consecutivos | Bloquea: se reescribe ese pasaje, no solo la palabra marcada (sección 2) |
| El texto trae una frase de chatbot, un aviso de corte o un halago servil | Se borra: no es estilo sino un resto del canal (sección 2) |
| Al corregir, la fórmula está en el original del usuario | Se señala y se propone la alternativa, sin rehacer el texto (sección 3) |
| Al redactar, el tono pide una fórmula que el catálogo marca | Gana la base y esta capa decide si queda como advertencia (sección 4) |
| El usuario pide humanizar | Esta capa sigue corriendo y se suma la pasada de «humanizar-espanol» (sección 4) |

### Pasos

1. Leer entero el catálogo de patrones (sección 1).
2. Escribir o corregir sin las fórmulas del catálogo (sección 3).
3. Releer buscando lo que quedó, empezando por lo que no admite excepción
   (sección 2).
4. Entregar el texto y nombrar aparte cada advertencia que se deja (sección 5).

### Entrega

El texto limpio, sin comentarios sobre el catálogo dentro de él. Aparte, cada
advertencia que se dejó con su motivo (sección 5).

### Referencias

- `references/patrones-de-ia.md`: catálogo completo de señales de escritura de
  IA en español, numeradas y con ejemplos de antes y después; se lee entero
  antes de escribir o corregir (sección 1).

## 1. Cuándo corre

Siempre. Esta capa va con la base y se carga con ella, igual que la base rige
con tono o sin él. No tiene frase de activación porque nadie la elige: quien
pide un texto en español la recibe.

Lo que sí se pide aparte es la otra skill. «humanizar-espanol» es el arnés
completo de reescritura y solo se carga cuando el usuario dice con esas
palabras que quiere humanizar el texto. Las dos conviven: pedir humanizar no
apaga esta capa, la suma.

El catálogo `references/patrones-de-ia.md` se lee entero. Reúne los patrones por
familias: contenido y retórica, léxico y gramática, forma, comunicación y
relleno, un segundo nivel de perplejidad semántica y los portadores que no se
ven. Cada patrón trae sus formas hispanas concretas y un ejemplo de antes y
después.

## 2. Qué se vigila y con qué severidad

La severidad no es igual para todo, y confundirla produce las dos fallas
contrarias: bloquear prosa legítima o dejar pasar basura evidente.

**No admiten excepción.** Lo que no es una elección de estilo sino un resto
ajeno al texto: las frases con que un asistente conversa con quien lo usa («aquí
tienes», «espero que esto te ayude», «avísame si quieres que amplíe»), los
avisos de corte de conocimiento y el relleno especulativo sobre lo que no se
sabe, el halago servil al pedido y los caracteres invisibles. Se borran siempre.

**Se señalan como advertencia.** Todo lo demás del catálogo: la inflación de
significancia, el lenguaje promocional, las atribuciones vagas, las secciones de
molde, el vocabulario que la IA repite, la evitación de la cópula, los
paralelismos negativos, los gerundios apilados, el relleno, la atenuación
excesiva, las conclusiones positivas genéricas, los tropos de autoridad, la
señalización y las fórmulas de apertura y de cierre. Una sola aparición no prueba
nada: «fascinante» puede ser la palabra exacta, y «cabe destacar que» puede
estar en una cita. Por eso se avisa y se decide por el contexto.

**La coincidencia sí pesa.** Una señal suelta es una advertencia; varias señales
distintas en un mismo pasaje son una firma. Cuando coinciden 3 señales
distintas dentro de una ventana de 3 párrafos consecutivos, el pasaje se reescribe antes de entregar,
empezando por la señal más fuerte y sin sustituir una por otra: cambiar «juega
un papel crucial» por «es fundamental» no quita la inflación, la mueve. Dos
señales distintas en esa misma ventana refuerzan el aviso, pero todavía no
bloquean. El umbral es provisional:
sale de una cifra prestada y no de un corpus de textos humanos del mismo género,
así que una persona debe revisarlo antes de dar el pasaje por malo.

La raya calcada del inglés y los demás defectos de forma de la base no se
repiten aquí: la base los rige por su cuenta y esta capa solo los nombra en el
catálogo para que se reconozcan.

## 3. Cómo se aplica

Al **redactar**, el catálogo es una lista de lo que no se escribe. Se entra en
el asunto por el dato, sin la fórmula que lo anuncia; se afirma sin atenuar tres
veces; se cierra cuando se terminó de decir, sin anunciar el cierre ni repetir lo
dicho. No se trata de buscar sinónimos para las fórmulas: una fórmula de molde
sustituida por otra sigue siendo de molde.

Al **corregir**, se señala cada fórmula con su alternativa y no se rehace el
texto. La forma es de quien lo escribió, y el catálogo no es licencia para
cambiar una voz por otra. Se corrige lo que quedó en el texto por inercia, no lo
que el autor eligió y puede defender.

En los dos casos el contenido se conserva. Se cambia la fórmula, no el dato: lo
que el original afirmaba, con las cifras, los nombres y las atribuciones que
traía, queda igual. Si quitar la fórmula deja la oración sin nada que decir, la
oración sobraba, y eso se dice en lugar de inventar un dato que la llene.

## 4. Relación con la base, con el tono y con humanizar

Esta capa hereda la base y no la contradice. Si un tono pide algo que el
catálogo marca, por ejemplo una apertura enfática, gana la base y la fórmula
queda como advertencia: el tono es una forma, no un permiso para el relleno. Lo
que un tono declara como su registro, con su cifra medida, no se discute aquí.

El ritmo es de otra skill. Las cadenas de oraciones breves, la apertura corta de
etiqueta y las aperturas retóricas conversacionales figuran en el catálogo porque
también delatan a un texto automático, pero se resuelven con «humanizar-espanol»,
que es quien decide cómo varía una prosa y quien puede relevar el ritmo que
traiga el tono. Sin ese pedido, esta capa no toca la longitud de las oraciones ni
de los párrafos.

Esta skill no es la pasada de humanizar ni sustituye a una skill de tono. Es lo
mínimo que un texto en español cumple siempre.

## 5. Formato de entrega

El texto va limpio, sin notas sobre el catálogo dentro de él. Cada advertencia que
se decidió dejar se nombra aparte, en una línea, con el motivo por el que el
contexto la justifica: «fascinante» es el adjetivo exacto de una reseña, «en
conclusión» abre el último párrafo de un texto formal y la cita lo exige. Una
advertencia sin motivo es una advertencia que no se revisó.

Lo que no admite excepción no se entrega y no se nombra: se borró.

Antes de entregar se comprueba, de corrido, que no queden restos de conversación
con un asistente, que ninguna oración glose lo que el material ya mostraba, que
no haya palabras que suenen importantes y no digan nada, que las atribuciones
nombren a quien afirma, que la apertura no valga para cualquier texto y que el
cierre no repita lo dicho.

## Archivos de referencia

`references/patrones-de-ia.md`: catálogo completo de señales de escritura de IA
en español, numeradas y con ejemplos de antes y después. Se lee entero antes de
escribir o corregir, porque sin él no se reconoce cada patrón.

## Fuentes

Para el catálogo de señales de IA: la guía «Signs of AI writing» de Wikipedia
(WikiProject AI Cleanup), adaptada al español, y las técnicas de humanización
académica para hablantes no nativos. Las listas de formas concretas son las del
catálogo. Los umbrales con que se decide cuándo una coincidencia pesa son
provisionales: están sin calibrar con un corpus de textos humanos del mismo
género.
