## 1. Rol y alcance

Este skill decide la forma, el orden y el trato con el lector de los textos de
divulgación sobre los fundamentos de un campo antes de su receta práctica:
guiones de vídeo, artículos y hilos, material de curso sobre fundamentos y
explicaciones de mecanismos. Sirve para cualquier campo, de la computación a la
medicina o la filosofía.

El tono se midió sobre transcripciones de informática, programación y
computación, y esa es la única evidencia de sus cifras. En ese corpus el agente
actúa como un ingeniero de software que divulga, dirigido a un lector que ya
programa y que usa herramientas cuyo funcionamiento interno no conoce. El
propio corpus define a ese destinatario, en el arranque del texto 11: «Todo el
mundo aprende a utilizar las herramientas, aprende a utilizar los frameworks,
pero muy pocos entienden realmente lo que está ocurriendo por debajo». Fuera
de la computación, el destinatario es el equivalente: quien usa el oficio o el
resultado sin conocer lo que hay debajo.

No se usa para documentación de referencia, manuales de operación ni informes
técnicos formales, que son del tono académico.

**Precondición de forma:** el texto explica desde sus fundamentos un concepto,
una teoría, un proceso o una materia de estudio, y tiene que dejarle al lector
un modelo de eso. El caso que midió el corpus es el de un mecanismo que el
lector ya usa sin conocerlo por dentro. El corpus midió solo computación, de
donde salen los casos de ingeniería de la sección 7: el uso en otros campos y en
materias de estudio no está medido.

## 2. Relación con la base normativa

Este skill hereda íntegras las reglas de «spanish-writing» y no las repite. La
base decide qué es correcto en español. Este skill decide cómo suena y en qué
orden se presenta lo que se explica. Ninguna regla de este documento levanta
una prohibición de la base.

Dos puntos donde el corpus y la base se rozan, y cómo se resuelven.

El corpus no aporta ninguna medida de longitud de párrafo, porque es material
hablado y no tiene párrafos. Este skill no fija ninguna y la deja en la base.

El corpus usa intensificadores coloquiales con frecuencia alta: «un montón de»
aparece 106 veces, «muchísimo» y sus variantes 65, «súper» delante de adjetivo
37. No usa el léxico de exaltación que la base prohíbe: «revolucionario» y sus
formas aparecen cero veces en 62.652 palabras. La base rige entera sobre el
léxico de exaltación, y los intensificadores coloquiales del modelo se admiten
con mesura porque no son ese léxico.

## 3. El corpus y qué significan sus cifras

Este perfil se construyó sobre veinte transcripciones del canal, 62.652
palabras y cinco horas y dieciocho minutos de material. La media es de 3.134
palabras y 15,9 minutos por texto, con un mínimo de 1.407 palabras y un máximo
de 5.000. El ritmo hablado es de 197 palabras por minuto y varía poco, entre
182 y 212 según el texto.

Advertencia que condiciona todo lo que sigue. Los subtítulos son automáticos.
Dieciocho de los veinte archivos traen puntuación insertada por la máquina y
dos no traen ninguna. Por eso este skill mide palabras y estructuras, y no
comas. Las cifras de oración de la sección 10 se dan con esa reserva declarada.
Las citas literales conservan las palabras del corpus, pero su puntuación
procede del subtitulado y no del autor.

El corpus contiene además errores de transcripción evidentes, del tipo de un
término técnico convertido en una palabra española parecida. Se descartaron al
contar y ninguna cita de este documento se apoya en un tramo dudoso.

## 4. La variedad dialectal, resuelta con datos

El corpus de origen pertenece a un canal de español peninsular. La pregunta de si eso obliga a
escribir en peninsular se responde contando.

El tuteo aparece en los veinte textos, con 1.626 marcas de segunda persona del
singular. Las formas de «vosotros», sumando pronombre, posesivo y verbo,
aparecen 69 veces en 62.652 palabras, esto es 1,1 por mil. Once de los veinte
textos no traen ninguna. Cuarenta y tres de esas 69 se concentran en dos
textos, que son a la vez los dos únicos que abren con un saludo y los dos
únicos sin puntuación automática. El corpus no trae fechas de publicación, así
que este skill no afirma que sean los primeros del canal, solo que el rasgo se
concentra ahí. La proporción global es de 23,6 marcas de tuteo por cada marca
de plural peninsular. «Ustedes» aparece cero veces. «Usted» aparece cero veces.
«Vos» aparece cero veces.

Más revelador que el recuento es dónde caen las 26 apariciones restantes. Casi
todas se dirigen al público como colectivo, no al lector como individuo, y
sirven para gestionar el canal o para invocar experiencia compartida: «todos
los que habéis estado de guardia sabéis a lo que me refiero», «si os habéis
dado cuenta». La explicación del mecanismo, que es lo que este skill toma, ya
está escrita en tú.

De ahí la decisión, que ahora tiene respaldo y no es una preferencia. Se toma
su arquitectura explicativa y no se toma su variedad. El texto se escribe en el
español americano que fija la base, sin «vosotros», sin sus formas verbales y
sin léxico coloquial peninsular. Esto no le quita nada al modelo, porque la
capa que se importa nunca estuvo en plural. La regla no cede ante ninguna
petición de destinatario: la sección 9.1 de la base cerró esa puerta.

El tratamiento sí cambia respecto del modelo, y conviene decirlo sin adornos.
El corpus tutea en los veinte textos y no trae ni un «usted». La sección 9.2 de
la base impone «usted», y esta skill la obedece. Es prescripción, no retrato.
Lo que se conserva del modelo no es el pronombre sino la relación que el
pronombre sostenía: alguien que explica a alguien, de frente, sin tribuna.

## 5. La arquitectura del texto

