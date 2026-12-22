# writing-harness

Skills de redacción en español y el verificador que mide si un texto las cumple.

Dieciocho skills en cuatro capas y un perfil opcional, y 126 reglas mecanizadas, con un
gate que ata cada regla a la prosa que la enuncia. Cero dependencias: Node 22.6 o superior lo corre
entero sin instalar nada, sin build y sin conexión.

> **Si usted es un agente, no lea este archivo.** Está escrito para una persona
> que llega y quiere entender qué es esto y por qué está hecho así.
> El procedimiento operativo está en [AGENTS.md](AGENTS.md), separado en dos
> modos: usar el arnés para escribir un texto, y mejorarlo, que es
> [CONTRIBUTING.md](CONTRIBUTING.md). Los dos modos tocan cosas distintas y
> conviene no confundirlos.

## La idea

Las reglas del español no dependen del tono. La forma sí.

Antes, cada skill de tono repetía a mano las reglas de la base. Eso es herencia
por copia y pega: cuando una regla cambia hay que acordarse de tocar varios
archivos, y basta con olvidar uno para que dos skills digan cosas distintas sobre
la misma norma. Pasó de verdad con la raya, que estaba prohibida en una skill,
permitida en otra y marcada como señal de IA en una tercera.

Ahora cada regla vive en un solo lugar. Este es el camino completo, desde lo que
pide el usuario hasta lo que se entrega:

```mermaid
flowchart TD
    U(["Petición del usuario"]) --> EN["redactar-espanol<br/>decide el modo y el tono"]
    EN --> Q0{"¿Sobre un texto<br/>que ya existe?"}

    Q0 -->|"corregir, revisar<br/>o traducir, sin tono"| B["spanish-writing<br/>la base, siempre"]
    Q0 -->|"escribir algo nuevo<br/>o pedir un tono"| B

    B -->|"corregir"| W["Redactar o corregir"]
    B -->|"nombra el tono"| TN["ese tono<br/>sin pasar por la lista"]
    B -->|"no lo nombra"| R{"Enrutamiento<br/>por género y voz"}
    R -->|"voz impersonal o formal,<br/>o el relato propio"| T1["comunicacion-formal-impersonal-writing<br/>el último paso de la lista"]
    R -->|"divulgación"| T2["divulgacion-por-lo-concreto · divulgacion-de-mecanismo<br/>divulgacion-de-fundamentos · divulgacion-para-actuar"]
    R -->|"explicarle a una comunidad<br/>algo que la afecta"| T7["comunicacion-formal-civica"]
    R -->|"partir de un hecho reciente"| T8["divulgacion-de-actualidad"]
    R -->|"análisis de una obra"| T3["critica-de-personaje"]
    R -->|"sostener una tesis<br/>contra otra"| T4["argumentacion-contra-doctrina · argumentacion-con-adversario"]
    R -->|"diagnosticar la época"| T9["critica-de-epoca"]
    R -->|"entregar un método<br/>que el lector ejecuta"| T5["instruccion-de-metodo"]
    R -->|"sostener cada afirmación<br/>con evidencia cruzada"| T6["investigacion-con-evidencia"]

    T1 --> W
    T2 --> W
    T3 --> W
    T4 --> W
    T5 --> W
    T6 --> W
    T7 --> W
    T8 --> W
    T9 --> W
    TN --> W

    W --> V["node src/cli.ts archivo [--tono ID]"]
    V --> C1["capa base<br/>siempre"]
    V --> C1b["anti-slop-espanol<br/>siempre, casi todo como aviso"]
    V --> C2["capa de tono<br/>con --tono"]
    V --> C3["humanizar-espanol<br/>pasada sobre el texto ya redactado,<br/>solo con --pasada"]
    V --> C4["apa-espanol<br/>perfil de APA, levanta de la base<br/>solo lo que APA exige,<br/>solo con --pasada apa"]

    C1 --> Q1{"¿Hallazgos?"}
    C1b --> Q1
    C2 --> Q1
    C3 --> Q1
    C4 --> Q1

    Q1 -->|"ninguno"| E(["Entregable"])
    Q1 -->|"error"| X["No se entrega"]
    Q1 -->|"advertencia"| Q2{"¿El contexto<br/>lo justifica?"}
    Q2 -->|"sí, y se dice por qué"| E
    Q2 -->|"no"| X
    X --> W
```

