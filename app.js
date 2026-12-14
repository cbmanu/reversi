// ======================================
// 1. CONSTANTES Y VARIABLES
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

let board;
let currentPlayer;
let gameOver;
let showHints = true;
let busy;
let lastMove;
let roundScored;
let aiTimer = null;
let stats = loadStats();

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const scoreXEl = document.getElementById("scoreX");
const scoreOEl = document.getElementById("scoreO");
const pillXEl = document.getElementById("pillX");
const pillOEl = document.getElementById("pillO");
const winsXEl = document.getElementById("winsX");
const winsOEl = document.getElementById("winsO");
const drawsCountEl = document.getElementById("drawsCount");
const gamesCountEl = document.getElementById("gamesCount");
const showHintsBtn = document.getElementById("showHints");
const resetBtn = document.getElementById("reset");
const resetWinsBtn = document.getElementById("resetWins");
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
}


// ======================================
// 3. CREAR TABLERO INICIAL
// ======================================

function initialBoard() {
  const b = Array.from(
    { length: SIZE },
    () => Array(SIZE).fill(EMPTY)
  );

  // Posición inicial según el enunciado.
  b[1][1] = "O";
  b[1][2] = "X";
  b[2][1] = "X";
  b[2][2] = "O";

  return b;
}


// ======================================
// 4. VERIFICAR LÍMITES DEL TABLERO
// ======================================

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}


// ======================================
// 5. OBTENER FICHAS QUE SE VOLTEARÁN
// ======================================

function getFlips(state, player, row, col) {
  if (!inside(row, col) || state[row][col] !== EMPTY) {
    return [];
  }

  const opponent = player === "X" ? "O" : "X";
  const allFlips = [];

  for (const [dr, dc] of DIRECTIONS) {
    let r = row + dr;
    let c = col + dc;
    const line = [];

    while (inside(r, c) && state[r][c] === opponent) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }

    if (line.length > 0 && inside(r, c) && state[r][c] === player) {
      allFlips.push(...line);
    }
  }

  return allFlips;
}


// ======================================
// 6. OBTENER JUGADAS LEGALES
// ======================================

function getLegalMoves(state, player) {
  const moves = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const flips = getFlips(state, player, r, c);
      if (flips.length > 0) {
        moves.push({ row: r, col: c, flips });
      }
    }
  }

  return moves;
}


// ======================================
// 7. APLICAR MOVIMIENTO
// ======================================

function applyMove(state, player, move) {
  const next = state.map(row => row.slice());
  next[move.row][move.col] = player;

  for (const [r, c] of move.flips) {
    next[r][c] = player;
  }

  return next;
}


// ======================================
// 8. CONTAR FICHAS
// ======================================

function countDiscs(state) {
  let X = 0;
  let O = 0;

  for (const row of state) {
    for (const cell of row) {
      if (cell === "X") X++;
      if (cell === "O") O++;
    }
  }

  return { X, O };
}


// ======================================
// 9. VERIFICAR FIN DE PARTIDA
// ======================================

function isGameOver(state) {
  return (
    getLegalMoves(state, "X").length === 0 &&
    getLegalMoves(state, "O").length === 0
  );
}

function finishIfNeeded() {
  if (!isGameOver(board)) {
    return false;
  }

  gameOver = true;
  const { X, O } = countDiscs(board);

  if (X > O) {
    statusEl.textContent = `¡Partida terminada! Gana X por ${X} a ${O}.`;
    statusEl.className = "status status-win";
    if (!roundScored) {
      stats.X++;
    }
  } else if (O > X) {
    statusEl.textContent = `Partida terminada. Gana O por ${O} a ${X}.`;
    statusEl.className = "status status-loss";
    if (!roundScored) {
      stats.O++;
    }
  } else {
    statusEl.textContent = `Partida terminada: empate ${X} a ${O}.`;
    statusEl.className = "status";
    if (!roundScored) {
      stats.draws++;
    }
  }

  if (!roundScored) {
    roundScored = true;
    saveStats();
    renderStats();
  }

  return true;
}


// ======================================
// 10. RENDERIZAR TABLERO Y MARCADORES
// ======================================

function updateTurnIndicators(X, O) {
  pillXEl.classList.remove("active", "winner");
  pillOEl.classList.remove("active", "winner");

  if (gameOver) {
    if (X > O) pillXEl.classList.add("winner");
    if (O > X) pillOEl.classList.add("winner");
    return;
  }

  if (currentPlayer === "X") {
    pillXEl.classList.add("active");
  } else {
    pillOEl.classList.add("active");
  }
}

