# Flujo de trabajo, ejemplo, verificación y entrega

## 6. Flujo de trabajo

Sigue este ciclo de borrador, auditoría y versión final. Es el procedimiento que
mejor resultado da, porque la primera reescritura casi nunca elimina todos los
tells.

Primero, lee entero `references/patrones-de-ia.md` de «anti-slop-espanol»,
después lee el texto e
identifica en él cada patrón del catálogo. Si el usuario aporta una muestra de
su propia escritura, analízala antes de reescribir y ajusta la voz a la suya, no
a una voz genérica.

Esta skill sin el catálogo de «anti-slop-espanol» (`references/patrones-de-ia.md`) ni `references/que-preservar.md` es un resumen, y con un resumen no se identifica cada patrón.

Segundo, escribe un borrador. Comprueba que se lea con naturalidad en voz alta,
que la longitud de las oraciones varíe de verdad, que prefiera lo concreto a lo
vago y que conserve el registro adecuado.

Tercero, audítalo, y hazlo de forma mecánica, no impresionista. Los tells se
cuelan justo cuando uno se fía del «suena bien», así que no basta con releer:
hay que ejecutar comprobaciones concretas sobre el propio texto, en este orden.

Auditar el borrador con cinco comprobaciones, en este orden: arranques de párrafo, puntos por línea, raya, pares simétricos y colocaciones previsibles.

1. Arranques de párrafo. Lee en fila, una tras otra, solo la primera oración de
cada párrafo. Si esa lista suena a índice de etiquetas cortas, y sobre todo si
varias empiezan con el verbo «ser» («La sociedad es…», «La cultura es otra
cosa»), reescribe esos arranques. Regla dura: ningún párrafo abre con una frase
corta y declarativa, y menos en serie; entra siempre en marcha, con una
subordinada, un dato o una oración media que ya desarrolle la idea. La primera
oración del texto entero es la más sensible de todas.

2. Puntos por línea. Si encuentras tres o más oraciones cortas seguidas, funde
la mayoría y deja una suelta para el contraste.

3. El carácter «—». Si aparece usado al modo inglés, elimínalo.

4. Pares simétricos. Marca las antítesis equilibradas («En una… En la otra…»,
«Mirar X… Mirar Y…», «La primera… La segunda…») y desequilibra al menos una:
fúndela en una sola oración o alarga un miembro más que el otro.

5. Colocaciones previsibles. Subraya las tres o cuatro expresiones más esperables
del tema y cámbialas por una formulación con voz o por un dato concreto.

Antes de auditar, lee entero `references/que-preservar.md` para no confundir
prosa humana legítima con señal de IA: la corrección perfecta, el vocabulario
culto o un conector formal aislado no son pruebas de nada, y sobrecorregir
destruye justo lo que hace humano a un texto.

Cuarto, reescribe la versión final atendiendo a todo lo anterior. Solo es
definitiva cuando pasa las cinco comprobaciones del paso anterior, no antes.

Si dispones de un detector que puntúe el texto por párrafo, el puntaje es un
diagnóstico, no una meta: sirve para saber qué párrafos reescribir primero y
nada más. El ciclo admite como máximo dos rondas de diagnóstico y reescritura.
Dicho de otro modo, tras la segunda se entrega el texto aunque el puntaje no haya
bajado, y nunca se sigue hasta que el número baje: perseguir la métrica produce
el parafraseo uniforme que los propios detectores marcan. Tampoco se reescriben
los párrafos de método ni de datos porque un detector los marque. El puntaje es
una señal estadística y no una prueba de autoría, y así se dice cuando se
informa.

Antes de entregar, coteja el texto con el original: cada cifra, fecha, unidad,
nombre propio y cita aparece idéntica, sin cambios, sin pérdidas y sin datos
nuevos. Una diferencia en cualquiera de ellas es un daño y no un matiz de
estilo, y se deshace aunque el texto suene menos humano. Los párrafos también se
conservan, en el mismo número y el mismo orden.

Conserva siempre el contenido del original: si el borrador sostiene cinco
párrafos y tres ideas, la versión humanizada sostiene esos mismos cinco párrafos
y esas mismas tres ideas. Cambia la forma, no el fondo.