Los dos rombos del final son la diferencia entre un linter y un gate. **Un error
no se entrega.** Una advertencia sí, si quien escribe puede decir por qué el
contexto la justifica; señalan lo que ninguna regla decide sola.

**Solo bloquea una falta objetiva:** un carácter invisible, un artefacto de
chatbot, una falta normativa o una pérdida de datos. La frecuencia de un rasgo
de estilo avisa, y su regla lleva `calibracion: 'provisional'` hasta que sus
umbrales salgan de P5 y P95 sobre un corpus humano del género: una sola
aparición no prueba nada. Cinco prohibiciones de casa bloquean por decisión del
usuario, y no por ser normas de la RAE: la raya, el markdown, los emojis y los
hashtags, el español peninsular y el tuteo. El bloqueo es el valor por defecto;
solo si es realmente necesario y el usuario lo autoriza de forma explícita,
`--permitir <regla,...>` rebaja alguna de esas cinco a advertencia (sin dejar de
correr ni de marcar) y la declara al principio del informe. El formato de los números y la
mayúscula de los títulos no las mide el verificador: los decide el contexto del
pedido. La política completa está en [CONTRIBUTING.md](CONTRIBUTING.md).

| Capa | Qué decide | Cuántas |
|---|---|---|
| **Entrada** | Qué modo, qué tono y cómo se entrega el texto. No es una capa: no declara ninguna regla propia | 1 |
| **Base normativa** | Qué es correcto en español: gramática, anglicismos, puntuación, mayúsculas, números, léxico prohibido, citas, tratamiento, variedad, formato de entrega | 1 |
| **Anti-slop** | Qué patrones de escritura automática se evitan: andamiaje vacío, aperturas y cierres de molde, vocabulario comodín, relleno. Corre siempre y casi todo sale como aviso | 1 |
| **Tono** | Cómo suena: longitud de oración y párrafo, persona gramatical, conectores favorecidos, arquitectura del argumento | 13 |
| **Pasada** | El ritmo, sobre un texto ya redactado, y solo si el usuario la pide con esas palabras | 1 |
| **Perfil** | APA en español: citas, referencias, bloques y lo poco que levanta de la base. Solo si el usuario pide APA | 1 |

### Regla de precedencia

Un tono puede **ampliar o restringir** lo que la base deja abierto. Nunca puede
contradecirla.

Si un tono parece autorizar algo que la base prohíbe, gana la prohibición, y ese
tono tiene un defecto que hay que corregir.

**Una pasada pedida de forma explícita releva al tono en lo que ella gobierna.**
Son tres combinaciones y el verificador las distingue:

| Qué se pidió | Qué corre |
|---|---|
| Ninguna pasada | Base y anti-slop, y el tono entero si se pidió uno |
| Pasada sin tono | Base, anti-slop y pasada. No hay a quién relevar |
| Tono y después pasada | Base y anti-slop enteros, la pasada entera, y del tono todo menos lo que la pasada gobierna |

El anti-slop no es una pasada: no se pide y no releva nada, así que está en las
tres filas. Antes el catálogo de señales de IA era de la pasada y no corría
mientras nadie pidiera humanizar; ahora corre siempre, y de la pasada solo queda
el ritmo.

Hoy hay una sola pasada y gobierna una sola cosa. `humanizar-espanol` gobierna el
ritmo de oración, así que con `--pasada humanizar` se retiran las reglas del
tono que miden longitud de oración y mandan las suyas. El párrafo no: sobre él
esa skill dice que su longitud «también variada» y no da ningún número, así que
no tiene con qué relevar el techo del tono. Todo lo demás sigue en pie: la
persona, el trato al lector y la arquitectura no son ritmo. La base no cede
nunca nada.

