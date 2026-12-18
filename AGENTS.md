# writing-harness

Dieciocho skills de redacción en español y un verificador que mide si un texto las
cumple. Trece de esas skills son tonos. Las skills son prosa que se lee; el
verificador es un programa que cuenta. Lo que hace útil al conjunto es que las
dos mitades declaran las mismas reglas y un gate las obliga a no contradecirse.

Este es el archivo canónico de instrucciones para cualquier agente que trabaje
acá. `CLAUDE.md` solo apunta a este. Si una herramienta lee otro nombre de
archivo, vale lo mismo: un puntero de una línea, nunca una copia.

## Por dónde se empieza: hay dos modos y no se mezclan

| Lo que se pidió | Modo | Dónde está el procedimiento |
|---|---|---|
| Escribir, reescribir o revisar un texto en español | **usar** | [`skills/redactar-espanol/SKILL.md`](skills/redactar-espanol/SKILL.md) |
| Agregar un tono, una regla o un corpus; tocar el verificador, un gate o una cifra | **mejorar** | [CONTRIBUTING.md](CONTRIBUTING.md) |

La diferencia no es de tamaño, es de qué se toca. **Usar el arnés no modifica
ningún archivo del arnés.** Si al escribir un texto dan ganas de ablandar una
regla que molesta, eso es cruzar de modo sin darse cuenta, y ese es exactamente
el movimiento que este repositorio existe para hacer visible: la
regla se arregla o se retira con su motivo escrito, nunca se esquiva para que
pase un texto concreto.

Un mismo pedido puede necesitar los dos, y entonces son dos trabajos seguidos y
en este orden: primero se entrega el texto, después se propone el cambio al
arnés con lo que se aprendió escribiéndolo. Los mejores arreglos de este
repositorio salieron así.


---

# Parte I. Usar el arnés

## 1. El procedimiento vive en `redactar-espanol`

Esa skill se lee entera antes de escribir nada: decide si el pedido es
redactar o corregir, si corresponde un tono y cuál, y cómo se entrega el
texto. Está en
[`skills/redactar-espanol/SKILL.md`](skills/redactar-espanol/SKILL.md).

```bash
node src/cli.ts --enrutar proposito=<valor>[,rasgo=si|no]   # solo al redactar sin tono pedido
node src/cli.ts <archivo> [--tono <id>] [--categoria <id>]  # medir; sin --tono al corregir
```

El paso que más se salta es leer entera la skill del tono elegido, y es el
que hace la diferencia: el verificador cubre 129 de las 329 declaraciones que
hacen las skills. Las otras 200 solo las pone quien leyó la skill.

## 2. Elegir el tono, si corresponde

El tono no se elige a ojo. El enrutamiento es un procedimiento determinista en
dos pasos (categoría y luego tono dentro de ella) y responde con el motivo, las
puntuaciones y el margen, para que se pueda discutir:

```bash
node src/cli.ts --enrutar proposito=comunicar-formal,comunidadAfectada=si
```

```
comunicacion-formal-civica-writing
  Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma.
  Categoría: comunicacion-formal (Comunicación formal), puntuación 6, segundo: ninguna (0), margen 6.
  Tono: comunicacion-formal-civica (comunicacion-formal-civica-writing), puntuación 4, segundo: comunicacion-formal-impersonal (2), margen 2.
  Reclamado por: paso 1 (proposito:comunicar-formal, comunidadAfectada); paso 2 (comunidadAfectada, proposito:comunicar-formal).
  Paso 11 de 13 de la lista de redactar-espanol (categoría comunicacion-formal).
```

El eje `proposito` es obligatorio (`explicar`, `informar`, `argumentar`,
`interpretar`, `instruir`, `comunicar-formal`, `investigar` u `otro`): si falta,
`--enrutar` sale con código 2 y lo pide. Los rasgos de forma (`RASGOS` en
`src/enrutamiento.ts`) admiten tres valores: `si`, `no` y `desconocido` (omitir
un rasgo equivale a `desconocido`, nunca a `no`; escribir su nombre sin `=valor`
equivale a `=si`). Además existe el eje opcional `registro` (`formal`,
`divulgacion` o `desconocido`). La ayuda del comando lista las seis categorías,
los propósitos y cada rasgo con las rutas que lo leen y su motivo.

En los dos pasos gana la opción de mayor puntuación, y ante un empate decide:
(a) más exigencias cumplidas; (b) la opción más estrecha según su campo `ancho`;
(c) el orden alfabético. Nunca existe respaldo silencioso (D18): si ninguna
categoría reclama el pedido con al menos un rasgo explícito, el comando
responde «fuera de catálogo» y debes preguntar al usuario qué categoría o tono
quiere usar; si una categoría reclama el pedido en el paso 1 pero ningún tono
dentro de ella coincide en el paso 2, conserva la categoría, responde «tono por
decidir» con la lista de tonos de esa categoría y debes preguntar al usuario
qué tono aplicar (nunca elige uno por defecto ni borra la categoría). Un relato
propio (`relatoPropio=si`) en registro formal puntúa en `comunicacion-formal`
(`comunicacion-formal-impersonal`) incluso con `proposito=otro`; sin registro formal, `relatoPropio` no
reclama categoría por sí solo, de modo que con `proposito=otro` queda fuera de
catálogo (si el pedido declara otro propósito del catálogo, como
`proposito=comunicar-formal`, manda ese propósito). Repetir una misma clave en
`--enrutar` o repetir `--categoria` con valores contradictorios sale con código
2 (un duplicado idéntico aplica una sola vez). Ningún rasgo reclama una ruta
por el ámbito del pedido: que el texto sea para la universidad no dice qué hace
por su lector.

**Al corregir no se enruta; se mide sin `--tono`.** La forma ya es de quien
escribió el texto. Si se pide un tono por su nombre al redactar, ese tono se
aplica directamente y el enrutamiento no se recorre.

## 3. Escribir con la skill delante

Se lee el `SKILL.md` completo del tono elegido, no su resumen. Están en
`skills/<id>-writing/SKILL.md` y traen, en este orden: un contrato de uso que
resume las reglas duras y los pasos y no reemplaza al resto, qué decide ese tono, qué
se midió y qué no vale de esa medición, el ritmo en cifras, la voz, la
estructura, los recursos, y una lista de verificación numerada al final.

Se leen además siempre, en este orden:

- `skills/redactar-espanol/SKILL.md`, que ya decidió el modo, el tono y la
  entrega en el paso 1.
