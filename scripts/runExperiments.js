#!/usr/bin/env node
/**
 * Headless test runner and experimental benchmark suite for Reversi 4x4.
 * UNET · Ingeniería en Informática · Introducción a la IA · Equipo 04
 *
 * Imports src/engine.js, src/heuristic.js, and src/ai.js, then executes:
 *   0. Rules parity: rule functions read from app.js (web UI, untouched) are
 *      compared against src/engine.js on every reachable 4x4 state.
 *   1. Reachability replay & validation of the 4 positions + 5 unit test cases.
 *   2. Minimax vs. Alpha-Beta comparison across the 4 benchmark positions
 *      (multiple depths, median of 3 runs for time in ms, % node reduction).
 *   3. Connection with classical search (Section 6): BFS and DLS up to depth 2
 *      and 3 on controlled positions, recording nodes per level & max depth,
 *      compared directly with Minimax and Alpha-Beta.
 *   4. 20 full games against a seeded Random agent:
 *      10 for Minimax (5 as X, 5 as O) and 10 for Alpha-Beta (5 as X, 5 as O),
 *      reporting counts and percentages of wins / draws / losses.
 *   5. Domain-specific Reversi metric: flipped discs on test moves and
 *      both players' mobility (X and O), comparing a mandatory-pass state
 *      against playable states at depths 2 and 3.
 *   6. Exports reproducible CSV tables under results/*.csv.
 */

"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { performance } = require("perf_hooks");

const engine = require("../src/engine.js");
require("../src/heuristic.js");
require("../src/ai.js");

const AI = globalThis.ReversiAI;
if (
  !AI ||
  typeof AI.minimaxAgent !== "function" ||
  typeof AI.alphabetaAgent !== "function" ||
  typeof AI.breadthFirstAgent !== "function"
) {
  throw new Error("Failed to load Minimax, Alpha-Beta, and BFS agents from src/ai.js");
}

const ROOT_DIR = path.resolve(__dirname, "..");
const APP_JS_PATH = path.join(ROOT_DIR, "app.js");
const POSITIONS_PATH = path.join(ROOT_DIR, "data", "positions.json");
const WEB_POSITIONS_DIR = path.join(ROOT_DIR, "data", "web_positions");
const RESULTS_DIR = path.join(ROOT_DIR, "results");

const MATCH_DEPTH = 3;
const SEEDS_AS_X = [101, 202, 303, 404, 505];
const SEEDS_AS_O = [606, 707, 808, 909, 1010];

// ==========================================
// Helpers
// ==========================================

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function csvEscape(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function writeCsv(filePath, headers, rows) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((h) => csvEscape(row[h])).join(","))
  ];
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf-8");
}

function parseStepNotation(stepStr) {
  // Format: "X:b4 (1,2)" or "O:PASS"
  const [turn, actionPart] = stepStr.split(":");
  const trimmed = actionPart.trim();
  if (trimmed === "PASS") {
    return { turn, action: { type: "PASS" } };
  }
  const alg = trimmed.split(" ")[0];
  const col = alg.charCodeAt(0) - 97;
  const row = engine.SIZE - Number(alg.slice(1));
  return { turn, action: { type: "MOVE", row, col } };
}

function verifyReachability(entry) {
  if (!entry.reachable) return;
  let state = {
    board: engine.initialBoard(),
    turn: "X",
    passCount: 0
  };
  for (const stepStr of entry.pathFromInitial || []) {
    const parsed = parseStepNotation(stepStr);
    assert.strictEqual(state.turn, parsed.turn, `${entry.id}: turn mismatch in pathFromInitial (${stepStr})`);
    state = engine.stepState(state, parsed.action);
  }
  assert.deepStrictEqual(state.board, entry.board, `${entry.id}: replayed board does not match target board`);
  assert.strictEqual(state.turn, entry.turn, `${entry.id}: replayed turn does not match target turn`);
}

function benchmarkAgentRun(agentFn, state, depth, repetitions = 3) {
  const times = [];
  let lastResult = null;

  for (let i = 0; i < repetitions; i++) {
    const snapshot = {
      board: engine.cloneBoard(state.board),
      turn: state.turn,
      passCount: state.passCount || 0
    };
    const t0 = performance.now();
    const res = agentFn(snapshot, { depth, rules: engine });
    const elapsed = performance.now() - t0;
    times.push(elapsed);
    lastResult = res;
  }

  return {
    action: lastResult.action,
    value: lastResult.value,
    nodes: lastResult.nodes,
    prunings: lastResult.prunings,
    medianTimeMs: median(times),
    rawTimesMs: times
  };
}

function countFlippedDiscs(board, turn, action) {
  if (!action || action.type === "PASS") return 0;
  if (Array.isArray(action.flips)) return action.flips.length;
  return engine.getFlips(board, turn, action.row, action.col).length;
}

// ==========================================
// 0. Rules parity: app.js (web UI) vs src/engine.js (Node.js)
//    Reads the rule functions from app.js as text (no DOM, no edits)
//    and compares them on every reachable state of 4x4 Reversi.
// ==========================================

