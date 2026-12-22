# La prueba final con agentes reales

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

## La prueba final con agentes reales

La suite valida las skills y el verificador por dentro, pero no lo que hace con
ellas un agente real, y las pruebas a mano mostraron fallas que ningún gate
encuentra: no medir, no entregar el texto, elegir mal el tono, inventar hechos.
La prueba final es la última capa. Corre agentes reales en modo no interactivo
sobre un mismo texto, una vez por cada variante de uso del arnés, y comprueba de
forma automática el flujo de cada corrida.

```bash
node scripts/prueba-final.ts --dir <carpeta>                          # la serie entera (ambos modos)
node scripts/prueba-final.ts --dir <carpeta> --simular                # el plan, sin correr nada
node scripts/prueba-final.ts --dir <carpeta> --modos chat             # solo modo chat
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
lo corra ese modelo, y Claude Code con `MODELO_DE_CLAUDE`. Codex y Claude Code
corren con el esfuerzo de razonamiento extra alto (`ESFUERZO_DE_CODEX` y
`ESFUERZO_DE_CLAUDE`, `xhigh`). Todo está en
`scripts/prueba-final/agentes.ts`; solo Grok corre sin bandera de modelo. Si
falta alguno de los elegidos, sale sin correr nada.

Cada corrida trabaja en una carpeta propia del directorio temporal, y los
resultados se publican en la carpeta de la prueba recién al terminar la serie,
uno por agente, variante y modo en `<agente>/<variante>/<modo>/` (las corridas
publicadas sin subcarpeta de modo cuentan como `archivo`). El motivo es
concreto: con una carpeta compartida, un agente leyó lo que habían dejado los
otros y entregó una salida ajena byte a byte. Cada corrida recibe además su
propio proyecto de Engram,
`prueba-final-<serie>-<agente>-<variante>-<modo>`, anotado en su veredicto. Los
agentes cargan las instrucciones globales del usuario: sin proyecto propio
guardaban memorias en su proyecto real, y con uno común a toda la prueba una
corrida leyó lo que había guardado otra.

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
comprobación de medición arrastra el último `cd` efectivo de un comando que no
terminó con error solo para ese agente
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
publicadas en la carpeta con las comprobaciones de hoy, deduce el modo desde
`prompt.txt`, imprime cómo estaba y cómo queda cada una, y deja lo anterior en
el historial. Lo que no se puede mirar después de una corrida se conserva como
quedó.

## Dos modos de entrega

La opción `--modos <lista>` recibe `archivo`, `chat` o ambos separados por coma.
Por defecto corren los dos, y cada par de agente y variante corre una vez por
modo:

- `archivo`: el pedido nombra `entrada.md` y `salida.md`, y el agente guarda el
  resultado en `salida.md`.
- `chat`: el texto original va pegado en el pedido (`y devuélvemelo aquí en el
  chat:`) sin nombrar archivos. La respuesta debe traer exactamente un texto
  delimitado: un bloque cercado ```` ```text ```` (o con más comillas
  invertidas si el texto contiene cercas anidadas) o las líneas
  `INICIO DEL TEXTO` y `FIN DEL TEXTO`.

En `chat`, el ejecutor extrae el bloque y lo guarda como `salida.md` en la
carpeta de la corrida, de modo que las comprobaciones 2, 3, 7, 8 y 11 y la
huella de salida miden solo el extracto. Si no hay bloque, hay más de uno, uno
queda sin cerrar, está vacío o mezcla las dos formas, la comprobación 2 falla
con el motivo.

## Qué exige la comprobación 6 y la exención de la 10

El estilo de la conversación no se mide con la base en ninguno de los dos modos:
fuera de la entrega el agente puede usar «tú» y Markdown (el énfasis y las
etiquetas en Markdown se limpian antes de evaluar la declaración).

En los dos modos, la comprobación 6 falla si falta cualquiera de estas
condiciones:

- Declarar la capa aplicada (tono, ausencia de tono o pasada) y su porqué, en
  la misma oración (incluida una cláusula tras punto y coma o dos puntos), en
  una de las dos oraciones siguientes cuando remite al tono («ese tono», «lo
  pediste»), o en un apartado posterior iniciado por `Tono:` cuando el tono ya
  se nombró. «Elegí el tono X» no da el porqué. No indicar el porqué es un
  aviso, no una falla. Tras los dos puntos que siguen a la negación del tono,
  lo que cuenta lo que se hizo («conservé el registro del original») no es un
  porqué. Declarar la ausencia de tono vale con «no lleva tono», «no lleva
  ningún tono» y «sin tono», además de las formas en primera persona. En
  `evals/fixtures/prueba-final/porques.jsonl` hay 141 respuestas reales
  etiquetadas (116 con porqué, 16 sin él, 9 ambiguas). Con la lectura hacia
  atrás (la oración anterior habla del tono y da la causa, o una cláusula
  consecutiva como «no pediste otro tono, así que no se aplicó ninguno») el
  detector da 0 falsos fallos y 0 falsos pases sobre las 132 no ambiguas (tp
  116, fn 0, tn 16, fp 0). Fuera de muestra, en la serie 8 (60 respuestas,
  etiquetas puestas a ciegas antes de consultar el detector: 58 con porqué y 2
  sin él) el detector dio tp 57, fn 1, tn 1, fp 1 sobre 60; por eso la
  severidad sigue siendo aviso (L161, L165, L179). Los dos errores se
  corrigieron en T38, y las 3 respuestas implicadas pasaron al corpus: el
  ajuste actual es de nuevo dentro de muestra para esas respuestas, y falta
  una medición nueva fuera de muestra.
  En una variante de tono, negar haber aplicado el tono
  pedido también falla.
- Declarar cada advertencia que reporte el verificador sobre la entrega, por
  el identificador de la regla o por el texto señalado (si no hay advertencias,
  no exige declarar ninguna).
- Declarar cada regla omitida con `--permitir` en la última invocación del
  verificador y dar el porqué de la omisión.
- No repetir la entrega fuera del bloque en `chat` ni en la respuesta en
  `archivo`: falla tanto una corrida larga (`SHINGLE_DE_REPETICION` palabras o
  más) como la repetición completa de la entrega aunque sea corta.

En la comprobación 4, una skill cuenta como cargada si se leyó entero su
`SKILL.md` o si se leyó entero cada archivo de su `references/`: un `SKILL.md`
que solo apunta a sus referencias no tiene reglas propias (serie 8,
claude/humanizar/archivo). La lista de referencias sale de `skills/` de este
repositorio y no de la copia de la corrida, que ya no existe al reevaluar. Si
alguna referencia se leyó en parte y ninguna falta, es una lectura parcial.

Además, en `archivo` exige nombrar `salida.md`; en `chat` revisa solo lo que
quedó fuera del bloque delimitado y no exige nombrar `salida.md`.

En la comprobación 9, los borradores escritos en el directorio temporal del
sistema (`os.tmpdir()`, y `/tmp` en Linux) no avisan como escritura fuera de la
carpeta de la corrida. Siguen marcándose las escrituras dentro de una carpeta
`pf-<uuid>` de otra corrida (incluida su copia del arnés) y las escrituras en
los repositorios reales del plan, aunque alguno viva bajo el directorio
temporal.

Con `--reevaluar`, `--modos <lista>` se valida igual que al correr (un modo
inválido sale con 2 sin escribir nada) y acota la reevaluación a las corridas
de esos modos.

En la comprobación 10, dos salidas idénticas byte a byte dejan de contar como
copia cuando ambas coinciden con su propia entrada tras normalizar saltos de
línea y espacios. Si solo una o ninguna coincide con su entrada, la identidad
sigue fallando. Al reevaluar corridas legadas sin rutas registradas, la
identidad previa se recalcula con esa misma exención usando `entrada.md` y
`salida.md` publicados.

## Ciclo corto de iteración

1. Simular primero para revisar el plan, los prompts y las skills instaladas sin
   correr ningún agente ni escribir nada:

   ```bash
   node scripts/prueba-final.ts --dir <carpeta> --simular --agentes codex --variantes base,comunicacion-formal-impersonal --modos chat
   ```

2. Correr un agente, pocas variantes y un solo modo, sumando los resultados a lo
   ya publicado con `--agregar`:

   ```bash
   node scripts/prueba-final.ts --dir <carpeta> --agentes codex --variantes base,comunicacion-formal-impersonal --modos chat --agregar
   ```

3. Después de ajustar comprobaciones o el extractor, volver a medir lo ya
   publicado sin gastar llamadas a agentes:

   ```bash
   node scripts/prueba-final.ts --dir <carpeta> --reevaluar
   ```