Relevar no es indultar. La pasada que se lleva el ritmo trae el suyo, y el
verificador dice en la salida qué reglas se retiraron y quién lo hizo.

### El perfil de APA, la única excepción a la base

`apa-espanol` no es una pasada de ritmo ni un tono: no decide cómo suena el texto
sino cómo se cita. Se carga solo cuando el usuario pide APA, y es la única capa
que levanta algo de la base. Lo hace en dos prohibiciones de casa y nada más: la
semirraya en rangos numéricos sin espacios (páginas o años), y de Markdown los
encabezados de nivel y la cursiva (en títulos, «et al.» y referencias; la
cursiva decorativa en prosa avisa y la negrita fuera de encabezados sigue
bloqueando). Una norma de la RAE no se levanta nunca.

| Qué se pidió | Qué corre |
|---|---|
| Sin APA | La base entera. Ninguna regla de APA ni ninguna excepción actúa |
| Con `--pasada apa` | La base, menos esos dos tramos que APA exige, y las reglas de APA |

Las reglas de APA son seis errores y quince avisos (once de texto y cuatro de
documento para `.docx` y `.tex`). Un error es una falta que el programa afirma
con certeza y no depende del texto de El Manual Moderno, que no se pudo leer:
«et al.» mal escrita, una cita de cuarenta palabras en línea, un DOI sin su
forma. Todo lo que depende de ese texto o de una decisión de quien escribe, como
«y» contra «&», «s. f.» o la maquetación de un `.docx` o un `.tex` (márgenes,
interlineado, sangría, alineación, fuente, encabezados, estructura de
referencias y tablas y figuras), avisa. El verificador dice en la salida qué
levantó. Solo con `--pasada apa` lee `.docx` y `.tex`; sin él, un `.docx` sale
con código 2 sin medirse y un `.tex` se lee como texto plano UTF-8.

```
La pasada humanizar releva al tono comunicacion-formal-impersonal en el ritmo. Se retiran:
  oracion-maxima
  comunicacion-formal-impersonal-varia-longitud
```

Esto vivía escrito en dos skills y no en el código. Lo destapó una prueba de uso:
humanizar un texto académico devolvía once errores de `oracion-maxima`, y el
arreglo que el propio verificador proponía deshacía la humanización y reconstruía
el patrón que el catálogo señala como el que más penaliza.

### Enrutamiento

`redactar-espanol` decide el tono: uno al redactar, ninguno al corregir. Al
corregir no hay tono: la forma ya la decidió quien escribió el texto.
`spanish-writing` se aplica siempre, con tono o sin él. Once de los
trece reconstruyen la forma de exponer de un autor concreto, y no se
escribieron a ojo: cada uno salió de medir un corpus de su prosa o de su habla.
Eso es lo que separa a este repositorio de una colección de instrucciones de
estilo.

**Cuando nadie elige, elige el enrutamiento en dos pasos.** Hay seis categorías
funcionales (`divulgacion`, `argumentacion`, `critica-y-ensayo`, `instruccion`,
`comunicacion-formal` e `investigacion`) que agrupan los trece tonos vigentes
por lo que el texto hace por su lector; una categoría existe solo si tiene
corpus. El enrutador decide primero la categoría y después el tono dentro de
ella, puntuando cada opción a partir del propósito obligatorio (`proposito`),
del registro (`registro`) y de rasgos de tres valores (`si`, `no` y
`desconocido`, donde omitir un rasgo no equivale a negarlo). Ante un empate
decide, en este orden: más exigencias cumplidas, la opción más estrecha según
su campo `ancho` y el orden alfabético. Nunca cae en un tono por defecto: sin
`proposito` rechaza la entrada con código 2 y lo pide; si ninguna categoría
reclama el pedido con al menos un rasgo explícito, devuelve «fuera de catálogo»
para preguntar al usuario; si una categoría reclama el pedido pero ningún tono
de ella coincide, conserva la categoría, devuelve «tono por decidir» y lista
sus tonos para preguntar cuál aplicar. Repetir una clave de `--enrutar` o
`--categoria` con valores contradictorios sale con código 2. Vive en
`redactar-espanol`, `src/categorias.ts` y `src/enrutamiento.ts`, y dos gates
comprueban tanto la alineación con la prosa como la cobertura sin respaldos
silenciosos.

