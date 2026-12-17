---
name: apa-espanol
description: >
  Perfil de citas y referencias APA en español, séptima edición, según la
  versión en español de El Manual Moderno: citas en el texto con «y» y
  «et al.», citas textuales y en bloque, lista de referencias, DOI, IA
  generativa y lenguaje sin sesgos. Declara las pocas prohibiciones de estilo
  de la casa que levanta, y solo cuando se pide APA. Úsese ÚNICAMENTE cuando
  el usuario pida APA de forma explícita, con fórmulas como «formato APA»,
  «normas APA», «citas en APA», «referencias en APA», «APA 7» o «séptima
  edición de APA». Sin ese pedido no se carga y ninguna de sus excepciones
  actúa. Para Vancouver, Chicago, IEEE u otro sistema no sirve.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Perfil APA en español

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
este perfil corre sobre sus reglas y solo levanta las pocas que declara en la
sección 8.
Si «redactar-espanol» no está cargada, se carga también: ella decide si hay
tono y cómo se entrega el texto.
Esta skill se suma a la base, al anti-slop y al tono si lo hay, y no sustituye
ninguno.

APA no es un tono: no decide cómo suena el texto sino cómo se cita, cómo se
listan las fuentes y cómo se presentan los datos. Por eso no tiene corpus ni
ritmo propio, y no releva nada al tono. Lo que sí hace es pedirle a la base
unas pocas excepciones, porque el sistema exige cursiva, encabezados y rangos
numéricos sin espacios con semirraya (páginas o años), y la base los prohíbe
por estilo de la casa. Esas excepciones solo valen mientras el usuario pida APA.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Se carga solo cuando el usuario pide APA de forma explícita, con esa palabra o
con el nombre de sus normas (sección 1). Sin ese pedido no se carga, y ninguna
de sus reglas ni de sus excepciones a la base actúa (sección 1). Es un perfil
sobre un texto, no un tono (sección 1).

### Reglas duras

- Sin pedido de APA, ninguna regla ni excepción de este perfil actúa
  (sección 1).
- El perfil es el de la edición oficial en español: «y» entre autores, «et al.»
  en cursiva, comillas latinas, «s. f.» y coma decimal. Lo que depende del texto
  de esa edición, que no se pudo leer, queda marcado como provisional
  (sección 2).
- Una cita con tres autores o más usa «et al.» desde la primera, y una de uno
  o dos nombra a todos (sección 3).
- Cada cita del texto tiene su entrada en la lista de referencias, y cada
  entrada se cita (sección 3).
- Una cita textual lleva localizador. La de cuarenta palabras o más va en
  bloque aparte, sin comillas, y la de menos va en el párrafo, entre comillas
  (sección 4).
- La lista nunca usa «et al.», y el DOI es un enlace sin punto final
  (sección 5).
- Los descriptores de la IA generativa se conservan en inglés (sección 6).
- Este perfil levanta solo lo que APA exige y solo de las prohibiciones de la
  casa: nunca una norma de la RAE y la ASALE (sección 8).

### Decisiones

| Situación | Acción |
| --- | --- |
| El usuario no pidió APA | Esta skill no se carga y la base manda entera (sección 1) |
| Pidió APA sin decir la edición | Se aplica la séptima (sección 1) |
| Pidió Vancouver, Chicago, IEEE u otro sistema | Esta skill no corresponde (sección 1) |
| Su guía institucional contradice un detalle provisional | Manda la guía, y se aplica igual en todo el texto (sección 2) |
| Una cita parafrasea y no cita palabras de la fuente | No lleva comillas ni bloque, y la fuente se cita igual (sección 4) |
| La fuente no tiene páginas | El localizador es el párrafo, la sección o la marca de tiempo (sección 4) |
| Cita una obra que el texto no lista | Se añade la entrada, salvo en una comunicación personal (sección 3) |
| Cita una herramienta de IA generativa | Su empresa es la autora, y el descriptor va en inglés (sección 6) |
| La semirraya, la cursiva o un encabezado aparecen | Se permiten solo en lo que APA exige (sección 8) |

### Pasos

1. Confirmar que el usuario pidió APA, y la edición (sección 1).
2. Fijar el perfil y lo que queda provisional (sección 2).
3. Escribir las citas del texto y armar la lista de referencias a la vez
   (secciones 3 y 5).