function extractBalanced(src, startIdx, open, close) {
  const first = src.indexOf(open, startIdx);
  if (first < 0) throw new Error(`Cannot find '${open}' in app.js`);
  let depth = 0;
  for (let i = first; i < src.length; i++) {
    if (src[i] === open) depth++;
    else if (src[i] === close) {
      depth--;
      if (depth === 0) return src.slice(startIdx, i + 1);
    }
  }
  throw new Error("Unbalanced block in app.js");
}

function loadWebRulesFromAppJs() {
  const src = fs.readFileSync(APP_JS_PATH, "utf-8");
  const sizeMatch = src.match(/const SIZE = (\d+);/);
  if (!sizeMatch || !/const EMPTY = null;/.test(src)) {
    throw new Error("SIZE / EMPTY constants not found in app.js");
  }
  const dirIdx = src.indexOf("const DIRECTIONS =");
  if (dirIdx < 0) throw new Error("DIRECTIONS not found in app.js");
  const directionsCode = extractBalanced(src, dirIdx, "[", "]") + ";";

  const names = ["initialBoard", "cloneBoard", "inside", "getFlips", "getLegalMoves", "applyMove", "countDiscs", "isGameOver"];
  const fnCode = names.map((name) => {
    const idx = src.indexOf(`function ${name}(`);
    if (idx < 0) throw new Error(`function ${name} not found in app.js`);
    return extractBalanced(src, idx, "{", "}");
  }).join("\n");

  const code = [
    `const SIZE = ${sizeMatch[1]};`,
    "const EMPTY = null;",
    directionsCode,
    fnCode,
    `({ SIZE, ${names.join(", ")} })`
  ].join("\n");

  return vm.runInNewContext(code, {});
}

function movesKey(moves) {
  return moves
    .map((m) => `${m.row},${m.col}:${m.flips.map(([r, c]) => `${r}${c}`).sort().join("")}`)
    .sort()
    .join("|");
}

function runRulesParityCheck() {
  const web = loadWebRulesFromAppJs();
  assert.strictEqual(web.SIZE, engine.SIZE, "SIZE differs between app.js and engine.js");
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(web.initialBoard())),
    engine.initialBoard(),
    "initialBoard differs between app.js and engine.js"
  );

  const seen = new Set();
  const queue = [{ board: engine.initialBoard(), turn: "X", passCount: 0 }];
  seen.add(`${queue[0].turn}:${JSON.stringify(queue[0].board)}`);
  let statesChecked = 0;
  let movesChecked = 0;

  while (queue.length > 0) {
    const state = queue.shift();
    statesChecked++;

    for (const player of ["X", "O"]) {
      const a = web.getLegalMoves(state.board, player);
      const b = engine.getLegalMoves(state.board, player);
      assert.strictEqual(movesKey(a), movesKey(b), `Legal moves differ for ${player} (state #${statesChecked})`);
    }
    const webCounts = web.countDiscs(state.board);
    const engCounts = engine.countDiscs(state.board);
    assert.strictEqual(webCounts.X, engCounts.X, "countDiscs X differs");
    assert.strictEqual(webCounts.O, engCounts.O, "countDiscs O differs");
    assert.strictEqual(web.isGameOver(state.board), engine.isGameOver(state.board), "isGameOver differs");

    if (engine.isGameOver(state.board)) continue;

    const legal = engine.getLegalMoves(state.board, state.turn);
    const actions = legal.length === 0 ? [{ type: "PASS" }] : legal.map((m) => ({ type: "MOVE", ...m }));
    for (const action of actions) {
      const next = engine.stepState(state, action);
      if (action.type === "MOVE") {
        const webNext = JSON.parse(JSON.stringify(web.applyMove(state.board, state.turn, action)));
        assert.deepStrictEqual(webNext, next.board, "applyMove differs between app.js and engine.js");
        movesChecked++;
      }
      const key = `${next.turn}:${JSON.stringify(next.board)}`;
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(next);
      }
    }
  }

  return {
    caso: "paridad_reglas_app_vs_engine",
    tipo: "reglas_compartidas_web_y_node",
    alcanzable: `SI (${statesChecked} estados)`,
    turno: "X/O",
    esperado: "app.js y src/engine.js generan mismas jugadas, volteos, tableros, conteos y fin de partida",
    observado: `0 diferencias en ${statesChecked} estados alcanzables y ${movesChecked} jugadas aplicadas`,
    estado_prueba: "PASS"
  };
}

// ==========================================
// 1. Unit Tests & Reachability (5 cases)
// ==========================================