**La lista enruta, no cerca.** Algunos pasos nombran el caso donde ese tono se
encuentra casi siempre, que es además el caso que midió su corpus, y otros
piden ya lo que su forma necesita. Ninguno dice de qué se puede escribir con
esa forma. Por eso cada tono cierra su sección 1 con
una precondición de forma, que es lo que necesita para funcionar: una figura que
corregir, unidades que citar, un orden dado de antemano. Si el usuario pide un
tono, ese tono se aplica y el enrutamiento no se recorre.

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

Siempre responde con el motivo, las puntuaciones y el margen (o con «tono por
decidir» o «fuera de catálogo» para preguntar). Una decisión que no se puede
rebatir no es una decisión.

## El verificador

Las skills son prosa que lee un modelo. El verificador mide si un texto entregado
las cumple. **No se nombran entre sí**, salvo una única excepción: la skill de
entrada, `redactar-espanol`, sí nombra al verificador, porque es la única que
describe cuándo se usa y cómo se entrega el texto. Una skill tiene que servir en
una máquina donde este verificador no existe, y el verificador tiene que servir
sobre un texto escrito sin ninguna skill cargada. Lo único que comparten es el
conjunto de reglas, y vive una sola vez, en `src/rules.ts`.

```bash
node src/cli.ts documento.txt --tono comunicacion-formal-impersonal
node src/cli.ts documento.txt --categoria comunicacion-formal
node src/cli.ts reescritura.txt --pasada humanizar --contra original.txt
node src/cli.ts documento.txt --permitir no-raya
```

`--categoria <id>` valida una de las seis categorías (`divulgacion`,
`argumentacion`, `critica-y-ensayo`, `instruccion`, `comunicacion-formal`,
`investigacion`). Con `--tono`, la categoría se deduce automáticamente y pasar
una categoría contradictoria sale con 2 sin medir nada.

`--permitir <regla,...>` acepta una lista separada por comas (y puede repetirse)
solo de las cinco prohibiciones de casa (`no-raya`, `markdown-en-entrega`,
`emojis-y-hashtags`, `espanol-peninsular`, `tratamiento-de-usted`). La regla
sigue corriendo y sus hallazgos bajan de `error` a `warning` con la marca
`(permitida por --permitir)`, declarando arriba qué reglas se permitieron.
Cualquier falta objetiva, norma de la RAE, señal anti-slop, regla de tono o de
APA, un identificador desconocido o un valor vacío sale con 2 sin medir nada.
Compone con `--tono`, `--pasada`, `--contra` y `--conteos`.

`--contra <original>` compara una reescritura con su texto de origen y bloquea si
cambió, perdió o inventó una cifra, una fecha, una cantidad con su unidad, un
nombre propio o una cita (`fidelidad-de-datos`, salida 1). Lo que depende de
una heurística ambigua solo avisa (`fidelidad-dudosa`, provisional, salida 0):
un nombre que únicamente aparece al abrir una oración y un cambio en quién dice
una cita. Se compara el valor
de una cifra (`1.200` es `1200`), el nombre sin mirar la mayúscula, las
abreviaturas como su expansión y quién dice cada cita. Una reescritura vacía
contra un original con contenido también sale con 1. La extracción es por
patrones en CPU, sin modelo, y cada categoría está definida en
[docs/verificar.md](docs/verificar.md). Un original que falta o no es UTF-8 sale con 2. Esta
regla compara dos textos, así que no está entre las 126 de `src/rules.ts`; vive
en `src/fidelidad.ts`.

