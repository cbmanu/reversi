/**
 * Heuristic and terminal evaluation from fixed MAX perspective (X).
 * Disc weight stays low early: maximizing discs opens captures for the opponent.
 */
(function (global) {
  "use strict";

  const MAX_PLAYER = "X";
  const MIN_PLAYER = "O";
  const TERMINAL_BASE = 100000;

  const W_CORNER = 45;
  const W_MOBILITY = 14;
  const W_STABILITY = 11;
  const W_DISC_EARLY = 1;
  const W_DISC_MID = 4;
  const W_DISC_LATE = 12;

  const CORNERS = [
    [0, 0],
    [0, 3],
    [3, 0],
    [3, 3]
  ];

  const CORNER_SUPPORT = {
    "0,0": [[0, 1], [1, 0]],
    "0,3": [[0, 2], [1, 3]],
    "3,0": [[2, 0], [3, 1]],
    "3,3": [[2, 3], [3, 2]]
  };

  function opponent(player) {
    return player === MAX_PLAYER ? MIN_PLAYER : MAX_PLAYER;
  }

  function mobility(board, rules) {
    return {
      X: rules.getLegalMoves(board, MAX_PLAYER).length,
      O: rules.getLegalMoves(board, MIN_PLAYER).length
    };
  }

  function cornerScore(board) {
    let score = 0;
    for (const [r, c] of CORNERS) {
      const cell = board[r][c];
      if (cell === MAX_PLAYER) score += 1;
      else if (cell === MIN_PLAYER) score -= 1;
    }
    return score;
  }

  /** Corners are permanent on 4×4; edge discs beside an owned corner are semi-stable. */
  function stabilityScore(board) {
    let score = 0;
    for (const [cr, cc] of CORNERS) {
      const owner = board[cr][cc];
      if (owner !== MAX_PLAYER && owner !== MIN_PLAYER) continue;
      const sign = owner === MAX_PLAYER ? 1 : -1;
      score += 3 * sign;
      const supports = CORNER_SUPPORT[`${cr},${cc}`] || [];
      for (const [sr, sc] of supports) {
        if (board[sr][sc] === owner) score += sign;
      }
    }
    return score;
  }

  function discWeight(filled) {
    if (filled <= 8) return W_DISC_EARLY;
    if (filled <= 12) return W_DISC_MID;
    return W_DISC_LATE;
  }

  function evaluate(board, rules) {
    const counts = rules.countDiscs(board);
    const filled = counts.X + counts.O;
    const mob = mobility(board, rules);

    return (
      W_CORNER * cornerScore(board) +
      W_MOBILITY * (mob.X - mob.O) +
      W_STABILITY * stabilityScore(board) +
      discWeight(filled) * (counts.X - counts.O)
    );
  }

  function terminalValue(board, rules) {
    const { X, O } = rules.countDiscs(board);
    if (X > O) return TERMINAL_BASE + (X - O);
    if (O > X) return -TERMINAL_BASE - (O - X);
    return 0;
  }

  /** Deterministic order: engine row-major moves, or mandatory PASS. */
  function orderedActions(state, rules) {
    const legal = rules.getLegalMoves(state.board, state.turn);
    if (legal.length === 0) return [{ type: "PASS" }];
    return legal.map((m) => ({
      type: "MOVE",
      row: m.row,
      col: m.col,
      flips: m.flips
    }));
  }

  function applyAction(state, action, rules) {
    if (action.type === "PASS") {
      return {
        board: state.board,
        turn: opponent(state.turn),
        passCount: (state.passCount || 0) + 1
      };
    }
    return {
      board: rules.applyMove(state.board, state.turn, action),
      turn: opponent(state.turn),
      passCount: 0
    };
  }

  function isMaximizing(turn) {
    return turn === MAX_PLAYER;
  }

  global.ReversiAI = Object.assign(global.ReversiAI || {}, {
    MAX_PLAYER,
    MIN_PLAYER,
    evaluate,
    terminalValue,
    orderedActions,
    applyAction,
    isMaximizing,
    opponent,
    WEIGHTS: {
      W_CORNER,
      W_MOBILITY,
      W_STABILITY,
      W_DISC_EARLY,
      W_DISC_MID,
      W_DISC_LATE,
      TERMINAL_BASE
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