function runUnitTests(unitCases) {
  const results = [];

  for (const tc of unitCases) {
    verifyReachability(tc);
    const board = engine.cloneBoard(tc.board);

    if (tc.type === "capturas_multiples_direcciones") {
      const countsBefore = engine.countDiscs(board);
      const flips = engine.getFlips(board, tc.turn, tc.testMove.row, tc.testMove.col);
      const byDir = engine.getFlipsByDirection(board, tc.turn, tc.testMove.row, tc.testMove.col);
      const nextBoard = engine.applyMove(board, tc.turn, {
        row: tc.testMove.row,
        col: tc.testMove.col,
        flips
      });
      const countsAfter = engine.countDiscs(nextBoard);

      assert.strictEqual(flips.length, tc.expected.flipsCount, `${tc.id}: unexpected flip count`);
      assert.strictEqual(byDir.length, tc.expected.directionsCount, `${tc.id}: unexpected direction count`);
      assert.deepStrictEqual(countsBefore, tc.expected.countsBefore, `${tc.id}: unexpected initial disc counts`);
      assert.deepStrictEqual(countsAfter, tc.expected.countsAfter, `${tc.id}: unexpected post-move disc counts`);

      results.push({
        caso: tc.id,
        tipo: tc.type,
        alcanzable: tc.reachable ? `SI (${tc.pathFromInitial.length} plies)` : "AISLADO",
        turno: tc.turn,
        esperado: `${tc.expected.flipsCount} volteos en ${tc.expected.directionsCount} direcciones; X:${tc.expected.countsAfter.X} O:${tc.expected.countsAfter.O}`,
        observado: `${flips.length} volteos en ${byDir.length} direcciones; X:${countsAfter.X} O:${countsAfter.O}`,
        estado_prueba: "PASS"
      });
    } else if (tc.type === "casilla_vacia_sin_captura") {
      const legal = engine.getLegalMoves(board, tc.turn);
      const probes = tc.additionalProbes || [tc.testMove];
      let allRejected = true;

      for (const probe of probes) {
        const flips = engine.getFlips(board, tc.turn, probe.row, probe.col);
        const inLegal = legal.some((m) => m.row === probe.row && m.col === probe.col);
        let threwOnApply = false;
        try {
          engine.applyMove(board, tc.turn, { row: probe.row, col: probe.col });
        } catch {
          threwOnApply = true;
        }
        if (flips.length !== 0 || inLegal || !threwOnApply) {
          allRejected = false;
        }
      }

      assert.strictEqual(allRejected, true, `${tc.id}: an illegal empty cell without capture was accepted`);

      results.push({
        caso: tc.id,
        tipo: tc.type,
        alcanzable: tc.reachable ? `SI (${tc.pathFromInitial.length} plies)` : "AISLADO",
        turno: tc.turn,
        esperado: `0 volteos y rechazo en ${probes.length} casillas vacías sin encierro`,
        observado: `0 volteos y rechazo verificado en ${probes.length}/${probes.length} casillas`,
        estado_prueba: "PASS"
      });
    } else if (tc.type === "pase_obligatorio") {
      const mob = engine.getMobility(board);
      const over = engine.isGameOver(board);
      const stepped = engine.stepState({ board, turn: tc.turn, passCount: tc.passCount }, { type: "PASS" });
      const mmDecision = AI.minimaxAgent({ board, turn: tc.turn, passCount: tc.passCount }, { depth: 2, rules: engine });
      const abDecision = AI.alphabetaAgent({ board, turn: tc.turn, passCount: tc.passCount }, { depth: 2, rules: engine });

      assert.strictEqual(mob.X, tc.expected.mobilityX, `${tc.id}: mobility X mismatch`);
      assert.strictEqual(mob.O, tc.expected.mobilityO, `${tc.id}: mobility O mismatch`);
      assert.strictEqual(over, tc.expected.isGameOver, `${tc.id}: game over mismatch`);
      assert.strictEqual(stepped.turn, tc.expected.nextTurn, `${tc.id}: next turn mismatch`);
      assert.strictEqual(stepped.passCount, tc.expected.nextPassCount, `${tc.id}: passCount mismatch`);
      assert.strictEqual(mmDecision.action.type, "PASS", `${tc.id}: Minimax did not emit PASS`);
      assert.strictEqual(abDecision.action.type, "PASS", `${tc.id}: Alpha-Beta did not emit PASS`);

      results.push({
        caso: tc.id,
        tipo: tc.type,
        alcanzable: tc.reachable ? `SI (${tc.pathFromInitial.length} plies)` : "AISLADO",
        turno: tc.turn,
        esperado: `mobX=${tc.expected.mobilityX}, mobO=${tc.expected.mobilityO}, gameOver=false, accion=PASS -> turno O`,
        observado: `mobX=${mob.X}, mobO=${mob.O}, gameOver=${over}, accion=${abDecision.action.type} -> turno ${stepped.turn}`,
        estado_prueba: "PASS"
      });
    } else if (tc.type === "ambos_sin_jugadas_con_huecos") {
      const mob = engine.getMobility(board);
      const counts = engine.countDiscs(board);
      const over = engine.isGameOver(board);
      const winner = engine.getWinner(board);

      assert.strictEqual(mob.X, 0, `${tc.id}: expected 0 legal moves for X`);
      assert.strictEqual(mob.O, 0, `${tc.id}: expected 0 legal moves for O`);
      assert.strictEqual(counts.empty, tc.expected.emptyCells, `${tc.id}: empty cell count mismatch`);
      assert.strictEqual(over, true, `${tc.id}: expected game over with holes`);
      assert.strictEqual(winner, tc.expected.winner, `${tc.id}: winner mismatch`);

      results.push({
        caso: tc.id,
        tipo: tc.type,
        alcanzable: tc.reachable ? `SI (${tc.pathFromInitial.length} plies)` : "AISLADO",
        turno: tc.turn,
        esperado: `mobX=0, mobO=0, huecos=${tc.expected.emptyCells}, gameOver=true, ganador=${tc.expected.winner}`,
        observado: `mobX=${mob.X}, mobO=${mob.O}, huecos=${counts.empty}, gameOver=${over}, ganador=${winner} (${counts.X}-${counts.O})`,
        estado_prueba: "PASS"
      });
    } else if (tc.type === "empate") {
      const mob = engine.getMobility(board);
      const counts = engine.countDiscs(board);
      const over = engine.isGameOver(board);
      const winner = engine.getWinner(board);
      const termVal = AI.terminalValue(board, engine);

      assert.strictEqual(mob.X, 0, `${tc.id}: expected 0 moves for X`);
      assert.strictEqual(mob.O, 0, `${tc.id}: expected 0 moves for O`);
      assert.strictEqual(over, true, `${tc.id}: expected terminal board`);
      assert.strictEqual(counts.X, counts.O, `${tc.id}: expected equal disc counts`);
      assert.strictEqual(winner, "DRAW", `${tc.id}: expected DRAW`);
      assert.strictEqual(termVal, 0, `${tc.id}: expected terminal value 0`);

      results.push({
        caso: tc.id,
        tipo: tc.type,
        alcanzable: tc.reachable ? `SI (${tc.pathFromInitial.length} plies)` : "AISLADO",
        turno: tc.turn,
        esperado: `X=${tc.expected.counts.X}, O=${tc.expected.counts.O}, gameOver=true, ganador=DRAW, valor=0`,
        observado: `X=${counts.X}, O=${counts.O}, gameOver=${over}, ganador=${winner}, valor=${termVal}`,
        estado_prueba: "PASS"
      });
    }
  }

  return results;
}