```bash
node --test "evals/*.test.ts"
```

Cuándo correrlo está en [AGENTS.md](AGENTS.md) y su detalle en
[docs/mantenimiento.md](docs/mantenimiento.md), que es donde va la operación del
producto. En las skills no.

| Archivo | Qué hace |
|---|---|
| `src/rules.ts` | Las 126 reglas como objetos planos y tipados, sin comportamiento |
| `src/categorias.ts` | Las seis categorías funcionales y la asignación de los trece tonos vigentes |
| `src/enrutamiento.ts` | El enrutador de dos pasos (categoría y tono), rasgos de tres valores, puntuación, desempate y margen |
| `src/apa.ts` | Las comprobaciones de APA que cruzan el cuerpo con la lista de referencias o cuentan palabras de una cita. Solo corren con `--pasada apa` |
| `src/docx.ts` | Lector sin dependencias de `.docx` (zip + XML de contenido y estilos), compartido por el verificador APA y la prueba final |
| `src/tex.ts` | Lector sin dependencias de `.tex` (preámbulo, encabezados, referencias, tablas, figuras y extracción de prosa con líneas exactas) |
| `src/documento.ts` | Comprobaciones APA de nivel de documento para `.docx` y `.tex`. Solo corren con `--pasada apa` |
| `src/text.ts` | Segmentador de texto plano. Sin AST, porque el entregable no lleva markdown |
| `src/check.ts` | Aplica las reglas y devuelve hallazgos con línea, columna y arreglo propuesto |
| `src/fidelidad.ts` | Compara una reescritura con su original: las reglas `fidelidad-de-datos`, `fidelidad-dudosa` y `parrafos-conservados` |
| `src/cli.ts` | Sale con 1 si hay errores y con 2 si no pudo usar la entrada, para encadenarlo en un hook o en CI |
| `src/corpus.ts` | La huella del corpus con el que se construyeron las skills |
| `src/mediciones.ts` | Qué contenía ese corpus, con las cuatro casillas del contrato |
| `evals/cobertura.ts` | El registro de qué declara la prosa y todavía no tiene regla |

Las reglas se reparten en veintiún tipos. `forbidden-pattern` cubre 53; los otros
veinte existen porque hay cosas que una expresión regular no ve: contar palabras
por párrafo, detectar rachas de oraciones breves o largas, comparar aperturas
consecutivas, medir qué proporción del texto cae en una banda de longitud,
comprobar que la media de oración no abandone la suya, recorrer el texto con
estado para distinguir niveles de comilla, medir una frecuencia sobre el
documento entero (`document-frequency`), contar cuántas señales distintas
coinciden (`signal-cluster`), cruzar las citas con la lista de referencias
(`apa-check`) y revisar la maquetación y estructura de documentos `.docx` y
`.tex` (`apa-documento`).

`signal-cluster` es la única regla que bloquea por coincidencia. Cada señal de
estilo suelta es una advertencia, porque una sola aparición no prueba nada. Con
dos señales distintas en el mismo pasaje el aviso se refuerza, y con tres el
verificador sale con 1. El pasaje es una ventana deslizante de 3 párrafos
consecutivos (tamaño provisional), no el documento entero: tres señales lejanas
no se combinan. Las señales que miden el documento entero, como la falta de
contraste de longitud, no tienen pasaje y no cuentan en ninguna ventana. Es la
excepción declarada de la política de severidad y sus umbrales son provisionales:
un bloqueo del racimo puede ser un falso positivo, y la salida lo dice y lista
las señales para que una persona lo revise. Las frecuencias de documento
(conectores, dos puntos, dispersión de oración) también son provisionales y no
exigen una muestra mínima que la investigación no da; las que no acompaña con
cifra solo cuentan, y `--conteos` las imprime sin producir hallazgos.

