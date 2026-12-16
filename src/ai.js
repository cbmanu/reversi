/**
 * Minimax and Alpha-Beta agents.
 * Decision contract: { action, value, nodes, prunings, timeMs }
 * Node rule (PDF): 1 recursive call = 1 visited node (terminals and cutoffs).
 * Same order/eval/tie-break as plain Minimax; no shared cache; no extra pruning.
 */
(function (global) {
  "use strict";

  const AI = global.ReversiAI;
  if (!AI || typeof AI.evaluate !== "function") {
    throw new Error("Load src/heuristic.js before src/ai.js");
  }

  const {
    evaluate,
    terminalValue,
    orderedActions,
    applyAction,
    isMaximizing
  } = AI;

  function nowMs() {
    return typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  }

  function resolveRules(options) {
    if (options && options.rules) return options.rules;
    if (global.ReversiApp) {
      return {
        SIZE: 4,
        getLegalMoves: global.ReversiApp.getLegalMoves,
        getFlips: global.ReversiApp.getFlips,
        applyMove: global.ReversiApp.applyMove,
        countDiscs: global.ReversiApp.countDiscs,
        isGameOver: global.ReversiApp.isGameOver
      };
    }
    throw new Error("Reversi rules are not available (pass options.rules).");
  }

  function resolveDepth(options) {
    if (options && options.fullSearch) return 24;
    const d = options && Number.isFinite(options.depth) ? options.depth : 3;
    return Math.max(0, d);
  }

  function minimaxRec(state, depth, rules, stats) {
    stats.nodes += 1;

    if (rules.isGameOver(state.board)) {
      return { value: terminalValue(state.board, rules), action: null };
    }
    if (depth === 0) {
      return { value: evaluate(state.board, rules), action: null };
    }

    const actions = orderedActions(state, rules);
    const maximizing = isMaximizing(state.turn);
    let bestValue = maximizing ? -Infinity : Infinity;
    let bestAction = actions[0];

    for (const action of actions) {
      const child = applyAction(state, action, rules);
      const value = minimaxRec(child, depth - 1, rules, stats).value;

      if (maximizing) {
        if (value > bestValue) {
          bestValue = value;
          bestAction = action;
        }
      } else if (value < bestValue) {
        bestValue = value;
        bestAction = action;
      }
    }

    return { value: bestValue, action: bestAction };
  }

  function alphabetaRec(state, depth, alpha, beta, rules, stats) {
    stats.nodes += 1;

    if (rules.isGameOver(state.board)) {
      return { value: terminalValue(state.board, rules), action: null };
    }
    if (depth === 0) {
      return { value: evaluate(state.board, rules), action: null };
    }

    const actions = orderedActions(state, rules);
    const maximizing = isMaximizing(state.turn);
    let bestValue = maximizing ? -Infinity : Infinity;
    let bestAction = actions[0];

    for (const action of actions) {
      const child = applyAction(state, action, rules);
      const value = alphabetaRec(child, depth - 1, alpha, beta, rules, stats).value;

      if (maximizing) {
        if (value > bestValue) {
          bestValue = value;
          bestAction = action;
        }
        if (bestValue > alpha) alpha = bestValue;
      } else {
        if (value < bestValue) {
          bestValue = value;
          bestAction = action;
        }
        if (bestValue < beta) beta = bestValue;
      }

      if (beta <= alpha) {
        stats.prunings += 1;
        break;
      }
    }

    return { value: bestValue, action: bestAction };
  }

  /** Root expands one ply so a concrete action is always returned. */
  function decide(state, options, useAlphaBeta) {
    const t0 = nowMs();
    const rules = resolveRules(options);
    const depth = resolveDepth(options);
    const stats = { nodes: 0, prunings: 0 };

    const root = {
      board: state.board,
      turn: state.turn,
      passCount: state.passCount || 0
    };

    stats.nodes += 1;

    if (rules.isGameOver(root.board)) {
      return {
        action: { type: "PASS" },
        value: terminalValue(root.board, rules),
        nodes: stats.nodes,
        prunings: 0,
        timeMs: nowMs() - t0
      };
    }

    const actions = orderedActions(root, rules);
    const maximizing = isMaximizing(root.turn);
    const childDepth = Math.max(0, depth - 1);

    let bestValue = maximizing ? -Infinity : Infinity;
    let bestAction = actions[0];
    let alpha = -Infinity;
    let beta = Infinity;

    for (const action of actions) {
      const child = applyAction(root, action, rules);
      const result = useAlphaBeta
        ? alphabetaRec(child, childDepth, alpha, beta, rules, stats)
        : minimaxRec(child, childDepth, rules, stats);
      const value = result.value;

      if (maximizing) {
        if (value > bestValue) {
          bestValue = value;
          bestAction = action;
        }
        if (useAlphaBeta && bestValue > alpha) alpha = bestValue;
      } else {
        if (value < bestValue) {
          bestValue = value;
          bestAction = action;
        }
        if (useAlphaBeta && bestValue < beta) beta = bestValue;
      }

      if (useAlphaBeta && beta <= alpha) {
        stats.prunings += 1;
        break;
      }
    }

    return {
      action: bestAction,
      value: bestValue,
      nodes: stats.nodes,
      prunings: stats.prunings,
      timeMs: nowMs() - t0
    };
  }

  function minimaxAgent(state, options) {
    return decide(state, options, false);
  }

  function alphabetaAgent(state, options) {
    return decide(state, options, true);
  }

  function breadthFirstAgent(state, options) {
    const t0 = nowMs();
    const rules = resolveRules(options);
    const depthLimit = resolveDepth(options);
    const root = {
      board: state.board,
      turn: state.turn,
      passCount: state.passCount || 0
    };
    const nodes = [{
      state: root,
      depth: 0,
      action: null,
      children: [],
      value: null
    }];
    const nodesByLevel = [1];

    for (let cursor = 0; cursor < nodes.length; cursor++) {
      const node = nodes[cursor];
      const terminal = rules.isGameOver(node.state.board);
      if (node.depth >= depthLimit || terminal) {
        node.value = terminal
          ? terminalValue(node.state.board, rules)
          : evaluate(node.state.board, rules);
        continue;
      }

      const actions = orderedActions(node.state, rules);
      for (const action of actions) {
        const child = {
          state: applyAction(node.state, action, rules),
          depth: node.depth + 1,
          action: node.depth === 0 ? action : null,
          children: [],
          value: null
        };
        node.children.push(child);
        nodes.push(child);
        nodesByLevel[child.depth] = (nodesByLevel[child.depth] || 0) + 1;
      }
    }

    for (let index = nodes.length - 1; index >= 0; index--) {
      const node = nodes[index];
      if (node.children.length === 0) continue;

      const maximizing = isMaximizing(node.state.turn);
      node.value = node.children.reduce((best, child) => (
        maximizing
          ? Math.max(best, child.value)
          : Math.min(best, child.value)
      ), maximizing ? -Infinity : Infinity);
    }

    const maximizing = isMaximizing(root.turn);
    let bestChild = null;
    for (const child of nodes[0].children) {
      if (
        !bestChild ||
        (maximizing ? child.value > bestChild.value : child.value < bestChild.value)
      ) {
        bestChild = child;
      }
    }

    return {
      action: bestChild ? bestChild.action : { type: "PASS" },
      value: nodes[0].value,
      nodes: nodes.length,
      nodesByLevel,
      maxDepth: nodesByLevel.length - 1,
      prunings: 0,
      timeMs: nowMs() - t0
    };
  }

  function depthLimitedAgent(state, options) {
    const t0 = nowMs();
    const rules = resolveRules(options);
    const depthLimit = resolveDepth(options);
    const nodesByLevel = [];
    let nodes = 0;

    function visit(currentState, depth) {
      nodes += 1;
      nodesByLevel[depth] = (nodesByLevel[depth] || 0) + 1;

      const terminal = rules.isGameOver(currentState.board);
      if (depth >= depthLimit || terminal) {
        return {
          value: terminal
            ? terminalValue(currentState.board, rules)
            : evaluate(currentState.board, rules),
          action: null
        };
      }

      const actions = orderedActions(currentState, rules);
      const maximizing = isMaximizing(currentState.turn);
      let bestValue = maximizing ? -Infinity : Infinity;
      let bestAction = null;

      for (const action of actions) {
        const child = applyAction(currentState, action, rules);
        const result = visit(child, depth + 1);
        if (
          bestAction === null ||
          (maximizing ? result.value > bestValue : result.value < bestValue)
        ) {
          bestValue = result.value;
          bestAction = action;
        }
      }

      return { value: bestValue, action: bestAction };
    }

    const result = visit({
      board: state.board,
      turn: state.turn,
      passCount: state.passCount || 0
    }, 0);

    return {
      action: result.action || { type: "PASS" },
      value: result.value,
      nodes,
      nodesByLevel,
      maxDepth: nodesByLevel.length - 1,
      prunings: 0,
      timeMs: nowMs() - t0
    };
  }

  function register() {
    if (typeof global.registerReversiAgent === "function") {
      global.registerReversiAgent("minimax", minimaxAgent);
      global.registerReversiAgent("alphabeta", alphabetaAgent);
      global.registerReversiAgent("bfs", breadthFirstAgent);
      global.registerReversiAgent("dls", depthLimitedAgent);
      return;
    }
    global.ReversiAgents = global.ReversiAgents || {};
    global.ReversiAgents.minimax = minimaxAgent;
    global.ReversiAgents.alphabeta = alphabetaAgent;
    global.ReversiAgents.bfs = breadthFirstAgent;
    global.ReversiAgents.dls = depthLimitedAgent;
  }

  register();

  Object.assign(AI, { minimaxAgent, alphabetaAgent, breadthFirstAgent, depthLimitedAgent });
})(typeof window !== "undefined" ? window : globalThis);
