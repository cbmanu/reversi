// ======================================
// 1. CONSTANTES Y CONTRATO DE AGENTES
// ======================================

const SIZE = 4;
const EMPTY = null;
const AI_DELAY_MS = 450;
const STATS_KEY = "reversi_4x4_stats_v1";

const DIRECTIONS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1]
];

const AGENT_LABELS = {
  random: "Aleatorio",
  minimax: "Minimax",
  alphabeta: "Alfa-Beta"
};

const DISC_ASSETS = {
  X: "assets/ficha-negra.png",
  O: "assets/ficha-blanca.png"
};

const SIDE_TITLES = {
  X: "Perrito X",
  O: "Gatito O"
};

const PRESET_POSITIONS = {
  initial: {
    name: "Posición inicial",
    turn: "X",
    passCount: 0,
    board: [
      [null, null, null, null],
      [null, "O", "X", null],
      [null, "X", "O", null],
      [null, null, null, null]
    ]
  },
  midGame: {
    name: "Intermedia · Táctica",
    turn: "X",
    passCount: 0,
    board: [
      ["O", "O", "O", null],
      ["X", "X", "O", null],
      [null, "X", "O", null],
      [null, null, null, null]
    ]
  },
  forcedPass: {
    name: "Caso límite · Pase obligatorio (turno X)",
    turn: "X",
    passCount: 0,
    board: [
      ["O", "O", "O", null],
      [null, "X", "X", null],
      [null, "X", "X", "X"],
      [null, null, null, null]
    ]
  },
  earlyEndWithHoles: {
    name: "Terminal · Sin jugadas con huecos",
    turn: "O",
    passCount: 0,
    board: [
      ["O", "X", "X", "X"],
      [null, "X", "X", null],
      ["X", "X", "X", null],
      [null, null, null, "X"]
    ]
  },
  terminalWin: {
    name: "Terminal · Tablero lleno (Gana X)",
    turn: "X",
    passCount: 0,
    board: [
      ["O", "O", "O", "X"],
      ["O", "O", "O", "X"],
      ["O", "X", "X", "X"],
      ["X", "X", "X", "X"]
    ]
  },
  drawPos: {
    name: "Terminal · Empate (7 a 7)",
    turn: "X",
    passCount: 0,
    board: [
      ["O", "O", "O", "X"],
      ["O", "O", "O", null],
      [null, "X", "X", "X"],
      ["O", "X", "X", "X"]
    ]
  }
};

// Registro global para que Persona 2 conecte minimax / alphabeta.
const agentRegistry = (typeof window !== "undefined" && window.ReversiAgents)
  ? window.ReversiAgents
  : {};

if (typeof window !== "undefined") {
  window.ReversiAgents = agentRegistry;
  window.registerReversiAgent = function registerReversiAgent(id, fn) {
    agentRegistry[id] = fn;
  };
}

let board;
let currentPlayer;
let humanSide = "X";
let passCount = 0;
let gameOver;
let showHints = true;
let busy;
let lastMove;
let roundScored;
let aiTimer = null;
let lastDecision = null;
let stats = loadStats();

// Elementos del DOM
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const topDiscImgEl = document.getElementById("topDiscImg");
const topNameEl = document.getElementById("topName");
const topTagEl = document.getElementById("topTag");
const topTurnBadgeEl = document.getElementById("topTurnBadge");
const scoreTopEl = document.getElementById("scoreTop");
const pillTopEl = document.getElementById("pillTop");
const bottomDiscImgEl = document.getElementById("bottomDiscImg");
const bottomNameEl = document.getElementById("bottomName");
const bottomTagEl = document.getElementById("bottomTag");
const bottomTurnBadgeEl = document.getElementById("bottomTurnBadge");
const scoreBottomEl = document.getElementById("scoreBottom");
const pillBottomEl = document.getElementById("pillBottom");

const marcadorScreenXEl = document.getElementById("marcadorScreenX");
const marcadorScreenOEl = document.getElementById("marcadorScreenO");
const marcadorDigitsXEl = document.getElementById("marcadorDigitsX");
const marcadorDigitsOEl = document.getElementById("marcadorDigitsO");

const winsLabelXEl = document.getElementById("winsLabelX");
const winsLabelOEl = document.getElementById("winsLabelO");
const winsXEl = document.getElementById("winsX");
const winsOEl = document.getElementById("winsO");
const drawsCountEl = document.getElementById("drawsCount");
const gamesCountEl = document.getElementById("gamesCount");

const agentSelectEl = document.getElementById("agentSelect");
const depthSelectEl = document.getElementById("depthSelect");
const humanSideSelectEl = document.getElementById("humanSideSelect");
const metricAgentBadgeEl = document.getElementById("metricAgentBadge");
const metricMoveEl = document.getElementById("metricMove");
const metricValueEl = document.getElementById("metricValue");
const metricNodesEl = document.getElementById("metricNodes");
const metricTimeEl = document.getElementById("metricTime");
const metricPruningsEl = document.getElementById("metricPrunings");
const bfsMidGameBtn = document.getElementById("bfsMidGameBtn");
const bfsResultsEl = document.getElementById("bfsResults");
const bfsStatusEl = document.getElementById("bfsStatus");
const bfsMoveEl = document.getElementById("bfsMove");
const bfsValueEl = document.getElementById("bfsValue");
const bfsNodesEl = document.getElementById("bfsNodes");
const bfsLevelsEl = document.getElementById("bfsLevels");
const bfsMaxDepthEl = document.getElementById("bfsMaxDepth");
const bfsTimeEl = document.getElementById("bfsTime");
const dlsMidGameBtn = document.getElementById("dlsMidGameBtn");
const dlsResultsEl = document.getElementById("dlsResults");
const dlsStatusEl = document.getElementById("dlsStatus");
const dlsMoveEl = document.getElementById("dlsMove");
const dlsValueEl = document.getElementById("dlsValue");
const dlsNodesEl = document.getElementById("dlsNodes");
const dlsLevelsEl = document.getElementById("dlsLevels");
const dlsMaxDepthEl = document.getElementById("dlsMaxDepth");
const dlsTimeEl = document.getElementById("dlsTime");

