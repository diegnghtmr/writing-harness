# Estrategias centrales de humanización

## 4. Las estrategias centrales

Estas operaciones resuelven la mayor parte del trabajo. Las dos primeras
corresponden a las dos magnitudes que mide el detector, y conviene atender a las
dos: variar el ritmo sube la variabilidad de ráfaga, pero si no se sube también
la perplejidad léxica el texto se estanca en torno a dos tercios de probabilidad
de IA, como mostró la prueba real que motivó esta versión. El catálogo detallado
de patrones está en `references/patrones-de-ia.md` de «anti-slop-espanol», con
ejemplos de antes y después. Léelo entero antes de reescribir, siempre: el flujo de la sección 6
empieza por identificar en el texto cada patrón que recoge, y eso no se hace de
memoria.

La primera es variar el ritmo, y es la estrategia decisiva. También es el punto
donde esta skill se aparta de «comunicacion-formal-impersonal-writing», porque
aquí no buscamos la frase telegráfica y uniforme: una sucesión de oraciones
cortas e iguales es tan mecánica como una sucesión de largas e iguales. Lo
humano es el contraste. La base normativa «spanish-writing» no entra en este
conflicto: no dice nada sobre longitudes.

Atención al error más frecuente y al que más penaliza el detector: la cadena de
oraciones cortas y declarativas, cada una cerrada con punto y construida como un
remate o una sentencia. Es el patrón que un autor lee como «prosa literaria» y
que un detector lee como texto de IA, porque la perplejidad cae y la
variabilidad de ráfaga se aplana. Esa es, además, la queja típica del lector
humano: «hay demasiados puntos seguidos». La regla práctica es no encadenar más
de dos oraciones cortas: en cuanto aparezcan tres o más seguidas, funde la
mayoría en una o dos oraciones más largas mediante subordinación o coordinación,
y deja suelta solo una breve para el contraste. El problema nunca es tener una
frase corta; es tenerlas en racimo.

Para fundir esas frases usa conectores variados y, de preferencia, colocados
dentro de la oración, no siempre al inicio: «porque», «ya que», «de modo que»,
«aunque», «pero», «mientras que», «pues», «si bien», «de ahí que», «como». Así
se gana cohesión sin caer en el «Además, / Asimismo, / Por otro lado,» mecánico
que la IA pone al arranque de cada oración. La meta es alternar de verdad:
oraciones breves de seis a diez palabras junto a oraciones largas de veinticinco
o más, con la longitud de los párrafos también variada. Léelo en voz alta: si
suena a metrónomo, o si cuentas muchos puntos seguidos en pocas líneas, todavía
no está humanizado.

La segunda es subir la perplejidad léxica, y es la palanca decisiva que el ritmo
por sí solo no mueve. Si cada palabra sigue siendo la más previsible para el
tema, el detector mantiene su veredicto aunque las frases ya varíen de longitud.
La operación consiste en rehuir la colocación más probable y elegir la palabra
exacta aunque sea la menos esperada. Donde la IA encadena «marcados por la
exclusión», «reproducir la dominación» o «condiciones de equidad», busca la
formulación que usaría un autor concreto y que el modelo no predeciría: un verbo
menos genérico, un sustantivo más específico, un giro propio. No se trata de
rebuscar sinónimos raros ni de forzar rarezas, sino de quebrar la cadena de
términos centrales y previsibles que delata al generador. Es la operación más
difícil de fingir, porque exige decir las cosas con voz, no con la media
estadística del idioma.

Un matiz que la documentación de GPTZero deja explícito y que conviene
aprovechar: la perplejidad se calcula por oración (qué tan probable es que una IA
eligiera exactamente esas palabras), y la variabilidad de ráfaga, la de la
sección 3, recoge cuánto varía esa perplejidad a lo largo del texto, porque los
modelos escriben con un nivel de «IA-idad» muy constante. De ahí se sigue el error que estanca a un texto
ya reescrito en torno al 50 %: subir la perplejidad de forma uniforme, dejándolo
todo igual de pulido o igual de literario, vuelve a ser constante, solo que en
otro nivel. Lo que el detector lee como humano es la varianza. Haz convivir, a
propósito, oraciones llanas y factuales, de perplejidad baja, con oraciones muy
particulares e idiosincrásicas, de perplejidad alta; el contraste entre ambas es
la señal, más que el promedio. Y desconfía de la primera metáfora o el primer
ejemplo que se te ocurra para el tema, porque suele ser el más previsible y, por
esperable, puntúa como IA: para «multiculturalismo», la imagen del «mosaico»;
para «identidad», la «esencia fija que se construye en la relación». Cámbialos
por una figura o un caso menos transitados, o por un dato concreto.

