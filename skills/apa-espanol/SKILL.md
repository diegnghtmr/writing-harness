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

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Solo cuando el usuario pide APA de forma explícita: con la palabra, con el nombre de sus normas o con la edición (sección 1).

### Reglas duras

- Las excepciones son estas y ninguna más. Valen mientras el usuario pida APA, y solo para lo que APA exige (sección 8).
- Con tres o más autores, la cita usa «et al.» desde la primera vez, y no solo desde la segunda. Con uno o dos autores se nombran todos en cada cita (sección 3).
- Cada cita del texto tiene su entrada en la lista, y cada entrada de la lista se cita en el texto (sección 3).
- Las de cuarenta palabras o más van en un bloque aparte, sin comillas, con sangría (sección 4).
- La lista nunca usa «et al.»: esa abreviatura es de las citas del texto (sección 5).
- El DOI se escribe como enlace, https://doi.org/10.xxxx/yyyy, sin el prefijo «doi:» delante y sin punto final (sección 5).
- La empresa que desarrolla la herramienta es la autora de la referencia, nunca el modelo ni quien lo usó (sección 6).
- Nunca se levanta una norma de la RAE y la ASALE, ni las comillas, ni los signos de apertura, ni el trato de usted, ni el español americano (sección 8).
- Perfil y localizador: ver (secciones 2 y 4)

### Decisiones

| Situación | Acción |
| --- | --- |
| Sin edición | Si el usuario no dice la edición, se aplica esa (sección 1) |
| Otro sistema | No sirve para Vancouver, Chicago, IEEE ni otro sistema: cada uno tendría su propio perfil, y este no los imita (sección 1) |
| Guía institucional | Cuando la guía de la institución de destino contradice uno de los puntos provisionales, manda la guía y se aplica igual en todo el texto (sección 2) |
| Paráfrasis | Una paráfrasis no lleva comillas, y la fuente se cita igual (sección 4) |

### Pasos

1. Confirmar que el usuario pidió APA y la edición; leer enteras las referencias antes de escribir (secciones 1 y 2).
2. Fijar el perfil y lo que queda provisional (sección 2); escribir citas y lista (secciones 3 y 5).
3. Revisar citas textuales (sección 4); pasar la lista (sección 9); entregar (sección 2).

### Entrega

Su texto no se pudo leer, y por eso todo lo que depende de él va marcado como provisional: se aplica, se avisa, y quien tenga su edición o la guía de su institución lo confirma o lo cambia (sección 2).

### Referencias

- `references/perfil.md`: activación, perfil, maquetación, sesgos y
  excepciones; léela entera antes de escribir (secciones 1, 2, 7 y 8).
- `references/citas-y-referencias.md`: citas, bloques, lista de referencias e
  IA generativa; léela entera antes de citar (secciones 3 a 6).
- `references/verificacion.md`: lista de verificación completa; léela entera
  antes de entregar (sección 9).
