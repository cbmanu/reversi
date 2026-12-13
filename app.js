// ======================================
// 1. CONSTANTES Y VARIABLES
// ======================================

const SIZE = 4;
const EMPTY = null;

const DIRECTIONS = [
  [-1,-1], [-1,0], [-1,1],
  [0,-1],           [0,1],
  [1,-1],  [1,0],   [1,1]
];

let board;
let currentPlayer;
let gameOver;
let showHints;
let busy;

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const scoreXEl = document.getElementById("scoreX");
const scoreOEl = document.getElementById("scoreO");


// ======================================
// 2. CREAR TABLERO INICIAL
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
// 3. VERIFICAR LÍMITES DEL TABLERO
// ======================================

function inside(row, col) {

  return (
    row >= 0 &&
    row < SIZE &&
    col >= 0 &&
    col < SIZE
  );

}


// ======================================
// 4. OBTENER FICHAS QUE SE VOLTEARÁN
// ======================================

function getFlips(state, player, row, col) {

  if (!inside(row, col) || state[row][col] !== EMPTY) {
    return [];
  }

  const opponent = player === "X" ? "O" : "X";

  const allFlips = [];

  // Revisamos las ocho direcciones.

  for (const [dr, dc] of DIRECTIONS) {

    let r = row + dr;
    let c = col + dc;

    const line = [];

    // Buscar fichas del adversario.

    while (
      inside(r, c) &&
      state[r][c] === opponent
    ) {

      line.push([r, c]);

      r += dr;
      c += dc;

    }

    // Si encontramos una ficha propia al final,
    // todas las fichas intermedias se capturan.

    if (
      line.length > 0 &&
      inside(r, c) &&
      state[r][c] === player
    ) {

      allFlips.push(...line);

    }

  }

  return allFlips;

}


// ======================================
// 5. OBTENER JUGADAS LEGALES
// ======================================

function getLegalMoves(state, player) {

  const moves = [];

  for (let r = 0; r < SIZE; r++) {

    for (let c = 0; c < SIZE; c++) {

      const flips = getFlips(
        state,
        player,
        r,
        c
      );

      if (flips.length > 0) {

        moves.push({
          row: r,
          col: c,
          flips: flips
        });

      }

    }

  }

  return moves;

}


// ======================================
// 6. APLICAR MOVIMIENTO
// ======================================

function applyMove(state, player, move) {

  // Crear una copia del tablero.
  // No modificamos el estado original.

  const next = state.map(row => row.slice());

  // Colocar ficha.

  next[move.row][move.col] = player;

  // Voltear fichas capturadas.

  for (const [r, c] of move.flips) {

    next[r][c] = player;

  }

  return next;

}


// ======================================
// 7. CONTAR FICHAS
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
// 8. VERIFICAR FIN DE PARTIDA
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

    statusEl.textContent =
      `¡Partida terminada! Gana X por ${X} a ${O}.`;

  } else if (O > X) {

    statusEl.textContent =
      `Partida terminada. Gana O por ${O} a ${X}.`;

  } else {

    statusEl.textContent =
      `Partida terminada: empate ${X} a ${O}.`;

  }

  return true;

}


// ======================================
// 9. RENDERIZAR TABLERO
// ======================================

function render() {

  boardEl.innerHTML = "";

  const legal = (
    currentPlayer === "X" &&
    !gameOver &&
    !busy
  )
    ? getLegalMoves(board, "X")
    : [];

  const legalSet = new Set(
    legal.map(m => `${m.row},${m.col}`)
  );

  for (let r = 0; r < SIZE; r++) {

    for (let c = 0; c < SIZE; c++) {

      const cell = document.createElement("button");

      cell.className = "cell";
      cell.type = "button";

      const value = board[r][c];

      if (value) {

        const disc = document.createElement("span");

        disc.className = `disc ${value}`;

        cell.appendChild(disc);

      } else if (
        showHints &&
        legalSet.has(`${r},${c}`)
      ) {

        const hint = document.createElement("span");

        hint.className = "hint";

        cell.appendChild(hint);

      }

      cell.disabled = (
        gameOver ||
        busy ||
        currentPlayer !== "X" ||
        !legalSet.has(`${r},${c}`)
      );

      cell.addEventListener("click", () => {
        playHuman(r, c);
      });

      boardEl.appendChild(cell);

    }

  }

  const { X, O } = countDiscs(board);

  scoreXEl.textContent = X;
  scoreOEl.textContent = O;

  document.getElementById("showHints").textContent =
    showHints
      ? "Ocultar jugadas válidas"
      : "Mostrar jugadas válidas";

}