// ==========================================
// 2. Minimax vs. Alpha-Beta on 4 Positions
// ==========================================

function runPositionsVerification(positions) {
  const results = [];
  for (const pos of positions) {
    verifyReachability(pos);
    const state = {
      board: engine.cloneBoard(pos.board),
      turn: pos.turn,
      passCount: pos.passCount || 0
    };
    const mm = AI.minimaxAgent(state, { depth: 3, rules: engine });
    const ab = AI.alphabetaAgent(state, { depth: 3, rules: engine });
    const moveMm = engine.formatAction(mm.action);
    const moveAb = engine.formatAction(ab.action);

    assert.strictEqual(mm.value, ab.value, `${pos.id}: Minimax vs Alpha-Beta value mismatch`);
    assert.strictEqual(moveMm, moveAb, `${pos.id}: Minimax vs Alpha-Beta move mismatch`);
    assert.strictEqual(moveAb, pos.expected.bestMoveDepth3, `${pos.id}: expected move mismatch`);
    assert.strictEqual(ab.value, pos.expected.valueDepth3, `${pos.id}: expected value mismatch`);

    results.push({
      caso: pos.id,
      tipo: `posicion_${pos.category}`,
      alcanzable: pos.reachable ? `SI (${pos.pathFromInitial.length} plies)` : "AISLADO",
      turno: pos.turn,
      esperado: `prof=3 -> jugada=${pos.expected.bestMoveDepth3}, valor=${pos.expected.valueDepth3} (MM==AB)`,
      observado: `prof=3 -> jugada=${moveAb}, valor=${ab.value} (nodos MM=${mm.nodes}, AB=${ab.nodes})`,
      estado_prueba: "PASS"
    });
  }
  return results;
}