- `skills/spanish-writing/SKILL.md`, la base, que rige en todos los casos.
- `skills/anti-slop-espanol/SKILL.md` y su catálogo
  `references/patrones-de-ia.md`, que rigen siempre junto a la base: no se
  piden ni se desactivan.
- `skills/humanizar-espanol/SKILL.md`, solo si el usuario pidió humanizar con
  esas palabras. Lleva a fondo el ritmo y se apoya en el catálogo de
  `anti-slop-espanol`, que se lee entero igual.
- `skills/apa-espanol/SKILL.md`, solo si el usuario pidió APA, con esa palabra o
  con el nombre de sus normas (D14). Es el perfil de la edición oficial en
  español: citas, referencias, bloques de cita, IA generativa y lenguaje sin
  sesgos. No es un tono y se suma a los demás. Lo que depende del texto de El
  Manual Moderno, que no se pudo leer, está marcado como provisional en la skill.

## 4. Verificar

Todo texto en español que se escriba con estas skills pasa por el verificador
antes de entregarse, se escriba donde se escriba. Que el texto no vaya a quedar
en este repositorio no es una excepción, es el caso más común, y es justo el
que un agente se saltó razonando que fuera de acá el verificador no hacía falta.

```bash
node src/cli.ts <archivo> --tono <id> [--categoria <id>] [--pasada humanizar|apa] [--contra <original>] [--permitir <regla,...>]
```

Sin `--tono` corren la capa normativa y el anti-slop, que rigen siempre. Con
`--tono` se añaden las longitudes y el ritmo de ese registro, y su categoría se
deduce automáticamente. Con `--categoria` se valida una de las seis categorías
(si se combina con `--tono`, exige coherencia o sale con 2). El tono se elige
con el enrutamiento de dos pasos de `redactar-espanol` (sin tono por defecto: si
queda «fuera de catálogo» o «tono por decidir», se pregunta al usuario). Tanto
`--tono` como `--pasada` aceptan también el nombre de su skill:
`comunicacion-formal-impersonal-writing` vale por
`comunicacion-formal-impersonal`, y `humanizar-espanol` por `humanizar`.

`--pasada apa` pide el perfil de APA, y solo así corre: sin pedirlo no actúa
ninguna regla de APA ni ninguna excepción a la base (D14). Con él corren las
reglas de APA y se levantan algunas prohibiciones de casa, solo en lo que APA
exige. La salida lo dice al principio:

```
El perfil apa levanta de la base, solo mientras corre:
  no-raya: APA escribe con semirraya los rangos numéricos sin espacios, como páginas (pp. 10–20) o años (2019–2020)
  markdown-en-entrega: APA exige encabezados de nivel (#) y cursiva en *et al.*, títulos y referencias; la cursiva decorativa en prosa avisa como apa-cursiva-en-prosa y la negrita fuera de encabezados sigue bloqueando
```

Lo que levanta es la semirraya en rangos numéricos sin espacios (páginas o años),
y de Markdown los encabezados de nivel y la cursiva (en títulos, «et al.» y
referencias; la cursiva decorativa en prosa avisa como `apa-cursiva-en-prosa`).
Nada más: la negrita decorativa fuera de encabezados, la raya, el doble guion, la
viñeta con rótulo en negrita, los emojis, los hashtags, el español peninsular, el
tuteo y todas las normas de la RAE siguen bloqueando. Las reglas de APA son
errores o avisos, y el README dice cuántas de cada una. Un error es una falta que el programa afirma con
certeza y no depende de El Manual Moderno. Cada aviso depende de ese texto o de
una decisión de quien escribe, y se justifica o se corrige como cualquier otro.

El catálogo de señales de IA corre siempre, como avisos: es el anti-slop
(`anti-slop-espanol`). Una señal suelta no bloquea, y un artefacto de chatbot, un
aviso de corte y el tono servil son las excepciones objetivas que sí bloquean,
y también un dato de la reescritura que no coincide con el original (`--contra`).
Cuando coinciden tres señales distintas en el mismo pasaje, el racimo bloquea; las
cuatro señales de ritmo de ese cálculo, en cambio, solo corren con la pasada.

`--pasada humanizar` añade solo el ritmo: la racha de breves, la uniformidad de
largas, la apertura de etiqueta, las aperturas retóricas y el contraste de
longitud. No corre solo, igual que la skill: `humanizar-espanol` se activa
únicamente cuando se pide con esas palabras. Correrlo siempre impondría un ritmo
a quien no lo pidió, y relevaría el que su tono declara.

`--permitir <regla,...>` rebaja a advertencia una o más de las cinco
prohibiciones de casa (`CASA` en `src/rules.ts`: `no-raya`,
`markdown-en-entrega`, `emojis-y-hashtags`, `espanol-peninsular`,
`tratamiento-de-usted`). Acepta listas separadas por comas, puede repetirse y
los duplicados cuentan una sola vez. El bloqueo es el valor por defecto: primero
se corrige el texto, y `--permitir` solo se usa como último recurso cuando es
realmente necesario y el usuario lo autorizó de forma explícita en su pedido.
La regla permitida sigue corriendo: sus hallazgos salen como `warning` marcados
con `(permitida por --permitir)` y el informe declara al principio qué reglas se
permitieron, para que conste en la entrega. Cualquier otra regla (faltas
objetivas, normas de la RAE, anti-slop, tono, APA o comparativas), un
identificador desconocido o un valor vacío sale con 2 sin medir nada ni aplicar
cambios parciales. Compone con `--tono`, `--pasada humanizar`, `--pasada apa`
(donde las exenciones de APA siguen suprimiendo sus tramos y `--permitir` solo
rebaja lo restante), `--contra` y `--conteos`, y aplica a todos los archivos
pasados y a la entrada estándar.

`--contra <original>` compara una reescritura con su original y se usa sola o
junto a `--pasada humanizar`. Es la salvaguarda de fidelidad (C30): del original
extrae por patrones, sin modelo y sin GPU, las cifras, las fechas, las
cantidades con su unidad, los nombres propios y las citas, y exige que la
reescritura los traiga idénticos. Cualquier cambio, pérdida o invención de una
cifra, una fecha, una cantidad con su unidad, un identificador, el contenido de
una cita o un nombre propio a mitad de oración (o dentro de una racha de dos o
más palabras) es `fidelidad-de-datos`, un `error` que sale con 1: es una
pérdida de datos, la cuarta de las faltas objetivas de la política de
severidad. Lo que depende de una heurística ambigua no bloquea, avisa como
`fidelidad-dudosa` (D2, provisional): un nombre que solo aparece al abrir una
oración, donde la terminación verbal o la palabra común pueden clasificarlo
mal, y un cambio en quién dice una cita, porque la atribución se deduce del
nombre más cercano. Se reporta cuando desaparece o es nuevo; no se descarta.
Una reescritura fiel sale con 0. Un original que falta, que no es
UTF-8 o que está vacío sale con 2 y no mide nada; una reescritura vacía contra un original con contenido sale con 1. Con `--contra` se mide una sola
reescritura. Cada categoría se define así:

