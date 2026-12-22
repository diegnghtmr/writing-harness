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

Solo si el usuario pide APA de forma explícita; sin ese pedido no se carga ni
actúa ninguna regla ni excepción (sección 1).

### Reglas duras

- Sin pedido de APA no actúa ninguna regla ni excepción (sección 1).
- Perfil en español: «y», «et al.» en cursiva, comillas latinas, «s. f.» y coma
  decimal; lo no verificado en la edición oficial queda provisional (sección 2).
- Tres o más autores usan «et al.» desde la primera cita; uno o dos nombran a
  todos; cita y lista coinciden uno a uno (sección 3).
- Toda cita textual lleva localizador; cuarenta palabras o más van en bloque
  sin comillas, menos en párrafo entre comillas (sección 4).
- La lista nunca usa «et al.»; el DOI es enlace sin punto final (sección 5).
- Descriptores de IA generativa en inglés (sección 6).
- Solo levanta lo que APA exige de las prohibiciones de la casa, nunca una
  norma de la RAE y la ASALE (sección 8).

### Decisiones

| Situación | Acción |
| --- | --- |
| Sin pedido de APA | No se carga; manda la base (sección 1) |
| APA sin edición | Aplica la séptima (sección 1) |
| Vancouver, Chicago o IEEE | No corresponde (sección 1) |
| Guía institucional contradice lo provisional | Manda la guía en todo el texto (sección 2) |
| Paráfrasis | Sin comillas ni bloque; se cita igual (sección 4) |
| Fuente sin páginas | Localizador: párrafo, sección o tiempo (sección 4) |
| Obra citada no listada | Añadir entrada, salvo comunicación personal (sección 3) |
| Herramienta de IA generativa | Empresa como autora y descriptor en inglés (sección 6) |
| Semirraya, cursiva o encabezado | Solo en lo que APA exige (sección 8) |

### Pasos

1. Confirmar que el usuario pidió APA y la edición; leer enteras las
   referencias antes de escribir (secciones 1 y 2).
2. Fijar el perfil y lo provisional (sección 2).
3. Escribir citas y lista de referencias a la vez (secciones 3 y 5).
4. Revisar citas textuales, localizador y forma (sección 4).
5. Pasar la lista de verificación (sección 9) y entregar con lo provisional
   aparte (sección 2).

### Entrega

Texto con citas y referencias en APA (sección 8). Aparte, cada detalle
provisional y cada aviso con su motivo (sección 2).

### Referencias

- `references/perfil.md`: activación, perfil, maquetación, sesgos y
  excepciones; léela entera antes de escribir (secciones 1, 2, 7 y 8).
- `references/citas-y-referencias.md`: citas, bloques, lista de referencias e
  IA generativa; léela entera antes de citar (secciones 3 a 6).
- `references/verificacion.md`: lista de verificación completa; léela entera
  antes de entregar (sección 9).