function runPositionComparisons(positions) {
  const warmupState = { board: engine.initialBoard(), turn: "X", passCount: 0 };
  AI.minimaxAgent(warmupState, { depth: 3, rules: engine });
  AI.alphabetaAgent(warmupState, { depth: 3, rules: engine });

  const rows = [];

  for (const pos of positions) {
    verifyReachability(pos);
    const depths = Array.isArray(pos.depths) && pos.depths.length > 0 ? pos.depths : [2, 3];

    for (const depth of depths) {
      const mm = benchmarkAgentRun(AI.minimaxAgent, pos, depth, 3);
      const ab = benchmarkAgentRun(AI.alphabetaAgent, pos, depth, 3);

      assert.strictEqual(
        mm.value,
        ab.value,
        `Value mismatch on ${pos.id} (depth ${depth}): Minimax=${mm.value} vs Alpha-Beta=${ab.value}`
      );
      assert.strictEqual(
        engine.formatAction(mm.action),
        engine.formatAction(ab.action),
        `Action mismatch on ${pos.id} (depth ${depth}): Minimax=${engine.formatAction(mm.action)} vs Alpha-Beta=${engine.formatAction(ab.action)}`
      );

      if (depth === 3 && pos.expected) {
        assert.strictEqual(engine.formatAction(ab.action), pos.expected.bestMoveDepth3, `${pos.id}: expected bestMoveDepth3 mismatch`);
        assert.strictEqual(ab.value, pos.expected.valueDepth3, `${pos.id}: expected valueDepth3 mismatch`);
      }

      const reductionPct = mm.nodes > 0
        ? 100 * (1 - ab.nodes / mm.nodes)
        : 0;

      rows.push({
        estado: pos.id,
        profundidad: depth,
        agente: "minimax",
        jugada: engine.formatAction(mm.action),
        valor: mm.value,
        nodos: mm.nodes,
        podas: mm.prunings,
        tiempo: Number(mm.medianTimeMs.toFixed(4)),
        reduccion_pct: "0.00",
        turno: pos.turn,
        categoria: pos.category
      });

      rows.push({
        estado: pos.id,
        profundidad: depth,
        agente: "alphabeta",
        jugada: engine.formatAction(ab.action),
        valor: ab.value,
        nodos: ab.nodes,
        podas: ab.prunings,
        tiempo: Number(ab.medianTimeMs.toFixed(4)),
        reduccion_pct: reductionPct.toFixed(2),
        turno: pos.turn,
        categoria: pos.category
      });
    }
  }

  return rows;
}

// ==========================================
// 3. Classical Search (BFS / DLS) vs Minimax
//    (Section 6: depths 2 and 3, nodes/level)
// ==========================================

function runClassicalSearchComparison(positions) {
  const controlled = positions.filter((p) => p.category !== "terminal");
  const rows = [];

  for (const pos of controlled) {
    for (const depth of [2, 3]) {
      const stateCopy = () => ({
        board: engine.cloneBoard(pos.board),
        turn: pos.turn,
        passCount: pos.passCount || 0
      });

      const bfsAgentRes = AI.breadthFirstAgent(stateCopy(), { depth, rules: engine });
      const bfsTree = engine.bfsExplore(pos, depth);
      const dls = engine.dlsExplore(pos, depth);
      const mm = AI.minimaxAgent(stateCopy(), { depth, rules: engine });
      const ab = AI.alphabetaAgent(stateCopy(), { depth, rules: engine });

      assert.strictEqual(bfsAgentRes.nodes, mm.nodes, `breadthFirstAgent and Minimax total nodes must match on ${pos.id} d=${depth}`);
      assert.deepStrictEqual(bfsAgentRes.nodesByLevel, bfsTree.nodesByLevel, `breadthFirstAgent nodesByLevel mismatch on ${pos.id} d=${depth}`);
      assert.strictEqual(bfsAgentRes.value, mm.value, `breadthFirstAgent value mismatch on ${pos.id} d=${depth}`);
      assert.strictEqual(dls.totalNodes, mm.nodes, `DLS and Minimax total tree nodes must match on ${pos.id} d=${depth}`);

      for (const item of [
        {
          alg: "BFS (src/ai.js)",
          nodesByLevel: bfsAgentRes.nodesByLevel,
          total: bfsAgentRes.nodes,
          unique: bfsTree.uniqueStates,
          maxD: bfsAgentRes.maxDepth,
          decision: engine.formatAction(bfsAgentRes.action),
          val: bfsAgentRes.value
        },
        {
          alg: "DLS (recursivo)",
          nodesByLevel: dls.nodesByLevel,
          total: dls.totalNodes,
          unique: dls.uniqueStates,
          maxD: dls.maxDepthReached,
          decision: "N/A (sin backup MAX/MIN)",
          val: "N/A"
        },
        {
          alg: "Minimax",
          nodesByLevel: dls.nodesByLevel,
          total: mm.nodes,
          unique: dls.uniqueStates,
          maxD: dls.maxDepthReached,
          decision: engine.formatAction(mm.action),
          val: mm.value
        },
        {
          alg: "Alfa-Beta",
          nodesByLevel: [],
          total: ab.nodes,
          unique: "",
          maxD: depth,
          decision: engine.formatAction(ab.action),
          val: ab.value
        }
      ]) {
        rows.push({
          estado: pos.id,
          limite_profundidad: depth,
          algoritmo: item.alg,
          nodos_nivel_0: item.nodesByLevel[0] !== undefined ? item.nodesByLevel[0] : "",
          nodos_nivel_1: item.nodesByLevel[1] !== undefined ? item.nodesByLevel[1] : "",
          nodos_nivel_2: item.nodesByLevel[2] !== undefined ? item.nodesByLevel[2] : "",
          nodos_nivel_3: item.nodesByLevel[3] !== undefined ? item.nodesByLevel[3] : "",
          nodos_totales: item.total,
          estados_unicos: item.unique,
          max_profundidad_alcanzada: item.maxD,
          jugada: item.decision,
          valor: item.val
        });
      }
    }
  }

  return rows;
}