const showHintsBtn = document.getElementById("showHints");
const resetBtn = document.getElementById("reset");
const passTurnBtn = document.getElementById("passTurnBtn");
const resetWinsBtn = document.getElementById("resetWins");

const tabPlayBtn = document.getElementById("tabPlayBtn");
const tabToolsBtn = document.getElementById("tabToolsBtn");
const tabPlayPanel = document.getElementById("tabPlayPanel");
const tabToolsPanel = document.getElementById("tabToolsPanel");

const presetSelectEl = document.getElementById("presetSelect");
const loadPresetBtn = document.getElementById("loadPresetBtn");
const jsonFileInput = document.getElementById("jsonFileInput");
const uploadJsonBtn = document.getElementById("uploadJsonBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const loaderStatusEl = document.getElementById("loaderStatus");

const compareDepthSelectEl = document.getElementById("compareDepthSelect");
const compareBtn = document.getElementById("compareBtn");
const continueFromPosBtn = document.getElementById("continueFromPosBtn");
const compareResultsEl = document.getElementById("compareResults");
const cmpHumanTitleEl = document.getElementById("cmpHumanTitle");
const cmpHumanMoveEl = document.getElementById("cmpHumanMove");
const cmpHumanFlipsEl = document.getElementById("cmpHumanFlips");
const cmpHumanValueEl = document.getElementById("cmpHumanValue");
const cmpHumanNoteEl = document.getElementById("cmpHumanNote");
const cmpAiTitleEl = document.getElementById("cmpAiTitle");
const cmpAiMoveEl = document.getElementById("cmpAiMove");
const cmpAiFlipsEl = document.getElementById("cmpAiFlips");
const cmpAiValueEl = document.getElementById("cmpAiValue");
const cmpAiNoteEl = document.getElementById("cmpAiNote");
const cmpAdvantageBadgeEl = document.getElementById("cmpAdvantageBadge");
const cmpMmMoveEl = document.getElementById("cmpMmMove");
const cmpMmValueEl = document.getElementById("cmpMmValue");
const cmpMmNodesEl = document.getElementById("cmpMmNodes");
const cmpMmTimeEl = document.getElementById("cmpMmTime");
const cmpMmPruningsEl = document.getElementById("cmpMmPrunings");
const cmpAbMoveEl = document.getElementById("cmpAbMove");
const cmpAbValueEl = document.getElementById("cmpAbValue");
const cmpAbNodesEl = document.getElementById("cmpAbNodes");
const cmpAbTimeEl = document.getElementById("cmpAbTime");
const cmpAbPruningsEl = document.getElementById("cmpAbPrunings");
const cmpReductionEl = document.getElementById("cmpReduction");
const compareStatusEl = document.getElementById("compareStatus");

const helpBtn = document.getElementById("helpBtn");
const rulesModal = document.getElementById("rulesModal");
const closeRulesBtn = document.getElementById("closeRulesBtn");
const okRulesBtn = document.getElementById("okRulesBtn");


// ======================================
// 2. PERSISTENCIA DE MARCADOR
// ======================================

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { X: 0, O: 0, draws: 0 };
    const parsed = JSON.parse(raw);
    return {
      X: Number.isInteger(parsed.X) && parsed.X >= 0 ? parsed.X : 0,
      O: Number.isInteger(parsed.O) && parsed.O >= 0 ? parsed.O : 0,
      draws: Number.isInteger(parsed.draws) && parsed.draws >= 0 ? parsed.draws : 0
    };
  } catch {
    return { X: 0, O: 0, draws: 0 };
  }
}

function saveStats() {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignorar errores si el almacenamiento está restringido.
  }
}

function renderStats() {
  winsXEl.textContent = stats.X;
  winsOEl.textContent = stats.O;
  drawsCountEl.textContent = stats.draws;
  gamesCountEl.textContent = stats.X + stats.O + stats.draws;
  winsLabelXEl.textContent = humanSide === "X" ? "Perrito X (Tú)" : "Perrito X (IA)";
  winsLabelOEl.textContent = humanSide === "O" ? "Gatito O (Tú)" : "Gatito O (IA)";
}


// ======================================
// 3. REGLAS BASE DEL TABLERO
// ======================================

function initialBoard() {
  const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  b[1][1] = "O";
  b[1][2] = "X";
  b[2][1] = "X";
  b[2][2] = "O";
  return b;
}

function cloneBoard(stateBoard) {
  return stateBoard.map(row => row.slice());
}

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function getFlips(stateBoard, player, row, col) {
  if (!inside(row, col) || stateBoard[row][col] !== EMPTY) {
    return [];
  }

  const opponent = player === "X" ? "O" : "X";
  const allFlips = [];

  for (const [dr, dc] of DIRECTIONS) {
    let r = row + dr;
    let c = col + dc;
    const line = [];

    while (inside(r, c) && stateBoard[r][c] === opponent) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }

    if (line.length > 0 && inside(r, c) && stateBoard[r][c] === player) {
      allFlips.push(...line);
    }
  }

  return allFlips;
}

function getLegalMoves(stateBoard, player) {
  const moves = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const flips = getFlips(stateBoard, player, r, c);
      if (flips.length > 0) {
        moves.push({ row: r, col: c, flips });
      }
    }
  }
  return moves;
}