| Categoría | Qué se extrae | Lo que no ve |
|---|---|---|
| Cifras | Dígitos con separador de miles o decimal (`1.200`, `35,5`) y cardinales con letra de «dos» en adelante, incluido «treinta y un». Se compara el valor: `1.200`, `1200` y `1 200` (espacio común, duro o fino) son el mismo dato, y `−5` es `-5`. Un guion entre dos cifras es un rango, no un signo | «un», «una» y «uno» sueltos; una cifra pegada a una letra (`3D`); una cifra contra su escritura con letra («mil doscientos»), que se señala |
| Fechas | Día y mes, con año o sin él; mes y año; ISO; numérica con barra, guion o punto; siglos en romanos. El mes se compara sin mirar la mayúscula | Un año suelto (es una cifra) |
| Unidades | Una cifra con una medida o una moneda de una lista cerrada: `%`, `km`, `kg`, `USD`, horas, días, años; el espacio intermedio no cuenta. Los sustantivos contables («personas», «veces») no son unidad: «12 personas» y «12 asistentes» son la misma cifra | Una unidad fuera de la lista, o escrita de otra forma (`km` contra `kilómetros`) |
| Nombres propios | **Bloquea** si el nombre aparece a mitad de oración o dentro de una racha de dos o más palabras; **avisa** (`fidelidad-dudosa`) si solo aparece al abrir oración. Palabras seguidas en mayúscula y siglas; un conector en minúscula corta la racha; un identificador con sufijo (`NSR-10`) es una pieza. Un nombre está si aparece en el otro texto, sin mirar la mayúscula; una palabra cuya minúscula aparece en alguno de los dos textos no es nombre. La primera palabra de una oración se descarta solo si es funcional o verbo; una sola palabra al abrir oración es nombre si no aparece en minúscula. Las abreviaturas (`Dr.`, `Sra.`, `EE. UU.`) valen su expansión y nunca son nombre | Una palabra común que abre la oración y que no está en la lista ni aparece en minúscula |
| Citas | **Bloquea** el contenido; **avisa** (`fidelidad-dudosa`) el cambio de quién la dice. El contenido entre comillas latinas, inglesas o rectas, también anidadas; la jerarquía de comillas no cuenta, la puntuación final tampoco. Cada cita se empareja con el nombre que la precede en su oración, y dos citas que cambian de dueño se avisan | Las comillas simples; una cita sin nombre delante |

No se cuentan apariciones, no se juzga si un cambio mejora el texto y un dato
escrito con otras palabras («mil doscientos» por `1.200`) se señala: la forma se
conserva. Además, si la reescritura tiene otro número de párrafos que el
original, avisa `parrafos-conservados` (D12), provisional, porque fundir dos
párrafos puede ser legítimo. Cifras, fechas, unidades e identificadores
bloquean siempre.

Sale con 1 si hay errores. Un texto con errores no se entrega. Las advertencias
no frenan la entrega: señalan lo que solo el contexto decide.

El verificador solo lee UTF-8, con marca de orden de bytes o sin ella. Ante
otra codificación no mide nada: sale con 2 y dice qué entrada rechazó y por
qué, en vez de responder «sin hallazgos» sobre un texto que no pudo leer. Por
eso el texto le llega como archivo guardado en UTF-8, y no a través de Windows
PowerShell, la versión que trae el sistema. Su `>` escribe UTF-16, que se
rechaza. Su tubería es peor: cambia cada acento por `?` antes de que el
verificador reciba el texto, y un `?` es UTF-8 válido, así que ese daño no se
detecta.

Cada hallazgo trae la línea, la columna, la sección de la skill que lo enuncia y
qué hacer en su lugar. Señalar sin arreglar no sirve.

## 5. Medir la señal de IA, cuando se humaniza

Esto no corre siempre. Corre en el mismo caso que la pasada: cuando el usuario
pidió humanizar con esas palabras. Y es opcional además de eso, porque necesita
una herramienta que el arnés no trae.

El motivo de que exista es concreto. El verificador cuenta: longitudes, rachas,
patrones. Dos de las afirmaciones centrales de `humanizar-espanol` no se cuentan,
porque son magnitudes estadísticas sobre el texto entero: cuán previsible es cada
palabra, y cuánto varía esa previsibilidad de una oración a otra. Ninguna regla
las va a cubrir. `detector/` las mide.

```bash
python detector/score_es.py <archivo>              # la línea de base
python detector/diagnostico.py <archivo> 12        # qué párrafos reescribir
```

El ciclo es este:

1. Medir el texto original.
2. Aplicar `humanizar-espanol` entera, con su propia auditoría, y volver a medir.
3. Diagnosticar por párrafo y reescribir los peor puntuados con las reglas de la
   skill, no con las del detector.
4. Volver a medir y parar.

**Una pasada dirigida y se cierra.** El techo que la evidencia numérica sostiene
son dos, y está escrito para quien tenga un motivo y lo diga en voz alta, pero el
valor por defecto es una. La diferencia entre los dos números no es un descuido:
`evals/detector.ts` la explica y un gate la sostiene.

El diagnóstico con el detector tiene un tope de dos rondas (D11), y la skill lo
exige. El verificador no cuenta rondas: esa parte depende de que quien reescribe
obedezca la skill. Lo que el verificador sí hace es comprobar al final, con
`--contra`, que la reescritura no perdió ni inventó datos.

Cuatro cosas que no se hacen acá, y las cuatro por el mismo motivo:

- **No se itera hasta que el número baje.** Iterar contra la métrica produce el
  parafraseo uniforme que los detectores marcan, que es Goodhart con otro nombre.
  La ganancia por pasada cae a la mitad y lo que se gasta mientras tanto es voz.
- **No se reescriben los párrafos de método ni de datos** aunque un juez los
  marque. Cifras, criterios y listas de categorías tienen que ser llanas, y la
  varianza entre lo llano y lo particular es justamente la señal.