// ==========================================
// 4. 10 Matches per Agent vs. Seeded Random
// ==========================================

function playSingleMatch(aiAgentId, aiFn, aiSide, seed, depth) {
  const randomFn = engine.createRandomAgent(seed);
  let state = {
    board: engine.initialBoard(),
    turn: "X",
    passCount: 0
  };

  let plies = 0;
  let passes = 0;
  let aiNodes = 0;
  let aiPrunings = 0;
  let aiTimeMs = 0;

  while (!engine.isGameOver(state.board)) {
    const isAiTurn = state.turn === aiSide;
    let decision;

    if (isAiTurn) {
      const t0 = performance.now();
      decision = aiFn(
        { board: engine.cloneBoard(state.board), turn: state.turn, passCount: state.passCount },
        { depth, rules: engine }
      );
      aiTimeMs += performance.now() - t0;
      aiNodes += decision.nodes;
      aiPrunings += decision.prunings;
    } else {
      decision = randomFn(state);
    }

    if (decision.action.type === "PASS") {
      passes += 1;
    }

    state = engine.stepState(state, decision.action);
    plies += 1;

    if (plies > 60) {
      throw new Error(`Match exceeded maximum plies safety bound (agent=${aiAgentId}, seed=${seed})`);
    }
  }

  const counts = engine.countDiscs(state.board);
  const randomSide = engine.opponent(aiSide);
  const aiScore = counts[aiSide];
  const randomScore = counts[randomSide];

  let resultado = "EMPATE";
  if (aiScore > randomScore) resultado = "VICTORIA";
  else if (aiScore < randomScore) resultado = "DERROTA";

  return {
    agente: aiAgentId,
    lado: aiSide,
    semilla: seed,
    resultado,
    fichas_agente: aiScore,
    fichas_aleatorio: randomScore,
    profundidad: depth,
    turnos_jugados: plies,
    pases: passes,
    nodos_agente: aiNodes,
    podas_agente: aiPrunings,
    tiempo_agente_ms: Number(aiTimeMs.toFixed(4))
  };
}

function runMatchesVsRandom() {
  const agents = [
    { id: "minimax", fn: AI.minimaxAgent },
    { id: "alphabeta", fn: AI.alphabetaAgent }
  ];

  const rows = [];

  for (const agent of agents) {
    for (const seed of SEEDS_AS_X) {
      rows.push(playSingleMatch(agent.id, agent.fn, "X", seed, MATCH_DEPTH));
    }
    for (const seed of SEEDS_AS_O) {
      rows.push(playSingleMatch(agent.id, agent.fn, "O", seed, MATCH_DEPTH));
    }
  }

  return rows;
}

// ==========================================
// 5. Domain Metric: Flipped Discs & Mobility
//    (Forced Pass vs. Playable at Depths 2 & 3)
// ==========================================