## 7. Ejemplo de aplicación

Texto original (con firma de IA):

«En la actualidad, la inteligencia artificial está revolucionando múltiples
sectores de manera significativa. Es importante destacar que esta tecnología
ofrece numerosos beneficios. En primer lugar, mejora la eficiencia. En segundo
lugar, reduce los costes. En tercer lugar, permite tomar mejores decisiones. En
conclusión, la inteligencia artificial juega un papel fundamental para el
futuro.»

Texto humanizado:

«Que la inteligencia artificial esté transformando muchos sectores a la vez es,
a estas alturas, difícil de discutir. Lo que ofrece cabe en una frase: hace el
mismo trabajo en menos tiempo, lo abarata y permite decidir mejor. De ahí que el
lugar que ocupe en el futuro vaya a ser central.»

Qué cambió: se eliminó la apertura de molde («en la actualidad») y el cierre
anunciado («en conclusión»); la fórmula «juega un papel fundamental» se cambió
por una afirmación llana del mismo contenido, porque el peso futuro es un dato
del original y se conserva; la enumeración mecánica «en primer lugar… en segundo
lugar…» quedó integrada en una sola oración; el párrafo entra en marcha, con
una subordinada, en lugar de abrir con una etiqueta; y se varió la longitud de
las oraciones. No se agregó ningún dato: las tres ventajas y el peso futuro son
los del original, y nada más.


## 8. Lista de verificación antes de entregar

Antes de entregar el texto humanizado, verifica que se conserva intacto el
contenido del original, sin añadir ni quitar información, y que cada cifra,
fecha, unidad, nombre propio y cita coincide con la del original; que la longitud de las
oraciones varía de verdad, con contraste entre breves y largas, y que también
varía la de los párrafos; que no quedan tres o más oraciones cortas y
declarativas encadenadas (la cadena de «frases-remate» con muchos puntos
seguidos es el tell que más penaliza); que el texto no empieza, ni los párrafos
arrancan en serie, con una frase corta de etiqueta, sobre todo con el verbo
«ser» (tipo «La sociedad es la estructura»); que las palabras no son la
colocación más previsible del tema, sino las de un autor con voz (perplejidad
léxica); que los nombres y datos van anclados en algo verificable (año, obra,
término, país, caso) y no sueltos; que los contrastes no son perfectamente
simétricos ni todos los párrafos abren con la afirmación principal; que ninguna
oración glosa lo que el material ya mostraba; que se eliminaron las aperturas de
molde y los cierres anunciados; que se quitó el andamiaje vacío y la inflación
de significancia; que hay concreción donde el original tenía vaguedad; que los
conectores son variados y no se repiten en párrafos contiguos; que no queda
ninguna raya al modo inglés ni estructura de tres elementos repetida; que se
respetan todas las reglas gramaticales heredadas de «spanish-writing»; que el
registro sigue siendo neutro académico, sin caer ni en lo robótico ni en lo
coloquial; que el texto suena natural leído en voz alta; y que no introdujiste
errores ni sobrecorregiste prosa humana legítima (consulta
`references/que-preservar.md`).


## 9. Formato de entrega

Rige la entrega de la sección 12 de la base. Al humanizar, dentro del texto
delimitado (o en el archivo pedido) va únicamente la versión final humanizada,
sin preámbulos ni explicaciones. Si el usuario pide el detalle de los cambios,
el borrador, los tells detectados y el resumen de cambios van fuera del texto
delimitado y después del texto, en la conversación libre del chat, claramente
separados.


## Archivos de referencia

El catálogo, `references/patrones-de-ia.md`, ya no vive en esta skill sino en
«anti-slop-espanol»: son las señales de escritura de IA en español, numeradas y
con ejemplos de antes y después. Se lee entero antes de cada reescritura,
porque el primer paso del flujo (sección 6) es identificar sus patrones en el
texto.

`references/que-preservar.md`: guía de falsos positivos (qué NO marcar como IA) y
de señales de escritura humana que conviene preservar. Se lee entero antes de la
auditoría, para no sobrecorregir.