- **No se compara entre fragmentos de distinto tamaño.** La curvatura agregada
  crece con la longitud: solo se comparan versiones del mismo fragmento.
- **No se reporta un puntaje como prueba de autoría.** No lo es, ni este ni el de
  ningún servicio web. Es una señal estadística y se entrega diciéndolo.

Qué juez se usa en cada punto, y por qué ese y no otro, está en
[detector/README.md](detector/README.md). Sale de comparar cinco candidatos sobre
un corpus etiquetado, no de una preferencia.

Cuando el detector no está, este paso no corre y el resto del procedimiento no
cambia. Lo que se pierde es la medición, no la entrega.

## 6. Lo que el verificador no ve

De las 329 declaraciones que hacen las skills, **200 exigen juicio sobre el
contenido** y ninguna regla las va a cubrir. Cosas como si se conservó toda la
información del original, si una analogía está desarrollada o solo mencionada,
o si una expresión es la colocación más previsible del tema.

El número lo empujan los once tonos que reconstruyen a un autor: describir cómo
argumenta una persona no lo mide ninguna clase de regla que exista hoy.

Las skills declaran de dos maneras y las dos cuentan: ítems numerados `N. ¿…?`
en las listas del `SKILL.md`, y patrones `### N. Título` en los catálogos de
`references/`. `anti-slop-espanol` declara solo de la segunda manera, con sus
39 patrones. `humanizar-espanol` ya no declara ninguno: su catálogo se movió y
la pasada lleva a fondo lo que ese catálogo enuncia.

`evals/cobertura.ts` los tiene listados uno por uno. Salir con 0 significa que
el texto pasó las reglas mecanizables, no que esté bien escrito. Esa segunda
parte sigue siendo lectura humana, y la lista de verificación del final de cada
skill es la forma de hacerla.

## 7. Lo que no se hace al usar

- **No se toca una regla para que pase un texto.** Si la regla está mal, eso es
  el modo mejorar, va con su motivo escrito y lleva su gate.
- **No se entrega con errores.** El código de salida es la decisión, no una
  sugerencia.
- **No se salta la verificación porque el texto no viva acá.** Un texto que se
  va a pegar en otro lado se mide igual, desde donde esté.
- **No se corre `--pasada humanizar` por rutina.** Marca como defecto giros que
  en un texto concreto son la palabra exacta.
- **No se corre `--pasada apa` porque el texto sea académico.** Solo cuando el
  usuario pidió APA. Levanta prohibiciones de casa, y nadie las levanta por
  suponer lo que una universidad quiere.
- **No se corre `--permitir` como atajo.** El bloqueo es el valor por defecto:
  primero se corrige el texto, y solo se usa como último recurso si es realmente
  necesario y el usuario permitió de forma explícita omitir esa prohibición de
  casa, declarando siempre en la entrega qué regla se omitió y por qué. Las
  faltas objetivas no se omiten nunca.
- **No se mide el formato de los números ni la mayúscula de título como si
  hubiera una regla.** Los decide el contexto del pedido, y el verificador no
  los mide: la base los deja a quien escribe, y el perfil de APA fija los suyos.
- **No se copia el `SKILL.md` al texto.** La skill decide la forma; no aparece
  en el entregable.


---

# Parte II. Cómo está hecho

Esta parte no es un procedimiento. Es lo que hay que entender para que las dos
partes de arriba tengan sentido, y lo que hay que respetar en el modo mejorar.

## Las cuatro capas

| Capa | Qué decide | Cuándo corre |
|---|---|---|
| Base | Qué es correcto en español | Siempre |
| Anti-slop | Qué patrones de escritura automática se evitan | Siempre, casi todo como aviso |
| Tono | Cómo suena | Una al redactar, ninguna al corregir |
| Pasada | Qué se le hace a un texto ya escrito: el ritmo | Solo si el usuario la pide |
| Perfil | Cómo se cita y se listan las fuentes: APA en español | Solo si el usuario pide APA |

`redactar-espanol` no es una capa: no declara ninguna regla propia; decide si
corre un tono y cuál.

Se componen en `rulesFor`. La base nunca cede nada: `spanish-writing` §3.1 dice
que ninguna capa de encima puede contradecirla, y eso incluye a las pasadas. Hay
una sola excepción declarada, y es el perfil de APA, que se explica más abajo.

**El anti-slop no es una pasada.** Corre siempre (D4) y por eso vive en
`ANTI_SLOP`, no en `PASADAS`: no se pide, no releva nada y `--pasada anti-slop`
no existe. `assertDominios` rechaza que traiga una regla de ritmo, porque una
regla de ritmo siempre encendida pelearía con cualquier tono que pida otro.
Antes el catálogo entero era de la pasada, y las señales que solo ese catálogo
conocía no se medían mientras nadie pidiera humanizar. La frase «juega un papel crucial»
ya avisaba por `calcos-del-ingles`; ahora avisa además como inflación de
significancia.

**El racimo corre con la base.** `racimo-de-senales` sigue declarado en
`BASE_RULES`, y cuenta las señales que corren: las del anti-slop siempre, las de
ritmo solo con la pasada. Con tres señales distintas de anti-slop en un pasaje
bloquea sin pedir nada.

## El perfil de APA levanta de la base, y es la única capa que lo hace

`apa-espanol` se pide como una pasada (`--pasada apa`) pero no lo es: vive en
`PERFILES` y no en `PASADAS`. Una pasada es una capa de ritmo que releva al tono
y tiene su variante en la prueba final con agentes reales. El perfil no releva
nada ni tiene variante. `CAPAS_PEDIBLES` junta las dos listas, y es lo que
`--pasada` acepta.

Hace dos cosas. Trae sus reglas, que son de la clase `apa-check`: cada una es una
función de `src/apa.ts`, porque cruzan el cuerpo con la lista de referencias o
cuentan palabras dentro de una cita. Y levanta tramos de reglas de la base con
`levanta`, una lista de `Exencion`. `rulesFor` no cambia la regla declarada:
copia la de la base y le agrega `exenciones`, los patrones de los tramos donde no
marca. Sin pedir el perfil, la regla llega tal cual.

Tres decisiones que no se ven en el código:

- **Solo se levanta lo que es de casa.** Una exención nombra una regla que
  `src/rules.ts` declara en `CASA` (y `evals/severidad.ts` importa y vigila):
  una prohibición que el usuario decidió y que ninguna norma de la RAE respalda.
  Levantar una norma no es una excepción de APA sino un defecto de la skill, y
  `evals/apa.test.ts` lo vigila.
