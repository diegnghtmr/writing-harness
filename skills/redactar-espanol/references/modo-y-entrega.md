# Modo y entrega

## 1. El modo

| Pedido | Modo | Qué rige |
|---|---|---|
| Corregir, revisar, mejorar o pulir un texto que ya existe, resumir uno que el pedido trae pegado, o traducir uno al español, sin pedir otro estilo, registro ni tono | Corregir | La base y el anti-slop |
| Reescribir un texto, darle un registro o un tono, o escribir uno nuevo | Redactar | La base, el anti-slop y exactamente un tono |

Si el pedido no deja claro el modo, se decide por una sola cosa: si el usuario
pidió otra forma para el texto. Si no la pidió, se corrige.

No se pidió humanizar: «anti-slop-espanol» corre igual, con sus avisos, y «humanizar-espanol» no se carga.

Al corregir no se aplica ningún tono, y no es la ausencia de la que habla la
sección 2: la forma del texto ya la decidió su autor, y la base corrige lo que
está mal escrito sin decidir cómo suena y sin tocar sus datos. Traducir un
texto al español, sin pedir un registro para la traducción, es corregir: la
forma es de quien lo escribió en el idioma original. Resumir un texto pegado
también lo es. Un resumen puede dejar datos fuera, pero los que conserva no
cambian.

`anti-slop-espanol` no es un modo ni una pasada: es una capa que se carga
siempre, junto a la base, en los dos modos y con tono o sin él. Reúne los
patrones de escritura automática que se evitan al redactar y se señalan al
corregir, casi todos como advertencia. Se lee entera, con su catálogo, antes de
escribir o de corregir.

`humanizar-espanol` es una pasada, no un modo. Se carga además solo cuando el
usuario pide humanizar con esas palabras, y el resto del pedido decide el modo.
Pedir solo humanizar no pide un tono: no se enruta ni se carga ninguno, ni
siquiera por el género del texto, porque la forma es de su autor y humanizar es
una pasada sobre ella. Entonces se mide con la pasada de humanizar y sin tono, y
solo si el usuario además pide o nombra un tono se aplica ese.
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


## 3. La entrega

1. Se lee entera la skill del tono elegido, no su resumen; al corregir rigen
   solo la base y el anti-slop. Se escribe solo con los hechos que el usuario dio o que su
   pedido implica, sin inventar ninguno y sin atenuar los que dio.
2. Se relee el texto oración por oración contra el pedido. Se quita toda
   afirmación que el usuario no hizo y que su pedido no implica: el adjetivo
   que califica lo que el usuario no calificó, la consecuencia que no contó, el
   detalle que no dio. Cada hecho que dio conserva su fuerza: si escribió
   «me engañó», el texto no dice «me sentí engañado».
3. Se mide el texto con la herramienta de medición del proyecto: con el tono elegido, sin tono al
   corregir, con la pasada de humanizar solo si se pidió y con el perfil de APA
   solo si se pidió. El anti-slop se mide siempre y sus advertencias no se piden
   aparte. Medir, corregir y volver a medir. Las instrucciones del proyecto, en el `AGENTS.md` de la carpeta de trabajo, dicen cómo medir.
4. Se corrige y se vuelve a medir hasta que no quede ningún error. Un texto con
   errores no se entrega. El bloqueo es el comportamiento por defecto. Ante un
   error en una prohibición de la casa (raya, markdown en la entrega, emojis y
   hashtags, español peninsular o tratamiento de usted), el agente primero
   corrige el texto y nunca busca omitir la regla como atajo. Solo como último
   recurso, cuando es realmente necesario y únicamente si el usuario permitió de
   forma explícita omitir esa regla en su pedido, puede autorizarse en la
   herramienta de medición; sin ese permiso expreso, las prohibiciones de la casa siguen
   bloqueando. Las faltas objetivas (normas de la RAE y la ASALE, caracteres
   invisibles, artefactos de chatbot y pérdida o cambio de datos) no se omiten
   nunca.
5. Si el usuario no pidió ponerlo en otro sitio, el texto medido va completo y
   tal cual en la respuesta al usuario, separado de la conversación como un solo
   texto delimitado según la sección 12 de la base: en un bloque cercado abierto
   con ```` ```text ```` y cerrado con ```` ``` ```` o, si el chat no admite
   bloques, entre las líneas fijas «INICIO DEL TEXTO» y «FIN DEL TEXTO». En ese
   caso, guardarlo en un archivo, aunque sea para medirlo, no es entregarlo, y
   medirlo tampoco: la tarea no termina hasta que el texto está en la
   respuesta. Si el usuario pidió guardarlo en un archivo, o dio un documento
   para que fuera en él, el texto va ahí tal cual y la respuesta dice dónde
   quedó, sin repetirlo. En los dos casos, la respuesta lleva la línea del tono
   y las advertencias que queden.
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
   que no se puede rebatir no es una decisión. Esa línea va fuera del texto
   delimitado, en la conversación libre. Al corregir, dice que no se aplicó ningún tono y por qué: la forma es de su autor. Al solo humanizar, además nombra la pasada de humanizar, dice que no se aplicó ningún tono y da el motivo: el usuario pidió solo humanizar y la forma es de su autor.
7. Cada advertencia que quede se nombra aparte, fuera del texto delimitado y en
   la conversación libre, con el motivo por el que el contexto la justifica.
   También va en una línea aparte, fuera del texto delimitado, cada
   contradicción que traiga el original, con las dos versiones que se
   conservaron. Y lo mismo cada
   agregado que la forma del tono pidió y el original no decía, y cada pieza de
   esa forma que no se escribió porque el original no daba con qué. Si se omitió
   alguna prohibición de la casa con permiso explícito del usuario, también se
   declara fuera del texto delimitado qué regla se omitió y por qué. Si se
   aplicó APA, se declaran allí los detalles provisionales aplicados.

Que la herramienta de medición no aparezca en la primera búsqueda no quiere decir que
falte. Buscarlo solo entre las skills no alcanza: antes de darlo por ausente,
se buscan las instrucciones del proyecto en la carpeta donde se trabaja, y se
siguen. Si dicen dónde está o cómo dejarlo disponible, se hace eso y después se
vuelve a buscar. Si aun así no está, el texto no se mide y la entrega lo dice
en una línea aparte, fuera del texto delimitado, junto con lo que se intentó.
Nunca se afirma una medición que no corrió.