function runMobilityAndFlipsAnalysis(data) {
  const posById = Object.fromEntries(data.positions.map((p) => [p.id, p]));
  const unitById = Object.fromEntries(data.unitCases.map((u) => [u.id, u]));

  const rows = [];

  const comparedStates = [
    { pos: posById.pos3_caso_limite_pase, tipo: "pase_obligatorio" },
    { pos: posById.pos2_tactica, tipo: "jugable_tactico" },
    { pos: posById.pos1_inicial, tipo: "jugable_inicial" }
  ];

  for (const { pos, tipo } of comparedStates) {
    for (const depth of [2, 3]) {
      const mobBefore = engine.getMobility(pos.board);
      const mm = benchmarkAgentRun(AI.minimaxAgent, pos, depth, 3);
      const ab = benchmarkAgentRun(AI.alphabetaAgent, pos, depth, 3);
      const reductionPct = mm.nodes > 0 ? 100 * (1 - ab.nodes / mm.nodes) : 0;

      for (const [agentId, res] of [["minimax", mm], ["alphabeta", ab]]) {
        const flipped = countFlippedDiscs(pos.board, pos.turn, res.action);
        const dirs = res.action && res.action.type === "MOVE"
          ? engine.getFlipsByDirection(pos.board, pos.turn, res.action.row, res.action.col).length
          : 0;
        const nextState = engine.stepState(
          { board: pos.board, turn: pos.turn, passCount: pos.passCount || 0 },
          res.action
        );
        const mobAfter = engine.getMobility(nextState.board);
        const countsAfter = engine.countDiscs(nextState.board);

        rows.push({
          seccion: "comparacion_pase_vs_jugable",
          estado: pos.id,
          tipo_estado: tipo,
          turno: pos.turn,
          profundidad: depth,
          agente: agentId,
          jugada: engine.formatAction(res.action),
          fichas_volteadas: flipped,
          direcciones_captura: dirs,
          movilidad_X_antes: mobBefore.X,
          movilidad_O_antes: mobBefore.O,
          movilidad_X_despues: mobAfter.X,
          movilidad_O_despues: mobAfter.O,
          fichas_X_despues: countsAfter.X,
          fichas_O_despues: countsAfter.O,
          valor: res.value,
          nodos: res.nodes,
          podas: res.prunings,
          reduccion_pct: agentId === "alphabeta" ? reductionPct.toFixed(2) : "0.00",
          tiempo_ms: Number(res.medianTimeMs.toFixed(4))
        });
      }
    }
  }

  const multiCaptureCase = unitById.unit1_capturas_multidireccion;
  const tacticalCase = posById.pos2_tactica;

  const testMoveProbes = [
    {
      estado: multiCaptureCase.id,
      tipo_estado: "jugada_prueba_multidireccion",
      board: multiCaptureCase.board,
      turn: multiCaptureCase.turn,
      move: multiCaptureCase.testMove
    },
    ...engine.getLegalMoves(tacticalCase.board, tacticalCase.turn).map((m) => ({
      estado: tacticalCase.id,
      tipo_estado: "jugada_prueba_candidata_tactica",
      board: tacticalCase.board,
      turn: tacticalCase.turn,
      move: { row: m.row, col: m.col }
    }))
  ];

  for (const probe of testMoveProbes) {
    const mobBefore = engine.getMobility(probe.board);
    const flips = engine.getFlips(probe.board, probe.turn, probe.move.row, probe.move.col);
    const dirs = engine.getFlipsByDirection(probe.board, probe.turn, probe.move.row, probe.move.col).length;
    const nextBoard = engine.applyMove(probe.board, probe.turn, {
      row: probe.move.row,
      col: probe.move.col,
      flips
    });
    const mobAfter = engine.getMobility(nextBoard);
    const countsAfter = engine.countDiscs(nextBoard);
    const evalAfter = AI.evaluate(nextBoard, engine);

    rows.push({
      seccion: "jugadas_de_prueba",
      estado: probe.estado,
      tipo_estado: probe.tipo_estado,
      turno: probe.turn,
      profundidad: 0,
      agente: "motor_reglas",
      jugada: engine.formatCoord(probe.move.row, probe.move.col),
      fichas_volteadas: flips.length,
      direcciones_captura: dirs,
      movilidad_X_antes: mobBefore.X,
      movilidad_O_antes: mobBefore.O,
      movilidad_X_despues: mobAfter.X,
      movilidad_O_despues: mobAfter.O,
      fichas_X_despues: countsAfter.X,
      fichas_O_despues: countsAfter.O,
      valor: evalAfter,
      nodos: 1,
      podas: 0,
      reduccion_pct: "0.00",
      tiempo_ms: 0
    });
  }

  return rows;
}

// ==========================================
// Main Execution & CSV Export
// ==========================================

function summarizeMatchesByAgent(matchRows) {
  const byAgent = {};
  for (const row of matchRows) {
    if (!byAgent[row.agente]) {
      byAgent[row.agente] = {
        agente: row.agente,
        partidas: 0,
        victorias: 0,
        empates: 0,
        derrotas: 0,
        nodos_totales: 0,
        podas_totales: 0,
        tiempo_total_ms: 0
      };
    }
    const g = byAgent[row.agente];
    g.partidas += 1;
    if (row.resultado === "VICTORIA") g.victorias += 1;
    else if (row.resultado === "EMPATE") g.empates += 1;
    else g.derrotas += 1;
    g.nodos_totales += row.nodos_agente;
    g.podas_totales += row.podas_agente;
    g.tiempo_total_ms += row.tiempo_agente_ms;
  }

  return Object.values(byAgent).map((g) => ({
    agente: g.agente,
    partidas: g.partidas,
    victorias: `${g.victorias} (${((g.victorias / g.partidas) * 100).toFixed(1)}%)`,
    empates: `${g.empates} (${((g.empates / g.partidas) * 100).toFixed(1)}%)`,
    derrotas: `${g.derrotas} (${((g.derrotas / g.partidas) * 100).toFixed(1)}%)`,
    nodos_totales: g.nodos_totales,
    podas_totales: g.podas_totales,
    tiempo_total_ms: Number(g.tiempo_total_ms.toFixed(4))
  }));
}

function exportIndividualWebPositions(data) {
  fs.mkdirSync(WEB_POSITIONS_DIR, { recursive: true });
  const allEntries = [...data.positions, ...data.unitCases];
  for (const entry of allEntries) {
    const payload = {
      name: entry.name,
      turn: entry.turn,
      passCount: entry.passCount || 0,
      board: entry.board
    };
    fs.writeFileSync(
      path.join(WEB_POSITIONS_DIR, `${entry.id}.json`),
      JSON.stringify(payload, null, 2) + "\n",
      "utf-8"
    );
  }
  return allEntries.length;
}

