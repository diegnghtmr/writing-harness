# Cómo se mejora el arnés

Este archivo es el modo **mejorar**. El modo **usar**, que es escribir un texto
con las skills puestas, está en [AGENTS.md](AGENTS.md) y no toca ningún archivo
de acá.

Quien llegó buscando cómo escribir un texto tiene que volver a AGENTS.md. Si
hay que agregar un tono, mover una regla, incorporar un corpus o corregir una
cifra, es acá.


## Lo único que no se negocia

Cuatro reglas. Todo lo demás de este archivo son consecuencias de estas cuatro.

### 1. Un hecho vive una sola vez

Si un hecho está escrito en dos sitios, se van a desincronizar y nadie se va a
enterar. Ya pasó, y varias veces: la raya estaba prohibida en una skill,
permitida en otra y marcada como señal de IA en una tercera; la prohibición del
punto y coma se perdió al reescribir un ítem; el README afirmaba una cobertura
que había cambiado dos versiones antes.

Cuando dos gates necesitan el mismo dato, el dato se va a un módulo llano y los
dos lo leen. `evals/retiradas.ts` y `evals/registro.ts` existen por esto.

### 2. Todo gate falla en las dos direcciones

Un gate que solo comprueba que algo esté presente no distingue entre estar bien
y no mirar nada. Una regla nueva que cubre un ítem obliga a borrarlo del
registro de cobertura; borrar un ítem de la prosa obliga a sacar la regla. Las
dos direcciones, siempre.

### 3. Un gate se prueba rompiéndolo

Escribir el test y verlo pasar no prueba nada: puede estar pasando porque no
mira. **Antes de dar por bueno un gate, se rompe a propósito lo que dice vigilar
y se comprueba que falle.** Después se restaura.

Este repositorio tiene la costumbre de dejar el canario escrito como test, para
que el día que alguien afine el patrón se entere de si lo afinó de más. Ver
`evals/correspondencia.test.ts`, que caza cada clase de cita rota, y
`evals/separacion.test.ts`, que comprueba que su guardián siga disparando.

### 4. Lo generado se regenera, nunca se edita

| Archivo | Cómo se rehace | Qué lo protege |
|---|---|---|
| `evals/cobertura.ts` | `node --experimental-strip-types evals/gen.ts` | El CI lo regenera y compara |
| `src/corpus.ts` | `node --experimental-strip-types scripts/manifiesto.ts --desde <ruta>` | La huella del archivo entero |
| `src/mediciones.ts` | `node --experimental-strip-types scripts/medir.ts --desde <ruta>` | La huella del archivo entero |

Los dos últimos no se pueden regenerar sin el corpus, y el corpus se borra. Por
eso su gate es distinto: se comparan consigo mismos. Una edición a mano los
rompe, incluida la que sustituye un sha256 por otros sesenta y cuatro
hexadecimales con buena pinta.


## Antes de tocar nada

```bash
node --test "evals/*.test.ts"
```

Verde antes de empezar. Si ya estaba rojo, eso es lo primero, y ese rojo no
viene del cambio nuevo.


## Agregar un tono

Son ocho pasos y siete tienen gate. Correr la suite después de cada uno dice qué
falta, así que la lista es para saber qué viene, no para reemplazarla.

**El orden importa por una razón concreta:** el paso 6 mide contra el corpus cada
expresión que la prosa entrecomilla, así que el `SKILL.md` tiene que existir
antes de correr los generadores.

### 1. La skill

`skills/<id>-writing/SKILL.md`. El identificador del tono más `-writing`, y sin
acentos ni dígitos: varios gates lo buscan con `[a-z-]+`, que no acepta el «7» de
`apa7-espanol`. Por eso el perfil de APA se llama `apa-espanol`.

Lleva, en este orden: frontmatter con `name`, `description` y `metadata` (con
`author` y `version`); **el bloque «Antes de seguir»** justo tras el título,
tal cual está en `evals/puerta.test.ts`; y **el contrato de uso** (`## Contrato
de uso`, con Activación, Referencias, Mapa, Pasos y Entrega), que no enuncia
reglas propias: solo apunta a las secciones de `references/` con la forma que
fijan `evals/contrato-de-uso.test.ts` y `evals/contrato-textual.test.ts`. En
`references/*.md` viven las secciones numeradas: la sección 1 con qué decide
ese tono y **la precondición de forma al final**; la relación con la base; qué
se midió y qué no vale de esa medición; el ritmo en cifras; la voz; la
estructura; los recursos; el formato de entrega; **la lista de verificación
numerada** con ítems `N. ¿…?`; y las fuentes, con el corpus, las mediciones y
lo que quedó sin verificar.

Siete cosas que un gate va a rechazar: la raya o el guion largo en cualquier
parte, nombrar al verificador o a Node, nombrar un modelo o un fabricante,
hablar del desarrollo de este proyecto, no declarar la precondición de forma en
la sección que la entrada dice, una `description` de más de 1024 caracteres, y no
abrir con el bloque que manda a cargar la base.

**El bloque existe porque un anfitrión elige la skill por su descripción.** Uno
cargó un tono suelto, sin la base, y aplicó la forma sin la normativa ni el
enrutamiento que la eligen: el tono dice que hereda las reglas de la base y no
las repite, y heredar de algo que nadie cargó es no tener nada. La descripción
no podía arreglarlo, porque a los tonos más largos no les queda margen. El
primer párrafo del cuerpo sí, porque llega entero en cuanto la skill se carga.

**Y la que ningún gate mide del todo: la skill tiene que mostrar el registro,
no solo describirlo.** Es el defecto más caro de los que han pasado, porque el
verificador no lo ve y la skill parece completa. Un tono llegó con la mitad
cuantitativa impecable, medias y medianas y proporciones, todas medidas, y sin
un solo fragmento de prosa escrito en el registro que describía. Quien tenía
que usarlo no tenía contra qué contrastar lo que estaba escribiendo, y lo
encontró una persona leyendo, no la suite.

Una cifra dice cuánto y no dice cómo. «La mediana está en 25 palabras» no le
enseña a nadie a construir un periodo de este registro y no de otro. Al lado de
cada movimiento va la muestra: el par de versión mala contra versión buena, el
fragmento citado, la tabla de qué se dice en vez de qué. `evals/muestras.test.ts`
pide tres fragmentos como piso, y tres no hacen una buena skill: solo impiden la
que no muestra ninguno. Lo que hace útil a una skill sigue siendo lectura.

**Se lee el corpus primero y se cuenta después, nunca al revés.** Es la lección
más cara de este proyecto y costó tres rondas en el mismo tono. La primera
versión midió cuatro rasgos, todos de tamaño: longitud de oración, longitud de
párrafo, persona y densidad de conectores. Salió una skill con las cifras
correctas que describía el registro por fuera, y el usuario la rechazó dos veces
seguidas antes de que quedara claro por qué.

**Una medición de tamaño no descubre una maquinaria.** Un promedio dice cuánto
mide una oración; no dice con qué está pegada a la anterior, y eso último es lo
que hace que un registro suene como suena. Los cuatro rasgos que faltaban
aparecieron leyendo el corpus de corrido, no corriendo otro contador: que el
texto se reformula a sí mismo cada tantas páginas, que corrige reemplazando
dentro de la misma oración con «no X, sino Y», que enumera con ordinales dentro
del párrafo y jamás con viñetas, y que el léxico alto es deliberado y no un
descuido.

El orden que funciona es este. Primero se lee un apartado entero de corrido,
subrayando cada vez que una oración se engancha con la anterior de un modo que
uno no habría escrito. Después se convierte cada subrayado en algo contable y se
mide sobre el corpus completo. La lectura propone y la cuenta confirma o
desmiente; saltarse la lectura deja una skill que solo sabe de longitudes.

Los rasgos que casi siempre faltan cuando se midió sin leer: con qué nexos se
arma el periodo largo, qué par de formas elige el registro y cuál descarta, cómo
entra cada posición nueva respecto de la anterior, si el texto se traduce a sí
mismo, cómo corrige, cómo enumera, de qué altura es el léxico, y **qué es lo que
el corpus no dice nunca**, que es lo mejor medido de todo porque son ceros
contados y no proporciones interpretadas.

**Y una advertencia sobre el registro alto.** La tentación es tratar la palabra
culta como ruido del corpus y prohibirla. En este tono se hizo, y fue un error
que hubo que revertir: el corpus tiene una palabra de registro alto cada
trescientas, que es aproximadamente una por párrafo largo, y quitarlas todas
dejaba un resumen escolar con las longitudes correctas. Lo que sí se prohíbe es
el adjetivo que no cambia lo que la oración dice, porque la base ya lo rechaza.
La línea está en la clase de palabra: el registro alto de una prosa entra por el
sustantivo y por el verbo, casi nunca por el adjetivo.