// ======================================
// 10. TURNO DEL JUGADOR HUMANO
// ======================================

function playHuman(row, col) {

  if (gameOver || busy || currentPlayer !== "X") {
    return;
  }

  const move = getLegalMoves(board, "X").find(
    m => m.row === row && m.col === col
  );

  if (!move) return;

  board = applyMove(board, "X", move);

  currentPlayer = "O";

  if (finishIfNeeded()) {
    render();
    return;
  }

  const aiMoves = getLegalMoves(board, "O");

  // Si la IA no puede jugar, pasa el turno.

  if (aiMoves.length === 0) {

    currentPlayer = "X";

    if (finishIfNeeded()) {
      render();
      return;
    }

    statusEl.textContent =
      "La IA no tiene jugadas legales y pasa. ¡Tu turno!";

    render();

    return;

  }

  busy = true;

  statusEl.textContent = "La IA está pensando...";

  render();

  setTimeout(playAI, 450);

}


// ======================================
// 11. AGENTE DE IA ALEATORIO
// ======================================

function playAI() {

  if (gameOver) return;

  const moves = getLegalMoves(board, "O");

  if (moves.length === 0) {

    currentPlayer = "X";
    busy = false;

    if (finishIfNeeded()) {
      render();
      return;
    }

    statusEl.textContent =
      "La IA pasa. Es tu turno.";

    render();

    return;

  }

  // Seleccionar una jugada aleatoria.

  const randomIndex = Math.floor(
    Math.random() * moves.length
  );

  const chosenMove = moves[randomIndex];

  board = applyMove(
    board,
    "O",
    chosenMove
  );

  busy = false;

  currentPlayer = "X";

  if (finishIfNeeded()) {
    render();
    return;
  }

  // Comprobar si el jugador puede jugar.

  const humanMoves = getLegalMoves(board, "X");

  if (humanMoves.length === 0) {

    currentPlayer = "O";

    statusEl.textContent =
      "No tienes jugadas legales. Pasas automáticamente.";

    render();

    setTimeout(playAIAfterPass, 450);

    return;

  }

  statusEl.textContent =
    "Tu turno. Selecciona una casilla resaltada.";

  render();

}


// ======================================
// 12. TURNO DE IA DESPUÉS DE UN PASE
// ======================================

function playAIAfterPass() {

  if (gameOver) return;

  const moves = getLegalMoves(board, "O");

  if (moves.length === 0) {

    currentPlayer = "X";

    if (finishIfNeeded()) {
      render();
      return;
    }

    statusEl.textContent =
      "La IA tampoco puede jugar.";

    render();

    return;

  }

  busy = true;

  render();

  setTimeout(() => {

    const available = getLegalMoves(board, "O");

    const index = Math.floor(
      Math.random() * available.length
    );

    const chosen = available[index];

    board = applyMove(board, "O", chosen);

    busy = false;

    currentPlayer = "X";

    if (finishIfNeeded()) {
      render();
      return;
    }

    if (getLegalMoves(board, "X").length === 0) {

      currentPlayer = "O";

      render();

      setTimeout(playAIAfterPass, 450);

      return;

    }

    statusEl.textContent =
      "Tu turno. Selecciona una casilla resaltada.";

    render();

  }, 450);

}


// ======================================
// 13. REINICIAR PARTIDA
// ======================================

function newGame() {

  board = initialBoard();

  currentPlayer = "X";

  gameOver = false;

  showHints = true;

  busy = false;

  statusEl.textContent =
    "Tu turno. Coloca una X en una casilla resaltada.";

  render();

}


// ======================================
// 14. EVENTOS DE INTERFAZ
// ======================================

document.getElementById("reset").addEventListener(
  "click",
  newGame
);

document.getElementById("showHints").addEventListener(
  "click",
  () => {

    showHints = !showHints;

    render();

  }
);


// ======================================
// 15. INICIAR JUEGO
// ======================================

newGame();