function render() {
  boardEl.innerHTML = "";

  const legal = (currentPlayer === "X" && !gameOver && !busy)
    ? getLegalMoves(board, "X")
    : [];

  const legalSet = new Set(legal.map(m => `${m.row},${m.col}`));

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement("button");
      const squareTone = (r + c) % 2 === 0 ? "light" : "dark";
      const isLastMove = lastMove && lastMove.row === r && lastMove.col === c;
      const coordName = `${String.fromCharCode(97 + c)}${SIZE - r}`;
      const value = board[r][c];
      const isLegal = legalSet.has(`${r},${c}`);

      cell.className = `cell ${squareTone}${isLastMove ? " last-move" : ""}`;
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
        const disc = document.createElement("span");
        disc.className = `disc ${value}`;
        cell.appendChild(disc);
        cell.setAttribute("aria-label", `Casilla ${coordName}, ficha ${value}`);
      } else if (showHints && isLegal) {
        const hint = document.createElement("span");
        hint.className = "hint";
        cell.appendChild(hint);
        cell.setAttribute("aria-label", `Casilla ${coordName}, jugada válida`);
      } else {
        cell.setAttribute("aria-label", `Casilla ${coordName}, vacía`);
      }

      cell.disabled = gameOver || busy || currentPlayer !== "X" || !isLegal;
      cell.addEventListener("click", () => playHuman(r, c));

      boardEl.appendChild(cell);
    }
  }

  const { X, O } = countDiscs(board);
  scoreXEl.textContent = X;
  scoreOEl.textContent = O;
  updateTurnIndicators(X, O);
  renderStats();

  showHintsBtn.textContent = showHints
    ? "Ocultar jugadas válidas"
    : "Mostrar jugadas válidas";
}


// ======================================
// 11. CONTROL DE TURNOS (HUMANO E IA)
// ======================================

function scheduleAI(fn) {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
  }
  aiTimer = setTimeout(() => {
    aiTimer = null;
    fn();
  }, AI_DELAY_MS);
}

function playHuman(row, col) {
  if (gameOver || busy || currentPlayer !== "X") {
    return;
  }

  const move = getLegalMoves(board, "X").find(
    m => m.row === row && m.col === col
  );

  if (!move) return;

  board = applyMove(board, "X", move);
  lastMove = { row, col };
  currentPlayer = "O";

  if (finishIfNeeded()) {
    render();
    return;
  }

  const aiMoves = getLegalMoves(board, "O");

  if (aiMoves.length === 0) {
    currentPlayer = "X";
    statusEl.textContent = "La IA no tiene jugadas legales y pasa. ¡Tu turno!";
    render();
    return;
  }

  busy = true;
  statusEl.textContent = "La IA está pensando...";
  render();
  scheduleAI(executeAITurn);
}

function executeAITurn() {
  if (gameOver) return;

  const moves = getLegalMoves(board, "O");

  if (moves.length === 0) {
    busy = false;
    currentPlayer = "X";

    if (finishIfNeeded()) {
      render();
      return;
    }

    statusEl.textContent = "La IA pasa. Es tu turno.";
    render();
    return;
  }

  const randomIndex = Math.floor(Math.random() * moves.length);
  const chosenMove = moves[randomIndex];

  board = applyMove(board, "O", chosenMove);
  lastMove = { row: chosenMove.row, col: chosenMove.col };

  if (finishIfNeeded()) {
    busy = false;
    render();
    return;
  }

  const humanMoves = getLegalMoves(board, "X");

  if (humanMoves.length === 0) {
    currentPlayer = "O";
    busy = true;
    statusEl.textContent = "No tienes jugadas legales. Pasas automáticamente.";
    render();
    scheduleAI(executeAITurn);
    return;
  }

  busy = false;
  currentPlayer = "X";
  statusEl.textContent = "Tu turno. Selecciona una casilla resaltada.";
  render();
}


// ======================================
// 12. REINICIAR PARTIDA Y MODAL DE AYUDA
// ======================================

function newGame() {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }

  board = initialBoard();
  currentPlayer = "X";
  gameOver = false;
  busy = false;
  lastMove = null;
  roundScored = false;

  statusEl.className = "status";
  statusEl.textContent = "Tu turno. Coloca una X en una casilla resaltada.";
  render();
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
// 13. EVENTOS DE INTERFAZ
// ======================================

resetBtn.addEventListener("click", newGame);

showHintsBtn.addEventListener("click", () => {
  showHints = !showHints;
  render();
});

resetWinsBtn.addEventListener("click", () => {
  stats = { X: 0, O: 0, draws: 0 };
  saveStats();
  renderStats();
});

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


// ======================================
// 14. INICIAR JUEGO
// ======================================

newGame();