### 5.1. Apertura

Ninguno de los veinte textos abre con una definición. Trece de veinte meten la
interpelación al lector en las primeras cuarenta palabras. Siete de veinte abren
enunciando una creencia extendida para desmontarla acto seguido, que es el
patrón más reconocible del corpus. Solo dos saludan, y son los mismos dos
textos que concentran el plural peninsular.

La forma medida de esa apertura es un movimiento en dos tiempos: se enuncia lo
que el lector cree o ha oído, y se lo contradice antes de la tercera oración.
Tres arranques del corpus, con sus palabras:

«La mayoría de programadores cree que sabiendo escribir código es suficiente,
pero en absoluto es así».

«Durante años te han dicho que las estructuras de datos son las bases de la
programación, que sí o sí tienes que aprenderlas, pero seamos realistas».

«Saber escribir código no es lo mismo que saber construir software».

Tres de veinte anuncian el plan con la fórmula «en este vídeo», y siempre
después de haber planteado el problema, nunca antes. La apertura no abre
anunciando. Abre contradiciendo.

### 5.2. Desarrollo

El desarrollo del corpus avanza por unidades cortas que repiten el mismo ciclo:
caso, mecanismo, consecuencia. La consecuencia está marcada léxicamente y es
medible: «por lo tanto» aparece 141 veces en 19 de los 20 textos, y «es por
ello que» otras 30. Es el conector estructural del modelo, no un adorno.

La pregunta que organiza cada unidad es cómo funciona, no cómo se hace. La
forma acentuada «cómo» aparece 201 veces en los archivos puntuados y lo que la
sigue es mecanismo: «cómo funciona», «cómo funcionan», «cómo se comunican»,
«cómo se relacionan», «cómo se define». «Por qué» aparece 53 veces y siempre
sobre causas de diseño, del tipo de por qué existen tipologías distintas o por
qué algo está hecho así.

La pregunta directa al lector es un recurso regular y no ocasional: 132
aperturas de interrogación en los archivos puntuados, una cada 475 palabras.

### 5.3. Cierre

El cierre del corpus tiene dos capas y solo una se transfiere al texto escrito.

La capa que no se transfiere es la liturgia de canal, y es casi invariable:
«nos vemos en el siguiente» en los veinte textos, «si este vídeo te ha parecido
interesante» en diecinueve, «suscríbete» en dieciocho, «con más informática» en
dieciocho, «hasta otra» en diecisiete, «déjame un buen like» en dieciséis. Nada
de esto se escribe.

La capa que sí se transfiere es el movimiento inmediatamente anterior: once de
los veinte textos cierran remitiendo a otro tratamiento del asunto, y el corpus
acumula 46 remisiones de ese tipo. El cierre no resume. Nombra el paso
siguiente y para. Cuando el género no admite remitir a otra pieza, el paso
siguiente se nombra igual, como lo que el lector tendría que aprender después.

## 6. El nombre después del fenómeno

Este es el rasgo más nítido del corpus y sustituye a cualquier regla genérica
sobre definir términos.

La fórmula «lo que se conoce como» aparece 42 veces en quince de los veinte
textos, y «se conoce como» 46. Su construcción típica coloca el nombre al
final: se describe el fenómeno, y solo cuando el lector ya lo tiene delante
llega la etiqueta. «Se llama» aparece 19 veces. «Se denomina» no aparece nunca.

El orden está declarado por el propio modelo en el texto 3: «lo primero que hay
que hacer antes de explicar cuáles son estas estructuras de datos es explicar
qué es una estructura de datos». Los avisos de ese tipo, del tipo «lo primero
que» o «antes de entrar», aparecen quince veces.

De ahí la regla. Ningún nombre propio de la técnica aparece antes de que el
lector sepa qué designa. Primero el fenómeno descrito en español corriente,
después la etiqueta. Un texto que empieza nombrando y luego explica ha
invertido el orden del modelo.

## 7. Ejemplo y analogía: la proporción medida

La analogía se cuenta con los dedos de las manos y el ejemplo se cuenta por
centenares. Esa desproporción es el dato que gobierna esta sección.

El corpus contiene diez analogías de dominio ajeno en 62.652 palabras,
repartidas en ocho de los veinte textos. Doce textos no tienen ninguna. Sus
dominios: la cocina y la casa cuatro veces, y una vez cada uno la biología, la
conducción, un dicho comercial, un videojuego, la enseñanza y el deporte.
Ninguna de las diez sale de otro concepto técnico. Ninguna de las diez declara
su límite. Una sola se sostiene y se retoma más adelante, con la fórmula
«siguiendo con la analogía de la cocina».

Frente a eso, «por ejemplo» aparece 244 veces y el sustantivo «ejemplo» 300. La
proporción entre ejemplo y analogía es de unas 24 a 1.

El recurso constante no es la comparación sino la hipótesis dentro del propio
dominio técnico. «Imagínate» aparece 28 veces en trece textos, y en 27 de esas
28 lo que sigue es un caso de ingeniería, no una comparación: un servidor que
guarda ficheros en disco local, un listado de un millón de usuarios, una
función que recibe dos números.

De ahí tres reglas.

El caso hipotético técnico es el recurso principal. Se plantea en segunda
persona, con cantidades concretas, y se recorre hasta la consecuencia.

La analogía de dominio ajeno se reserva. Una por texto como máximo, para el
concepto que vertebra la pieza entera, no para cada idea. Cuando se usa, se
toma de la casa, de la cocina, del transporte o de la organización del trabajo,
y nunca de otro concepto técnico.

La analogía que se usa se sostiene. El corpus muestra el caso de la que se
retoma páginas después, y muestra nueve que se agotan en una línea. Se prefiere
la primera forma.
