# Reversi / Othello Reducido (4×4) · Game AI Challenge

**Universidad Nacional Experimental del Táchira (UNET)**  
Ingeniería en Informática · Introducción a la IA · **Equipo 04** · Proyecto del Primer Parcial

- **Repositorio GitHub**: [https://github.com/cbmanu/reversi](https://github.com/cbmanu/reversi)
- **URL Web (GitHub Pages)**: [https://cbmanu.github.io/reversi/](https://cbmanu.github.io/reversi/)

### Equipo de Desarrollo y Módulos Completados (Equipo 04)

| Integrante | Rol | Módulos entregados |
| :--- | :--- | :--- |
| **Manuel Carrero** | Persona 1 · Motor base, tablero y BFS | Reglas del tablero 4×4, flujo de partida, agente `breadthFirstAgent` (`BFS` por niveles) en `src/ai.js` y panel de análisis BFS en la interfaz web. |
| **Yeyner Arenales** | Persona 2 · Heurística, Minimax y Alfa-Beta | Función de evaluación multiparamétrica con pesos por fase (`src/heuristic.js`) y agentes `minimaxAgent` y `alphabetaAgent` (`src/ai.js`). |
| **Miguel Urbina** | Persona 3 · Interfaz web, telemetría y comparador | Interfaz interactiva (*Perrito X vs. Gatito O*), selectores de agente y profundidad, telemetría en vivo, importador/exportador JSON y comparador visual (`index.html`, `styles.css`, `app.js`, `assets/`). |
| **Santiago Cegarra** | Persona 4 · Casos de prueba, experimentos sin interfaz, CSV y documentación | Motor desacoplado para Node.js con verificación exhaustiva de paridad (`src/engine.js`), conjunto de 4 posiciones y 5 casos unitarios alcanzables (`data/positions.json` y `data/web_positions/*.json`), suite reproducible sin interfaz (`scripts/runExperiments.js`), 5 tablas CSV (`results/*.csv`) y documentación integral (`README.md`). |

---

## 1. Reglas Obligatorias de la Variante y Representación del Problema

### 1.1. Reglas del juego (Reversi 4×4)
1. **Tablero e inicio**: Cuadrícula de `4 × 4` (`16` casillas; coordenadas matriciales 1-indexadas `(fila, columna)` y notación algebraica `a..d` / `4..1`). Configuración inicial obligatoria:
   - **`X`** (*Perrito*) en `(2,3)` y `(3,2)` (`c3` y `b2`). **`X` inicia siempre la partida (`MAX`)**.
   - **`O`** (*Gatito*) en `(2,2)` y `(3,3)` (`b3` y `c2`). **`O` juega en segundo lugar (`MIN`)**.
2. **Jugada legal y volteos**: Colocar una ficha en una casilla vacía encerrando **al menos una ficha rival** en línea continua entre la ficha colocada y otra ficha propia en cualquiera de las **8 direcciones** (horizontales, verticales y diagonales). Se voltean simultáneamente **todas** las líneas encerradas.
3. **Pase obligatorio (`PASS`)**: Si el jugador en turno no tiene jugadas legales pero el oponente sí, debe **pasar obligatoriamente**. No está permitido pasar si existe al menos una captura legal.
4. **Condición de término y ganador**: La partida termina cuando el tablero se llena o cuando **ningún jugador tiene movimientos legales** (incluso con casillas vacías). Gana quien tenga más fichas en el tablero; igualdad de fichas es **empate (`DRAW`)**.

### 1.2. Representación formal del estado y acciones
- **Estado**: `{ board, turn, passCount }`, donde `board` es una matriz `4 × 4` con valores `"X"`, `"O"` o `null`, `turn ∈ {"X", "O"}` y `passCount` contabiliza pases consecutivos.
- **Acciones y plies**: `{ type: "MOVE", row, col, flips }` o `{ type: "PASS" }`. **Cada acción individual —incluido cada pase obligatorio— cuenta exactamente como `1 ply`**.
- **Reglas compartidas e inmutabilidad**: Todos los agentes (`Aleatorio`, `Minimax`, `Alfa-Beta` y `BFS`) comparten exactamente las mismas reglas (verificado automáticamente con `0` diferencias entre `app.js` y `src/engine.js` sobre los **62,789 estados alcanzables** y **80,344 jugadas** de Reversi 4×4) y clonan el tablero (`cloneBoard`) en cada expansión para no mutar estados de ramas hermanas.

---

## 2. Estructura del Proyecto, Instalación y Ejecución

```text
.
├── index.html                           # Interfaz web (tablero, selectores, telemetría, BFS y comparador)
├── styles.css                           # Estilos responsivos y temática visual Perrito X vs. Gatito O
├── app.js                               # Lógica de interfaz humano vs. IA, carga/descarga JSON y comparación
├── assets/                              # Arte personalizado (tablero, fichas, marcador y sprites 0-9)
├── src/
│   ├── engine.js                        # Motor puro 4x4 + DLS + PRNG Mulberry32 para Node.js sin interfaz
│   ├── heuristic.js                     # Heurística fija para MAX (X), evaluación terminal y orden determinista
│   └── ai.js                            # Agentes Minimax, Poda Alfa-Beta y BFS por niveles
├── data/
│   ├── positions.json                   # Colección consolidada: 4 posiciones + 5 casos unitarios alcanzables
│   └── web_positions/                   # 9 archivos .json individuales listos para importar en la interfaz web
├── scripts/
│   └── runExperiments.js                # Suite Node.js sin interfaz que valida pruebas y genera todos los CSV
├── results/
│   ├── unit_tests.csv                   # Verificación de las 4 posiciones, 5 casos unitarios y paridad de reglas
│   ├── comparison.csv                   # Comparación Minimax vs. Alfa-Beta en las 4 posiciones
│   ├── classical_search_vs_minimax.csv  # BFS y DLS vs. Minimax (nodos por nivel, prof. 2 y 3)
│   ├── matches_vs_random.csv            # 20 partidas (10 por agente) contra Aleatorio con semillas registradas
│   └── mobility_and_flips.csv           # Métrica particular: volteos y movilidad (pase obligatorio vs. jugable)
└── README.md                            # Documentación técnica, resultados, análisis y registro de IA
```

### Ejecución de la interfaz web
No requiere dependencias externas ni compilación:
1. Abrir `index.html` directamente en cualquier navegador moderno (o servir localmente con `npx serve .`).
2. En la pestaña **Partida**, elegir el agente (`Aleatorio`, `Minimax`, `Alfa-Beta`), la profundidad (`2`, `3`, `4`, `6` plies o `Completa`) y el lado humano (`X` u `O`). La tarjeta **Última decisión IA** muestra `Jugada`, `Valor`, `Nodos`, `Tiempo` y `Podas`.
3. En la pestaña **Posiciones y Comparar**:
   - Cargar cualquiera de los casos predefinidos, pulsar **Descargar posición JSON** (`reversi-position.json`) o pulsar **Importar archivo JSON** seleccionando cualquiera de los 9 archivos individuales en `data/web_positions/*.json`.
   - Pulsar **Analizar posición intermedia con BFS** (`depth = 2`, mostrando nodos por nivel y profundidad máxima) o **Comparar en posición actual** para contrastar `Minimax` y `Alfa-Beta` (además de la comparativa Humano vs. IA) sin jugar toda la partida.

### Ejecución de pruebas y experimentos sin interfaz (Node.js ≥ 16)
```bash
node scripts/runExperiments.js
```
Ejecuta la verificación exhaustiva de paridad de reglas entre `app.js` y `src/engine.js`, reproduce y valida la alcanzabilidad de las 4 posiciones y los 5 casos unitarios, mide la mediana de 3 ejecuciones sin interfaz, ejecuta BFS y DLS por niveles, corre las 20 partidas con semillas fijas y exporta los 5 archivos CSV en `results/` junto con los 9 archivos individuales en `data/web_positions/`.

---

## 3. Diseño Heurístico, Desempates y Conexión con Búsqueda Clásica

### 3.1. Función de evaluación y justificación de pesos (`src/heuristic.js`)
La evaluación adopta una **perspectiva fija de `MAX = X`** (`MIN = O`) y verifica estados terminales **antes** del corte por profundidad:

- **Evaluación terminal dominante**: `+100000 + (X - O)` si gana `X`; `-100000 - (O - X)` si gana `O`; `0` en empate. Domina estrictamente cualquier valor heurístico no terminal.
- **Evaluación heurística no terminal**:
  $$h(s) = 45 \cdot \Delta\text{Esquinas} + 14 \cdot \Delta\text{Movilidad} + 11 \cdot \Delta\text{Estabilidad} + w_{\text{fase}} \cdot \Delta\text{Fichas}$$
  con $w_{\text{fase}} = 1$ en apertura ($\le 8$ fichas), $4$ en medio juego ($9\text{–}12$ fichas) y $12$ en el cierre ($> 12$ fichas).
- **Justificación de pesos**: En Reversi `4×4`, **maximizar fichas al inicio es contraproducente** porque voltear muchas fichas tempranas expande la frontera propia, reduce la movilidad disponible y habilita al rival a capturar las **4 esquinas permanentes** (`W_CORNER = 45`), que nunca pueden volver a voltearse y anclan bordes semi-estables adyacentes (`W_STABILITY = 11`). Por ello el conteo bruto de fichas pesa `1` al inicio y solo cobra protagonismo en el cierre.

### 3.2. Igualdad de valor, empates de acciones óptimas y conteo de cortes
- **Regla de nodos**: `1 llamada recursiva = 1 nodo visitado` (incluyendo raíz, terminales, hojas a profundidad 0 y nodos donde ocurre un corte $\alpha\text{-}\beta$). Sin caché compartida ni podas adicionales.
- **Explicación de empates de acciones óptimas**: `orderedActions` genera las jugadas legales en orden determinista fila-columna (`row-major`). Tanto `Minimax` como `Alfa-Beta` actualizan `bestAction` solo ante mejora estricta (`value > bestValue` en `MAX`, `value < bestValue` en `MIN`). Cuando varias jugadas óptimas empatan —como en `pos1_inicial`, donde `b4 (1,2)`, `a3 (2,1)`, `d2 (3,4)` y `c1 (4,3)` obtienen exactamente el mismo valor (`-92` a prof. 2; `-61` a prof. 3)— ambos algoritmos eligen la **primera acción óptima del orden determinista (`b4 (1,2)`)**.
- **Detalle del conteo de cortes en empates (`beta <= alpha`)**: En `Alfa-Beta`, la condición `beta <= alpha` se dispara también ante igualdad (`==`). En `pos1_inicial` a profundidad 2, tras evaluar `b4` (`α = -92`), la rama `a3` corta en su hijo `1/3` omitiendo `2` hojas (`17 → 15` nodos), mientras que en `d2` y `c1` la igualdad `β = α = -92` se alcanza recién en el hijo `3/3` (registrando el corte `beta <= alpha` aunque ya no queden hermanos posteriores). Esto explica con exactitud por qué se contabilizan `3` cortes y `2` nodos ahorrados en esa posición simétrica.

### 3.3. Conexión con clases anteriores: BFS y DLS vs. Minimax (`results/classical_search_vs_minimax.csv`)

Se evaluaron **`breadthFirstAgent` (`BFS` en `src/ai.js`)** y **`dlsExplore` (`DLS` recursivo en `src/engine.js`)** sobre posiciones controladas hasta profundidades `2` y `3`, registrando **nodos por nivel**, **estados únicos** y **máximo de profundidad**:

| Estado | Límite Prof. | Algoritmo | Nivel 0 | Nivel 1 | Nivel 2 | Nivel 3 | Nodos Totales | Estados Únicos | Máx. Prof. | Jugada / Valor |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `pos1_inicial` | 2 | `BFS (src/ai.js)` | 1 | 4 | 12 | — | 17 | 17 | 2 | `b4 (1,2)` / `-92` |
| `pos1_inicial` | 2 | `DLS` / `Minimax` | 1 | 4 | 12 | — | 17 | 17 | 2 | `b4 (1,2)` / `-92` |
| `pos1_inicial` | 2 | `Alfa-Beta` | — | — | — | — | **15** | — | 2 | `b4 (1,2)` / `-92` |
| `pos1_inicial` | 3 | `BFS (src/ai.js)` | 1 | 4 | 12 | 44 | 61 | 59 | 3 | `b4 (1,2)` / `-61` |
| `pos1_inicial` | 3 | `DLS` / `Minimax` | 1 | 4 | 12 | 44 | 61 | 59 | 3 | `b4 (1,2)` / `-61` |
| `pos1_inicial` | 3 | `Alfa-Beta` | — | — | — | — | **45** | — | 3 | `b4 (1,2)` / `-61` |
| `pos2_tactica` | 2 | `BFS (src/ai.js)` | 1 | 4 | 15 | — | 20 | 20 | 2 | `d4 (1,4)` / `-46` |
| `pos2_tactica` | 2 | `DLS` / `Minimax` | 1 | 4 | 15 | — | 20 | 20 | 2 | `d4 (1,4)` / `-46` |
| `pos2_tactica` | 2 | `Alfa-Beta` | — | — | — | — | **11** | — | 2 | `d4 (1,4)` / `-46` |
| `pos2_tactica` | 3 | `BFS (src/ai.js)` | 1 | 4 | 15 | 39 | 59 | 57 | 3 | `d4 (1,4)` / `+16` |
| `pos2_tactica` | 3 | `DLS` / `Minimax` | 1 | 4 | 15 | 39 | 59 | 57 | 3 | `d4 (1,4)` / `+16` |
| `pos2_tactica` | 3 | `Alfa-Beta` | — | — | — | — | **20** | — | 3 | `d4 (1,4)` / `+16` |
| `pos3_caso_limite_pase` | 2 | `BFS` / `DLS` / `MM` | 1 | 1 | 4 | — | 6 | 6 | 2 | `PASS` / `-193` |
| `pos3_caso_limite_pase` | 3 | `BFS` / `DLS` / `MM` | 1 | 1 | 4 | 9 | 15 | 15 | 3 | `PASS` / `-181` |

- **Comparación con la exploración recursiva de Minimax**: Sobre el árbol de juego sin poda, `breadthFirstAgent` (`BFS`), `DLS` y `Minimax` visitan **exactamente la misma cantidad de nodos** (`17` y `61` en `pos1_inicial`; `20` y `59` en `pos2_tactica`, coincidiendo exactamente con el panel *"Analizar posición intermedia con BFS"* de la UI web: `Nivel 0: 1 · Nivel 1: 4 · Nivel 2: 15`). La diferencia estructural está en el orden de expansión y la memoria: `BFS` expande por niveles usando una cola con memoria exponencial $O(b^d)$ (debe materializar todo el arreglo `nodes` antes de retropropagar valores), mientras que `DLS` y `Minimax` descienden recursivamente rama por rama con memoria lineal $O(b \cdot d)$, permitiendo además que `Alfa-Beta` propague cotas $(\alpha,\beta)$ en tiempo real para podar ramas futuras (`59 → 20` nodos en `pos2_tactica`). Nótese que `breadthFirstAgent` decide jugada únicamente porque añade una pasada inversa `MAX/MIN` al final sobre el árbol ya materializado.
- **¿Por qué BFS, UCS, Greedy y A\* no modelan por sí solos las decisiones del adversario?**:
  1. **Asumen control cooperativo de un único agente (grafo `OR`)**: `BFS`, `UCS`, `Greedy Best-First` y `A*` buscan una secuencia lineal de acciones hacia una meta suponiendo que el agente controla las decisiones en *todos* los niveles. Aplicados a Reversi, elegirían líneas donde el rival `O` "coopera" cometiendo errores a favor de `X`.
  2. **Ausencia de alternancia `AND-OR` y respaldo de peor caso**: En un juego competitivo de suma cero, los turnos de `MIN` representan nodos de contingencia adversaria (`AND`): `MAX` no elige qué rama toma `MIN`, sino que debe garantizar su utilidad frente a la respuesta que **minimiza** su evaluación ($\min_{a} V(s')$), construyendo una estrategia contingente y no un camino único de costo $g(n) + h(n)$.

---

## 4. Posiciones de Prueba y Casos Unitarios (`data/positions.json`)

Las **4 posiciones de análisis** y los **5 casos unitarios** son **100% alcanzables legalmente** desde la posición inicial (verificado por reproducción exacta de jugadas desde `initialBoard()` en `scripts/runExperiments.js`):

### 4.1. Las 4 posiciones identificadas
1. **`pos1_inicial` (Inicial / Intermedia · Turno `X` · 0 plies)**:
   - Tablero: `[.,.,.,.] / [.,O,X,.] / [.,X,O,.] / [.,.,.,.]`.
   - **Esperado (prof. 3)**: `b4 (1,2)` con `valor = -61` (empate simétrico de 4 aperturas). **Observado**: `b4 (1,2)`, `valor = -61` (`MM = 61`, `AB = 45`, reducción `26.23%`).
2. **`pos2_tactica` (Táctica de victoria / defensa · Turno `X` · 4 plies: `X:b4 → O:a4 → X:a3 → O:c4`)**:
   - Tablero: `[O,O,O,.] / [X,X,O,.] / [.,X,O,.] / [.,.,.,.]`.
   - **Esperado (prof. 3)**: captura de esquina segura `d4 (1,4)` con `valor = +16`. **Observado**: `d4 (1,4)`, `valor = +16` (`MM = 59`, `AB = 20`, reducción `66.10%`).
3. **`pos3_caso_limite_pase` (Caso límite: Pase obligatorio · Turno `X` · 4 plies: `X:b4 → O:c4 → X:d2 → O:a4`)**:
   - Tablero: `[O,O,O,.] / [.,X,X,.] / [.,X,X,X] / [.,.,.,.]`.
   - **Esperado (prof. 3)**: `PASS` obligatorio (`mobX = 0, mobO = 4`) con `valor = -181`. **Observado**: `PASS`, `valor = -181` (`MM = 15`, `AB = 13`, reducción `13.33%`).
4. **`pos4_terminal` (Terminal: Tablero lleno · Turno `X` · 12 plies)**:
   - Tablero: `[O,O,O,X] / [O,O,O,X] / [O,X,X,X] / [X,X,X,X]` (`X = 9, O = 7`).
   - **Esperado**: detección terminal inmediata en `1` nodo con `valor = +100002`. **Observado**: `PASS`, `valor = +100002` (`MM = 1`, `AB = 1`, reducción `0.00%`).

### 4.2. Verificación de los 5 casos unitarios y paridad de reglas (`results/unit_tests.csv`)

| Caso | Escenario verificado | Alcanzable | Turno | Resultado esperado | Resultado observado | Estado |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| `unit1_capturas_multidireccion` | Captura en `a2 (3,1)` voltea en 3 direcciones (`↑`, `↗`, `→`) | Sí (5 plies) | `O` | `3` volteos en `3` direcciones; `X:2, O:8` | `3` volteos en `3` direcciones; `X:2, O:8` | **PASS** |
| `unit2_casilla_vacia_sin_captura` | Casillas vacías sin encierro (`a4`, `c4`, `d3`) rechazadas | Sí (0 plies) | `X` | `0` volteos y rechazo en `3` casillas | `0` volteos y rechazo en `3/3` casillas | **PASS** |
| `unit3_pase_obligatorio` | `X` sin jugadas y `O` con 4 jugadas fuerza `PASS` | Sí (4 plies) | `X` | `mobX=0, mobO=4, gameOver=false, PASS → O` | `mobX=0, mobO=4, gameOver=false, PASS → O` | **PASS** |
| `unit4_ambos_sin_jugadas_con_huecos` | Fin anticipado con 6 huecos sin capturas para `X` ni `O` | Sí (7 plies) | `O` | `mobX=0, mobO=0, huecos=6, gameOver=true, gana X` | `mobX=0, mobO=0, huecos=6, gameOver=true, gana X (9-1)` | **PASS** |
| `unit5_empate` | Igualdad `7–7` con 2 huecos bloqueados | Sí (10 plies) | `X` | `X=7, O=7, gameOver=true, DRAW, valor=0` | `X=7, O=7, gameOver=true, DRAW, valor=0` | **PASS** |
| `paridad_reglas_app_vs_engine` | Paridad exhaustiva `app.js` (web) vs. `src/engine.js` (Node.js) | Sí (62,789 estados) | `X/O` | Mismas jugadas, volteos, conteos y fin de partida | `0` diferencias en `62,789` estados y `80,344` jugadas | **PASS** |

---

## 5. Resultados Experimentales

### 5.1. Comparación Minimax vs. Alfa-Beta en las 4 Posiciones (`results/comparison.csv`)

Mediana de 3 ejecuciones sin interfaz en el mismo dispositivo y $\% \text{reducción} = 100 \times (1 - N_{AB} / N_{MM})$:

| Estado | Profundidad | Agente | Jugada | Valor | Nodos | Podas | Tiempo mediana (ms) | % Reducción |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `pos1_inicial` | 2 | `minimax` | `b4 (1,2)` | -92 | 17 | 0 | 0.0880 | 0.00% |
| `pos1_inicial` | 2 | `alphabeta` | `b4 (1,2)` | -92 | 15 | 3 | 0.0802 | **11.76%** |
| `pos1_inicial` | 3 | `minimax` | `b4 (1,2)` | -61 | 61 | 0 | 0.2802 | 0.00% |
| `pos1_inicial` | 3 | `alphabeta` | `b4 (1,2)` | -61 | 45 | 6 | 0.1659 | **26.23%** |
| `pos1_inicial` | 4 | `minimax` | `b4 (1,2)` | -77 | 189 | 0 | 0.8204 | 0.00% |
| `pos1_inicial` | 4 | `alphabeta` | `b4 (1,2)` | -77 | 104 | 27 | 0.3717 | **44.97%** |
| `pos1_inicial` | 6 | `minimax` | `b4 (1,2)` | -46 | 1869 | 0 | 6.0707 | 0.00% |
| `pos1_inicial` | 6 | `alphabeta` | `b4 (1,2)` | -46 | 541 | 163 | 1.7588 | **71.05%** |
| `pos2_tactica` | 2 | `minimax` | `d4 (1,4)` | -46 | 20 | 0 | 0.0539 | 0.00% |
| `pos2_tactica` | 2 | `alphabeta` | `d4 (1,4)` | -46 | 11 | 3 | 0.0253 | **45.00%** |
| `pos2_tactica` | 3 | `minimax` | `d4 (1,4)` | 16 | 59 | 0 | 0.1477 | 0.00% |
| `pos2_tactica` | 3 | `alphabeta` | `d4 (1,4)` | 16 | 20 | 5 | 0.0407 | **66.10%** |
| `pos2_tactica` | 4 | `minimax` | `d4 (1,4)` | 4 | 182 | 0 | 0.4419 | 0.00% |
| `pos2_tactica` | 4 | `alphabeta` | `d4 (1,4)` | 4 | 35 | 11 | 0.0733 | **80.77%** |
| `pos2_tactica` | 6 | `minimax` | `d4 (1,4)` | -157 | 904 | 0 | 1.7537 | 0.00% |
| `pos2_tactica` | 6 | `alphabeta` | `d4 (1,4)` | -157 | 107 | 26 | 0.2758 | **88.16%** |
| `pos3_caso_limite_pase` | 2 | `minimax` | `PASS` | -193 | 6 | 0 | 0.0180 | 0.00% |
| `pos3_caso_limite_pase` | 2 | `alphabeta` | `PASS` | -193 | 6 | 0 | 0.0176 | **0.00%** |
| `pos3_caso_limite_pase` | 3 | `minimax` | `PASS` | -181 | 15 | 0 | 0.0564 | 0.00% |
| `pos3_caso_limite_pase` | 3 | `alphabeta` | `PASS` | -181 | 13 | 2 | 0.0320 | **13.33%** |
| `pos3_caso_limite_pase` | 4 | `minimax` | `PASS` | -206 | 44 | 0 | 0.1082 | 0.00% |
| `pos3_caso_limite_pase` | 4 | `alphabeta` | `PASS` | -206 | 30 | 3 | 0.0705 | **31.82%** |
| `pos3_caso_limite_pase` | 6 | `minimax` | `PASS` | -233 | 270 | 0 | 0.5800 | 0.00% |
| `pos3_caso_limite_pase` | 6 | `alphabeta` | `PASS` | -233 | 135 | 23 | 0.2661 | **50.00%** |
| `pos4_terminal` | 2 | `minimax` | `PASS` | 100002 | 1 | 0 | 0.0017 | 0.00% |
| `pos4_terminal` | 2 | `alphabeta` | `PASS` | 100002 | 1 | 0 | 0.0011 | **0.00%** |
| `pos4_terminal` | 3 | `minimax` | `PASS` | 100002 | 1 | 0 | 0.0012 | 0.00% |
| `pos4_terminal` | 3 | `alphabeta` | `PASS` | 100002 | 1 | 0 | 0.0011 | **0.00%** |

---

### 5.2. 10 Partidas por Agente contra Aleatorio (`results/matches_vs_random.csv`)

Configuración: profundidad `3`, semillas registradas `101..505` jugando como `X` y `606..1010` jugando como `O`.

#### Resumen de victorias / empates / derrotas (conteo y porcentaje sobre 10 partidas por agente)

| Agente | Total Partidas | Victorias (%) | Empates (%) | Derrotas (%) | Desempeño como `X` | Desempeño como `O` | Nodos Totales | Podas Totales | Tiempo Total (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`minimax`** | 10 | **7 (70.0%)** | 0 (0.0%) | 3 (30.0%) | 2V / 0E / 3D (40%) | 5V / 0E / 0D (100%) | 1,699 | 0 | 6.3116 |
| **`alphabeta`** | 10 | **7 (70.0%)** | 0 (0.0%) | 3 (30.0%) | 2V / 0E / 3D (40%) | 5V / 0E / 0D (100%) | **1,181** | **160** | **3.7672** |

#### Detalle partida por partida (`agente, lado, semilla, resultado`)

| Agente | Lado | Semilla | Resultado | Fichas (IA–Aleat.) | Agente | Lado | Semilla | Resultado | Fichas (IA–Aleat.) |
| :--- | :---: | :---: | :---: | :---: | :--- | :---: | :---: | :---: | :---: |
| `minimax` | `X` | `101` | DERROTA | 7 – 9 | `alphabeta` | `X` | `101` | DERROTA | 7 – 9 |
| `minimax` | `X` | `202` | DERROTA | 5 – 11 | `alphabeta` | `X` | `202` | DERROTA | 5 – 11 |
| `minimax` | `X` | `303` | **VICTORIA** | 15 – 1 | `alphabeta` | `X` | `303` | **VICTORIA** | 15 – 1 |
| `minimax` | `X` | `404` | **VICTORIA** | 14 – 1 | `alphabeta` | `X` | `404` | **VICTORIA** | 14 – 1 |
| `minimax` | `X` | `505` | DERROTA | 5 – 11 | `alphabeta` | `X` | `505` | DERROTA | 5 – 11 |
| `minimax` | `O` | `606` | **VICTORIA** | 15 – 1 | `alphabeta` | `O` | `606` | **VICTORIA** | 15 – 1 |
| `minimax` | `O` | `707` | **VICTORIA** | 10 – 1 | `alphabeta` | `O` | `707` | **VICTORIA** | 10 – 1 |
| `minimax` | `O` | `808` | **VICTORIA** | 13 – 2 | `alphabeta` | `O` | `808` | **VICTORIA** | 13 – 2 |
| `minimax` | `O` | `909` | **VICTORIA** | 10 – 6 | `alphabeta` | `O` | `909` | **VICTORIA** | 10 – 6 |
| `minimax` | `O` | `1010` | **VICTORIA** | 10 – 1 | `alphabeta` | `O` | `1010` | **VICTORIA** | 10 – 1 |

---

### 5.3. Métrica Particular: Fichas Volteadas y Movilidad (`results/mobility_and_flips.csv`)

#### A. Comparación entre estado que exige pase (`pos3_caso_limite_pase`) y estados jugables (`pos2_tactica`, `pos1_inicial`) a profundidades 2 y 3

| Estado | Condición | Prof. | Agente | Jugada | Fichas Volteadas | Movilidad antes (`X/O`) | Movilidad después (`X/O`) | Valor | Nodos | Podas | % Reducción |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `pos3_caso_limite_pase` | Exige pase | 2 | `minimax` | `PASS` | 0 | `0 / 4` | `0 / 4` | -193 | 6 | 0 | 0.00% |
| `pos3_caso_limite_pase` | Exige pase | 2 | `alphabeta` | `PASS` | 0 | `0 / 4` | `0 / 4` | -193 | 6 | 0 | **0.00%** |
| `pos3_caso_limite_pase` | Exige pase | 3 | `minimax` | `PASS` | 0 | `0 / 4` | `0 / 4` | -181 | 15 | 0 | 0.00% |
| `pos3_caso_limite_pase` | Exige pase | 3 | `alphabeta` | `PASS` | 0 | `0 / 4` | `0 / 4` | -181 | 13 | 2 | **13.33%** |
| `pos2_tactica` | Permite jugar | 2 | `minimax` | `d4 (1,4)` | 1 | `4 / 3` | `3 / 3` | -46 | 20 | 0 | 0.00% |
| `pos2_tactica` | Permite jugar | 2 | `alphabeta` | `d4 (1,4)` | 1 | `4 / 3` | `3 / 3` | -46 | 11 | 3 | **45.00%** |
| `pos2_tactica` | Permite jugar | 3 | `minimax` | `d4 (1,4)` | 1 | `4 / 3` | `3 / 3` | +16 | 59 | 0 | 0.00% |
| `pos2_tactica` | Permite jugar | 3 | `alphabeta` | `d4 (1,4)` | 1 | `4 / 3` | `3 / 3` | +16 | 20 | 5 | **66.10%** |
| `pos1_inicial` | Permite jugar | 2 | `minimax` | `b4 (1,2)` | 1 | `4 / 4` | `3 / 3` | -92 | 17 | 0 | 0.00% |
| `pos1_inicial` | Permite jugar | 2 | `alphabeta` | `b4 (1,2)` | 1 | `4 / 4` | `3 / 3` | -92 | 15 | 3 | **11.76%** |
| `pos1_inicial` | Permite jugar | 3 | `minimax` | `b4 (1,2)` | 1 | `4 / 4` | `3 / 3` | -61 | 61 | 0 | 0.00% |
| `pos1_inicial` | Permite jugar | 3 | `alphabeta` | `b4 (1,2)` | 1 | `4 / 4` | `3 / 3` | -61 | 45 | 6 | **26.23%** |

#### B. Fichas volteadas y variación de movilidad en jugadas de prueba

- **`unit1_capturas_multidireccion` (`O` juega `a2 (3,1)`)**: voltea **3 fichas** en **3 direcciones**, conservando movilidad equilibrada (`3/3 → 2/2`) y pasando el conteo de fichas de `5–4` a `2–8` (`h = -46` favorable a `O`).
- **Candidatas en `pos2_tactica` (`turno X`, movilidad previa `4/3`)**: las 4 jugadas legales (`d4`, `d3`, `d2`, `d1`) voltean exactamente **1 ficha**, pero su impacto en movilidad es decisivo: `d4 (1,4)` sostiene `3/3` (`h = -7`), mientras que `d2 (3,4)` desploma la movilidad a `2/5` (`h = -127`) regalándole el control del tablero a `O`.
- **Contraste pase obligatorio vs. jugable**: En `pos3_caso_limite_pase` a profundidad `2`, el `PASS` obligatorio no voltea fichas (`0`) ni modifica la movilidad (`0/4`), consumiendo `1` de los `2` plies con ramificación `1`. Por ello `Alfa-Beta` obtiene **0 podas (`0.00%` reducción)** frente al **45.00%** del estado jugable `pos2_tactica`; recién al subir a profundidad `3` aparecen alternativas en dos niveles opuestos y la reducción sube a **13.33%**.

---

## 6. Análisis de un Fallo / Limitación y Propuestas de Mejora

### Diagnóstico del fallo observado (`semilla 101`, lado `X`, profundidad 3)
Al jugar con profundidad limitada a `3 plies`, el agente gana `5/5 (100%)` como `O`, pero pierde `3/5` como `X`. Reconstruyendo la partida `semilla 101` (`X:7, O:9`):
- Traza: `X:b4 (v=-61) → O:a4 → X:a3 (v=-7) → O:a2 → X:a1 (v=+16) → O:d3 → X:d4 (v=+13) → O:b1 → X:c1 (v=+9) → O:d2 → X:d1 (v=-100002) → O:c4`.
- **Causa raíz (Efecto horizonte + ceguera ante cuñas y paridad de última jugada)**:
  1. En Reversi `4×4`, el primer jugador `X` parte en desventaja teórica porque toda apertura habilita acceso a esquinas: al resolver el árbol completo desde el inicio (`depth = 12`, `16,330` nodos en Alfa-Beta en `~18 ms`), nuestro motor confirma que el valor minimax exacto del juego es **`-100008`** (victoria forzada de `O` bajo juego perfecto).
  2. En `semilla 101`, `X` captura **3 de las 4 esquinas** (`a1`, `d4`, `d1`) y su heurística evalúa ventaja positiva (`+16`, `+13`, `+9`) hasta el ply 9. Sin embargo, con horizonte de `3 plies` no prevé que deja vacía la casilla `c4 (1,3)` formando una **cuña de borde (`wedge`)** entre `a4 = O` y `d4 = X`, donde **`O` conserva la paridad del último turno (`ply 12`)**, voltea dos fichas sin réplica posible y cierra el tablero en `7–9`.
  3. **Comprobación experimental**: Al activar búsqueda completa (`depth = 12`, las 5 partidas juntas en `~133 ms`), el agente evita el efecto horizonte y pasa de ganar `2/5` a ganar **`5/5 (100%)` como `X` y `5/5 (100%)` como `O`** frente a las mismas semillas.

### Mejoras propuestas
1. **Ordenamiento heurístico de movimientos (`Move Ordering`)**: Priorizar esquinas `{(1,1),(1,4),(4,1),(4,4)}` antes que casillas interiores en `orderedActions` para maximizar podas tempranas cuando la mejor jugada se ubica en filas inferiores.
2. **Extensión en pase obligatorio (`Pass Extension`)**: No descontar `depth - 1` cuando la única acción legal es `PASS` (`ramificación = 1`), evitando perder medio turno efectivo de visión táctica.
3. **Término de paridad / cuñas y *Endgame Solver* exacto**: Penalizar huecos vacíos entre esquinas opuestas, bonificar la paridad impar de casillas vacías y conmutar automáticamente a búsqueda exacta cuando restan `≤ 8` huecos.

---

## 7. Conclusiones Breves

1. **Poda Alfa-Beta preserva optimalidad con ahorro exponencial**: Devuelve exactamente el mismo valor y acción que Minimax en todas las pruebas, reduciendo hasta el **88.16%** de los nodos en posiciones tácticas (`904 → 107` nodos a prof. 6) y **30.49%** en partidas completas a prof. 3 (`1,699 → 1,181` nodos).
2. **Movilidad y paridad dominan sobre el conteo inmediato de fichas**: En `4×4`, voltear más fichas temprano o incluso capturar 3 esquinas resulta insuficiente si se pierde la movilidad o la paridad del último movimiento.
3. **Búsqueda completa viable en finales y tableros reducidos**: Gracias al ahorro de Alfa-Beta, en `4×4` es viable resolver finales e incluso partidas completas de forma exacta en milisegundos, eliminando el efecto horizonte.

---

## 8. Registro Consolidado de Uso de IA Generativa (Equipo 04)

| Integrante / Rol | Herramienta | Tarea | Propuesta de la IA | Modificación realizada | Verificación |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Manuel Carrero** (Persona 1 · *Motor base, tablero y BFS*) | Asistente LLM de código | Representación matricial del tablero 4×4, detección de capturas en 8 direcciones, flujo base de partida y agente de análisis por niveles `breadthFirstAgent` (`BFS`). | Plantilla inspirada en Othello 8×8 y recorrido BFS sin conteo por nivel ni retropropagación de valores. | Ajuste a grilla `4×4` con configuración obligatoria `X:(2,3),(3,2)` / `O:(2,2),(3,3)`, pase obligatorio, término anticipado con huecos y registro de `nodesByLevel` + `maxDepth` en `src/ai.js` e interfaz web. | Pruebas manuales en las 8 direcciones y verificación cruzada de `20` nodos (`Nivel 0: 1 · Nivel 1: 4 · Nivel 2: 15`) en la posición intermedia contra Minimax. |
| **Yeyner Arenales** (Persona 2 · *Heurística, Minimax y Alfa-Beta*) | Asistente LLM de código | Implementación de `src/heuristic.js` y `src/ai.js` (evaluación, Minimax y poda Alfa-Beta). | Heurística con peso estático de fichas y sugerencia de caché/transposición para acelerar búsqueda. | Eliminación de caché compartida para comparación justa, perspectiva fija `MAX = X`, regla `1 llamada = 1 nodo`, valores terminales `±100000` verificados antes del corte y peso dinámico de fichas (`1/4/12`). | Comprobación de igualdad exacta de valor/jugada entre MM y AB y consistencia `N_AB ≤ N_MM`. |
| **Miguel Urbina** (Persona 3 · *Interfaz web, telemetría y comparador*) | Codex / ChatGPT | Construcción de selectores de agente/profundidad, arte personalizado (*Perrito X vs. Gatito O* y sprites de dígitos), panel de telemetría, cargador JSON y comparador en `index.html`, `styles.css` y `app.js`. | Interfaz lateral y lector simple de archivos JSON sin validación exhaustiva ni control de puntaje al cargar estados terminales. | Validación estricta de matrices `4×4` y turno (`parsePositionPayload`), bloqueo de doble conteo en marcador al cargar estados terminales (`roundScored`), comparativa de mejor jugada Humano vs. IA y cálculo de `% reducción` en vivo. | Pruebas interactivas en navegador cargando presets, exportando/importando JSON y comparando agentes. |
| **Santiago Cegarra** (Persona 4 · *Casos de prueba, script Node.js, CSV y README*) | Antigravity | Extracción del motor sin interfaz (`src/engine.js`), diseño de los casos de prueba (`data/positions.json` y `data/web_positions/*.json`), script experimental (`scripts/runExperiments.js`), generación de las 5 tablas CSV (`results/*.csv`) y redacción del `README.md`. | Estructura base de pruebas unitarias con estado sintético no conectado a partida real y agente aleatorio con `Math.random()` no reproducible. | Reemplazo por 9 estados **100% alcanzables** validados por reproducción desde el tablero inicial (`verifyReachability`), prueba exhaustiva de paridad entre `app.js` y `src/engine.js` (`62,789` estados), PRNG determinista `Mulberry32` con semillas pareadas, exportación de 9 JSON individuales para la UI web y diagnóstico empírico de la `semilla 101`. | Ejecución completa de `node scripts/runExperiments.js` (`10/10 PASS`, `0` discrepancias MM vs. AB, mediana de 3 ejecuciones y auditoría de las 5 tablas CSV). |

### Decisiones técnicas propias del equipo (mínimo 2 exigidas)

1. **Desacoplamiento del motor puro (`src/engine.js`) con verificación exhaustiva de paridad frente a `app.js`**:
   Se encapsularon las reglas puras en `src/engine.js` con contrato universal (`globalThis.ReversiEngine` y `module.exports`) inyectable mediante `options.rules` en `src/ai.js`, permitiendo ejecutar experimentos sin interfaz en Node.js sin alterar la carga directa `file://` de la web. Además, `scripts/runExperiments.js` lee las funciones de reglas de `app.js` y comprueba automáticamente que producen `0` diferencias frente a `src/engine.js` en todos los `62,789` estados alcanzables.
2. **Semillas deterministas pareadas (`Mulberry32`) para auditar Minimax vs. Alfa-Beta en juego real**:
   Se sustituyó `Math.random()` por un generador pseudoaleatorio reproducible (`Mulberry32`) aplicando las mismas 10 semillas (`101..505` como `X` y `606..1010` como `O`) frente a ambos agentes. Esto demostró empíricamente no solo la misma tasa de victorias (`70.0%`), sino trayectorias y marcadores idénticos partida por partida con un `30.49%` menos de nodos visitados por Alfa-Beta.
3. **Ponderación de fichas dependiente de la fase (`1 → 4 → 12`) frente a evaluación voraz**:
   Para evitar la trampa clásica de Reversi donde capturar muchas fichas al inicio cede las esquinas, el equipo redujo el peso de la diferencia de fichas a `1` durante la primera mitad de la partida (`≤ 8` fichas), priorizando esquinas (`45`) y movilidad (`14`).
4. **Verificación automática de alcanzabilidad (`pathFromInitial`) y generación de JSON individuales para la web**:
   Cada una de las 4 posiciones y los 5 casos unitarios en `data/positions.json` almacena su secuencia exacta de jugadas legales desde el estado inicial (validada con `assert.deepStrictEqual` en cada corrida) y se exporta además como archivo independiente en `data/web_positions/*.json` para importación directa en la interfaz gráfica.