`must-contain` es el reverso de todas las demás. Un tono no se define solo por lo
que prohíbe: `divulgacion-por-lo-concreto-writing` exige interpelación, preguntas retóricas y voz
propia. Una regla que solo sabe prohibir no puede comprobar eso.

## El gate

Cada regla declara qué ítem de la prosa hace cumplir. El test de correspondencia
compara las dos representaciones y **falla en las dos direcciones**.

```mermaid
flowchart LR
    subgraph P["Prosa"]
        direction TB
        C1["N. ¿…?<br/>listas de references/"]
        C2["### N. Título<br/>catálogos de references/"]
    end

    subgraph D["Dato"]
        direction TB
        RR["src/rules.ts<br/>cada regla reclama un ítem"]
        CO["evals/cobertura.ts<br/>lo que ninguna regla cubre"]
    end

    P <-->|"correspondencia.test.ts"| D

    D -.->|"una regla apunta a<br/>un ítem que ya no existe"| F1["falla"]
    P -.->|"la prosa declara algo<br/>que nadie cubre ni registra"| F1
```

Existe porque el defecto ya ocurrió tres veces: una prohibición que vivía en tres
versiones distintas, otra que se perdió entera al reescribir un ítem, y una skill
que declaraba sus reglas en un formato que el extractor no miraba, así que era la
que más tenía y aportaba cero. Las tres veces el error era invisible, porque
nadie comparaba las dos representaciones.

**Retirar una regla a propósito y perderla sin darse cuenta se parecen en el
resultado y no se parecen en nada más.** El gate distingue las dos cosas.

### Cobertura declarada

| Estado | Declaraciones | Qué significa |
|---|---|---|
| cubierto | **129** | Tiene regla y test |
| mecanizable | **0** | Se puede medir, falta construirlo |
| criterio | 200 | Exige juicio sobre el contenido. Ninguna regla lo va a cubrir |

De las 329 declaraciones, 200 piden juicio: si se conservó toda la información
del original, si una analogía está desarrollada o solo mencionada, si una
expresión es la colocación más previsible del tema. El número creció con los
once tonos que reconstruyen a un autor, porque describir cómo argumenta una
persona no lo mide ninguna clase de regla que exista hoy.

**El cero de `mecanizable` no es una ausencia verificada.** El generador nunca
asciende un ítem a esa clase: hereda la que tenía o pone `criterio`. Dice que
nadie ha clasificado nada como pendiente, no que no quede nada por hacer. Dos
jueces lo probaron señalando tres ítems que estaban en `criterio` y sí se podían
medir. Los tres tienen regla desde entonces.

`evals/cobertura.ts` no se edita a mano. Se regenera por medición:

```bash
node --experimental-strip-types evals/gen.ts
```

### Lo que sí se puede medir, pero no contando

Dos de las declaraciones de `humanizar-espanol` no las cubre ninguna regla y
tampoco son cuestión de juicio: son magnitudes estadísticas sobre el texto
entero. Cuán previsible resulta cada palabra, y cuánto varía esa previsibilidad
de una oración a otra. Contar palabras no llega ahí.

`detector/` sí llega. Es una implementación local de Fast-DetectGPT en español y
vive fuera del verificador a propósito: necesita Python, PyTorch y dos modelos
descargados, y el arnés promete Node y nada más. Nada de `src/` la importa y la
suite no la invoca, así que quien no la instale pierde esa medición y ninguna
otra cosa.

Qué juez se usa en cada punto lo decidió un estudio, no una preferencia: cinco
modelos candidatos puntuando el mismo corpus etiquetado. Está en
[detector/README.md](detector/README.md), con los que quedaron descartados y por
qué, que es la mitad que suele faltar.

## El corpus que ya no está