function applyMove(stateBoard, player, move) {
  const next = cloneBoard(stateBoard);
  next[move.row][move.col] = player;
  for (const [r, c] of move.flips) {
    next[r][c] = player;
  }
  return next;
}

function countDiscs(stateBoard) {
  let X = 0;
  let O = 0;
  for (const row of stateBoard) {
    for (const cell of row) {
      if (cell === "X") X++;
      if (cell === "O") O++;
    }
  }
  return { X, O };
}

function isGameOver(stateBoard) {
  return (
    getLegalMoves(stateBoard, "X").length === 0 &&
    getLegalMoves(stateBoard, "O").length === 0
  );
}


// ======================================
// 4. AGENTE ALEATORIO Y ADAPTADOR IA
// ======================================

function nowMs() {
  return (typeof performance !== "undefined" && typeof performance.now === "function")
    ? performance.now()
    : Date.now();
}

function createStateSnapshot() {
  return {
    board: cloneBoard(board),
    turn: currentPlayer,
    passCount
  };
}

function getDepthOption(selectEl) {
  const raw = selectEl ? selectEl.value : "3";
  return {
    depth: raw === "full" ? 24 : Number(raw),
    fullSearch: raw === "full"
  };
}

if (!agentRegistry.random) {
  agentRegistry.random = function randomAgent(state) {
    const t0 = nowMs();
    const legal = getLegalMoves(state.board, state.turn);
    if (legal.length === 0) {
      return {
        action: { type: "PASS" },
        value: null,
        nodes: 1,
        prunings: 0,
        timeMs: nowMs() - t0
      };
    }
    const chosen = legal[Math.floor(Math.random() * legal.length)];
    return {
      action: { type: "MOVE", row: chosen.row, col: chosen.col, flips: chosen.flips },
      value: null,
      nodes: 1,
      prunings: 0,
      timeMs: nowMs() - t0
    };
  };
}

function normalizeAction(raw, state) {
  if (!raw) return null;
  const candidate = raw.action || raw.move || raw;

  if (candidate.type === "PASS" || candidate.pass === true) {
    return { type: "PASS" };
  }

  if (
    typeof candidate.row === "number" &&
    typeof candidate.col === "number"
  ) {
    const flips = Array.isArray(candidate.flips) && candidate.flips.length > 0
      ? candidate.flips
      : getFlips(state.board, state.turn, candidate.row, candidate.col);

    if (flips.length === 0) {
      return null;
    }

    return {
      type: "MOVE",
      row: candidate.row,
      col: candidate.col,
      flips
    };
  }

  return null;
}

function invokeAgent(agentId, state, depthCfg) {
  const fn = agentRegistry[agentId];
  if (typeof fn !== "function") {
    return { missing: true, agentId };
  }

  const t0 = nowMs();
  const raw = fn(state, {
    depth: depthCfg.depth,
    fullSearch: depthCfg.fullSearch,
    rules: { SIZE, getLegalMoves, getFlips, applyMove, countDiscs, isGameOver }
  });
  const elapsed = nowMs() - t0;

  const action = normalizeAction(raw, state);
  if (!action) {
    return { invalid: true, agentId };
  }

  return {
    missing: false,
    invalid: false,
    agentId,
    action,
    value: raw.value !== undefined ? raw.value : null,
    nodes: Number.isFinite(raw.nodes) ? raw.nodes : 1,
    prunings: Number.isFinite(raw.prunings) ? raw.prunings : 0,
    nodesByLevel: Array.isArray(raw.nodesByLevel) ? raw.nodesByLevel.slice() : null,
    maxDepth: Number.isFinite(raw.maxDepth) ? raw.maxDepth : null,
    timeMs: Number.isFinite(raw.timeMs) ? raw.timeMs : elapsed
  };
}

function formatMove(action) {
  if (!action) return "—";
  if (action.type === "PASS") return "Pase";
  const alg = `${String.fromCharCode(97 + action.col)}${SIZE - action.row}`;
  return `${alg} (${action.row + 1},${action.col + 1})`;
}

function formatValue(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return Number.isInteger(val) ? String(val) : Number(val).toFixed(2);
}

function renderTelemetry() {
  const selectedAgent = agentSelectEl.value;
  metricAgentBadgeEl.textContent = lastDecision
    ? AGENT_LABELS[lastDecision.agentId] || lastDecision.agentId
    : AGENT_LABELS[selectedAgent] || selectedAgent;

  if (!lastDecision) {
    metricMoveEl.textContent = "—";
    metricValueEl.textContent = "—";
    metricNodesEl.textContent = "—";
    metricTimeEl.textContent = "—";
    metricPruningsEl.textContent = "—";
    return;
  }

  metricMoveEl.textContent = formatMove(lastDecision.action);
  metricValueEl.textContent = formatValue(lastDecision.value);
  metricNodesEl.textContent = String(lastDecision.nodes);
  metricTimeEl.textContent = `${lastDecision.timeMs.toFixed(2)} ms`;
  metricPruningsEl.textContent = String(lastDecision.prunings);
}


// ======================================
// 5. FIN DE PARTIDA Y RENDERIZADO
// ======================================

function getAISide() {
  return humanSide === "X" ? "O" : "X";
}

function setStatus(text, toneClass = "") {
  statusEl.textContent = text;
  statusEl.className = toneClass ? `status ${toneClass}` : "status";
}

function finishIfNeeded() {
  if (!isGameOver(board)) {
    return false;
  }

  gameOver = true;
  const { X, O } = countDiscs(board);

  if (X > O) {
    setStatus(`¡Partida terminada! Gana X por ${X} a ${O}.`, humanSide === "X" ? "status-win" : "status-loss");
    if (!roundScored) stats.X++;
  } else if (O > X) {
    setStatus(`Partida terminada. Gana O por ${O} a ${X}.`, humanSide === "O" ? "status-win" : "status-loss");
    if (!roundScored) stats.O++;
  } else {
    setStatus(`Partida terminada: empate ${X} a ${O}.`);
    if (!roundScored) stats.draws++;
  }

  if (!roundScored) {
    roundScored = true;
    saveStats();
    renderStats();
  }

  return true;
}

