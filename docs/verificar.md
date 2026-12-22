# Verificar: opciones del verificador y cómo leer su salida

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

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
[detector/README.md](../detector/README.md). Sale de comparar cinco candidatos sobre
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
en las listas de verificación de las `references/`, y patrones `### N. Título` en los catálogos de
`references/`. `anti-slop-espanol` declara solo de la segunda manera, con sus
39 patrones. `humanizar-espanol` ya no declara ninguno: su catálogo se movió y
la pasada lleva a fondo lo que ese catálogo enuncia.

`evals/cobertura.ts` los tiene listados uno por uno. Salir con 0 significa que
el texto pasó las reglas mecanizables, no que esté bien escrito. Esa segunda
parte sigue siendo lectura humana, y la lista de verificación de las `references/`
de cada skill es la forma de hacerla.