**Los ejemplos son sobre el asunto del corpus.** Es la regla que faltaba y su
ausencia costó cinco rondas. Una skill se ilustró entera con ejemplos sobre un
terremoto, cuando su corpus era un informe sobre la mentira, y el daño fue doble.
El primero es de enseñanza: un ejemplo fuera del hábitat del registro no se puede
contrastar contra nada, porque nadie escribió nunca así sobre ese tema, y quien
lo lea aprende una imitación de segunda mano. El segundo es peor y se midió: el
asunto elegido coincidía con el de la batería de pruebas del proyecto, de modo
que quien tenía que escribir la prueba encontraba en la skill párrafos
terminados sobre ese mismo tema y los reusaba. Tres textos seguidos repitieron
sus frases casi palabra por palabra, y durante tres rondas eso se leyó como que
la skill transmitía bien.

La regla es corta: **los ejemplos tratan del mundo del corpus, y no son
transcripciones suyas.** Prosa nueva sobre el mismo asunto. Ni citas, ni
referencias, ni el documento nombrado, que eso es otra cosa y sigue prohibido.

`evals/asunto.test.ts` la comprueba, y conviene saber qué puede y qué no.
Comprueba que el asunto esté declarado en `evals/asuntos.ts` y que las muestras
lo toquen. No puede deducirlo: se intentó por el manifiesto del corpus y por una
lista escrita a ojo, y las dos fallaron sobre la medición, con el detalle
anotado en ese archivo. Por eso **el asunto lo declara quien construye el tono**,
que es el único que tiene el corpus delante. Un tono nuevo sin declaración no
pasa el gate, y la lista de los que quedaron sin declarar solo puede encoger.

**Un techo sin piso se lee como permiso.** Es el defecto que más veces se
repitió, y siempre con la misma forma: la prosa declara una media, o dice que un
rasgo «cabe holgado» bajo el límite de la base, y no pide un mínimo de nada. Lo
que no se pide, converge. Pasó tres veces en el mismo tono y en tres rasgos
distintos: los párrafos salieron todos del mismo tamaño porque había media y
piso pero ninguna exigencia de dispersión; el punto y coma cayó a una de cada
treinta oraciones porque la prosa decía dónde estaba el techo y nunca dónde
estaba el suelo; y los párrafos dejaron de abrir con conector porque la cifra
del corpus estaba escrita y nadie la exigía. **Todo rasgo que la prosa declare
como densidad necesita un piso medido, y el piso va lejos de lo medido para que
acuse al texto que abandonó el rasgo y no al que respiró.**

**Para extraer un tono conviene leerlo con ojos que no sean los propios.** El
riesgo de la tercera relectura del mismo corpus es encontrar lo que uno ya
escribió. Lo que funcionó fue mandar a leer el mismo apartado a varios lectores
independientes, cada uno con un encargo distinto —cómo está armada la oración,
cómo avanza el párrafo, qué léxico y qué fórmulas fijas—, sin acceso a la skill
existente y con la obligación de citar literal y de contar. Después se cruza:
lo que dos encuentran por separado es un rasgo, lo que dice uno solo es una
hipótesis, y **todo lo que entre a la skill se vuelve a contar con la mano
propia antes de escribirlo**. En esa ronda salieron cuatro rasgos que tres
lecturas anteriores no habían visto, y dos afirmaciones de la skill que había
que corregir porque contarlas las desmentía.

**Un tono no puede exigir lo que la base castiga.** Un tono se suma a la base y
no la corrige, así que cuando el corpus trae un rasgo que la base prohíbe, ese
rasgo se saca del tono y se dice en la prosa que se sacó. Pasó con dos enlaces
de cierre que el corpus usaba y que la base rechaza con severidad error: la
regla del tono los pedía y la de la base los castigaba, de modo que la
instrucción se contradecía a sí misma y el que la leyera no sabía cuál obedecer.
`evals/colision.test.ts` corre ese cruce sobre todas las listas de tono cada
vez.

**Un tono es la forma de redactar, y nada más.** Es la confusión que más veces
se ha colado, siempre por el mismo camino: se mide un corpus, y con la forma se
arrastra de qué estaba hecho ese corpus. Un tono medido sobre un informe con
encuestas y entrevistas terminó pidiendo un testimonio citado y una referencia
para volver a cada dato. Ninguna de las dos cosas es la manera de escribir.

La prueba para saber de qué lado cae algo es corta. **Si cambiándolo la prosa
suena igual, no era tono.** Que la norma de cita pase de una a otra no cambia
ninguna oración; que el material sea una entrevista o una segunda serie de
medición tampoco. En cambio, que la cifra vaya sola o venga con de qué es
fracción sí cambia la oración, y por eso eso sí es tono.

De ahí salen dos maneras de decir lo mismo, y solo una sirve:

Incorrecto: ¿Cada testimonio trae su código para volver a él?
Correcto: ¿Cada cita dice de quién es la voz?

`evals/muestras.test.ts` lo vigila sobre las listas de verificación, que es
donde un tono dice qué hay que comprobar. Nombrar el corpus al decir de dónde
salieron las cifras es legítimo y varias skills lo hacen; pedirle al que escribe
que consiga ese material, no.

**Lo que no va en una skill:** cifras de errores contra las reglas, nombres de
gates, rutas de este proyecto, la palabra «repositorio» y cualquier cosa que
solo tenga sentido con el verificador delante. Una skill tiene que servir en una
máquina donde este programa no existe. Si al escribirla aparece una frase que
solo se entiende sabiendo cómo está hecho el arnés, esa frase va en
`CONTRIBUTING.md` o en un comentario del código, nunca en la skill.

**Ese último límite es del instalador de skills, no de este repositorio, y por
eso conviene saber de dónde sale.** Seis de las catorce skills fueron rechazadas
al subirlas por pasarlo, y ninguna lo sabía: la descripción es el único campo
que crece solo, cada vez que un tono aprende a distinguirse mejor de sus
hermanos. `evals/frontmatter.test.ts` lo vigila, y avisa además cuando una queda
a menos de sesenta caracteres del techo, para que agregar una frase sea una
decisión y no una sorpresa al subir. La cuenta es sobre el valor plegado del
escalar `>`, con las líneas unidas por un espacio, y en caracteres y no en
bytes: en español, los acentos y las comillas angulares ocupan dos bytes cada
uno.

### 2. Las reglas

La entrada en `TONES` de `src/rules.ts`. Cada regla es un objeto plano, sin
comportamiento, y cita en `source` la sección de la skill que la enuncia y en
`checklist` el ítem literal que hace cumplir.

Toda regla de ritmo declara su `gobierna` o `assertDominios` la caza. Toda regla
tiene que reclamar al menos un ítem que exista de verdad.

Todo tono declara su `registro` (`formal` o `divulgacion`), o `assertRegistros`
lo rechaza. Las reglas de la base que llevan `registros` solo corren en los
tonos de ese registro: así «por ende» avisa en divulgación y no en un texto
formal.

**Una regla que nadie puede incumplir no es una regla.** Hay un gate que le pasa
a cada tono un texto plano de doce oraciones iguales y exige que diga algo: un
tono mudo reparte texto entre skills que dan todas el mismo veredicto.

### 3. Los ítems que la base ya mide

Si la skill declara «sin tuteo» o «sin artefactos de canal», eso ya lo miden
reglas de la base. El ítem se agrega al `checklist` de esa regla, no se duplica
en una regla nueva.

**Este es el único paso sin gate, y por eso es el que esconde defectos.** Nada
automático dice que un ítem nuevo repite una prohibición existente: hay que
leerlo. Al escribir el duodécimo tono se encontró así un ítem de `solitario` que
llevaba tiempo anotado como criterio, es decir como algo que solo una persona
puede juzgar, cuando dos reglas ya lo medían.

### 4. La ruta y la categoría

`src/categorias.ts`, `src/rules.ts` y `src/enrutamiento.ts`: cada tono declara su
`categoria` en `TONES` (una de las seis categorías con corpus de
`src/categorias.ts`), figura en `CATEGORIAS[cat].tonos` y tiene su entrada en
`RUTAS` con su `ancho`, sus cláusulas `exige` y `suma`, y el rasgo nuevo en
`RASGOS` y `Rasgos` si hace falta uno. Una categoría nueva exige corpus (L21) y
demanda real (D19): `assertCategorias` rechaza cualquier categoría vacía o tono
huérfano.

El enrutador decide en dos pasos (categoría y luego tono dentro de ella) con
rasgos de tres valores (`si`, `no`, `desconocido`), puntuación y desempate
determinista: más exigencias cumplidas, opción más estrecha según `ancho` (que
reaprovecha el orden de estrecho a amplio de `RUTAS`) y orden alfabético. Nunca
existe respaldo silencioso (D18): sin `proposito` sale con código 2; si ninguna
categoría reclama el pedido con al menos un rasgo explícito devuelve «fuera de
catálogo»; y si una categoría reclama el pedido pero ningún tono dentro de ella
coincide, conserva la categoría y devuelve «tono por decidir» listando los
tonos de esa categoría para preguntar al usuario.