function renderDigitSprites(container, value) {
  if (!container) return;
  container.innerHTML = "";
  const str = String(Math.max(0, Number(value) || 0));
  container.setAttribute("aria-label", str);
  for (const ch of str) {
    const img = document.createElement("img");
    img.className = "digit-sprite";
    img.src = `assets/digits/${ch}.png`;
    img.alt = ch;
    img.draggable = false;
    container.appendChild(img);
  }
}

function updatePlayerBars(counts) {
  const aiSide = getAISide();
  const agentName = AGENT_LABELS[agentSelectEl.value] || "IA";

  topDiscImgEl.src = DISC_ASSETS[aiSide];
  topNameEl.textContent = SIDE_TITLES[aiSide];
  topTagEl.textContent = `IA · ${agentName}`;
  scoreTopEl.textContent = counts[aiSide];

  bottomDiscImgEl.src = DISC_ASSETS[humanSide];
  bottomNameEl.textContent = SIDE_TITLES[humanSide];
  bottomTagEl.textContent = "Tú";
  scoreBottomEl.textContent = counts[humanSide];

  renderDigitSprites(marcadorDigitsXEl, counts.X);
  renderDigitSprites(marcadorDigitsOEl, counts.O);

  pillTopEl.classList.remove("active", "winner");
  pillBottomEl.classList.remove("active", "winner");
  marcadorScreenXEl.classList.remove("active", "winner");
  marcadorScreenOEl.classList.remove("active", "winner");

  if (gameOver) {
    if (counts[aiSide] > counts[humanSide]) {
      pillTopEl.classList.add("winner");
      topTurnBadgeEl.textContent = "Ganador";
      bottomTurnBadgeEl.textContent = "Fin";
    } else if (counts[humanSide] > counts[aiSide]) {
      pillBottomEl.classList.add("winner");
      bottomTurnBadgeEl.textContent = "¡Ganaste!";
      topTurnBadgeEl.textContent = "Fin";
    } else {
      topTurnBadgeEl.textContent = "Empate";
      bottomTurnBadgeEl.textContent = "Empate";
    }
    if (counts.X > counts.O) marcadorScreenXEl.classList.add("winner");
    if (counts.O > counts.X) marcadorScreenOEl.classList.add("winner");
    return;
  }

  if (currentPlayer === aiSide) {
    pillTopEl.classList.add("active");
    topTurnBadgeEl.textContent = busy ? "Pensando..." : "Su turno";
    bottomTurnBadgeEl.textContent = "Esperando";
  } else {
    pillBottomEl.classList.add("active");
    bottomTurnBadgeEl.textContent = "¡Tu turno!";
    topTurnBadgeEl.textContent = "Esperando";
  }

  if (currentPlayer === "X") {
    marcadorScreenXEl.classList.add("active");
  } else {
    marcadorScreenOEl.classList.add("active");
  }
}

function render() {
  boardEl.innerHTML = "";

  const legal = (currentPlayer === humanSide && !gameOver && !busy)
    ? getLegalMoves(board, humanSide)
    : [];

  const legalSet = new Set(legal.map(m => `${m.row},${m.col}`));

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement("button");
      const isLastMove = lastMove && lastMove.row === r && lastMove.col === c;
      const coordName = `${String.fromCharCode(97 + c)}${SIZE - r}`;
      const value = board[r][c];
      const isLegal = legalSet.has(`${r},${c}`);

      cell.className = `cell${isLastMove ? " last-move" : ""}`;
      cell.type = "button";
      cell.setAttribute("role", "gridcell");

      if (c === 0) {
        const rankEl = document.createElement("span");
        rankEl.className = "coord coord-rank";
        rankEl.setAttribute("aria-hidden", "true");
        rankEl.textContent = SIZE - r;
        cell.appendChild(rankEl);
      }

      if (r === SIZE - 1) {
        const fileEl = document.createElement("span");
        fileEl.className = "coord coord-file";
        fileEl.setAttribute("aria-hidden", "true");
        fileEl.textContent = String.fromCharCode(97 + c);
        cell.appendChild(fileEl);
      }

      if (value) {
        const discImg = document.createElement("img");
        discImg.className = "disc-img";
        discImg.src = DISC_ASSETS[value];
        discImg.alt = `Ficha ${SIDE_TITLES[value]}`;
        discImg.draggable = false;
        cell.appendChild(discImg);
        cell.setAttribute("aria-label", `Casilla ${coordName}, ${SIDE_TITLES[value]}`);
      } else if (showHints && isLegal) {
        const hint = document.createElement("span");
        hint.className = "hint";
        cell.appendChild(hint);
        cell.setAttribute("aria-label", `Casilla ${coordName}, jugada válida`);
      } else {
        cell.setAttribute("aria-label", `Casilla ${coordName}, vacía`);
      }

      cell.disabled = gameOver || busy || currentPlayer !== humanSide || !isLegal;
      cell.addEventListener("click", () => playHuman(r, c));

      boardEl.appendChild(cell);
    }
  }

  const counts = countDiscs(board);
  updatePlayerBars(counts);
  renderStats();
  renderTelemetry();

  const needsManualPass = (
    !gameOver &&
    !busy &&
    currentPlayer === humanSide &&
    legal.length === 0
  );
  passTurnBtn.hidden = !needsManualPass;

  showHintsBtn.textContent = showHints
    ? "Ocultar jugadas válidas"
    : "Mostrar jugadas válidas";
}