4. Revisar cada cita textual, su localizador y su forma (sección 4).
5. Pasar la lista de verificación (sección 9) y entregar con lo provisional
   dicho aparte (sección 2).

### Entrega

El texto con sus citas y su lista de referencias, en el formato que APA exige
(sección 8). Aparte, cada detalle provisional que se aplicó y cada aviso que
quedó con su motivo (sección 2).

## 1. Cuándo se carga

Solo cuando el usuario pide APA de forma explícita: con la palabra, con el
nombre de sus normas o con la edición. Un texto académico no pide APA por ser
académico, y una bibliografía sin sistema pedido no se resuelve cargando esta
skill: la base manda preguntar el sistema.

El perfil es la séptima edición, que es la vigente. Si el usuario no dice la
edición, se aplica esa. No sirve para Vancouver, Chicago, IEEE ni otro
sistema: cada uno tendría su propio perfil, y este no los imita.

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

## 3. Citas en el texto

APA usa autor y fecha. La cita puede ir entre paréntesis, con una coma entre el
autor y el año, o narrativa, con el autor en la oración y el año entre
paréntesis.

| Autores | Entre paréntesis | Narrativa |
| --- | --- | --- |
| Uno | (Pérez, 2020) | Pérez (2020) |
| Dos | (Pérez y López, 2020) | Pérez y López (2020) |
| Tres o más | (Pérez et al., 2020) | Pérez et al. (2020) |

Con tres o más autores, la cita usa «et al.» desde la primera vez, y no solo
desde la segunda. «et al.» sustituye a dos autores o más, nunca a uno, y lleva su
punto tras «al» y ninguno tras «et». Con uno o dos autores se nombran todos en
cada cita.

Si dos obras de la lista se abreviarían igual, con el mismo primer apellido y el
mismo año, la cita añade apellidos hasta distinguirlas. Si son las mismas
personas en el mismo año, se distinguen con una letra tras el año: 2020a, 2020b.

Una organización es el autor y se nombra completa. Si tiene sigla, la primera
cita escribe el nombre y la sigla entre corchetes, o entre paréntesis en la
narrativa, y las siguientes usan solo la sigla. La lista lleva siempre el nombre
completo y nunca la sigla sola.

Una obra sin fecha lleva «s. f.» en el lugar del año. Una comunicación
personal, como un correo o una entrevista no publicada, se cita en el texto con
«comunicación personal» y la fecha, y no va en la lista. Una fuente que se
conoce a través de otra se cita con «como se citó en» y la que se leyó, y la
lista trae solo esa.

Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se
cita en el texto. La correspondencia es uno a uno, salvo las comunicaciones
personales.

## 4. Citas textuales

Una cita textual reproduce palabras de la fuente al pie de la letra, y lleva
siempre su localizador: «p.» o «pp.» si hay páginas, y si no, «párr.», la
sección o la marca de tiempo del video o el audio. Una paráfrasis no lleva
comillas, y la fuente se cita igual.

Las citas de menos de cuarenta palabras van en el párrafo, entre comillas
latinas, y la puntuación va fuera de las comillas de cierre, como en la base.

Las de cuarenta palabras o más van en un bloque aparte, sin comillas, con
sangría. La oración cierra con su punto, después va la cita entre paréntesis y
tras el paréntesis no se pone ningún punto. Un bloque no se pone en cursiva ni
entre comillas: la sangría ya dice que es una cita.

Ejemplo, en Markdown:

> La mentira no es un hecho aislado, sino una práctica que se sostiene en
> cada acuerdo tácito entre quien la dice y quien decide creerla, y por eso
> no se corrige con un solo desmentido, sino con una costumbre distinta de
> comprobar lo que se oye antes de repetirlo a otros. (Tomasini, 2019, p. 211)

Las omisiones dentro de una cita van entre corchetes con puntos suspensivos, [...],
como en la base. El texto de la cita se copia sin corregir, y lo que se añade va
entre corchetes.

## 5. La lista de referencias

La lista va bajo un encabezado «Referencias», en orden alfabético por el apellido
del primer autor, con sangría francesa. Cada entrada es autor, fecha entre
paréntesis, título y fuente.

Hasta veinte autores se escriben todos. Con veintiuno o más, se escriben los
diecinueve primeros, puntos suspensivos y el último. La lista nunca usa «et al.»:
esa abreviatura es de las citas del texto.