Un rasgo dice qué hace el texto por su lector, nunca el ámbito del pedido.
`academico` se retiró por eso. Un rasgo que ninguna ruta consulta es decorativo
y `rasgosSinRuta` lo caza. La ayuda del comando sale directamente de `CATEGORIAS`
y `RUTAS`.

**La batería de pedidos y el gate de cobertura vigilan el enrutador.**
`evals/pedidos.ts` trae pedidos típicos (con su `proposito`, `registro`, rasgos
de tres valores, categoría y tono esperados, con `tono: null` cuando queda
«tono por decidir» y ambos en `null` cuando queda fuera de catálogo).
`evals/cobertura-enrutador.test.ts` comprueba por separado que no haya pedidos
sin categoría ni marca, respaldos silenciosos (incluido cualquier reclamo de
`reclamadoPor` ausente en la entrada), categorías sin tono en estado enrutado,
ganadores sin reclamo respaldado por la entrada, ni categorías o tonos
inalcanzables, cuenta los estados explícitos «tono por decidir» y «fuera de
catálogo», y lo verifica con canarios que mutan `CATEGORIAS` y `RUTAS` de
verdad. `evals/sesgo.test.ts` vigila que cada pedido conserve su destino, su
categoría y su tono anotados, que todas las categorías y los trece tonos sean
alcanzables, y que el reparto se informe como diagnóstico exacto sin techos
fijos; `npm run sesgo` imprime ese reparto por categoría y por tono.

Al agregar un tono o cambiar una ruta, el test dice qué pedidos cambiaron. Si el
cambio es a propósito, se anota el nuevo destino con su motivo. Si el tono nuevo
no recibe ningún pedido, se suman pedidos de su forma, con los rasgos que el
pedido dice y nunca con los que arreglan la cifra.

### 5. La tabla de la entrada

`skills/redactar-espanol/references/enrutamiento.md`: la fila de la tabla y el
paso de la lista numerada. El campo `cuando` de la ruta cita literalmente un
fragmento de la celda «Cuándo se usa», y el gate lo comprueba en las dos
direcciones.

Renumerar la lista es correcto. Renumerar archivos que ya existen no lo es: un
número que se corre arrastra al nombre a mentir.

### 6. El corpus

Si el tono se midió sobre un corpus, ese corpus entra al registro **antes de que
se borre**, con los dos generadores. La ruta que se pasa con `--desde` tiene que
contener solo carpetas de corpus, una por skill, porque el script recorre cada
subdirectorio entero.

```bash
node --experimental-strip-types scripts/manifiesto.ts --desde <ruta>
node --experimental-strip-types scripts/medir.ts --desde <ruta>
```

**Los archivos del corpus se numeran: `01-`, `02-`, y así.** No es cosmetica.
`scripts/medir.ts` selecciona por ese prefijo, y un archivo sin él no se mide.
Como el manifiesto sí lo registra, un corpus mal nombrado queda con su huella
puesta y sin ninguna medición detrás, que es la peor de las dos mitades.

Los dos conservan lo que no pueden volver a producir: el corpus que está en disco
se vuelve a medir y el que no está se copia tal cual, y la corrida imprime cuáles
heredó. `scripts/fusion.ts` tiene la regla y `evals/fusion.test.ts` la comprueba
en las dos direcciones.

Después hay que pegar las huellas nuevas en `evals/corpus.test.ts` y
`evals/mediciones.test.ts`. Los dos tests reportan el valor recibido cuando
fallan, y ese es el que va.

### 7. El registro de cobertura

```bash
node --experimental-strip-types evals/gen.ts
```

Imprime los ítems nuevos para revisarlos uno por uno. Todos entran como
`criterio`, y ascender uno a `mecanizable` es una decisión que se toma leyendo,
no algo que el generador haga solo.

### 8. Las cifras

Los recuentos grabados de `correspondencia`, `alcance`, `ritmo`, `mediciones` y
`corpus`, y las cifras del README, de AGENTS.md y de `docs/`.

**Y la regla que hace que esto no se repita: una cifra que aparece en la
documentación se lee del sitio donde se mide, no se copia.** Si no hay gate para
la cifra que se escribe, el trabajo incluye ponerlo. Cinco afirmaciones
envejecieron por no tenerlo.


## Agregar una regla

Una regla nueva sale de una declaración que ya está en la prosa y nadie mide. El
camino inverso, inventar la regla y después escribir el ítem, produce reglas que
no gobiernan nada.

1. Se busca el ítem en `evals/cobertura.ts`. Si está como `criterio` y se puede
   medir, ese es el candidato.
2. Se escribe la regla en `src/rules.ts` con su `source` y su `checklist`.
3. Se regenera `cobertura.ts`: el ítem tiene que desaparecer de ahí solo.
4. Se escribe el test en las dos direcciones y **se rompe la regla para verlo
   fallar**.
5. Se actualizan los recuentos.

Si ninguna clase de regla existente sirve, se agrega una clase. Están en
`src/rules.ts` como variantes de la unión `Rule`, y `assertRules` comprueba la
forma de cada una antes de usarla.

### La severidad

**La severidad se elige con cuidado.** Un error no se entrega. Una advertencia
sí, si quien escribe puede decir por qué el contexto la justifica.

La política tiene tres piezas y las tres las hace cumplir `evals/severidad.test.ts`:

1. **Solo es `error` una falta objetiva.** Son cuatro clases: un carácter
   invisible o un homoglifo, un artefacto de chatbot, una falta normativa y una
   pérdida de datos. Una regla nueva que bloquea tiene que caer en una de las
   cuatro, y se declara en `ERRORES_DECLARADOS` de `evals/severidad.ts` con su
   motivo. La pérdida de datos la ejerce `fidelidad-de-datos` (C30): una
   excepción declarada que no es una regla de `src/rules.ts` sino una
   comparación entre dos textos, y por eso se declara en `ERRORES_COMPARATIVOS`
   (ver «Las reglas que comparan dos textos»).
2. **La frecuencia de un rasgo de estilo es `warning` provisional.** Una sola
   aparición de un giro no prueba nada, y una cifra prestada o una que admite
   lectura literal no puede impedir una entrega. La regla lleva
   `calibracion: 'provisional'` hasta que sus umbrales salgan de P5 y P95 sobre
   un corpus humano del género. Entonces pasa a `calibrada`. El campo es
   opcional y `assertRules` rechaza cualquier otro valor. Las reglas de estilo
   que hoy son provisionales están en `PROVISIONALES`.
3. **Las prohibiciones de casa son cinco y las decidió el usuario.** `no-raya`
   (L19), `markdown-en-entrega`, `emojis-y-hashtags`, `espanol-peninsular` y
   `tratamiento-de-usted` (L44) conservan `error` porque son prohibiciones
   declaradas y deterministas de este repositorio, no normas de la RAE ni una
   prueba de que un texto sea de IA. Cada una está en `CASA` de `src/rules.ts`
   (la fuente única de verdad que `evals/severidad.ts` importa y vigila) con la
   decisión que la sostiene. El bloqueo es el valor por defecto; `--permitir`
   lee esa misma lista `CASA` para rebajar a `warning` (marcada y declarada en
   la cabecera del informe) únicamente las que el usuario autorice de forma
   explícita, y rechaza con código 2 cualquier falta objetiva, norma, regla de
   otra capa o identificador desconocido. Una prohibición de casa nueva no se
   agrega como `error`: se discute primero, y si se acepta, se cambia esta
   política.
4. **Las faltas de APA que bloquean no dependen de El Manual Moderno.** Las
   reglas del perfil de APA solo corren con `--pasada apa`. Bloquean las que el
   programa afirma con certeza, como una forma mal escrita de «et al.» o un DOI
   sin su forma, y se declaran de tipo `normativa`. Las que dependen del texto de
   esa edición, que no se pudo leer, o de una decisión de quien escribe, son
   `warning` provisional.

`numeros-en-espanol` y `mayusculas-de-titulo` no están en la lista. El usuario
decidió que ni bloquean ni corren: el formato de los números y la mayúscula de
título los decide el contexto del pedido, como APA o una guía institucional, y el
verificador no lo impone. Se retiraron de la base, y los ítems de la prosa que
las reclamaban pasaron a `criterio` con el texto reescrito para decirlo. El único
formato numérico que se mide es el separador decimal de APA, solo con ese perfil.

### Retirar una regla