- **Se levanta el tramo, no la regla.** La semirraya solo en rangos numéricos
  sin espacios (páginas o años), y de Markdown los encabezados de nivel y la
  cursiva (con `apa-cursiva-en-prosa` avisando la cursiva decorativa en prosa),
  no la negrita fuera de encabezados ni la viñeta con rótulo en negrita. Una
  exención más ancha que su motivo deja pasar lo que APA no pide, y el canario
  de ese archivo lo prueba.
- **Un error de APA no depende del texto de El Manual Moderno.** La edición en
  español no se pudo leer, y todo lo que depende de ella (el conector «y», la
  cursiva de «et al.», «s. f.», la coma decimal) es un aviso provisional. Solo
  bloquean las faltas que el programa afirma con certeza: «et al.» mal escrita,
  una cita de cuarenta palabras en línea, un DOI sin su forma, un límite de
  autores, el punto tras la cita de un bloque, y el número de autores de una cita
  contra el de su entrada en la lista.

La limitación está dicha en la skill y vale repetirla: las comprobaciones de
texto leen texto plano y Markdown, donde una cita secundaria, una comunicación
personal o un apellido compuesto raro pueden dar un aviso que una persona
descarta. Solo con `--pasada apa`, el verificador lee además archivos `.docx` y
`.tex`: extrae su prosa para correr las reglas de texto (con posiciones por
número de párrafo base 1 en `.docx` y por línea exacta del archivo fuente en
`.tex`) y suma cuatro avisos provisionales de documento (`apa-maquetacion`,
`apa-encabezados`, `apa-referencias-estructura` y `apa-tablas-y-figuras`). Sin
`--pasada apa`, un `.docx` sale con código 2 sin medirse y un `.tex` se lee
como texto plano UTF-8. Siguen fuera los archivos `.bib` externos, la portada,
el encabezado de página, el diseño interno de bordes y las notas al pie.

El formato de los números y la mayúscula de título ya no los mide la base.
`numeros-en-espanol` y `mayusculas-de-titulo` se retiraron por decisión del
usuario (L44, corrección): el contexto del pedido decide ese formato, y el
verificador no lo impone. Solo el perfil de APA mide uno, el separador decimal,
como aviso provisional.

## Una pasada releva al tono en lo que gobierna

Las capas se componen en `rulesFor`. La base y el anti-slop siempre, el tono si
se pidió, las pasadas si se pidieron. Lo que no era cierto hasta hace poco es la última parte:
una pasada puede retirar reglas del tono.

Cada regla de tono declara qué dominio gobierna, y `DOMINIO_POR_CLASE` es la
única fuente de qué dominio le toca a cada clase: `ritmo-de-oracion` para las de
longitud, racha, banda y media, `ritmo-de-parrafo` para las de párrafo. Cada
pasada declara qué releva con `anula`. `evals/precedencia.test.ts` cubre las tres
combinaciones, porque el defecto vivía en la combinación y no en las piezas: sin
pasada, con pasada y sin tono, y con las dos.

El dominio empezó siendo uno solo y era demasiado grueso. Con `ritmo` a secas, la
pasada se llevaba el techo de párrafo del tono sin traer nada que midiera
párrafos, y un párrafo de cuatrocientas palabras pasaba limpio.

`assertDominios` falla en las dos direcciones. Una regla marcada con el dominio
equivocado sobrevive a una pasada que debería relevarla, o desaparece ante una
que no. Y una pasada que releva el ritmo de oración tiene que acotarlo por los
dos lados: si trae con qué cazar la cadena de breves y nada para la de largas,
relevar deja pasar la uniformidad contraria. Eso ocurrió: un texto de diecinueve
oraciones de treinta y cinco palabras seguidas salía limpio con la pasada puesta,
que es justo lo que su propio catálogo prohíbe.

El defecto que esto cierra no lo encontró una lectura del código. Lo encontró
escribir un texto humanizado y verlo salir con código 1, once veces por la misma
regla, con un arreglo propuesto que deshacía el trabajo.

## Un tono acota por forma, no por materia

Una skill de tono decide cómo suena un texto, no de qué trata. Cinco acotaban
por el objeto. Dos siguen en el repositorio: `critica-de-personaje` exigía una obra de ficción
y `divulgacion-de-fundamentos` un mecanismo de cómputo. Las otras tres, `sekkyoku`, `medicendai`
y `kenway`, se retiraron después y por otro motivo. Escrito así, quien pidiera
`critica-de-personaje` para un asunto real se topaba con una skill que se negaba a existir
para él, y eso contradice a la base: la lista de `redactar-espanol` se recorre
solo «si el usuario no indica el tono», y `spanish-writing` §3.1 dice que
ninguna skill de tono puede contradecirla.

Ahora todas cierran su sección 1 con una precondición de forma, que es lo
que la forma necesita para funcionar. Una figura que corregir. Unidades que
citar. Un orden dado de antemano. Algo con mérito y con defecto. Un mecanismo
que el lector usa a ciegas. Un procedimiento que el lector ejecuta. Nada de eso
es un tema, y cada una dice además de qué dominio salió su corpus, que es
distinto de dónde se puede usar.

`evals/alcance.test.ts` lo vigila en las dos direcciones. La entrada declara en
qué sección vive la precondición y el test la busca ahí, así que mover el
bloque sin mover la afirmación rompe, y al revés también.

Lo que ese gate no hace es leer la precondición y juzgarla. Distinguir una
condición de forma de una condición de tema es lectura, no expresión regular, y
una expresión regular que lo intentara daría verdes falsos. El gate obliga a
responder la pregunta; que la respuesta sea buena se revisa leyendo.

## La separación que hay que respetar

Las skills declaran reglas. El verificador las mide. **No se mencionan entre
sí.**

Ninguna skill nombra al verificador, ni a Node, ni a este repositorio, salvo
una única excepción: la skill de entrada, `redactar-espanol`, sí lo nombra,
porque es la única que describe cuándo se usa y cómo se entrega el texto. Una
skill tiene que servir en una máquina donde este verificador no existe, y el
verificador tiene que servir sobre un texto escrito sin ninguna skill cargada.
Lo único que comparten es el conjunto de reglas, y viven una sola vez, en
`src/rules.ts`.

Si alguna vez hace falta que una skill invoque una herramienta, la respuesta no
es agregarle la invocación. Es preguntarse por qué la herramienta no puede
correr desde afuera.

