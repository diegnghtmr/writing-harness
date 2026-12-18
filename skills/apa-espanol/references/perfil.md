# Perfil APA en español, sesgos y excepciones

APA no es un tono: no decide cómo suena el texto sino cómo se cita, cómo se
listan las fuentes y cómo se presentan los datos. Por eso no tiene corpus ni
ritmo propio, y no releva nada al tono. Lo que sí hace es pedirle a la base
unas pocas excepciones, porque el sistema exige cursiva, encabezados y rangos
numéricos sin espacios con semirraya (páginas o años), y la base los prohíbe
por estilo de la casa. Esas excepciones solo valen mientras el usuario pida APA.

## 1. Cuándo se carga

Solo cuando el usuario pide APA de forma explícita: con la palabra, con el
nombre de sus normas o con la edición. Un texto académico no pide APA por ser
académico, y una bibliografía sin sistema pedido no se resuelve cargando esta
skill: la base manda preguntar el sistema.

El perfil es la séptima edición, que es la vigente. Si el usuario no dice la
edición, se aplica esa. No sirve para Vancouver, Chicago, IEEE ni otro
sistema: cada uno tendría su propio perfil, y este no los imita.

Pidió APA sin decir la edición: se aplica la séptima.

Es un perfil sobre el texto y no un tono. Se suma a la base y al anti-slop, y a
un tono si lo hay: el tono decide cómo suena, y este perfil, cómo se cita.
Pedir APA no cambia el ritmo ni releva ninguna regla de longitud.

## 2. El perfil: la edición oficial en español

La referencia es la versión en español de El Manual Moderno, de 2021, que es la
traducción autorizada de la séptima edición. Su texto no se pudo leer, y por eso
todo lo que depende de él va marcado como provisional: se aplica, se avisa, y
quien tenga su edición o la guía de su institución lo confirma o lo cambia. Lo
que no depende de ese texto no es provisional.

| Punto | El perfil | Estado |
| --- | --- | --- |
| Conector entre autores | «y», no «&»: (Pérez y López, 2020) | Provisional |
| Abreviatura de varios autores | *et al.* en cursiva, con punto, desde tres autores | Provisional la cursiva; firme la forma y el punto |
| Obra sin fecha | «s. f.», con espacio | Provisional |
| Separador decimal | La coma: 3,14 | Provisional |
| Comillas | Latinas «» en primer nivel, inglesas solo anidadas | Coincide con la base |
| Cita corta y cita en bloque | El corte está en cuarenta palabras | Firme |
| DOI | Enlace https://doi.org/..., sin prefijo ni punto final | Firme |
| Descriptores de IA generativa | En inglés | Decidido, sin traducción oficial |
| Títulos y encabezados en español | Mayúscula solo en la primera palabra y los nombres propios | Coincide con la base |

Cuando la guía de la institución de destino contradice uno de los puntos
provisionales, manda la guía y se aplica igual en todo el texto. Lo que la
guía no toca sigue el perfil.

**Entrega.** El texto con sus citas y su lista de referencias, en el formato que
APA exige (sección 8) y entregado según la sección 12 de la base. Aparte,
cada detalle provisional que se aplicó y cada aviso que quedó con su motivo.
Estas declaraciones van fuera del texto delimitado, en la conversación libre.

Pasar la lista de verificación (sección 9) y entregar con lo provisional dicho
aparte.

La coma decimal es la de la base. Si el texto lleva decimales con punto, es un
descuido de coherencia y no una convención: el perfil usa una sola.

En documentos maquetados (Word `.docx` o LaTeX `.tex`), la séptima edición fija
además la maquetación general, los encabezados y la rotulación de tablas y
figuras (todos provisionales frente a guías locales y a la edición en español):

- **Maquetación:** márgenes de 2,54 cm (1 pulgada) en los cuatro lados,
  interlineado doble en todo el documento, sangría de primera línea de 1,27 cm
  (0,5 pulgadas) en los párrafos del cuerpo, alineación a la izquierda sin
  justificar y una fuente legible aceptada por APA (Times New Roman 12 pt,
  Calibri 11 pt, Arial 11 pt, Georgia 11 pt, Lucida Sans Unicode 10 pt o
  Computer Modern 10 pt).
- **Encabezados:** hasta cinco niveles jerárquicos, sin saltar niveles (por
  ejemplo, pasar del nivel 1 al 3) y sin numeración.
- **Tablas y figuras:** cada tabla y cada figura lleva su número secuencial
  («Tabla 1», «Figura 1») y su título descriptivo; en LaTeX, cada entorno
  `table` y `figure` lleva su `\caption{...}`.

En `.docx` se revisan los estilos y propiedades de página del archivo (márgenes,
interlineado, sangría, alineación, fuente, niveles de encabezado, tablas y
figuras); en `.tex` se revisan el preámbulo (`geometry`, `setspace` o
`\linespread`, `\parindent`, `\raggedright`, clase o fuente) y las órdenes de
estructura del cuerpo (`\section` a `\subparagraph`, `\caption`, entradas de
referencias). Quedan fuera de esa revisión automática los archivos `.bib`
externos, la portada y el encabezado de página, el diseño interno de bordes de
tabla, las notas al pie y la fidelidad visual de la maquetación compilada.

## 7. Lenguaje sin sesgos

APA pide dos cosas. La primera es la pertinencia: un rasgo de una persona, como
su edad, su género o su origen, se menciona solo cuando importa para lo que el
texto dice, y entonces con precisión y no con un grupo amplio. La segunda es la
autoidentificación: se usan los términos con que las personas o los grupos se
nombran a sí mismos.

No hay una lista de palabras vetadas ni una norma única del español para el
género: lo decide el contexto y la guía de destino. Se reformula con un término
neutro cuando la pertinencia no está clara, y se deja el masculino genérico solo
cuando la guía de destino no pide otra cosa.

## 8. Lo que este perfil levanta de la base

Las excepciones son estas y ninguna más. Valen mientras el usuario pida APA, y
solo para lo que APA exige.

| Prohibición de la base | Qué se permite con APA | Qué sigue prohibido |
| --- | --- | --- |
| La raya y el guion largo (6.6) | La semirraya en rangos numéricos sin espacios, como páginas (pp. 10–20) o años (2019–2020) | La raya, el doble guion y la semirraya fuera de un rango numérico sin espacios |
| El markdown, la negrita y los encabezados (12.1) | Los encabezados de nivel (#) y la cursiva de títulos, de *et al.* y de referencias | La negrita decorativa fuera de encabezados y la viñeta con rótulo en negrita. La cursiva decorativa en prosa que no es título, «et al.» ni referencia queda como aviso |
| Los enlaces externos (12.1) | El DOI y la URL de una referencia | El enlace suelto que no es una fuente |

La mayúscula de los títulos y el formato de los números siguen el contexto del
pedido, y aquí ese contexto es APA: mayúscula de oración en español y coma
decimal. Ninguna de las dos es una excepción: coinciden con la base.

Nunca se levanta una norma de la RAE y la ASALE, ni las comillas, ni los
signos de apertura, ni el trato de usted, ni el español americano. Tampoco se
levantan los emojis ni los hashtags.