El camino de agregar una regla, al revés. Se borra de `src/rules.ts`, y de
`evals/severidad.ts` en el sitio que la nombraba. Se reescribe la prosa que la
enunciaba para que diga lo que se decidió, y no se deja un ítem que prometa lo
que ya nadie mide. Se regenera `evals/cobertura.ts`: sus ítems entran a
`criterio`, y esa es la señal de que la prosa sigue declarando algo que ninguna
regla cubre. Se actualizan los recuentos de `correspondencia`, del README, de
`AGENTS.md` y de `docs/`. Y se agrega una prueba de que ya no marca, con el texto que antes
marcaba.

### El perfil de APA y las excepciones a la base

`apa-espanol` se pide como una pasada y no lo es. Vive en `PERFILES` de
`src/rules.ts`, no en `PASADAS`, porque una pasada es una capa de ritmo con su
variante en la prueba final con agentes reales, y el perfil no releva nada ni
tiene variante. `--pasada` acepta los dos (`CAPAS_PEDIBLES`).

Un perfil trae reglas propias, de la clase `apa-check` si cruzan el cuerpo con la
lista de referencias o miran una cita (cada una es una función de `src/apa.ts`),
o de la clase `apa-documento` si comprueban la maquetación y estructura de un
`.docx` o un `.tex` (`src/documento.ts`, con lectores sin dependencias en
`src/docx.ts` y `src/tex.ts`), y puede levantar tramos de reglas de la base con
`levanta`. Es la única forma de
excepción a la base, y tiene cuatro condiciones que `evals/apa.test.ts` hace
cumplir:

1. **Solo se levanta una prohibición de casa.** La regla de la exención tiene
   que estar en `CASA`. Una norma de la RAE no se levanta, ni por APA.
2. **Se levanta el tramo, no la regla.** La exención es un patrón con los flags
   `g` y `u` que cubre solo lo que el sistema exige, como `\d+–\d+` para un
   rango numérico sin espacios, de páginas o de años. Un patrón más ancho que su motivo deja pasar lo que el
   sistema no pide, y el canario de la prueba lo cubre.
3. **Sin pedir el perfil no actúa nada.** `rulesFor` copia la regla de la base y
   le agrega `exenciones` solo si el perfil se pidió. La base declarada nunca las
   trae, y una prueba lo comprueba.
4. **Lo que se levanta se dice.** La salida lo imprime al principio, con el
   motivo, para que un texto que pasó por una exención no se confunda con uno que
   pasó porque nadie lo miró.

Una exención nueva es una decisión del usuario. Se agrega con su motivo, con una
muestra que antes marcaba y ahora no, y con otra que sigue marcando.

**Límite conocido: negrita en varias líneas.** `markdown-en-entrega` no ve una
negrita que cruza un salto de línea ni la escrita con doble guion bajo. Se intentó
ampliar el patrón y bloqueó código y aritmética (`__init__.py`, `**/foo` en dos
líneas, `x**2 * y**2`), que es peor que el defecto. Queda como límite documentado,
y cualquier intento nuevo tiene que pasar `evals/u8-seguimiento.test.ts`.

**Límite conocido: cursiva anidada.** Con el perfil, una cursiva dentro de una
negrita se informa dos veces: el error de `markdown-en-entrega` por la negrita y el
aviso `apa-cursiva-en-prosa` por la cursiva. Si el anidamiento cruza líneas puede
escaparse o repetirse. Tampoco se corrige: arreglarlo exige leer Markdown con
estado, y un patrón por línea no lo hace sin falsos positivos.

**Un apellido que es mes, día o estación.** Son dos reglas de la base, armadas
con las mismas formas en `src/rules.ts`, y nunca marcan la misma palabra. Las dos
valen con y sin `--pasada apa`: es una norma y no una exención del perfil.

Los patrones no enumeran formas de citar: cada vez que se intentó, faltaba alguna.
Miran si detrás de la palabra hay un año.

1. **Apellido seguro: no se marca.** La palabra pegada a «et al.» («El estudio de
   Abril et al. (2021)») y la entrada de «Referencias» («Abril, B. (2020).»).
2. **Fecha segura: `mayusculas-de-calendario` (error).** Pegado delante va un
   artículo o «en», «de», «durante», «desde», «hasta», «entre», «para», «hacia» o
   «tras», y detrás no sigue otro nombre, solo o unido con «y» («el 15 de Abril
   (2020)»). O hay dos palabras de calendario en una lista («Marzo y Abril (2020)»,
   y también «marzo y Abril»),
   o un nombre con coma antes y un año después («(Bogotá, Abril, 2020)»). También
   cuando no sigue un año («Llueve cada Abril»).
3. **Duda: `calendario-dudoso` (warning).** Sigue un año, tras una coma o al abrir un
   paréntesis: «Según Abril (2020)», «(Pérez y Abril, 2019)», «(Carnaval y Agosto,
   2024)», «propuesto por Abril (2020)», «El pasado Lunes García et al. (2020)»,
   «(como se citó en Abril, 2022)» o «(Abril, 2020)».