La misma regla vale para el proveedor. Las skills no nombran a ningún modelo ni
a ningún fabricante. Dicen «el agente» y describen qué papel cumple.

`evals/separacion.test.ts` lo comprueba en las dos direcciones y sin depender de
que nadie se acuerde.

## De dónde salieron las cifras

Las skills enuncian centenares de cifras medidas sobre un corpus que no vive acá
y no va a vivir. Son transcripciones ajenas y un libro; se juntaron para
construir las skills y se borran.

`src/corpus.ts` es lo que sobrevive: 15 corpus, 328 archivos, cada uno con su
tamaño, sus palabras y su sha256. Una skill dice «medido sobre 20
transcripciones» y nunca dice cuáles. Acá está la lista, con el contenido exacto
fijado, así que una cifra puede nombrar su origen aunque el origen ya no exista.

`src/mediciones.ts` es la otra mitad: 71 mediciones sobre 302 archivos. El
manifiesto dice qué archivos había; esto dice qué contenían. Cada medición trae
las cuatro casillas que hacen comprobable una cifra: qué afirma, con qué regla se
produjo, sobre cuántos archivos y en qué unidad.

Trae además las 1.291 expresiones que las skills entrecomillan, contadas en su
propio corpus; 904 aparecen en él. Una skill afirma que tal giro sale 191 veces y
esa cuenta no se puede rehacer sin el corpus, así que están todas, incluidas las
387 que dan cero. Un cero es una medición: dice que la expresión no estaba ahí.

**Esas cuentas se quedan cortas en las expresiones de varias palabras, y no tiene
arreglo.** Se buscaron como literal, con un solo espacio entre sus palabras, pero
una transcripción viene partida en líneas de subtítulo y un giro de dos palabras
cae a menudo a caballo entre dos: «por ejemplo» con un salto dentro no coincide
con «por ejemplo». Medido en `evals/expresiones.test.ts`: las de una palabra
coinciden con la prosa siete de cada diez veces y las de varias, una de cada ocho,
siempre por debajo. **En las de varias palabras, la cifra buena es la de la
prosa.** El corpus ya no está y `src/mediciones.ts` está fijado por su huella, así
que la tabla no se puede corregir; queda medido para que nadie la lea como
exacta.

Cómo se incorpora un corpus nuevo está en [CONTRIBUTING.md](CONTRIBUTING.md).

**El texto que cuenta no es el archivo entero.** Una transcripción trae cabecera
de metadatos y una marca `**[mm:ss]**` por línea; contar eso infla el recuento
alrededor de un 15 %. Se cuenta lo que viene después de «## Transcripción», sin
las marcas. Las fichas de han no tienen transcripción y se cuentan enteras, y el
dato lo dice en su campo `fuente`.

Ninguno de los dos es un derivado, y su gate es distinto por eso. El CI no puede
regenerarlos ni compararlos, porque en esa máquina el corpus no está; así que
`evals/corpus.test.ts` y `evals/mediciones.test.ts` comparan cada archivo contra
su propia huella. Cualquier edición a mano los rompe, incluida la que sustituye
un sha256 por otros sesenta y cuatro hexadecimales con buena pinta, que es justo
lo que ningún otro gate podría notar una vez borrado el corpus.

Además, la prosa y la medición se comparan entre sí. Tres corpus dan exacto,
nueve caen dentro del 0,5 % y uno se sale: han, porque sus cifras salen del libro
y no de las fichas. Un corpus cuya prosa habla de un archivo y no del total
declara cuál mira, y entonces se compara contra ese en vez de contra la suma. El primero de los tres exactos es `adria-sola`, y lo es por un motivo
distinto de los otros dos: su cifra se copió de la salida de este mismo script en
vez de venir de un conteo anterior. Las diferencias están congeladas como dato:
impedir que crezcan sin que nadie lo note es distinto de fingir que no existen.

Ninguna skill nombra el manifiesto ni las mediciones, igual que ninguna nombra
una regla. La skill declara, el verificador mide.

## El contrato de evidencia

[contrato-de-evidencia.md](contrato-de-evidencia.md) vive dos veces: acá y en el
repositorio de diapositivas, que llegó a las mismas cuatro casillas por su cuenta
midiendo cómo se justifica un argumento. **Lo que se comparte son cuatro nombres,
no código.** No hay paquete, ni tipo compartido, ni archivo que uno genere y el
otro consuma; cada lado lo aplica con su propia máquina y sigue funcionando si el
otro desaparece.

Solo el bloque marcado es normativo, y cada copia declara su huella en su suite.
Tocarlo de un lado hace fallar ese lado, y las dos huellas dejan de coincidir a
la vista. Nada avisa automáticamente de que el otro se movió: ese es el precio de
no acoplarlos, y lo que se compra es que ningún cambio pueda ser silencioso.

`evals/contrato.test.ts` comprueba las dos cosas que corresponden a este lado: que
el bloque no cambió, y que las mediciones lo cumplen. La segunda es la que evita
que el contrato se vuelva un adorno, porque un documento que nadie comprueba dice
lo que a cada uno le convenga que diga.

## Que el gate no dependa de que alguien se acuerde

Dos redes, y las dos corren lo mismo.

```bash
node scripts/instalar-hook.ts     # aviso temprano, aborta el commit
node scripts/instalar-hook.ts --desinstalar
```

El hook se copia en vez de enlazarse, porque Git no sigue enlaces en todas las
plataformas y un hook que no corre es peor que no tenerlo: da la sensación de
estar cubierto. El precio es reinstalarlo cuando el archivo cambia. Para saltarlo
en un caso concreto, `git commit --no-verify`, que existe a propósito.

`.github/workflows/gate.yml` es la red de verdad, la que no se puede saltar.
Corre la suite y comprueba que `evals/cobertura.ts` esté regenerado.

No todos los archivos generados se protegen igual, y conviene tener presente por
qué:

```mermaid
flowchart TD
    subgraph R["Se regeneran en cualquier máquina"]
        direction TB
        CB["evals/cobertura.ts"]
        CB --> CBG["el CI lo regenera y compara<br/>git diff --exit-code"]
    end

    subgraph H["No se pueden regenerar sin el corpus"]
        direction TB
        CO["src/corpus.ts"]
        ME["src/mediciones.ts"]
        CO --> HG["cada archivo contra su propio sha256"]
        ME --> HG
    end

    subgraph C["Vive dos veces, en dos repositorios"]
        direction TB
        CT["contrato-de-evidencia.md"]
        CT --> CTG["el bloque normativo contra su huella"]
    end

    R --> S["la suite"]
    H --> S
    C --> S
```