// ======================================
// 6. FLUJO DE TURNOS (HUMANO E IA)
// ======================================

function clearAITimer() {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function scheduleAI(fn) {
  clearAITimer();
  aiTimer = setTimeout(() => {
    aiTimer = null;
    fn();
  }, AI_DELAY_MS);
}

function playHuman(row, col) {
  if (gameOver || busy || currentPlayer !== humanSide) {
    return;
  }

  const move = getLegalMoves(board, humanSide).find(
    m => m.row === row && m.col === col
  );
  if (!move) return;

  board = applyMove(board, humanSide, move);
  lastMove = { row, col };
  passCount = 0;
  currentPlayer = getAISide();

  if (finishIfNeeded()) {
    render();
    return;
  }

  const aiMoves = getLegalMoves(board, currentPlayer);
  if (aiMoves.length === 0) {
    passCount++;
    currentPlayer = humanSide;
    setStatus(`La IA (${getAISide()}) no tiene jugadas legales y pasa. ¡Tu turno!`);
    render();
    return;
  }

  busy = true;
  setStatus(`La IA (${getAISide()}) está pensando...`);
  render();
  scheduleAI(executeAITurn);
}

function handleHumanPass() {
  if (gameOver || busy || currentPlayer !== humanSide) return;
  if (getLegalMoves(board, humanSide).length > 0) return;

  passCount++;
  currentPlayer = getAISide();

  if (finishIfNeeded()) {
    render();
    return;
  }

  busy = true;
  setStatus(`Pasaste el turno. Turno de IA (${currentPlayer})...`);
  render();
  scheduleAI(executeAITurn);
}

function executeAITurn() {
  if (gameOver) return;

  const aiSide = getAISide();
  const agentId = agentSelectEl.value;
  const depthCfg = getDepthOption(depthSelectEl);
  const moves = getLegalMoves(board, aiSide);

  if (moves.length === 0) {
    passCount++;
    lastDecision = {
      agentId,
      action: { type: "PASS" },
      value: null,
      nodes: 1,
      prunings: 0,
      timeMs: 0
    };
    busy = false;
    currentPlayer = humanSide;

    if (finishIfNeeded()) {
      render();
      return;
    }

    setStatus(`La IA (${aiSide}) pasa por falta de jugadas. Es tu turno.`);
    render();
    return;
  }

  const result = invokeAgent(agentId, createStateSnapshot(), depthCfg);

  if (result.missing) {
    busy = false;
    setStatus(
      `El agente ${AGENT_LABELS[agentId] || agentId} aún no está conectado (Persona 2). Usa Aleatorio o registra window.ReversiAgents.${agentId}.`,
      "status-warn"
    );
    render();
    return;
  }

  if (result.invalid) {
    busy = false;
    setStatus(`El agente ${AGENT_LABELS[agentId] || agentId} devolvió una jugada inválida.`, "status-warn");
    render();
    return;
  }

  lastDecision = result;

  if (result.action.type === "PASS") {
    passCount++;
  } else {
    board = applyMove(board, aiSide, result.action);
    lastMove = { row: result.action.row, col: result.action.col };
    passCount = 0;
  }

  if (finishIfNeeded()) {
    busy = false;
    render();
    return;
  }

  const humanMoves = getLegalMoves(board, humanSide);
  if (humanMoves.length === 0) {
    passCount++;
    currentPlayer = aiSide;
    busy = true;
    setStatus("No tienes jugadas legales. Pasas automáticamente.");
    render();
    scheduleAI(executeAITurn);
    return;
  }

  busy = false;
  currentPlayer = humanSide;
  setStatus(`Tu turno (${humanSide}). Selecciona una casilla resaltada.`);
  render();
}


// ======================================
// 7. CARGA DE POSICIONES Y COMPARACIÓN
// ======================================

function setLoaderStatus(text, kind = "") {
  loaderStatusEl.textContent = text;
  loaderStatusEl.className = kind ? `tool-status ${kind}` : "tool-status";
}

function normalizeCell(cell) {
  if (cell === "X" || cell === "O") return cell;
  if (cell === null || cell === "" || cell === ".") return EMPTY;
  throw new Error(`Valor de celda inválido: ${String(cell)}`);
}

function parsePositionPayload(rawObj) {
  if (!rawObj || typeof rawObj !== "object") {
    throw new Error("El JSON debe ser un objeto con 'board' y 'turn'.");
  }
  if (!Array.isArray(rawObj.board) || rawObj.board.length !== SIZE) {
    throw new Error("El campo 'board' debe ser una matriz de 4 filas.");
  }

  const parsedBoard = rawObj.board.map((row, idx) => {
    if (!Array.isArray(row) || row.length !== SIZE) {
      throw new Error(`La fila ${idx + 1} debe tener exactamente 4 columnas.`);
    }
    return row.map(normalizeCell);
  });

  const turnRaw = typeof rawObj.turn === "string" ? rawObj.turn.trim().toUpperCase() : "";
  if (turnRaw !== "X" && turnRaw !== "O") {
    throw new Error("El campo 'turn' debe ser \"X\" o \"O\".");
  }

  const parsedPass = Number.isInteger(rawObj.passCount) && rawObj.passCount >= 0
    ? rawObj.passCount
    : 0;

  return {
    name: typeof rawObj.name === "string" && rawObj.name.trim() ? rawObj.name.trim() : "Posición JSON",
    board: parsedBoard,
    turn: turnRaw,
    passCount: parsedPass
  };
}

function loadPosition(pos) {
  clearAITimer();
  board = cloneBoard(pos.board);
  currentPlayer = pos.turn;
  passCount = pos.passCount || 0;
  gameOver = false;
  busy = false;
  lastMove = null;
  lastDecision = null;

  // Evitar sumar victorias al inspeccionar una posición ya terminada.
  roundScored = isGameOver(board);

  compareResultsEl.hidden = true;
  compareStatusEl.textContent = "";
  compareStatusEl.className = "tool-status";

  if (finishIfNeeded()) {
    setLoaderStatus(`Posición cargada: ${pos.name} (estado terminal).`, "is-ok");
    render();
    return;
  }

  const legalCount = getLegalMoves(board, currentPlayer).length;
  if (legalCount === 0) {
    setStatus(`Posición cargada (${pos.name}): ${currentPlayer} no tiene jugadas (pase obligatorio).`, "status-warn");
  } else if (currentPlayer !== humanSide) {
    setStatus(`Posición cargada (${pos.name}). Turno de IA (${currentPlayer}). Pulsa "Jugar desde esta posición" o compara agentes.`);
  } else {
    setStatus(`Posición cargada (${pos.name}). Tu turno (${currentPlayer}).`);
  }

  setLoaderStatus(`Cargada: ${pos.name} (turno ${currentPlayer}).`, "is-ok");
  render();
}

function continueFromLoadedPosition() {
  if (gameOver) return;
  switchTab("play");

  if (currentPlayer !== humanSide) {
    busy = true;
    setStatus(`La IA (${currentPlayer}) está pensando...`);
    render();
    scheduleAI(executeAITurn);
    return;
  }

  if (getLegalMoves(board, humanSide).length === 0) {
    handleHumanPass();
    return;
  }

  setStatus(`Tu turno (${humanSide}). Selecciona una casilla resaltada.`);
  render();
}

function exportCurrentPosition() {
  const payload = {
    name: "Posición Reversi 4x4",
    turn: currentPlayer,
    passCount,
    board: cloneBoard(board)
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "reversi-position.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  setLoaderStatus("Posición actual exportada como reversi-position.json.", "is-ok");
}

function runMidGameBFS() {
  presetSelectEl.value = "midGame";
  loadPosition(PRESET_POSITIONS.midGame);
  const state = createStateSnapshot();
  const result = invokeAgent("bfs", state, { depth: 2, fullSearch: false });

  if (result.missing || result.invalid) {
    bfsResultsEl.hidden = true;
    bfsStatusEl.textContent = result.missing
      ? "El agente BFS no está disponible."
      : "BFS devolvió una jugada inválida para esta posición.";
    bfsStatusEl.className = "tool-status is-error";
    return;
  }

  bfsMoveEl.textContent = formatMove(result.action);
  bfsValueEl.textContent = formatValue(result.value);
  bfsNodesEl.textContent = String(result.nodes);
  bfsLevelsEl.textContent = result.nodesByLevel
    ? result.nodesByLevel.map((count, level) => `Nivel ${level}: ${count}`).join(" · ")
    : "No disponibles";
  bfsMaxDepthEl.textContent = result.maxDepth === null ? "No disponible" : String(result.maxDepth);
  bfsTimeEl.textContent = `${result.timeMs.toFixed(2)} ms`;
  bfsResultsEl.hidden = false;
  bfsStatusEl.textContent = "Análisis BFS completado para la posición intermedia (profundidad 2).";
  bfsStatusEl.className = "tool-status is-ok";
}

function runMidGameDLS() {
  presetSelectEl.value = "midGame";
  loadPosition(PRESET_POSITIONS.midGame);
  const state = createStateSnapshot();
  const result = invokeAgent("dls", state, { depth: 2, fullSearch: false });

  if (result.missing || result.invalid) {
    dlsResultsEl.hidden = true;
    dlsStatusEl.textContent = result.missing
      ? "El agente DLS no está disponible."
      : "DLS devolvió una jugada inválida para esta posición.";
    dlsStatusEl.className = "tool-status is-error";
    return;
  }

  dlsMoveEl.textContent = formatMove(result.action);
  dlsValueEl.textContent = formatValue(result.value);
  dlsNodesEl.textContent = String(result.nodes);
  dlsLevelsEl.textContent = result.nodesByLevel
    ? result.nodesByLevel.map((count, level) => `Nivel ${level}: ${count}`).join(" · ")
    : "No disponibles";
  dlsMaxDepthEl.textContent = result.maxDepth === null ? "No disponible" : String(result.maxDepth);
  dlsTimeEl.textContent = `${result.timeMs.toFixed(2)} ms`;
  dlsResultsEl.hidden = false;
  dlsStatusEl.textContent = "Análisis DLS completado para la posición intermedia (profundidad 2).";
  dlsStatusEl.className = "tool-status is-ok";
}

function fillCompareColumn(prefix, res) {
  const moveEl = prefix === "Mm" ? cmpMmMoveEl : cmpAbMoveEl;
  const valEl = prefix === "Mm" ? cmpMmValueEl : cmpAbValueEl;
  const nodesEl = prefix === "Mm" ? cmpMmNodesEl : cmpAbNodesEl;
  const timeEl = prefix === "Mm" ? cmpMmTimeEl : cmpAbTimeEl;
  const prunEl = prefix === "Mm" ? cmpMmPruningsEl : cmpAbPruningsEl;

  if (!res || res.missing || res.invalid) {
    moveEl.textContent = "No disponible";
    valEl.textContent = "—";
    nodesEl.textContent = "—";
    timeEl.textContent = "—";
    prunEl.textContent = "—";
    return;
  }

  moveEl.textContent = formatMove(res.action);
  valEl.textContent = formatValue(res.value);
  nodesEl.textContent = String(res.nodes);
  timeEl.textContent = `${res.timeMs.toFixed(2)} ms`;
  prunEl.textContent = String(res.prunings);
}

function applyActionToState(state, action) {
  const nextTurn = state.turn === "X" ? "O" : "X";
  if (!action || action.type === "PASS") {
    return {
      board: cloneBoard(state.board),
      turn: nextTurn,
      passCount: (state.passCount || 0) + 1
    };
  }
  return {
    board: applyMove(state.board, state.turn, action),
    turn: nextTurn,
    passCount: 0
  };
}

function describeFlips(action) {
  if (!action) return "—";
  if (action.type === "PASS") return "0 fichas (pase)";
  const n = Array.isArray(action.flips) ? action.flips.length : 0;
  return `+${n} ${n === 1 ? "ficha" : "fichas"}`;
}

function updateAdvantageBadge(value) {
  cmpAdvantageBadgeEl.className = "advantage-badge";
  if (value === null || value === undefined || Number.isNaN(value)) {
    cmpAdvantageBadgeEl.textContent = "Conecta Minimax o Alfa-Beta para evaluar ventaja.";
    return;
  }
  if (value === 0) {
    cmpAdvantageBadgeEl.textContent = "Posición equilibrada / empate proyectado (0).";
    return;
  }

  const favoredSide = value > 0 ? "X" : "O";
  const favoredName = SIDE_TITLES[favoredSide];
  const isHumanFavored = favoredSide === humanSide;
  cmpAdvantageBadgeEl.classList.add(isHumanFavored ? "is-human" : "is-ai");

  const absVal = Math.abs(value);
  if (absVal >= 100000) {
    const diff = absVal - 100000;
    cmpAdvantageBadgeEl.textContent =
      `Ventaja para ${favoredName} (${isHumanFavored ? "Tú" : "IA"}): victoria forzada por ${diff} ${diff === 1 ? "ficha" : "fichas"}`;
  } else {
    cmpAdvantageBadgeEl.textContent =
      `Ventaja posicional para ${favoredName} (${isHumanFavored ? "Tú" : "IA"} · valor ${formatValue(value)})`;
  }
}

function setDuelCol(els, title, moveText, flipsText, valueText, noteText) {
  els.title.textContent = title;
  els.move.textContent = moveText;
  els.flips.textContent = flipsText;
  els.value.textContent = valueText;
  els.note.textContent = noteText;
}

function renderDuelComparison(snapshot, depthCfg) {
  const aiSide = getAISide();
  const evalAgentId = typeof agentRegistry.alphabeta === "function"
    ? "alphabeta"
    : (typeof agentRegistry.minimax === "function" ? "minimax" : "random");

  const humanEls = {
    title: cmpHumanTitleEl,
    move: cmpHumanMoveEl,
    flips: cmpHumanFlipsEl,
    value: cmpHumanValueEl,
    note: cmpHumanNoteEl
  };
  const aiEls = {
    title: cmpAiTitleEl,
    move: cmpAiMoveEl,
    flips: cmpAiFlipsEl,
    value: cmpAiValueEl,
    note: cmpAiNoteEl
  };

  const isHumanTurn = snapshot.turn === humanSide;
  const activeSide = isHumanTurn ? humanSide : aiSide;
  const otherSide = isHumanTurn ? aiSide : humanSide;
  const activeEls = isHumanTurn ? humanEls : aiEls;
  const otherEls = isHumanTurn ? aiEls : humanEls;

  const activeBest = invokeAgent(evalAgentId, snapshot, depthCfg);
  const afterActive = applyActionToState(snapshot, activeBest.action);
  const directOther = invokeAgent(evalAgentId, {
    board: cloneBoard(snapshot.board),
    turn: otherSide,
    passCount: 0
  }, depthCfg);

  setDuelCol(
    activeEls,
    `${isHumanTurn ? "Tu mejor jugada" : "Mejor jugada IA"} (${SIDE_TITLES[activeSide]})`,
    formatMove(activeBest.action),
    describeFlips(activeBest.action),
    formatValue(activeBest.value),
    isHumanTurn ? "Mejor opción disponible en tu turno" : "Mejor opción de la IA en su turno"
  );

  const otherTitle = `${isHumanTurn ? "Mejor jugada IA" : "Tu mejor jugada"} (${SIDE_TITLES[otherSide]})`;
  if (isGameOver(afterActive.board)) {
    setDuelCol(
      otherEls,
      otherTitle,
      "Fin de partida",
      "—",
      formatValue(activeBest.value),
      `Termina la partida · Si jugara ya: ${formatMove(directOther.action)}`
    );
  } else {
    const reply = invokeAgent(evalAgentId, afterActive, depthCfg);
    setDuelCol(
      otherEls,
      otherTitle,
      formatMove(reply.action),
      describeFlips(reply.action),
      formatValue(reply.value),
      `Tras ${formatMove(activeBest.action)} · Si jugara ya: ${formatMove(directOther.action)}`
    );
  }

  updateAdvantageBadge(activeBest.value);
}

function runAgentComparison() {
  compareStatusEl.className = "tool-status";

  if (isGameOver(board)) {
    compareResultsEl.hidden = true;
    compareStatusEl.textContent = "La posición actual ya es terminal. Carga una posición con jugadas para comparar.";
    compareStatusEl.className = "tool-status is-error";
    return;
  }

  const depthCfg = getDepthOption(compareDepthSelectEl);
  const snapshot = createStateSnapshot();
  const mmRes = invokeAgent("minimax", snapshot, depthCfg);
  const abRes = invokeAgent("alphabeta", snapshot, depthCfg);

  compareResultsEl.hidden = false;
  renderDuelComparison(snapshot, depthCfg);
  fillCompareColumn("Mm", mmRes);
  fillCompareColumn("Ab", abRes);

  const missing = [];
  if (mmRes.missing) missing.push("minimax");
  if (abRes.missing) missing.push("alphabeta");

  if (missing.length > 0) {
    cmpReductionEl.textContent = "Reducción de nodos: pendiente de integración (Persona 2)";
    compareStatusEl.textContent = `Falta conectar: ${missing.join(", ")} en window.ReversiAgents.`;
    compareStatusEl.className = "tool-status is-error";
    return;
  }

  if (mmRes.invalid || abRes.invalid) {
    cmpReductionEl.textContent = "Reducción de nodos: error en jugada devuelta";
    compareStatusEl.textContent = "Uno de los agentes devolvió una acción inválida.";
    compareStatusEl.className = "tool-status is-error";
    return;
  }

  const reduction = mmRes.nodes > 0
    ? ((1 - abRes.nodes / mmRes.nodes) * 100).toFixed(1)
    : "0.0";

  cmpReductionEl.textContent =
    `Misma jugada óptima (${formatMove(abRes.action)}) · Alfa-Beta ahorró ${reduction}% de nodos (${mmRes.nodes} → ${abRes.nodes})`;

  if (mmRes.value !== abRes.value) {
    compareStatusEl.textContent = "Aviso: Minimax y Alfa-Beta devolvieron valores distintos; revisa el orden/desempate.";
    compareStatusEl.className = "tool-status is-error";
  } else {
    compareStatusEl.textContent =
      `Comparación completada en turno ${SIDE_TITLES[currentPlayer]} (valor óptimo compartido: ${formatValue(mmRes.value)}).`;
    compareStatusEl.className = "tool-status is-ok";
  }
}


// ======================================
// 8. NAVEGACIÓN, REINICIO Y MODAL
// ======================================

function switchTab(tab) {
  const isPlay = tab === "play";
  tabPlayBtn.classList.toggle("active", isPlay);
  tabToolsBtn.classList.toggle("active", !isPlay);
  tabPlayBtn.setAttribute("aria-selected", String(isPlay));
  tabToolsBtn.setAttribute("aria-selected", String(!isPlay));
  tabPlayPanel.hidden = !isPlay;
  tabToolsPanel.hidden = isPlay;
}

function newGame() {
  clearAITimer();

  board = initialBoard();
  currentPlayer = "X";
  passCount = 0;
  gameOver = false;
  busy = false;
  lastMove = null;
  roundScored = false;
  lastDecision = null;

  if (humanSide === "X") {
    setStatus("Tu turno (X). Coloca una ficha en una casilla resaltada.");
    render();
  } else {
    busy = true;
    setStatus("La IA (X) inicia la partida...");
    render();
    scheduleAI(executeAITurn);
  }
}

function openRulesModal() {
  rulesModal.hidden = false;
  helpBtn.setAttribute("aria-expanded", "true");
  closeRulesBtn.focus();
}

function closeRulesModal() {
  rulesModal.hidden = true;
  helpBtn.setAttribute("aria-expanded", "false");
  helpBtn.focus();
}


// ======================================
// 9. EVENTOS DE INTERFAZ
// ======================================

resetBtn.addEventListener("click", newGame);

showHintsBtn.addEventListener("click", () => {
  showHints = !showHints;
  render();
});

passTurnBtn.addEventListener("click", handleHumanPass);

resetWinsBtn.addEventListener("click", () => {
  stats = { X: 0, O: 0, draws: 0 };
  saveStats();
  renderStats();
});

agentSelectEl.addEventListener("change", () => {
  render();
});

depthSelectEl.addEventListener("change", () => {
  compareDepthSelectEl.value = depthSelectEl.value;
});

compareDepthSelectEl.addEventListener("change", () => {
  depthSelectEl.value = compareDepthSelectEl.value;
});

humanSideSelectEl.addEventListener("change", () => {
  humanSide = humanSideSelectEl.value === "O" ? "O" : "X";
  newGame();
});

tabPlayBtn.addEventListener("click", () => switchTab("play"));
tabToolsBtn.addEventListener("click", () => switchTab("tools"));

loadPresetBtn.addEventListener("click", () => {
  const preset = PRESET_POSITIONS[presetSelectEl.value];
  if (preset) {
    loadPosition(preset);
  }
});

bfsMidGameBtn.addEventListener("click", runMidGameBFS);
dlsMidGameBtn.addEventListener("click", runMidGameDLS);

uploadJsonBtn.addEventListener("click", () => {
  jsonFileInput.value = "";
  jsonFileInput.click();
});

jsonFileInput.addEventListener("change", () => {
  const file = jsonFileInput.files && jsonFileInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const pos = parsePositionPayload(parsed);
      loadPosition(pos);
    } catch (err) {
      setLoaderStatus(`Error al cargar JSON: ${err.message}`, "is-error");
    }
  };
  reader.onerror = () => {
    setLoaderStatus("No se pudo leer el archivo seleccionado.", "is-error");
  };
  reader.readAsText(file, "utf-8");
});

exportJsonBtn.addEventListener("click", exportCurrentPosition);
compareBtn.addEventListener("click", runAgentComparison);
continueFromPosBtn.addEventListener("click", continueFromLoadedPosition);

helpBtn.addEventListener("click", openRulesModal);
closeRulesBtn.addEventListener("click", closeRulesModal);
okRulesBtn.addEventListener("click", closeRulesModal);

rulesModal.addEventListener("click", (event) => {
  if (event.target === rulesModal) {
    closeRulesModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !rulesModal.hidden) {
    closeRulesModal();
  }
});

if (typeof window !== "undefined") {
  window.ReversiApp = {
    getState: createStateSnapshot,
    loadPosition: (raw) => loadPosition(parsePositionPayload(raw)),
    getLegalMoves,
    getFlips,
    applyMove,
    countDiscs,
    isGameOver
  };
}


// ======================================
// 10. INICIAR JUEGO
// ======================================

newGame();