El DOI se escribe como enlace, https://doi.org/10.xxxx/yyyy, sin el prefijo
«doi:» delante y sin punto final. Si la obra tiene DOI y URL, va solo el DOI. Un
enlace nunca cierra con punto.

Los libros no llevan ciudad. Un capítulo de un libro editado va con «En» y los
editores. «Recuperado de» solo se usa con una fecha de consulta, para una página
pensada para cambiar sin dejar versión archivada; en las demás se escribe solo
la URL. Una obra que no es un libro ni un artículo lleva su descriptor entre
corchetes, como [Tesis de maestría, Universidad X] o [Video].

Los títulos de libros y de artículos en español van con mayúscula solo en la
primera palabra y en los nombres propios, y se escriben en cursiva los de
libros, informes y revistas, con el volumen. El título de una revista conserva
las mayúsculas de sus palabras significativas, también en inglés. Un título en
inglés se deja como se publicó.

## 6. IA generativa

La empresa que desarrolla la herramienta es la autora de la referencia, nunca el
modelo ni quien lo usó. Los descriptores se conservan en inglés, porque no hay
traducción oficial verificada: [Large language model] para la herramienta en
general, y [Generative AI chat] para una conversación que se comparte con
enlace. El texto del descriptor no se traduce.

El texto o el método declaran cómo se usó la herramienta. Una herramienta de IA
no es una fuente de la que se pueda verificar nada: lo que se toma de ella se
contrasta con una fuente real antes de citarlo.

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

## 9. Lista de verificación

1. ¿Toda cita con tres o más autores usa «et al.» desde la primera, y la de uno o dos nombra a todos?
2. ¿«et al.» lleva siempre su punto, sin «et. al.» ni «et al» a secas?
3. ¿«et al.» va siempre en cursiva, y no se sustituye por «y otros»?
4. ¿Los autores se unen con «y», y nunca con «&», en las citas y en la lista?
5. ¿Toda obra sin fecha lleva «s. f.», y nunca «n.d.», «s/f» ni «s.f.»?
6. ¿Autor y año van separados por coma en toda cita entre paréntesis?
7. ¿Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se cita en el texto?
8. ¿Dos obras que se abreviarían igual con «et al.» se distinguen añadiendo apellidos?
9. ¿El autor corporativo define su sigla en la primera cita, y la lista lleva su nombre completo?
10. ¿Toda cita textual lleva su localizador: «p.», «pp.», «párr.», sección o marca de tiempo?
11. ¿Toda cita de 40 palabras o más va en bloque aparte, sin comillas, y la de menos va en el párrafo, entre comillas?
12. ¿El bloque de cita cierra con su punto antes del paréntesis y sin punto después?
13. ¿La lista trae hasta 20 autores completos y, con 21 o más, los 19 primeros, puntos suspensivos y el último, sin «et al.»?
14. ¿El DOI es un enlace https://doi.org/..., sin «doi:» delante ni punto final?
15. ¿El separador decimal es la coma en todo el documento?
16. ¿Cada cita textual reproduce la fuente al pie de la letra, y cada paráfrasis respeta lo que la fuente dice?
17. ¿Todas las fuentes existen y dicen lo que se les atribuye, sin referencias ni datos inventados?
18. ¿La lista de referencias empieza bajo «Referencias», va en orden alfabético y, en las obras no estándar, lleva su descriptor entre corchetes?
19. ¿La IA generativa se cita con la empresa como autora, el descriptor en inglés y una declaración de su uso?
20. ¿El lenguaje es pertinente y respeta cómo se identifican las personas de las que se habla?
21. ¿La cursiva se reserva para títulos, «et al.» y referencias, sin énfasis decorativo en prosa ni negrita fuera de encabezados?
22. ¿La maquetación del documento usa márgenes de 2,54 cm, interlineado doble, sangría de primera línea de 1,27 cm, alineación a la izquierda y una fuente aceptada por APA?
23. ¿Los encabezados tienen hasta cinco niveles, no saltan niveles y van sin numerar?
24. ¿La lista de referencias abre con el título «Referencias», ordena sus entradas alfabéticamente por el primer autor y usa sangría francesa de 1,27 cm?
25. ¿Cada tabla y cada figura lleva su número secuencial y su título?