El error mira la palabra que sigue a una minúscula o a una coma; el aviso, además, la
que va pegada a «(» o «;». Ninguna mira la que sigue a un punto, porque puede abrir
oración: tampoco en «(cf. Abril, 2020)». Y «(Abril de 2020)» pasa, porque el aviso
exige la coma. Un número de cuatro cifras seguido de una palabra («2020 personas») o de
decimales («1250,50 euros») no es un año. Son límites conocidos, y hay tres más, que
cambian el error por aviso o al revés, pero nunca callan: un número al final de una
línea cuenta como año aunque la frase siga en la siguiente; «1300,1234» sin unidad
detrás se confunde con dos años pegados; y «(2020:45)», sin espacio, no se lee como
año, para no confundirlo con una hora.

El error tiene dos costos conocidos: marca aunque sea correcta la cita de dos autores
que se apelliden ambos como un mes, un día o una estación, y la de «El dato de Abril
(2020)», que se puede escribir «Según Abril (2020)».

### Las reglas que comparan dos textos

`fidelidad-de-datos` y `parrafos-conservados` viven en `src/fidelidad.ts` y se
activan con `--contra <original>`. No son una variante de `Rule`: una regla de
texto mira un texto, reclama un ítem de checklist y pasa por `assertRules`, y
estas miran dos y no reclaman ninguno. La política de severidad las alcanza igual
por `ERRORES_COMPARATIVOS` y `PROVISIONALES_COMPARATIVAS` de `evals/severidad.ts`,
que `violacionesComparativas` comprueba.

`fidelidad-de-datos` no es una excepción a «solo es error una falta objetiva»:
es una aplicación de ella, porque es pérdida de datos (D2). Bloquea porque
cambiar «1.200» por «1.300» no es un asunto de estilo. Cuatro decisiones que no
se ven en el código:

- **Se extrae por patrones, no por semántica.** Sin embeddings ni GPU, porque lo
  que se exige es identidad y no parecido. Cada categoría (cifras, fechas,
  unidades, nombres propios, citas) está definida en el comentario del patrón y
  en `docs/verificar.md`, con lo que no ve.
- **Una categoría nueva entra como una entrada de `Extraccion`, con su patrón, su
  clave de comparación y su etiqueta.** Y con un caso en `CASOS` de
  `evals/fidelidad.test.ts`: el canario relaja cada categoría y exige que ese
  caso deje de detectarse. Una categoría sin caso no se sostiene.
- **Un nombre se busca en el otro texto, no en su lista.** Un nombre solo al
  abrir oración no se extrae (no se distingue de una palabra común), así que
  comparar listas daría un falso «perdido» cada vez que el reescritor mueve el
  nombre al inicio.
- **`parrafos-conservados` es un aviso provisional** (D12): la propuesta no le
  da severidad. Si una decisión lo vuelve error, se cambia en `REGLAS_COMPARATIVAS`
  y la política lo vigilará.

El tope de dos rondas de diagnóstico con el detector (D11) lo impone el texto de
`humanizar-espanol`, no el verificador, que no cuenta rondas. Lo vigila
`evals/humanizar-salvaguardas.test.ts`, que también exige una sola definición de
la variabilidad de ráfaga.

### El anti-slop y la pasada de humanizar

El catálogo de señales de IA es de `anti-slop-espanol`, que corre siempre junto a
la base (D4), y `humanizar-espanol` conserva solo el ritmo. Son dos listas en
`src/rules.ts`: `ANTI_SLOP`, que no es una pasada y por eso no está en `PASADAS`,
y la pasada `humanizar`. `rulesFor` pone la primera siempre, y la segunda solo
cuando se pide.

Una señal nueva del catálogo sigue este camino:

1. Se mira si es ritmo. Una clase de `DOMINIO_POR_CLASE`, una racha, una apertura
   de párrafo o una apertura retórica (C4) es de la pasada. Todo lo demás es del
   anti-slop.
2. Entra a la lista que le toca, citando `anti-slop-espanol, patrón N` en
   `source`: el catálogo vive una sola vez, en `references/patrones-de-ia.md` de
   esa skill, aunque la regla sea de la pasada.
3. `assertDominios` lo vigila en las dos direcciones: el anti-slop no puede traer
   una regla de ritmo ni declarar `gobierna`, y la pasada que releva el ritmo
   de oración tiene que acotarlo por los dos lados.
4. Si es una de las señales del racimo (filas C2 a C9), va también a
   `PROVISIONALES` y a `SENALES_DEL_RACIMO`.

`humanizar-espanol` ya no declara patrones. Lo que lleva a fondo está en el
catálogo de otra skill, y su «Antes de seguir» manda a leerlo.

### El racimo y las frecuencias de documento

Dos clases de regla agregan medidas, y las dos son provisionales: `signal-cluster`
mira ventanas de párrafos y `document-frequency` mira el documento entero.

**`signal-cluster` (`racimo-de-senales`).** Es la única regla que bloquea por
coincidencia y la segunda excepción declarada a la política, decidida por el
usuario (L19, C11). Cuenta señales **distintas** dentro de una ventana, es decir, reglas distintas de
`senales`, y una misma regla repetida cuenta una vez. Una señal sola no escala.
Con `reforzarEn` (2) el aviso se refuerza y sigue siendo `warning`. Con
`bloquearEn` (3) el hallazgo es `error`, lista las señales y lleva la nota de
umbral provisional, porque los dos números salen de R17 y no de un corpus humano.
Cada señal suelta sigue siendo `warning`.

- **Pasaje.** Es una ventana deslizante de 3 párrafos consecutivos (`ventana`),
  según D3: «en el mismo pasaje». Si el texto tiene menos de 3 párrafos, la
  ventana es el texto entero. Se reporta la peor ventana, y el hallazgo nombra
  el rango de párrafos y las señales que contiene. Tres señales en los párrafos
  1, 5 y 9 no se combinan. **Las señales globales no cuentan en ninguna
  ventana.** Una regla que mide el documento entero (`humanizar-varia-longitud`
  y toda regla de clase de documento: banda, media, dispersión, proporciones,
  `must-contain`, `document-frequency`) no tiene pasaje: su hallazgo cae en la
  línea 1 por convención y contarlo allí completaba racimos falsos. Su propio
  aviso sigue donde estaba. El tamaño de la ventana es provisional (D1),
  igual que el 2 y el 3: se calibra con P5 y P95, no a ojo.
- **Qué cuenta como señal.** Las filas C2 a C9 de `PROVISIONALES`, que son
  `SENALES_DEL_RACIMO`. `violaciones` comprueba las dos direcciones: un
  `warning` de esas filas que no esté en la lista, o una señal que no sea de
  esas filas, falla.
- **Cuándo corre.** El racimo sigue declarado en `BASE_RULES` y corre siempre, y
  cuenta las señales que corren: las del anti-slop siempre y las de ritmo solo
  con la pasada. Es la decisión de U6: sus señales no rítmicas están siempre
  encendidas, así que la coincidencia de tres bloquea sin pedir `--pasada`.
- **Una señal nueva.** Se agrega a `PROVISIONALES` con su fila C y a
  `SENALES_DEL_RACIMO`, y las dos pruebas lo exigen juntas.
- **`assertRules` la comprueba.** Rechaza un racimo que no bloquea, que no es
  provisional, que refuerza desde menos de 2, que bloquea con menos señales que
  las que bastan para reforzar, que declara una ventana menor que 1, que repite una señal, que tiene menos
  señales que el umbral, o que cuenta una señal inexistente o que no es `warning`.
- **Es la excepción `agregado`** de `ERRORES_DECLARADOS`, y solo una regla de esta
  clase puede tenerlo.

**`document-frequency`.** Una medida sobre el documento entero. Son
`dos-puntos-frecuentes` (C27), `densidad-de-conectores` y
`parrafos-que-abren-con-conector` (C28) y `dispersion-de-oracion` (C29), todas
`warning` con `calibracion: 'provisional'`. Con `max` avisa al superarlo: igualarlo no avisa, y el valor se imprime con la
precisión que haga falta para que pasarse nunca se lea como el techo. **Sin
`max` solo cuenta**: la investigación dice «calibrar» y no da cifra, y una cifra
inventada no puede ni avisar. Esas dos no producen hallazgo nunca; su recuento se
imprime con `node src/cli.ts <archivo> --conteos`, que no cambia el código de
salida. Las cifras vienen del consolidado y no se cambian sin un corpus: 25
conectores por cada mil palabras y 30 % de párrafos que abren con conector y
coma. **No hay pisos de muestra sacados de la investigación**: las filas R no
dan ninguna, así que no se exigen 400 palabras, 6 párrafos ni 10 oraciones, y
tampoco se excluye el primer párrafo ni los breves del denominador. `minimo` es
solo un piso de cordura (entero positivo que `assertRules` comprueba): 1 palabra
en los conteos de dos puntos y de densidad, 2 párrafos en la proporción de
aperturas (para que 1 de 1 no sea el 100 %) y 2 oraciones en la dispersión. No
sale de ningún corpus.

`ERRORES_PENDIENTES` lista los errores que todavía no encajan en ninguna de las
tres piezas, cada uno con la unidad que lo resuelve. La lista solo puede
encoger: un error nuevo fuera de las dos listas falla, y un pendiente que ya no
es `error` obliga a sacarlo.

El canario de `severidad.test.ts` rompe la política a propósito sobre copias de
las reglas, y cada ruptura tiene que fallar: una regla de estilo vuelta a
`error`, una provisional sin su marca, un artefacto de chatbot o la raya
rebajados a `warning`, y un error nuevo sin motivo. `evals/racimo.test.ts` hace
lo mismo con el racimo: quita una señal del conteo, rebaja la regla, la deja sin
marca provisional o le agrega una señal ajena, y cada ruptura tiene que fallar.


## Retirar una skill

El corpus no se toca. `src/corpus.ts` y `src/mediciones.ts` son el registro de lo
que se midió el día que se midió, y ese registro no se corrige borrando filas,
porque entonces deja de decir lo que pasó. Retirar una skill retira la skill, no
la historia de su medición.

1. Se borra `skills/<id>-writing/`.
2. Se agrega el nombre a `evals/retiradas.ts`.
3. Se quita su entrada de `TONES` y su ruta.
4. Se quita su fila de la tabla de `redactar-espanol` y su paso de la lista.
5. Se regenera `cobertura.ts` y se actualizan los recuentos.

`evals/corpus.test.ts` comprueba la lista de retiradas en tres direcciones: que
ningún corpus quede huérfano sin declararse, que ninguna declarada siga viva, y
que toda declarada tenga corpus que justificar. Sin la tercera, la lista crece
con nombres sin respaldo y el permiso se vuelve un agujero.

## Renombrar una skill

Tampoco aquí se toca el corpus. `src/corpus.ts` y `src/mediciones.ts` guardan
cada medición bajo el nombre que la skill tenía el día que se midió, y su
huella cubre el archivo entero. Lo que cambia es el puente:
`evals/historico.ts`, que asigna a cada nombre vigente su clave histórica. Todo
gate que cruza un nombre vivo con una clave del manifiesto lee por él
(`claveDeCorpus`, `carpetaDeClave`), y `evals/historico.test.ts` comprueba que
los cuatro que lo hacen hoy lo importen.

1. Si la skill tiene corpus en el manifiesto, se agrega el par
   `'<nuevo>-writing': '<histórico>-writing'` al puente. Una skill sin corpus,
   como `comunicacion-formal-impersonal-writing`, no entra: fuera del puente la clave es el propio
   nombre y no hay medición que encontrar.
2. Se mueve la carpeta con `git mv`, nunca se copia.
3. Se cambia el campo `name` del `SKILL.md`, que debe coincidir con la carpeta
   (`evals/frontmatter.test.ts`).
4. Se cambian el id y la skill en `TONES`, `RUTAS`, `src/categorias.ts`, la
   tabla de la entrada, `evals/asuntos.ts` y su lista congelada de deuda, y las
   pruebas que citan el nombre. No hay alias: el nombre antiguo deja de
   resolverse.
5. Se regenera `cobertura.ts`.

El test del puente exige que de cada par viva exactamente una carpeta. Antes del
renombre vive la histórica y después la nueva. Si viven las dos, la carpeta se
copió en vez de moverse, y si no vive ninguna, se perdió en el camino.


## La skill de entrada

`skills/redactar-espanol/SKILL.md` decide el modo (redactar o corregir), si
corresponde un tono y cuál, y cómo se entrega el texto. No declara ninguna
regla propia: pedirle sus declaraciones da una lista vacía, y
`evals/correspondencia.test.ts` lo comprueba.

Un gate la rechaza si trae un ítem de checklist `N. ¿…?`, un catálogo en
`references/`, la raya o el guion largo, una opción con `--`, `node` o
`python` seguidos de un espacio, las extensiones `.ts`, `.js` y `.py`, o las
rutas `src/` y `evals/`. Puede nombrar «el verificador» sin que ningún gate
falle: es la única skill con ese permiso, y `evals/separacion.test.ts` lo
acota a su archivo exacto.

La leen `evals/puerta.test.ts`, `evals/enrutamiento.test.ts`,
`evals/alcance.test.ts`, `evals/correspondencia.test.ts`,
`evals/frontmatter.test.ts`, `evals/separacion.test.ts` y
`evals/entrega.test.ts`, que exige que el paso 5 diga dónde va el texto;
`src/cli.ts` la nombra a través de `ENTRADA`, declarada en `src/skills.ts`.

Renombrarla no es mover un directorio. Hay que cambiar `ENTRADA`, los bloques
«Antes de seguir» de los tonos, de `anti-slop-espanol` y de `humanizar-espanol`
que la cargan por nombre, y el párrafo de `spanish-writing` que redirige a ella. Lo que
quede después de esos cambios lo encuentra `rg -n redactar-espanol`.


## Tocar la documentación

`README.md` es para una persona que llega y quiere entender qué es esto.
`AGENTS.md` es para un agente que va a trabajar: una guía corta con el flujo de
usar y el de mejorar, que enlaza el detalle en `docs/`.
`CLAUDE.md` es un puntero de una línea y tiene que seguir siéndolo: un gate
comprueba que no crezca.

Toda cifra que la documentación enuncia la comprueba `evals/docs.test.ts`, y **se
comprueba dentro de su afirmación, no suelta en el archivo**. La primera versión
de ese gate buscaba el número en cualquier parte y pasó limpio con el README
envejecido a mano.

Dos trampas que este repositorio ya pisó:

- **Una afirmación retirada no nombra una cantidad.** Hubo una guarda que
  prohibía la frase «doce tonos», correcta cuando eran catorce, y que quedó
  prohibiendo una verdad al llegar el duodécimo tono. Las afirmaciones retiradas
  describen una forma de decir las cosas que se abandonó, no un número.
- **Un archivo de test no se importa desde otro.** Sus `describe` vuelven a
  correr en el proceso del importador y el recuento de la suite miente sobre
  cuánto se comprueba. El dato compartido va a un módulo llano.


## Antes de entregar el cambio

```bash
node --test "evals/*.test.ts"
node --experimental-strip-types evals/gen.ts     # y que no quede diferencia
```

Y las tres preguntas que no las hace ningún gate:

1. ¿Rompí a propósito cada gate nuevo y lo vi fallar?
2. ¿Queda alguna cifra escrita en dos sitios?
3. ¿El comentario dice **por qué**, y no qué? El código ya dice qué hace. Lo que
   no se puede recuperar leyéndolo es qué defecto concreto vino a cerrar, y este
   repositorio nombra ese defecto en casi todos sus comentarios a propósito.

Cuando el cambio toca una skill, el enrutamiento o la entrega, falta una capa que
la suite no cubre: la prueba final con agentes reales, descrita en
[docs/prueba-final.md](docs/prueba-final.md#la-prueba-final-con-agentes-reales). Sus comprobaciones y
sus umbrales viven en `scripts/prueba-final/comprobaciones.ts`, cada uno con su
motivo al lado. Un umbral se cambia ahí, con el motivo nuevo escrito, y nunca
para que pase una corrida concreta.

Las corridas no ven el código de la prueba. Cada agente trabaja en una copia de
mix armada en la carpeta temporal de su corrida, con las instrucciones de mix y
lo que git rastrea del arnés, y sin el ejecutor, sus pruebas, sus datos de
prueba ni `odd/`. La razón salió de una corrida de humo: un agente buscó en el
ejecutor cómo se comprueban los hechos, importó la función que los compara y
revisó con ella su propia salida antes de entregarla. Su resultado dejó de medir
las skills y pasó a medir que el agente había encontrado el oráculo.

Lo que queda fuera de la copia se declara una sola vez, en
`scripts/prueba-final/copia.ts`, y la comprobación de aislamiento lee esa misma
lista: leer, buscar, importar o ejecutar algo de ella desde una corrida es una
falla. Un archivo nuevo de la prueba tiene que caer dentro de esos patrones, o
entra a la copia y queda al alcance de los agentes. La copia se arma con lo que
git rastrea, así que un archivo nuevo del arnés que todavía no se agregó a git no
llega a las corridas.

Una comprobación nueva o un umbral corregido se prueban primero con
`--reevaluar` sobre la carpeta publicada, antes de gastar otra corrida.
Recalcula cada veredicto con el código de hoy sin correr ningún agente. Lo que
no se puede volver a medir, que es la huella del documento y el estado de los
repositorios y de la copia, se conserva marcado. La comprobación de aislamiento
también se conserva marcada cuando el veredicto no registra las rutas reales del
entorno en `metadatos.traza.rutas`, porque comparar la sesión contra las rutas
de la máquina actual desde otro sistema operativo, otro usuario u otro checkout
daría por limpia una corrida que miró los repositorios reales. Si un veredicto
trae `metadatos.traza.rutas`, `--reevaluar` recalcula el aislamiento con esas
rutas; registrarlas en corridas nuevas queda pendiente en
`scripts/prueba-final/ejecutor.ts` para no marcar como desactualizadas las
series publicadas por un cambio solo de metadatos. El resumen y cada veredicto
anterior quedan en `historial/`, bajo la fecha de la reevaluación.

Una serie completa son quince variantes por agente, y cada corrida tarda minutos
y gasta cuota: una de Grok tarda unos diez minutos y cuesta medio dólar. Por eso
un arreglo no se prueba repitiendo la serie entera. `--fallidas` vuelve a correr
solo los pares de la serie publicada que dieron falla o error y, con
`--con-avisos`, también los que pasaron con aviso. Los suma como `--agregar`: el
par viejo pasa al historial, el resto de la raíz queda donde está y el resumen
se rehace con todo.

`--afectadas` corre lo que un cambio alcanza. Compara el arnés desde
`--desde <ref>`, o desde el commit que registró la serie, hasta el árbol de
trabajo, y compara las instrucciones de mix y `base.docx` con las huellas de la
serie. Cada cambio pasa por la tabla `IMPACTO` de
`scripts/prueba-final/impacto.ts`, que es la única copia de la tabla y le da a
cada fila su motivo. El plan imprime cada ruta con su efecto y su motivo, las
variantes que corren y los agentes, y corre esos pares como `--agregar`. Con
`--simular` solo imprime el plan.

La tabla tiene cuatro efectos. La base, la entrada, el verificador, las
instrucciones que lee el agente, `base.docx` y lo del ejecutor que decide qué
recibe el agente o cómo corre alcanzan a todas las variantes. La skill de un
tono alcanza solo a su variante, y la de la pasada, solo a `humanizar`. Lo que
solo juzga una corrida ya hecha no corre ningún agente: el plan manda a
`--reevaluar`. Las pruebas, el README y este archivo no dan forma al uso y no
corren nada, pero el plan los lista igual, para que una persona decida correr
una variante con `--variantes`. Lo que la tabla no clasifica alcanza a todas:
equivocarse por exceso gasta corridas, y por defecto deja como vigente una
variante que nadie probó. Un archivo nuevo del ejecutor necesita su fila.

Cada veredicto anota con qué se probó: el commit del arnés y si había cambios
sin commit, la huella de las instrucciones de mix que entraron a la copia, la de
`base.docx` y la de las skills instaladas que leyó el agente. `resumen.json`
anota la de la serie. Con esas huellas, el resumen marca `[desactualizada]` la
celda que un cambio posterior alcanza según la misma tabla y que no se volvió a
correr, con el motivo en su sección. Un veredicto de un ejecutor anterior no
anota nada de esto, así que su celda queda marcada `[sin traza]`: no se sabe con
qué se probó, y no se da por vigente.

Cada agente lee su propia copia de las skills, no la del repositorio: Copilot y
Codex la de `~/.agents/skills`, Grok la de `~/.grok/skills`, Antigravity la de
`~/.gemini/skills` cuando existe (en Linux, donde suele ser un enlace simbólico
a `~/.claude/skills`) o `~/.gemini/config/skills` si no existe (en Windows), y
Claude Code la de `~/.claude/skills`, declaradas junto a cada agente en
`scripts/prueba-final/agentes.ts`. En Claude Code se
excluye la fuente `user` (`--setting-sources project,local`) porque activarla
cargaría también los hooks del usuario y las skills sincronizadas viejas de la
cuenta en `~/.claude/plugins/synced/`; como eso oculta `~/.claude/skills`,
`preparar` copia solo las skills declaradas del arnés desde `~/.claude/skills`
hacia `<staging>/claude-skills/.claude/skills/` y las expone con `--add-dir`,
sin tocar `~/.claude/plugins` ni las credenciales. Antes de correr, cada archivo
de cada skill del arnés se compara byte a byte con la copia de cada agente
elegido. Si algo falta, difiere o sobra, la serie no corre y el comando lista
los archivos. La prueba no sincroniza esas copias, porque son del usuario; con
`--simular`, informa la comparación sin fallar. Sin esta comprobación, una serie
podía probar en silencio las skills de antes.

Cada corrida guarda sus memorias en un proyecto de Engram propio, cuyo nombre
empieza con `prueba-final` y queda anotado en el veredicto. Con un proyecto
común, una corrida leyó lo que había guardado otra. Esos proyectos no se borran
solos: `engram projects list` los muestra, y `engram delete project <nombre>`
borra cada uno; con `--hard`, también sus sesiones.

Lo que un agente arma antes de lanzar, como el `CODEX_HOME` de cada corrida de
Codex o la copia temporal `<staging>/claude-skills` de Claude Code, lo deshace
`agenteReal`, en `scripts/prueba-final/reales.ts`, y no cada agente: al recoger
la corrida, al salir el proceso y al recibir Ctrl+C, SIGTERM o el cierre de la
consola, después de matar las corridas que siguen vivas. Lo que ni eso alcanza,
un proceso matado en seco, lo borra la serie siguiente antes de lanzar nada en
el caso de Codex, cuyo hogar lleva la sesión del usuario: los hogares de
`~/.cache/prueba-final/codex/` llevan una marca con el proceso que los armó, y
se borran solo los de un proceso que ya no corre. Fuera de esa carpeta, y fuera
de las carpetas con el nombre de una corrida, el barrido no toca nada. La copia
de skills de Claude vive dentro de `staging`, no lleva credenciales y desaparece
al recoger la corrida o junto con `staging` al publicar.


## Línea base en CPU

Para fijar una línea base reproducible antes de calibrar umbrales o comparar un
modelo ajustado, `scripts/linea-base.ts` mide en CPU un directorio de textos
(`.txt` o `.md`) clasificados por un manifiesto JSON o CSV. No modifica ninguna
regla ni el verificador: reutiliza en modo solo lectura `check`, `conteos`,
`compararConOriginal`, `splitParagraphs`, `splitSentences` y `countWords`.

```bash
node scripts/linea-base.ts --dir <carpeta> --manifiesto <manifiesto.json>
npm run -s linea-base -- --dir <carpeta> --manifiesto <manifiesto.csv> --json
```

El manifiesto asigna a cada `archivo` un `grupo` (un identificador de tono, una
categoría vigente, `base`, o una etiqueta de género declarada en el campo
`grupos` del JSON o con `--grupos`) y, de forma opcional, `tono` y `original`.
Cuando `grupo` es un tono vigente y no se declara `tono`, el verificador corre
automáticamente con ese tono. Ante un manifiesto ausente, un grupo o tono
desconocido o un archivo ilegible o fuera de UTF-8, el comando sale con código 2
e imprime `error: ...` en la primera línea de stderr.

El informe calcula por archivo y agregado por grupo:

- **Hallazgos del verificador por 1.000 palabras, por regla**: errores y
  advertencias totales y desglosados por regla, usando el tono del manifiesto.
- **Dispersión de longitud de oración**: media, desviación típica poblacional
  (igual que `dispersion-de-oracion` en `src/check.ts`), coeficiente de
  variación, P10, mediana y P90 sobre la segmentación de `src/text.ts`.
- **Distribuciones P5 y P95**: conectores de molde (`CONECTORES_DE_MOLDE`),
  punto y coma (`;`) y dos puntos (reutilizando `conteos()` de `src/check.ts`),
  todos por 1.000 palabras excluyendo zonas protegidas (bloques cercados, URLs y
  código en línea) y agregados entre archivos del grupo con palabras > 0; y
  tamaño de párrafo en palabras agregado sobre todos los párrafos del grupo.
  Todos los percentiles usan interpolación lineal R-7 (Hyndman y Fan, 1996):
  `h = (p / 100) * (n - 1)`, `v[floor(h)] + (h - floor(h)) * (v[ceil(h)] - v[floor(h)])`.
- **Conservación frente al original (C30)**: cuando el manifiesto indica
  `original`, cuenta los cambios no autorizados en cifras, cantidades con
  unidad, fechas, nombres propios y citas mediante `compararConOriginal`. El
  criterio de aceptación es 0 cambios no autorizados.
- **Diversidad léxica (MTLD)**: Measure of Textual Lexical Diversity
  bidireccional estándar con umbral TTR de 0,72 sobre tokens léxicos Unicode en
  minúscula tras NFC, siguiendo a McCarthy, P. M. y Jarvis, S. (2010), *MTLD,
  vocd-D, and HD-D: A validation study of sophisticated approaches to lexical
  diversity assessment*, Behavior Research Methods, 42(2), 381 a 392.

Cada informe registra su procedencia: el commit de Git del arnés, la huella
sha256 de la serialización canónica de todas las definiciones de reglas
(incluidas expresiones regulares con su patrón y flags), la versión de Node y el
sha256 de cada archivo de entrada y original. Dos corridas solo son comparables
si comparten la misma huella de reglas.


## Tamaño de las skills y references/

Cada `skills/<nombre>/SKILL.md` es un contrato de ejecución para un agente y no
un documento de referencia extenso. El techo duro es de **1000 tokens** por
`SKILL.md` (con objetivo de 180 a 450 tokens). La estimación vive en una sola
constante (`BYTES_POR_TOKEN = 4` y `MAX_TOKENS_SKILL = 1000` en
`evals/tamano-skills.ts`), calibrada sobre un recuento real de Codex
(107,5 KB equivalen aproximadamente a 26.871 tokens).

### Estructura de cada carpeta de skill

```text
skills/<nombre>/
├── SKILL.md       # contrato de ejecución (<= 1000 tokens)
├── references/    # obligatorio: secciones de detalle, tablas largas, catálogos, listas y fuentes
└── assets/        # opcional: plantillas, esquemas y muestras extensas de prosa
```

En este repositorio el estilo de la casa exige encabezados en español en
`SKILL.md` (vigilados por `evals/contrato-de-uso.test.ts`,
`evals/contrato-textual.test.ts` y `evals/puerta.test.ts`). La correspondencia
con la guía de estilo de skills es fija y va en este orden dentro de
`## Contrato de uso`, tras el frontmatter y el párrafo `**Antes de seguir.**`:

| Sección de la guía | Encabezado en este repositorio | Contenido |
|---|---|---|
| Activation Contract | `### Activación` | Puntero puro `Ver (sección …).` hacia `references/` |
| References | `### Referencias` | Aviso S9 y lista de cada archivo en `references/` (sin duplicados) |
| Section Map | `### Mapa` | Tabla `Archivo`, `Sección`, `Título` con encabezados literales de `references/` |
| Execution Steps | `### Pasos` | Secuencia numerada desde 1 con títulos literales `(sección M).` en orden o `Leer \`references/<archivo>.md\` entera antes de escribir.` |
| Output Contract | `### Entrega` | Puntero puro `Ver (sección …).` hacia `references/` |

Qué se queda en `SKILL.md` y qué se mueve fuera:

- **`SKILL.md`**: frontmatter (`name`, `description` con disparadores en una
  sola línea o bloque plegado de hasta 1024 caracteres, `metadata`), el bloque
  `**Antes de seguir.**` y `## Contrato de uso` con sus cinco subsecciones solo
  con punteros. No enuncia reglas propias.
- **`references/*.md`**: las secciones numeradas con el desarrollo completo
  (ritmo, voz, estructura, recursos, listas de verificación `N. ¿…?`, catálogos
  `### N. Título` y tablas extensas). La atribución del autor o modelo de origen
  (D21) vive únicamente en `references/fuentes.md` o en una única sección
  `## N. Fuentes` (o `## Fuentes`); sigue prohibida en el resto de `SKILL.md`,
  en cualquier otro archivo de `references/*.md` y en `assets/*.md`.
- **`assets/`**: plantillas, esquemas y muestras extensas de prosa reutilizable.

### Cómo leen las skills el código y los gates

`src/skills.ts` centraliza la lectura por directorio en orden fijo y
determinista: primero `SKILL.md`, después cada `references/*.md` ordenado
lexicográficamente (`readSkillFiles` y `readSkillDir`), y al final `assets/*.md`
cuando un lector lo solicita (`{ incluirAssets: true }`). `readSkill` lee
únicamente `SKILL.md` para las comprobaciones que pertenecen semánticamente al
contrato principal.

`checklistItems` y `declarations` en `src/skills.ts` recorren `SKILL.md` y
`references/*.md`, registrando en cada `Declaracion` la ruta relativa (`file`) y
la línea exacta. Por eso `evals/gen.ts` conserva en `evals/cobertura.ts` las
declaraciones de lista de verificación (`checklist`) aunque se muevan a
`references/*.md`, además de los patrones numerados (`patron`) de catálogos en
`references/`.

Las huellas de `src/corpus.ts` y `src/mediciones.ts` cubren el manifiesto y las
mediciones del corpus borrado, nunca el texto de las skills; mover prosa a
`references/*.md` no exige editar ni regenerar ninguno de esos dos archivos. Si
algún día se vuelve a medir un corpus completo, `scripts/medir.ts` lee el
directorio completo (`readSkillDir`). Por su parte, la huella de skills
instaladas en `scripts/prueba-final/instaladas.ts` ya recorre cada archivo
rastreado bajo `skills/` byte a byte, incluidos `references/` y `assets/`.

### Inventario de lectores de texto de skills

| Ruta | Función o bloque | Supuesto y alcance |
|---|---|---|
| `src/skills.ts` | `readSkill`, `readSkillFiles`, `readSkillDir`, `checklistItems`, `cataloguePatterns`, `declarations` | `readSkill` lee solo `SKILL.md`; `readSkillFiles`, `readSkillDir` y `checklistItems` leen `SKILL.md` y `references/*.md` en orden fijo (y `assets/*.md` opcional); `cataloguePatterns` lee `references/*.md` |
| `evals/gen.ts` | Generador de `evals/cobertura.ts` | Consume `allDeclarations()` de `src/skills.ts`; cubre `checklist` y `patron` en `SKILL.md` y `references/*.md` |
| `evals/correspondencia.test.ts` | `allDeclarations`, `citasRotas`, prueba de raya | Resuelve `§N` y `§N.M` en `readSkillDir`; vigila rayas y guiones largos en `readSkillFiles` (con excepciones explícitas) |
| `evals/contrato-de-uso.test.ts` | `contratoDe`, `cifrasSinRespaldo`, referencias | Contrato y sus partes solo en `SKILL.md` (acepta contrato al final del archivo); cifras y existencia de sección 1 se comprueban en `readSkillDir`; lista cada archivo de `references/` |
| `evals/frontmatter.test.ts` | `campoDeFrontmatter`, disparadores, guardián D21 (`separarDir`, `verificarD21Dir`) | Frontmatter, límite de 1024 caracteres y disparadores solo en `SKILL.md`; D21 recorre `SKILL.md`, `references/*.md` y `assets/*.md` permitiendo autores solo en `references/fuentes.md` o una sección `Fuentes` única |
| `evals/puerta.test.ts` | `primerParrafo`, `BLOQUE_DE_TONO`, frontmatter de base y entrada | Primer párrafo y frontmatter solo en `SKILL.md`; ausencia de duplicados y frase de anuncio de tono en `readSkillDir` |
| `evals/alcance.test.ts` | `seccionQueApuntaLaEntrada`, `marcasEnSeccion`, `POR_DEFECTO` | Busca precondición en sección numerada por archivo (`readSkillFiles`) y ausencia de «tono por defecto» en `readSkillDir` |
| `evals/referencias.test.ts` | `seccionesDe`, `referenciasRotas` | Cruza menciones a «sección N» contra encabezados en `readSkillDir` |
| `evals/entrega.test.ts` | `pasosDeLaEntrega` | Busca `## 3. La entrega` y pasos 5 a 7 en `readSkillDir(ENTRADA)` |
| `evals/enrutamiento.test.ts` | Tablas de categorías y tonos, lista de estrechez | Lee `readSkillDir(ENTRADA)` y verifica ausencia de tablas en `readSkillDir` de las demás skills |
| `evals/humanizar-salvaguardas.test.ts` | D10, D11, C30, C32 (`extraerContrato`, `seccionEn`) | Lee el contrato en `SKILL.md` y las secciones 3, 4 y 6 por archivo en `readSkillFiles` |
| `evals/asunto.test.ts` | `tocanElAsunto`, raíces activas | Lee `readSkillDir(..., { incluirAssets: true })` |
| `evals/muestras.test.ts` | `muestrasDe`, `checklistItems` | Cuenta muestras en `readSkillDir(..., { incluirAssets: true })` y revisa ítems en `SKILL.md` más `references/*.md` |
| `evals/mediciones.test.ts` | `DESCOMPONE`, `MINUTOS`, huella de `src/mediciones.ts` | Busca cifras declaradas en `readSkillDir`; la huella protege el archivo `src/mediciones.ts`, no las skills |
| `evals/registro.ts` | `pares()` (consumido por `evals/expresiones.test.ts` y `evals/docs.test.ts`) | Empareja `«expresión» N` en `readSkillDir` |
| `evals/ritmo.test.ts` | Declaración de `critica-de-personaje-writing` | Comprueba ausencia de techo fijo en `readSkillDir` |
| `evals/apa.test.ts` | Ítems de `PERFILES.apa.rules` | Verifica presencia única de cada ítem en `readSkillDir('apa-espanol')` |
| `evals/separacion.test.ts` | `archivos(SKILLS_DIR, '.md')`, `delatoresDeDesarrollo`, `INVOCACION` | Recorre todos los `.md` bajo `skills/` (incluidos `references/` y `assets/`); excepción de «el verificador» solo en `skills/redactar-espanol/SKILL.md` |
| `evals/docs.test.ts` | Recuentos en `README.md`, `AGENTS.md` y `docs/*.md` | Consume `allDeclarations()` y `evals/registro.ts`, ya conscientes de directorio |
| `evals/corpus.test.ts` | `skillNames()` y huella de `src/corpus.ts` | No lee prosa de skills; vigila nombres de carpetas y la huella del manifiesto |
| `evals/tamano-skills.test.ts` | `medirSkillsActuales`, `evaluarTamanoSkills`, `PENDIENTES_DE_ACHICAR` | Mide solo `SKILL.md` (bytes/4 contra 1000 tokens) y exige que la lista de pendientes solo encoja |
| `scripts/medir.ts` | Extracción de citas `«...»` al medir un corpus | Lee `readSkillDir(skill)` |
| `scripts/instalar.ts` | Enlace simbólico o junction de cada carpeta | Enlaza `skills/<nombre>` entero, por lo que expone `references/` y `assets/` |
| `scripts/prueba-final/instaladas.ts` | `skillsDelArnes`, `compararInstaladas` | Compara byte a byte cada archivo rastreado bajo `skills/`, incluidos `references/` y `assets/` |
| `scripts/prueba-final/impacto.ts` | `IMPACTO`, `clasificar` | Patrones `skills/<nombre>/**` cubren `SKILL.md`, `references/**` y `assets/**` con el mismo efecto |
| `scripts/prueba-final/transcripcion.ts` | `RUTA_DE_SKILL`, `JOIN_DE_SKILL` | Semánticamente solo `SKILL.md`: comprueba si el agente cargó el contrato de entrada |
| `scripts/prueba-final/agentes.ts` | `prepararSkillsDeClaude` (`copiarArbol`) | Copia recursivamente cada carpeta de skill, incluidos `references/` y `assets/` |
| `scripts/reglas-de-skills.ts` | `extraerReglasObligatorias`, `compararReglas` | Compara reglas obligatorias de `SKILL.md` más `references/*.md` entre una referencia de Git y el estado actual |

### Cómo correr el gate de tamaño y la comprobación de reglas

El gate de tamaño corre dentro de `npm test` o por separado:

```bash
node --test evals/tamano-skills.test.ts
EXIGIR_TAMANO_SKILLS=1 node --test evals/tamano-skills.test.ts
```

Mientras haya nombres en `PENDIENTES_DE_ACHICAR` (`evals/tamano-skills.ts`), la
suite principal comprueba la lista en las dos direcciones (falla si una skill
chica sigue listada o si aparece una grande sin listar) y omite la aserción
global con la lista de pendientes y sus tokens estimados. Con
`EXIGIR_TAMANO_SKILLS=1`, o cuando `PENDIENTES_DE_ACHICAR` queda vacía, la
aserción global exige que ningún `SKILL.md` pase de 1000 tokens.

Para comprobar que una reestructuración no perdió reglas obligatorias (oraciones
normativas o imperativas, filas de tablas de decisiones y pasos numerados de
`Contrato de uso`) respecto a una referencia de Git:

```bash
node scripts/reglas-de-skills.ts --antes 89a2897 [skill...]
npm run reglas-de-skills -- --antes 89a2897 [skill...]
```

El texto movido de `SKILL.md` a `references/*.md` cuenta como conservado. Una
regla reformulada se informa como posiblemente perdida junto a su coincidencia
más cercana. El comando sale con código 1 si alguna regla obligatoria desaparece
sin coincidencia cercana.