function main() {
  const rawData = fs.readFileSync(POSITIONS_PATH, "utf-8");
  const data = JSON.parse(rawData);
  const exportedWebCount = exportIndividualWebPositions(data);

  console.log("==========================================================");
  console.log(" UNET · EQUIPO 04 · REVERSI 4x4 · EXPERIMENTOS SIN UI");
  console.log("==========================================================\n");

  // 0. Rules parity between the web UI (app.js) and the headless engine
  const parityRow = runRulesParityCheck();
  console.log("[0/5] Paridad de reglas app.js (web) vs src/engine.js (Node.js):");
  console.log(`      ${parityRow.observado} -> ${parityRow.estado_prueba}\n`);

  // 1. Positions & Unit tests verification (4 positions + 5 specific unit cases = 9/9 PASS)
  const posVerifRows = runPositionsVerification(data.positions);
  const unitRows = [...posVerifRows, ...runUnitTests(data.unitCases), parityRow];
  writeCsv(
    path.join(RESULTS_DIR, "unit_tests.csv"),
    ["caso", "tipo", "alcanzable", "turno", "esperado", "observado", "estado_prueba"],
    unitRows
  );
  console.log("[1/5] Posiciones (4) + casos unitarios (5) + paridad de reglas (1) verificados (10/10 PASS):");
  console.table(unitRows);

  // 2. Minimax vs Alpha-Beta comparison
  const comparisonRows = runPositionComparisons(data.positions);
  writeCsv(
    path.join(RESULTS_DIR, "comparison.csv"),
    ["estado", "profundidad", "agente", "jugada", "valor", "nodos", "podas", "tiempo", "reduccion_pct", "turno", "categoria"],
    comparisonRows
  );
  console.log("\n[2/5] Comparación Minimax vs. Alfa-Beta en las 4 posiciones (mediana de 3 ejecuciones):");
  console.table(comparisonRows);

  // 3. Classical search (BFS / DLS) vs Minimax (Section 6)
  const classicalRows = runClassicalSearchComparison(data.positions);
  writeCsv(
    path.join(RESULTS_DIR, "classical_search_vs_minimax.csv"),
    [
      "estado",
      "limite_profundidad",
      "algoritmo",
      "nodos_nivel_0",
      "nodos_nivel_1",
      "nodos_nivel_2",
      "nodos_nivel_3",
      "nodos_totales",
      "estados_unicos",
      "max_profundidad_alcanzada",
      "jugada",
      "valor"
    ],
    classicalRows
  );
  console.log("\n[3/5] Conexión con clases anteriores: BFS y DLS vs. Minimax (nodos por nivel, prof. 2 y 3):");
  console.table(classicalRows);

  // 4. 10 games per agent vs Random
  const matchRows = runMatchesVsRandom();
  writeCsv(
    path.join(RESULTS_DIR, "matches_vs_random.csv"),
    [
      "agente",
      "lado",
      "semilla",
      "resultado",
      "fichas_agente",
      "fichas_aleatorio",
      "profundidad",
      "turnos_jugados",
      "pases",
      "nodos_agente",
      "podas_agente",
      "tiempo_agente_ms"
    ],
    matchRows
  );
  console.log(`\n[4/5] Resumen de 10 partidas por agente contra Aleatorio (profundidad=${MATCH_DEPTH}, conteo y %):`);
  console.table(summarizeMatchesByAgent(matchRows));

  // 5. Specific Reversi metric: flipped discs & mobility (mandatory pass vs playable at depths 2 & 3)
  const mobilityRows = runMobilityAndFlipsAnalysis(data);
  writeCsv(
    path.join(RESULTS_DIR, "mobility_and_flips.csv"),
    [
      "seccion",
      "estado",
      "tipo_estado",
      "turno",
      "profundidad",
      "agente",
      "jugada",
      "fichas_volteadas",
      "direcciones_captura",
      "movilidad_X_antes",
      "movilidad_O_antes",
      "movilidad_X_despues",
      "movilidad_O_despues",
      "fichas_X_despues",
      "fichas_O_despues",
      "valor",
      "nodos",
      "podas",
      "reduccion_pct",
      "tiempo_ms"
    ],
    mobilityRows
  );
  console.log("\n[5/5] Métrica particular (volteos y movilidad: pase obligatorio vs. jugable, prof. 2 y 3):");
  console.table(
    mobilityRows.map((r) => ({
      seccion: r.seccion,
      estado: r.estado,
      prof: r.profundidad,
      agente: r.agente,
      jugada: r.jugada,
      volteos: r.fichas_volteadas,
      mob_antes: `X:${r.movilidad_X_antes}/O:${r.movilidad_O_antes}`,
      mob_desp: `X:${r.movilidad_X_despues}/O:${r.movilidad_O_despues}`,
      valor: r.valor,
      nodos: r.nodos,
      podas: r.podas,
      red_pct: r.reduccion_pct
    }))
  );

  console.log("\nArchivos CSV exportados exitosamente en results/:");
  console.log("  - results/unit_tests.csv");
  console.log("  - results/comparison.csv");
  console.log("  - results/classical_search_vs_minimax.csv");
  console.log("  - results/matches_vs_random.csv");
  console.log("  - results/mobility_and_flips.csv");
  console.log(`\nPosiciones individuales para 'Importar archivo JSON' en la Web (${exportedWebCount} archivos):`);
  console.log("  - data/web_positions/*.json");
}

main();