La tercera es anclar en lo concreto y verificable, y el caso real deja una
lección incómoda. No basta con nombrar: el texto que falló citaba a Catherine
Walsh y a Fidel Tubino, y aun así el detector marcó esas frases como las más
sospechosas, porque el nombre iba suelto, sin obra, sin año, sin un concepto en
los términos propios de los autores, sin un país ni un caso. Esa media
concreción es justamente lo que produce un modelo. El ancla que sube la
perplejidad y delata a una persona es el dato específico y comprobable: un año,
el título de una obra, el término exacto que acuñó el autor, un país, una
política, una cifra. Aquí hay un choque con la regla de no añadir información, y
se resuelve así: el humanizador no inventa datos ni citas, porque una cita falsa
es a la vez un tell (ver el patrón de relleno especulativo) y una falta
académica. Cuando el texto pide ese anclaje y el original no lo trae, pídeselo
al autor. Sin esos datos propios, la reescritura puramente formal tiene un techo.

La cuarta es romper la simetría y variar la arquitectura. El modelo construye
contrastes perfectamente equilibrados («la funcional promueve…, mientras que la
crítica cuestiona…»; «uno reconoce…, el otro pone en movimiento…») y repite en
cada párrafo el mismo movimiento retórico de tesis, desarrollo y síntesis. Esa
regularidad es una firma. Desequilibra los contrastes: que un miembro sea más
largo que el otro, que uno lleve un ejemplo y el otro no.

Dentro de esta estrategia hay un hábito del modelo que conviene erradicar por su
cuenta, porque es de los que más se repiten: abrir el texto, y después cada
párrafo, con una oración corta y declarativa que funciona como etiqueta del
tema, casi siempre con el verbo «ser» («La sociedad es la estructura», «La
cultura es el significado», «Un ejemplo aclara el contraste»). Esa apertura es
de las que más delatan, por dos motivos. La frase corta con cópula tiene una
perplejidad bajísima, porque es la continuación más previsible; y repetir el
mismo arranque en todos los párrafos es una firma estructural que el detector
reconoce, hasta el punto de que suele marcar en amarillo justo esas primeras
frases. La regla es no abrir con una frase corta de etiqueta, y menos hacerlo de
forma sistemática. Arranca la mayoría de los párrafos en marcha: con una
subordinada, con un dato o un caso concreto, con una oración media o larga que
ya esté metida en el asunto. Reserva la frase breve para el interior del
párrafo, donde crea contraste, no para el umbral, donde crea patrón. La primera
oración del texto entero es la más sensible: que no sea una etiqueta corta.

Y varía también cómo abre cada párrafo: no todos con la afirmación principal,
sino alguno con un caso, alguno con una objeción, alguno con una pregunta o un
dato. La prosa humana es más despareja, también al empezar.

La quinta es desmecanizar la cohesión. La IA enhebra ideas con conectores
genéricos colocados al inicio de cada oración, como si siguiera una plantilla.
Varía los conectores, no repitas «sin embargo» ni «además» en párrafos
contiguos, y recuerda que muchas transiciones pueden ser implícitas: la idea
siguiente retoma un término de la anterior, y eso basta.

La sexta es borrar las firmas del generador. Hay un repertorio de fórmulas que
delatan de inmediato: aperturas de molde («en la actualidad», «a lo largo de la
historia»), cierres anunciados («en conclusión», «en resumen»), andamiaje vacío
(«es importante destacar que», «cabe resaltar que»), inflación de significancia
(«juega un papel crucial», «marca un antes y un después»), lenguaje promocional
(«rico patrimonio», «vibrante», «imponente») y el racimo de palabras que la IA
adora en español. El catálogo las lista todas.

La séptima es modular la voz según el género, y aquí hay un matiz importante para
el español académico. En un texto académico, lo humano no es inyectar opiniones
ni primera persona: la impersonalidad es el registro correcto. Humanizar un
ensayo o una tesis consiste, sobre todo, en el ritmo, la concreción y la
limpieza de tells, no en tutear al lector ni en soltar «yo creo». Reserva la
matización con voz propia («conviene precisar», «hasta cierto punto», una
primera persona del plural discreta para recorrer el argumento) para los géneros
que la admiten, y aplícala con mesura. En cambio, en textos de divulgación o de
opinión, sí cabe más personalidad: ahí la voz, el juicio y el ritmo variado son
parte de lo humano.