Las skills enuncian centenares de cifras medidas sobre un corpus que nunca vivió
en este repositorio y nunca va a vivir. Son transcripciones ajenas y un libro;
se juntaron para construir las skills y se borran.

```mermaid
flowchart LR
    C[("corpus<br/>fuera del repositorio<br/>15 corpus · 328 archivos")]

    C -->|"scripts/manifiesto.ts"| M["src/corpus.ts<br/>ruta · bytes · palabras · sha256"]
    C -->|"scripts/medir.ts"| ME["src/mediciones.ts<br/>71 mediciones · 302 archivos<br/>1.291 expresiones contadas"]

    M -->|"comprueba el sha256<br/>antes de contar"| ME

    M --> G["gate de huella<br/>cada archivo contra<br/>su propio sha256"]
    ME --> G

    C -.->|"se borra"| X["∅"]
    G -->|"sobrevive"| S["las cifras siguen<br/>siendo rastreables"]
```

Una skill dice «medido sobre 20 transcripciones» y nunca dice cuáles.
`src/corpus.ts` tiene la lista, con el contenido de cada archivo fijado por su
sha256. `src/mediciones.ts` tiene lo que contenían, con las cuatro casillas que
hacen comprobable una cifra.

**El texto que cuenta no es el archivo entero.** Una transcripción trae cabecera
de metadatos y una marca de tiempo por línea; contarlo entero infla el recuento
alrededor de un 15 %, y hace parecer que las skills se equivocaron. Contando el
cuerpo, tres corpus dan exacto, nueve caen dentro del 0,5 % y los minutos de habla
coinciden en los cuatro que quedan de los cinco que los declaraban.

Esos ocho no se alinearon a la medición, y hay una razón medida: tres de sus
totales se descomponen exactamente en otras cifras de la misma prosa, así que
cambiarlos habría roto una aritmética que hoy está bien. Son dos sistemas
coherentes que no coinciden entre sí. Se conservan los dos y se congela la
diferencia.

**El gate de estos dos archivos es distinto del de los demás.** No se pueden
regenerar sin el corpus, y en el CI el corpus no está, así que cada uno se compara
contra su propia huella. Cualquier edición a mano los rompe, incluida la que
sustituye un sha256 por otros sesenta y cuatro hexadecimales con buena pinta, que
es justo lo que ningún otro gate podría notar una vez borrado el origen.

Y un defecto conocido, medido y sin arreglo posible: las cuentas de expresiones
de **varias palabras se quedan cortas**, porque se buscaron como literal y una
transcripción parte los giros entre líneas de subtítulo. Las de una palabra
coinciden con la prosa siete de cada diez veces; las de varias, una de cada ocho.
En esas, la cifra buena es la de la prosa. Está medido en
`evals/expresiones.test.ts`, que es donde tenía que quedar: una limitación que se
mide deja de ser una trampa.

## El contrato de evidencia

[contrato-de-evidencia.md](contrato-de-evidencia.md) vive dos veces: acá y en un
repositorio de diapositivas que llegó a las mismas cuatro casillas por su cuenta,
midiendo cómo se justifica un argumento en una lámina.

```mermaid
flowchart TB
    subgraph WH["writing-harness"]
        direction TB
        A["contrato-de-evidencia.md<br/>explicación en español"]
        AB["bloque normativo<br/>971 B · b0cde722…"]
        A --- AB
        AT["evals/contrato.test.ts"]
    end

    subgraph OS["repositorio de diapositivas"]
        direction TB
        B["docs/evidence-contract.md<br/>explicación en inglés"]
        BB["bloque normativo<br/>971 B · b0cde722…"]
        B --- BB
        BT["contract.test.ts"]
    end

    AB -.->|"idénticos byte a byte<br/>sin import, sin paquete"| BB
    AT -->|"comprueba su copia"| AB
    BT -->|"comprueba su copia"| BB
```

