# Evidencia: de dónde salieron las cifras

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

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

Cómo se incorpora un corpus nuevo está en [CONTRIBUTING.md](../CONTRIBUTING.md).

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

[contrato-de-evidencia.md](../contrato-de-evidencia.md) vive dos veces: acá y en el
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