El de arriba se compara con lo que produce el generador. Los del medio no pueden:
en la máquina del CI el corpus no está, así que se comparan consigo mismos. El de
abajo tampoco, porque su otra mitad vive en otro repositorio que este no importa.

Un juicio encontró diez defectos en este repositorio, y los encontró porque los
buscamos a mano. Estas dos redes existen para que la próxima vez no dependa de
eso.

## La prueba final con agentes reales

La suite valida las skills y el verificador por dentro, pero no lo que hace con
ellas un agente real, y las pruebas a mano mostraron fallas que ningún gate
encuentra: no medir, no entregar el texto, elegir mal el tono, inventar hechos.
La prueba final es la última capa. Corre agentes reales en modo no interactivo
sobre un mismo texto, una vez por cada variante de uso del arnés, y comprueba de
forma automática el flujo de cada corrida.

```bash
node scripts/prueba-final.ts --dir <carpeta>                          # la serie entera
node scripts/prueba-final.ts --dir <carpeta> --simular                # el plan, sin correr nada
node scripts/prueba-final.ts --dir <carpeta> --agentes agy --agregar  # suma un agente a lo publicado
node scripts/prueba-final.ts --dir <carpeta> --fallidas               # vuelve a correr lo que falló
node scripts/prueba-final.ts --dir <carpeta> --afectadas              # corre lo que alcanza un cambio
node scripts/prueba-final.ts --dir <carpeta> --reevaluar              # vuelve a juzgar lo publicado
```

La carpeta tiene que contener `base.docx`, que la prueba no modifica nunca y
cuya huella comprueba antes de la serie y después de cada corrida. Del documento
se toman el resumen y la introducción, elegidos por su título y no por su
posición; con `--completo` va entero. Las variantes son corregir sin tono, cada
tono del registro y cada pasada. Salen de `src/rules.ts`, así que un tono nuevo
entra a la prueba el mismo día que entra al registro. La ayuda del comando lista
las demás opciones.

Valida el comportamiento de cada agente con estas skills y este texto. No valida
la calidad de un modelo en general: un veredicto dice si el agente siguió el
flujo que las skills piden, no si escribe bien. Las comprobaciones y sus umbrales
viven en el código del ejecutor, cada una con su porqué.

No forma parte de `npm test`, y no puede formar parte: llama a servicios
externos, gasta la cuota de cada uno y una serie completa tarda horas. Cada
corrida tiene un límite de tiempo, y al vencer se corta el árbol entero de
procesos del agente. Necesita los CLI de los agentes instalados y con la sesión
iniciada: Copilot, Grok, Antigravity, Codex y Claude Code. Copilot corre con
`MODELO_DE_COPILOT` (`auto`, elegido porque el valor guardado por defecto dejó
de existir y el veredicto anota el modelo elegido en cada corrida), Antigravity
con `MODELO_DE_AGY`, Codex con `MODELO_DE_CODEX` y sin subagentes, para que todo
lo corra ese modelo, y Claude Code con `MODELO_DE_CLAUDE`, todos en
`scripts/prueba-final/agentes.ts`; solo Grok corre sin bandera de modelo. Si
falta alguno de los elegidos, sale sin correr nada.

Cada corrida trabaja en una carpeta propia del directorio temporal, y los
resultados se publican en la carpeta de la prueba recién al terminar la serie,
uno por agente y variante. El motivo es concreto: con una carpeta compartida, un
agente leyó lo que habían dejado los otros y entregó una salida ajena byte a
byte. Cada corrida recibe además su propio proyecto de Engram,
`prueba-final-<serie>-<agente>-<variante>`, anotado en su veredicto. Los agentes
cargan las instrucciones globales del usuario: sin proyecto propio guardaban
memorias en su proyecto real, y con uno común a toda la prueba una corrida leyó
lo que había guardado otra.

Codex no carga esas instrucciones: corre con un `CODEX_HOME` propio por
corrida, en `~/.cache/prueba-final/codex/`, que se borra al recogerla. Del
`~/.codex` del usuario toma solo la sesión, enlazada y no copiada, y lo que la
sandbox de Windows necesita para no pedir instalarse de nuevo; quedan fuera su
AGENTS.md, su configuración, sus servidores MCP y sus hooks. En la serie del
2026-10-14, con el `~/.codex` real, las respuestas cerraban con «Key Learnings» y
el servidor de Engram guardaba memorias de la prueba en el Engram del usuario.
El estado de la sandbox es de cada corrida: compartido, quince corridas en
paralelo lo escribían a la vez, los comandos colgaban minutos y tres corridas no
entregaron nada. El registro de la sandbox de cada corrida queda en su carpeta,
como `codex-sandbox.log`.

Claude Code tampoco carga la configuración global del usuario: corre con
`--setting-sources project,local` y con `--strict-mcp-config` junto a un
`--mcp-config` vacío, que descarta los servidores MCP globales. Se excluye la
fuente `user` porque habilitarla cargaría también los hooks del usuario y las
skills sincronizadas viejas de la cuenta en `~/.claude/plugins/synced/`, además
de `~/.claude/settings.json` y `~/.claude/CLAUDE.md`. Como excluir `user` oculta
también `~/.claude/skills`, antes de lanzar cada corrida `preparar` copia solo
las skills declaradas del arnés desde `~/.claude/skills` hacia
`<staging>/claude-skills/.claude/skills/` y las expone con un segundo
`--add-dir` junto al `--add-dir` sobre `<staging>` para la salida. Esa copia se
borra al recoger la corrida y nunca toca `~/.claude/plugins`, las credenciales
ni ningún otro archivo bajo `~/.claude`. No se cambia `CLAUDE_CONFIG_DIR` para
no mover ni copiar credenciales: quedan compartidos con el usuario únicamente la
autenticación en `~/.claude` y la carpeta `~/.claude/projects/` donde guarda
cada transcripción (`<carpeta-codificada>/<sesion>.jsonl`). Además, su
herramienta `Bash` conserva el directorio de trabajo entre llamadas
consecutivas, por lo que `claude` declara `cwdPersistente: true` y la
comprobación de medición arrastra el último `cd` efectivo solo para ese agente
(nunca se asume para Codex, Copilot, Grok ni Antigravity).

