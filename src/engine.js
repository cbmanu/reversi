/**
 * Pure Reversi 4x4 game engine (headless-compatible for Node.js and browser).
 * Exposes board representation, move generation, multi-directional captures,
 * mandatory pass handling, terminal detection, and seeded random agent support.
 */
(function (global) {
  "use strict";

  const SIZE = 4;
  const EMPTY = null;

  const DIRECTIONS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1]
  ];

  function opponent(player) {
    return player === "X" ? "O" : "X";
  }

  function initialBoard() {
    const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
    b[1][1] = "O";
    b[1][2] = "X";
    b[2][1] = "X";
    b[2][2] = "O";
    return b;
  }

  function cloneBoard(stateBoard) {
    return stateBoard.map((row) => row.slice());
  }

  function inside(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
  }

  /**
   * Returns all opponent coordinates flipped if `player` places a disc at (row, col).
   * Also supports detailed breakdown by direction via getFlipsDetailed.
   */
  function getFlips(stateBoard, player, row, col) {
    if (!inside(row, col) || stateBoard[row][col] !== EMPTY) {
      return [];
    }

    const rival = opponent(player);
    const allFlips = [];

    for (const [dr, dc] of DIRECTIONS) {
      let r = row + dr;
      let c = col + dc;
      const line = [];

      while (inside(r, c) && stateBoard[r][c] === rival) {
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

  /**
   * Returns captured discs grouped by each active direction [dr, dc].
   */
  function getFlipsByDirection(stateBoard, player, row, col) {
    if (!inside(row, col) || stateBoard[row][col] !== EMPTY) {
      return [];
    }

    const rival = opponent(player);
    const groups = [];

    for (const [dr, dc] of DIRECTIONS) {
      let r = row + dr;
      let c = col + dc;
      const line = [];

      while (inside(r, c) && stateBoard[r][c] === rival) {
        line.push([r, c]);
        r += dr;
        c += dc;
      }

      if (line.length > 0 && inside(r, c) && stateBoard[r][c] === player) {
        groups.push({ direction: [dr, dc], flips: line });
      }
    }

    return groups;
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
    if (!move || move.type === "PASS") {
      return cloneBoard(stateBoard);
    }
    const flips = Array.isArray(move.flips) && move.flips.length > 0
      ? move.flips
      : getFlips(stateBoard, player, move.row, move.col);

    if (flips.length === 0) {
      throw new Error(`Illegal move for ${player} at (${move.row}, ${move.col})`);
    }

    const next = cloneBoard(stateBoard);
    next[move.row][move.col] = player;
    for (const [r, c] of flips) {
      next[r][c] = player;
    }
    return next;
  }

  function stepState(state, action) {
    const nextTurn = opponent(state.turn);
    if (!action || action.type === "PASS") {
      const legal = getLegalMoves(state.board, state.turn);
      if (legal.length > 0) {
        throw new Error(`Player ${state.turn} cannot pass when legal moves exist.`);
      }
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

  function countDiscs(stateBoard) {
    let X = 0;
    let O = 0;
    let empty = 0;
    for (const row of stateBoard) {
      for (const cell of row) {
        if (cell === "X") X++;
        else if (cell === "O") O++;
        else empty++;
      }
    }
    return { X, O, empty };
  }

  function getMobility(stateBoard) {
    return {
      X: getLegalMoves(stateBoard, "X").length,
      O: getLegalMoves(stateBoard, "O").length
    };
  }

  function isGameOver(stateBoard) {
    return (
      getLegalMoves(stateBoard, "X").length === 0 &&
      getLegalMoves(stateBoard, "O").length === 0
    );
  }

  function getWinner(stateBoard) {
    const { X, O } = countDiscs(stateBoard);
    if (X > O) return "X";
    if (O > X) return "O";
    return "DRAW";
  }

  function formatCoord(row, col) {
    const alg = `${String.fromCharCode(97 + col)}${SIZE - row}`;
    return `${alg} (${row + 1},${col + 1})`;
  }

  function formatAction(action) {
    if (!action || action.type === "PASS") return "PASS";
    return formatCoord(action.row, action.col);
  }

  function getOrderedActions(state) {
    const legal = getLegalMoves(state.board, state.turn);
    if (legal.length === 0) return [{ type: "PASS" }];
    return legal.map((m) => ({
      type: "MOVE",
      row: m.row,
      col: m.col,
      flips: m.flips
    }));
  }

  function stateSignature(state) {
    return `${state.turn}:${state.board.map((r) => r.map((c) => c || ".").join("")).join("/")}`;
  }

  /**
   * Breadth-First Search (BFS) over the game tree up to `maxDepth` plies.
   * Records visited tree nodes per level, unique states, and max depth reached
   * to connect classical uninformed search with adversarial Minimax exploration.
   */
  function bfsExplore(initialState, maxDepth = 2) {
    const t0 = typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();

    const nodesByLevel = Array(maxDepth + 1).fill(0);
    const uniqueStates = new Set();
    let totalNodes = 0;
    let maxDepthReached = 0;

    const root = {
      board: cloneBoard(initialState.board),
      turn: initialState.turn,
      passCount: initialState.passCount || 0
    };

    const queue = [{ state: root, level: 0 }];

    while (queue.length > 0) {
      const { state, level } = queue.shift();
      totalNodes += 1;
      nodesByLevel[level] += 1;
      uniqueStates.add(stateSignature(state));
      if (level > maxDepthReached) maxDepthReached = level;

      if (isGameOver(state.board) || level >= maxDepth) {
        continue;
      }

      const actions = getOrderedActions(state);
      for (const action of actions) {
        queue.push({
          state: stepState(state, action),
          level: level + 1
        });
      }
    }

    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
    return {
      algorithm: "BFS",
      maxDepthLimit: maxDepth,
      maxDepthReached,
      totalNodes,
      uniqueStates: uniqueStates.size,
      nodesByLevel,
      timeMs: elapsed
    };
  }

  /**
   * Depth-Limited Search (DLS / depth-bounded DFS) up to `maxDepth` plies.
   * Traverses the exact same recursive order as Minimax without adversarial MAX/MIN backup.
   */
  function dlsExplore(initialState, maxDepth = 2) {
    const t0 = typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();

    const nodesByLevel = Array(maxDepth + 1).fill(0);
    const uniqueStates = new Set();
    let totalNodes = 0;
    let maxDepthReached = 0;

    function recurse(state, level) {
      totalNodes += 1;
      nodesByLevel[level] += 1;
      uniqueStates.add(stateSignature(state));
      if (level > maxDepthReached) maxDepthReached = level;

      if (isGameOver(state.board) || level >= maxDepth) {
        return;
      }

      const actions = getOrderedActions(state);
      for (const action of actions) {
        recurse(stepState(state, action), level + 1);
      }
    }

    recurse(
      {
        board: cloneBoard(initialState.board),
        turn: initialState.turn,
        passCount: initialState.passCount || 0
      },
      0
    );

    const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
    return {
      algorithm: "DLS",
      maxDepthLimit: maxDepth,
      maxDepthReached,
      totalNodes,
      uniqueStates: uniqueStates.size,
      nodesByLevel,
      timeMs: elapsed
    };
  }

  /**
   * Deterministic PRNG (Mulberry32) for reproducible random-agent matches.
   */
  function createSeededRng(seed) {
    let a = seed >>> 0;
    return function nextRandom() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createRandomAgent(seed) {
    const rng = typeof seed === "number" ? createSeededRng(seed) : Math.random;
    return function randomAgent(state) {
      const t0 = typeof performance !== "undefined" && typeof performance.now === "function"
        ? performance.now()
        : Date.now();
      const legal = getLegalMoves(state.board, state.turn);
      if (legal.length === 0) {
        return {
          action: { type: "PASS" },
          value: null,
          nodes: 1,
          prunings: 0,
          timeMs: (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0
        };
      }
      const chosen = legal[Math.floor(rng() * legal.length)];
      return {
        action: {
          type: "MOVE",
          row: chosen.row,
          col: chosen.col,
          flips: chosen.flips
        },
        value: null,
        nodes: 1,
        prunings: 0,
        timeMs: (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0
      };
    };
  }

  const ReversiEngine = {
    SIZE,
    EMPTY,
    DIRECTIONS,
    opponent,
    initialBoard,
    cloneBoard,
    inside,
    getFlips,
    getFlipsByDirection,
    getLegalMoves,
    applyMove,
    stepState,
    countDiscs,
    getMobility,
    isGameOver,
    getWinner,
    formatCoord,
    formatAction,
    getOrderedActions,
    bfsExplore,
    dlsExplore,
    createSeededRng,
    createRandomAgent
  };

  global.ReversiEngine = ReversiEngine;
  if (!global.ReversiApp) {
    global.ReversiApp = {
      getLegalMoves,
      getFlips,
      applyMove,
      countDiscs,
      isGameOver
    };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ReversiEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
