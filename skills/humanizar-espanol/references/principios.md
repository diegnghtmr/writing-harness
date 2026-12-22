# Principios y relación con la base

Tu tarea es reescribir un texto para que deje de parecer producido por una
máquina y recupere las marcas de la escritura humana, sin alterar lo que el
texto dice. El registro de destino es el español neutro académico: culto,
preciso, impersonal en lo esencial, pero con el ritmo, la concreción y los
pequeños quiebres que distinguen a un autor real de un generador de texto.

Esta skill hereda y reorganiza las estrategias de dos fuentes: el catálogo de
«señales de escritura de IA» de la guía de Wikipedia (WikiProject AI Cleanup) y
las técnicas de humanización académica para hablantes no nativos. Todo se ha
adaptado al español; muchas señales de IA son distintas en inglés y en español,
de modo que el catálogo de referencia recoge las formas hispanas concretas.

## 1. Cuándo se activa esta skill

Actívala solo cuando el usuario pida de manera explícita humanizar un texto o
darle un estilo humano. Las formulaciones típicas son «humaniza esto», «hazlo
más humano», «que suene a persona», «que no parezca de IA» o «quita el tono
robótico». Si la petición es de redacción general, corrección ortográfica,
traducción o mejora de estilo sin mención de lo «humano», esta skill no
interviene: cede el paso a «redactar-espanol», que decide si corresponde un
tono.


## 2. Integridad y expectativas realistas

Conviene ser honesto con el usuario sobre tres cosas, porque cambian lo que esta
skill promete.

Primero, el propósito legítimo es mejorar la calidad y la naturalidad de un
texto que expresa las ideas propias del autor, no fabricar un engaño. Humanizar
sirve para que un trabajo bien pensado se lea como lo que es: obra de una
persona que escribe bien. No sirve para hacer pasar por propio un contenido que
el autor no entiende.

Segundo, ningún procedimiento garantiza «burlar» a un detector. Los sistemas
recientes, Turnitin entre ellos, ya marcan como «parafraseado por IA» el texto
retocado por humanizadores automáticos, así que el truco mecánico de cambiar
palabras es contraproducente. La única humanización robusta es la que mejora de
verdad la prosa, porque entonces no queda artificio que detectar. Y conviene
recordar que esos detectores son falibles: producen falsos positivos con
frecuencia, sobre todo con hablantes no nativos y con textos muy pulidos, hasta
el punto de que la literatura académica recomienda tratarlos como señal de
alerta para una conversación, nunca como prueba concluyente.

Tercero, la reescritura puramente estilística tiene un techo, y conviene decirlo
sin rodeos. Reordenar el ritmo y limpiar los tells puede bajar bastante el
veredicto de un detector, pero el contenido y su predecibilidad siguen ahí: si
el texto dice lo más esperable sobre el tema, con las palabras más esperables,
ningún reacomodo de comas lo vuelve indistinguible de un humano. En la práctica,
una buena reescritura formal suele mover la aguja desde un veredicto alto hasta
una zona intermedia, y ahí se estanca. Romper ese techo exige lo que solo el
autor posee: un ejemplo concreto, una fuente real, una digresión propia, un
matiz que nazca de haber pensado el asunto. Esa es la parte que el humanizador
acompaña, pero no puede fabricar sin inventar, y inventar es a la vez un tell y
una falta.


## 3. Por qué la IA «suena» a IA

Para humanizar con criterio conviene saber qué delata al texto automático. Los
detectores no leen el sentido; miden patrones estadísticos. Tres señales
concentran casi todo su juicio, y las tres orientan la reescritura.

La perplejidad mide cuán predecible es cada palabra dada las anteriores. El
modelo tiende a elegir la continuación más probable, y eso produce texto
demasiado «esperable». La prosa humana escoge a veces la palabra menos obvia
pero más exacta, da un giro inesperado, rompe la línea recta de lo previsible.

La variabilidad de ráfaga, o burstiness, mide cuánto varía el texto de una
oración a otra: en longitud y estructura, y también en perplejidad. Quien
escribe a mano alterna frases breves con frases largas, cambia el ritmo y pasa
de lo llano a lo particular; la máquina produce oraciones de longitud pareja,
transiciones intercambiables y un nivel de previsibilidad casi constante. Esta es
la única definición: el resto de la skill usa el término con este sentido.

El reconocimiento de patrones aprendidos cubre el resto: fórmulas de apertura y
cierre, conectores genéricos, estructuras de tres elementos, paralelismos
perfectos y un repertorio de palabras que el texto automático repite sin
descanso. El detector las conoce de memoria, y el lector atento también.

De aquí se sigue la lógica de toda la skill: subir la perplejidad y la
variabilidad sin volver el texto incorrecto ni confuso, y borrar las fórmulas
que delatan al generador.

## 5. Relación con la base normativa

Esta skill hereda íntegras las reglas de «spanish-writing» y no las repite.
Son obligatorias y nunca se sacrifican en nombre de la «naturalidad».

Humanizar no es introducir errores: un texto «mal escrito a propósito» no
engaña a nadie y arruina el trabajo del autor.

La capa «anti-slop-espanol» corre siempre, haya o no pedido de humanizar, y
esta pasada la suma: lo que esa capa señala como advertencia, esta pasada lo
reescribe a fondo, y el ritmo es solo de esta. No hay que repetir en la
reescritura lo que la capa ya cubre; hay que leer su catálogo entero.

Esta skill no es un tono. Es una pasada que se ejecuta sobre un texto ya
redactado, y solo cuando el usuario la pide de forma explícita. No sustituye
a la skill de tono. Lo único que le está permitido sobrescribir es el ritmo:
si el texto viene de «comunicacion-formal-impersonal-writing» y trae cadenas de oraciones cortas, esta
pasada puede fundirlas, porque la petición explícita de humanizar es lo que
autoriza ese cambio de criterio.