El agente tampoco trabaja en mix. Trabaja en una copia que se arma dentro de la
carpeta de su corrida, con las instrucciones de mix y lo que git rastrea del
arnés, sin nada del código de esta prueba. El texto de entrada y la salida
quedan fuera de esa copia. La razón también es concreta: trabajando en mix, un
agente encontró el código que juzga las corridas, lo usó para revisar su propia
salida antes de entregarla, y su veredicto dejó de medir las skills.

Volver a correr no mezcla resultados. La carpeta guarda una sola serie: lo que
había, de todos los agentes y con su resumen, se mueve a `historial/`, bajo la
fecha de esa serie, y no se borra. Con `--agregar`, en cambio, la serie se suma a
la que hay: quedan los agentes que no corren, se reemplazan solo los pares que
corren y el resumen junta todo, con la fecha de la serie de cada agente. La
matriz de agente por variante, con cada falla y su motivo, se escribe en la
carpeta como `resumen.md`, para leerla, y como `resumen.json`, para procesarla.

Con `--reevaluar` no corre ningún agente. Vuelve a juzgar las corridas
publicadas en la carpeta con las comprobaciones de hoy, imprime cómo estaba y
cómo queda cada una, y deja lo anterior en el historial. Lo que no se puede
mirar después de una corrida se conserva como quedó.

## Requisitos

Node 22.6 o superior, nada más. El repositorio no tiene dependencias, ni build,
ni `package-lock`. Corre offline.

`detector/` es la excepción y por eso vive aparte. Necesita Python, PyTorch y dos
modelos descargados, y nada de `src/` lo importa ni la suite lo invoca. Quien no
lo instale pierde el paso 5 y ningún otro: el arnés sigue siendo Node y sigue
corriendo offline. Meterlo dentro habría convertido esa frase en mentira.

La prueba final con agentes también queda fuera de la suite. Necesita los CLI de
los agentes, red y cuota, y ninguna parte de `src/` la importa.

## Las skills instaladas son enlaces

`node scripts/instalar.ts` enlaza cada skill desde el directorio del anfitrión
hacia este repositorio, con una junction en Windows y un symlink en el resto.
Editar el repositorio cambia lo instalado en el momento. No copiar nunca: dos
copias divergen, y eso es el defecto que este repositorio existe para evitar.

El destino por defecto es `~/.agents/skills`, la convención entre clientes.
Cada herramienta mantiene además su propio directorio.

```bash
node scripts/instalar.ts                   # solo ~/.agents/skills
node scripts/instalar.ts --todos           # además, cada anfitrión que exista
node scripts/instalar.ts --destino <ruta>  # uno concreto, repetible
node scripts/instalar.ts --verificar
node scripts/instalar.ts --desinstalar
```

El script nunca borra nada. Si el nombre está ocupado por un directorio real,
se detiene y sale con 1. Con `--reemplazar` lo renombra a
`<nombre>.reemplazado` y enlaza al lado, así que siempre se puede volver atrás.

El formato `SKILL.md`, markdown con frontmatter YAML, lo lee cualquier
herramienta. Si una herramienta no tiene un directorio de skills, las skills
siguen sirviendo como documentos: se leen y se aplican igual.

**Cuidado con las copias sueltas.** Una skill enlazada y una copia vieja del
mismo nombre en otro directorio de anfitrión son dos reglas distintas con el
mismo título. Ya pasó: había un `spanish-writing` en `~/.agents/skills` idéntico
al primer commit de este repositorio, con la filosofía Camus todavía dentro de
la base. `--verificar` sobre cada anfitrión es lo que las encuentra.

**Y cuidado con los enlaces colgando, que es el mismo daño por el otro lado.**
Mover el repositorio no reescribe los enlaces que apuntan a donde estaba: siguen
ahí, con su nombre correcto, apuntando a una carpeta que ya no existe. Ninguna
skill está instalada y el listado parece completo. Ya pasó también, y con las
trece a la vez.

`--verificar` las distingue: una skill enlazada a este repositorio dice
`enlazado`, y una que apunta a otro sitio dice `enlazado-a-otro` con el destino
al lado. Ese destino es lo que hay que leer, no el nombre. Se arregla con
`--reemplazar`, que renombra en vez de borrar.

## Dónde está cada cosa

| Ruta | Qué es |
|---|---|
| `skills/redactar-espanol/` | La skill de entrada. Decide el modo, el tono y la entrega; no es una capa |
| `skills/spanish-writing/` | La base. Rige siempre |
| `skills/<id>-writing/` | Un tono |
| `skills/anti-slop-espanol/` | El catálogo de patrones de IA. Rige siempre junto a la base |
| `skills/humanizar-espanol/` | La pasada de ritmo. Solo si el usuario la pide |
| `skills/apa-espanol/` | El perfil de APA en español. Solo si el usuario pide APA |
| `src/rules.ts` | Las 126 reglas como datos, sin comportamiento y sin build |
| `src/apa.ts` | Las comprobaciones de APA que cruzan citas y referencias. Solo corren con `--pasada apa` |
| `src/docx.ts` | Lector sin dependencias de `.docx` (zip y XML de cuerpo y estilos), compartido con la prueba final |
| `src/tex.ts` | Lector sin dependencias de `.tex` (preámbulo, estructura y extracción de prosa con líneas exactas) |
| `src/documento.ts` | Comprobaciones APA de nivel de documento para `.docx` y `.tex`. Solo corren con `--pasada apa` |
| `src/check.ts` | Compone las capas y mide |
| `src/fidelidad.ts` | Compara una reescritura con su original (`--contra`): cifras, fechas, unidades, nombres propios y citas. No es una regla de `src/rules.ts` |
| `src/categorias.ts` | Las seis categorías funcionales y la asignación de los trece tonos vigentes |
| `src/enrutamiento.ts` | Las tablas de `redactar-espanol` como dato y el enrutador de dos pasos (categoría y tono) con puntuación, desempate y margen |
| `src/corpus.ts`, `src/mediciones.ts` | El registro del corpus borrado. No se editan a mano |
| `evals/` | Los gates. Cada uno falla en las dos direcciones |
| `scripts/` | Manifiesto, medición, instalación, hook, el reparto de la batería de pedidos y la prueba final con agentes reales |
| `detector/` | La herramienta opcional que mide la señal de IA. Corre por fuera |

## Qué archivo lee cada anfitrión

| Anfitrión | Archivo |
|---|---|
| Cualquiera que siga la convención AGENTS.md | `AGENTS.md` |
| Claude Code | `CLAUDE.md`, que apunta a `AGENTS.md` |
| Otro | Se agrega un puntero de una línea, no una copia |

Un puntero no se desincroniza. Una copia sí.