**Lo que se comparte son cuatro nombres, no código.** `claim`, `method`,
`sources`, `unit`. No hay paquete, ni tipo compartido, ni archivo que uno genere y
el otro consuma. Borre cualquiera de los dos repositorios y el otro sigue
funcionando.

Solo el bloque marcado es normativo, y va en inglés; la explicación de cada lado
va en su idioma. Obligar a que la explicación coincidiera habría hecho que uno
escribiera en el idioma del otro, y el contrato no trata de eso.

Nada avisa automáticamente de que la otra copia se movió. Ese es el precio de no
acoplarlos, y lo que se compra es que **ningún cambio pueda ser silencioso**: si
alguien toca el bloque de un lado, ese lado falla y las dos huellas dejan de
coincidir a la vista.

### Usarlos juntos

Se juntan desde fuera, con dos renglones. Ninguno de los dos aprende el nombre
del otro: el que dibuja sabe volcar sus propias láminas a texto plano, y el que
mide sabe medir texto plano. Lo que pase en medio no es asunto de ninguno.

```mermaid
flowchart TB
    subgraph OS["repositorio de diapositivas"]
        direction TB
        M["un mazo<br/>EvidenceSlide"]
        M --> PR["claim · method<br/>sources · unit"]
        PR --> EX["scripts/slide-text.mjs<br/>vuelca sus propias frases"]
    end

    EX --> TX["texto plano"]
    TX --> Q{"¿el mazo está<br/>en español?"}

    Q -->|"no"| NA["no se mide.<br/>La raya es correcta en inglés,<br/>y la norma española la marcaría"]

    Q -->|"sí"| WH

    subgraph WH["writing-harness"]
        direction TB
        V["node src/cli.ts --tono ID"]
        V --> H{"¿Hallazgos?"}
    end

    H -->|"ninguno"| OK(["la lámina se entrega"])
    H -->|"error"| FIX["corregir la frase"]
    FIX -.->|"se edita el mazo,<br/>no el texto volcado"| M
```

```bash
node scripts/slide-text.mjs > mazo.txt   # en otro repositorio, el de diapositivas
node src/cli.ts mazo.txt --tono comunicacion-formal-impersonal    # acá
```

La primera línea no se corre acá y por eso lleva la marca. `scripts/slide-text.mjs`
es del otro repositorio; buscarlo en este da un error que parece del arnés y no lo
es. `evals/documentacion.test.ts` comprueba que todo lo demás sí exista.

**El rombo del medio no es adorno.** Corriendo la norma española sobre los mazos
de ejemplo, que están en inglés, salen 70 errores y 51 son la raya, que en inglés
es tipografía correcta. La cifra lleva fecha, 2026-09-09, porque se mide sobre
contenido del otro repositorio y ningún gate de este puede compararla: el día que
aquel mazo cambie, esto queda viejo sin que nadie se entere. Una herramienta que se aplica donde no toca no da un
resultado neutro: da uno equivocado con aspecto de riguroso.

## Instalación

Las skills se enlazan, no se copian. Editar el repositorio cambia lo instalado en
el momento.

```bash
node scripts/instalar.ts                   # solo ~/.agents/skills
node scripts/instalar.ts --todos           # además, cada anfitrión que exista
node scripts/instalar.ts --verificar
```

Dos copias divergen, y eso es el defecto que este repositorio existe para evitar.
Ya pasó: había un `spanish-writing` suelto idéntico al primer commit, con la
filosofía Camus todavía dentro de la base.

Y mover el repositorio deja los enlaces apuntando a donde estaba, con el nombre
correcto y sin nada detrás. `--verificar` lo dice: `enlazado-a-otro` con el
destino al lado. Ese destino es lo que hay que leer.

El hook y el CI corren lo mismo:

```bash
node scripts/instalar-hook.ts
```

El hook se copia en vez de enlazarse, porque Git no sigue enlaces en todas las
plataformas y un hook que no corre es peor que no tenerlo: da la sensación de
estar cubierto.

## License

MIT, see [LICENSE](LICENSE).
