/* ================================================================
   nfa-dfa-additions.js
   Adds to nfa-dfa.html WITHOUT touching any original files:
     1. Table-based transition input (replaces textarea visually)
     2. Regex → NFA (Glushkov Construction) → DFA
     3. Learn Mode overlay (full NFA→DFA walkthrough)
   All original parseNFA(), subsetConstruct(), drawGraph(),
   script.js, style.css, theme.js etc. are untouched.
   ================================================================ */

/* ════════════════════════════════════════
   EXAMPLES  (same data as nfa-dfa.js)
════════════════════════════════════════ */
const TABLE_EXAMPLES = {
  1:{ states:'q0,q1,q2,q3', alphabet:'a,b', start:'q0', final:'q3',
      trans:{q0:{a:['q0','q1'],b:['q0']},q1:{a:[],b:['q2']},q2:{a:[],b:['q3']},q3:{a:[],b:[]}}},
  2:{ states:'q0,q1,q2',   alphabet:'a,b', start:'q0', final:'q2',
      trans:{q0:{a:['q0','q1'],b:['q0']},q1:{a:[],b:['q2']},q2:{a:['q2'],b:['q2']}}},
  3:{ states:'q0,q1,q2',   alphabet:'a,b', start:'q0', final:'q2',
      trans:{q0:{a:['q1'],b:[]},q1:{a:[],b:['q2']},q2:{a:['q1'],b:[]}}},
  4:{ states:'q0,q1', alphabet:'0,1', start:'q0', final:'q1',
      trans:{q0:{0:['q0'],1:['q1']},q1:{0:['q0'],1:['q1']}}},
  5:{ states:'q0,q1,q2',   alphabet:'0,1', start:'q0', final:'q2',
      trans:{q0:{0:['q0','q1'],1:['q0']},q1:{0:['q2'],1:[]},q2:{0:['q2'],1:['q2']}}},
  6:{ states:'q0,q1,q2',   alphabet:'a,b', start:'q0', final:'q2',
      trans:{q0:{a:['q0','q1'],b:['q0']},q1:{a:['q2'],b:[]},q2:{a:[],b:[]}}},
};

/* ════════════════════════════════════════
   INPUT MODE SWITCHING
════════════════════════════════════════ */
function switchInputMode(mode) {
  const isManual = mode === 'manual';
  document.getElementById('manualPanel').style.display = isManual ? '' : 'none';
  document.getElementById('regexPanel').style.display  = isManual ? 'none' : '';

  const tM = document.getElementById('tabManual');
  const tR = document.getElementById('tabRegex');
  tM.style.background = isManual ? 'linear-gradient(135deg,var(--accent),#0099cc)' : 'var(--bg-card)';
  tM.style.color       = isManual ? '#000' : 'var(--text-muted)';
  tM.style.border      = isManual ? 'none' : '1px solid var(--border)';
  tR.style.background  = isManual ? 'var(--bg-card)' : 'linear-gradient(135deg,var(--accent2),#4f46e5)';
  tR.style.color        = isManual ? 'var(--text-muted)' : '#fff';
  tR.style.border       = isManual ? '1px solid var(--border)' : 'none';
}

/* ════════════════════════════════════════
   TRANSITION TABLE BUILDER
════════════════════════════════════════ */
function _parseList(id) {
  return document.getElementById(id).value.split(',').map(s => s.trim()).filter(Boolean);
}

function rebuildTransitionTable(includeEps) {
  const states = _parseList('states');
  const alpha  = _parseList('alphabet');
  const wrap   = document.getElementById('transTableWrap');

  if (!states.length || !alpha.length) {
    wrap.innerHTML = '<div style="padding:20px;text-align:center;font-family:\'Space Mono\',monospace;font-size:12px;color:var(--text-muted);">Enter states &amp; alphabet above to generate table</div>';
    return;
  }

  // Build column list: always show ε column when NFA has epsilon transitions
  const cols = includeEps ? [...alpha, 'ε'] : alpha;

  let h = `<table><thead><tr><th class="state-col">State</th>${cols.map(a => `<th>${a === 'ε' ? '<span title="epsilon / empty string" style="color:var(--accent2)">ε</span>' : a}</th>`).join('')}</tr></thead><tbody>`;
  states.forEach(s => {
    h += `<tr><td class="state-lbl">${s}</td>`;
    cols.forEach(a => {
      const cellId = `cell_${s}_${a}`;
      h += `<td><input type="text" id="${cellId}" placeholder="—" title="δ(${s},${a})" oninput="_syncTextarea()"></td>`;
    });
    h += '</tr>';
  });
  h += '</tbody></table>';
  wrap.innerHTML = h;
  _syncTextarea();
}

/* Sync the hidden textarea that parseNFA() reads (includes ε column) */
function _syncTextarea() {
  const states = _parseList('states');
  const alpha  = _parseList('alphabet');
  const lines  = [];
  const cols   = [...alpha, 'ε'];  // always check ε cells too
  states.forEach(s => {
    cols.forEach(a => {
      const el  = document.getElementById(`cell_${s}_${a}`);
      const val = el ? el.value.trim() : '';
      if (val) lines.push(`${s},${a}=${val}`);
    });
  });
  document.getElementById('transitions').value = lines.join('\n');
}

function _fillTableFromTrans(trans, states, alpha) {
  const cols = [...alpha, 'ε'];
  states.forEach(s => {
    cols.forEach(a => {
      const el = document.getElementById(`cell_${s}_${a}`);
      if (el && trans[s] && trans[s][a] && trans[s][a].length) {
        el.value = trans[s][a].join(',');
      }
    });
  });
  _syncTextarea();
}

/* ════════════════════════════════════════
   LOAD EXAMPLE  (fills table)
════════════════════════════════════════ */
function loadTableExample(n) {
  const ex = TABLE_EXAMPLES[n]; if (!ex) return;
  document.getElementById('states').value   = ex.states;
  document.getElementById('alphabet').value = ex.alphabet;
  document.getElementById('start').value    = ex.start;
  document.getElementById('final').value    = ex.final;
  // rebuild creates table cells synchronously via innerHTML
  rebuildTransitionTable();
  // fill cells immediately — they exist in the DOM right after innerHTML
  const states = ex.states.split(',').map(s => s.trim());
  const alpha  = ex.alphabet.split(',').map(a => a.trim());
  _fillTableFromTrans(ex.trans, states, alpha);
  if (typeof showToast === 'function') showToast('Example loaded!');
}

/* ════════════════════════════════════════
   SAVE / LOAD NFA AS JSON
════════════════════════════════════════ */

/* Collect current manual-input NFA into a plain object */
function _nfaCollect() {
  const states = _parseList('states');
  const alpha  = _parseList('alphabet');
  const start  = document.getElementById('start').value.trim();
  const finals = _parseList('final');
  const trans  = {};
  const cols   = [...alpha, 'ε'];
  states.forEach(s => {
    trans[s] = {};
    cols.forEach(a => {
      const el  = document.getElementById(`cell_${s}_${a}`);
      const val = el ? el.value.trim() : '';
      if (val) trans[s][a] = val.split(',').map(x => x.trim()).filter(Boolean);
    });
  });
  return { states: states.join(','), alphabet: alpha.join(','), start, final: finals.join(','), trans };
}

/* Download the current NFA as a JSON file */
function _nfaSaveJSON() {
  const data = _nfaCollect();
  if (!data.states) {
    _nfaStatus('Nothing to save — enter NFA details first.', 'warn'); return;
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  const name = (data.states.split(',')[0] || 'nfa') + '_nfa.json';
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
  _nfaStatus('Saved as ' + name, 'ok');
}

/* Load an NFA from an uploaded JSON file */
function _nfaLoadJSON(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      // Validate required fields
      if (!data.states || !data.alphabet || !data.start) {
        _nfaStatus('Invalid JSON — missing states / alphabet / start.', 'error'); return;
      }
      document.getElementById('states').value   = data.states;
      document.getElementById('alphabet').value = data.alphabet;
      document.getElementById('start').value    = data.start;
      document.getElementById('final').value    = data.final || '';
      rebuildTransitionTable();
      const stateArr = data.states.split(',').map(s => s.trim());
      const alphaArr = data.alphabet.split(',').map(a => a.trim());
      if (data.trans) _fillTableFromTrans(data.trans, stateArr, alphaArr);
      _nfaStatus('Loaded: ' + file.name, 'ok');
      if (typeof showToast === 'function') showToast('NFA loaded from JSON!');
    } catch(err) {
      _nfaStatus('Could not parse JSON: ' + err.message, 'error');
    }
    // Reset so same file can be re-uploaded
    input.value = '';
  };
  reader.readAsText(file);
}

function _nfaStatus(msg, type) {
  const el = document.getElementById('nfaJsonStatus');
  if (!el) return;
  el.textContent = msg;
  el.style.color = type === 'ok' ? 'var(--green)' : type === 'warn' ? 'var(--accent3)' : 'var(--red)';
  setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 4000);
}


/* ════════════════════════════════════════
   REGEX INPUT HELPERS
════════════════════════════════════════ */
function setRegex(r)   { document.getElementById('regexInput').value = r; document.getElementById('regexStatus').textContent = ''; }
function insertOp(c)   { const i = document.getElementById('regexInput'); i.value += c; i.focus(); }

/* ════════════════════════════════════════
   GLUSHKOV CONSTRUCTION
   Converts a regex to an ε-free NFA where:
   - State 0 is the start state (no symbol)
   - Every other state corresponds to a position
     (occurrence) of a symbol in the regex.
   Steps:
   1. Parse regex into a syntax tree
   2. Linearize: assign unique positions to each symbol
   3. Compute nullable, firstpos, lastpos, followpos
   4. Build NFA from followpos
════════════════════════════════════════ */

/* ── Regex AST Node types ── */
const GCAT = 'CAT', GUNION = 'UNION', GSTAR = 'STAR', GPLUS = 'PLUS', GOPT = 'OPT', GSYM = 'SYM';

function _gParse(regex) {
  let pos = 0;
  const peek = () => pos < regex.length ? regex[pos] : null;
  const consume = () => regex[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek() === '|') { consume(); left = { type: GUNION, left, right: parseTerm() }; }
    return left;
  }
  function parseTerm() {
    let node = parseFactor();
    while (peek() && peek() !== ')' && peek() !== '|') {
      node = { type: GCAT, left: node, right: parseFactor() };
    }
    return node;
  }
  function parseFactor() {
    let base = parseAtom();
    while (peek() === '*' || peek() === '+' || peek() === '?') {
      const op = consume();
      if (op === '*') base = { type: GSTAR, child: base };
      else if (op === '+') base = { type: GPLUS, child: base };
      else base = { type: GOPT, child: base };
    }
    return base;
  }
  function parseAtom() {
    if (peek() === '(') {
      consume();
      const e = parseExpr();
      if (peek() === ')') consume();
      return e;
    }
    const ch = consume();
    if (!ch) throw new Error('Unexpected end of regex');
    return { type: GSYM, value: ch };
  }
  const result = parseExpr();
  if (pos < regex.length) throw new Error(`Unexpected character "${regex[pos]}" at position ${pos}`);
  return result;
}

/* Linearize: number each symbol occurrence with a unique position */
function _gLinearize(node, positions) {
  if (node.type === GSYM) {
    const posNum = positions.length + 1; // positions are 1-indexed
    positions.push({ pos: posNum, symbol: node.value });
    return { ...node, pos: posNum };
  } else if (node.type === GCAT || node.type === GUNION) {
    return { ...node, left: _gLinearize(node.left, positions), right: _gLinearize(node.right, positions) };
  } else { // STAR, PLUS, OPT
    return { ...node, child: _gLinearize(node.child, positions) };
  }
}

/* Compute nullable(node) */
function _gNullable(node) {
  switch (node.type) {
    case GSYM:   return false;
    case GCAT:   return _gNullable(node.left) && _gNullable(node.right);
    case GUNION: return _gNullable(node.left) || _gNullable(node.right);
    case GSTAR:  return true;
    case GOPT:   return true;
    case GPLUS:  return _gNullable(node.child);
  }
}

/* Compute firstpos(node) — set of positions that can match the first symbol */
function _gFirstpos(node) {
  switch (node.type) {
    case GSYM:   return new Set([node.pos]);
    case GCAT: {
      const f = _gFirstpos(node.left);
      if (_gNullable(node.left)) {
        _gFirstpos(node.right).forEach(p => f.add(p));
      }
      return f;
    }
    case GUNION: {
      const f = _gFirstpos(node.left);
      _gFirstpos(node.right).forEach(p => f.add(p));
      return f;
    }
    case GSTAR: case GOPT: case GPLUS:
      return _gFirstpos(node.child);
  }
}

/* Compute lastpos(node) */
function _gLastpos(node) {
  switch (node.type) {
    case GSYM:   return new Set([node.pos]);
    case GCAT: {
      const l = _gLastpos(node.right);
      if (_gNullable(node.right)) {
        _gLastpos(node.left).forEach(p => l.add(p));
      }
      return l;
    }
    case GUNION: {
      const l = _gLastpos(node.left);
      _gLastpos(node.right).forEach(p => l.add(p));
      return l;
    }
    case GSTAR: case GOPT: case GPLUS:
      return _gLastpos(node.child);
  }
}

/* Compute followpos — for each position, which positions can follow it */
function _gFollowpos(node, followpos) {
  if (node.type === GCAT) {
    const lastLeft = _gLastpos(node.left);
    const firstRight = _gFirstpos(node.right);
    lastLeft.forEach(p => {
      firstRight.forEach(q => followpos[p].add(q));
    });
    _gFollowpos(node.left, followpos);
    _gFollowpos(node.right, followpos);
  } else if (node.type === GSTAR || node.type === GPLUS) {
    const lastC = _gLastpos(node.child);
    const firstC = _gFirstpos(node.child);
    lastC.forEach(p => {
      firstC.forEach(q => followpos[p].add(q));
    });
    _gFollowpos(node.child, followpos);
  } else if (node.type === GUNION) {
    _gFollowpos(node.left, followpos);
    _gFollowpos(node.right, followpos);
  } else if (node.type === GOPT) {
    _gFollowpos(node.child, followpos);
  }
  // GSYM is a leaf — no followpos to compute
}

/* Build Glushkov NFA from a regex string */
function _glushkovBuild(regex) {
  const ast = _gParse(regex);
  const positions = []; // {pos, symbol}
  const linearized = _gLinearize(ast, positions);

  // Initialize followpos for each position
  const followpos = {};
  positions.forEach(p => { followpos[p.pos] = new Set(); });

  // Compute followpos
  _gFollowpos(linearized, followpos);

  // Extract alphabet
  const alphabet = [...new Set(positions.map(p => p.symbol))].sort();

  // Build NFA states: q0 (start), q1..qN (one per position)
  const stateNames = ['q0'];
  positions.forEach(p => stateNames.push('q' + p.pos));

  // Build transition table
  const nfaTrans = {};
  stateNames.forEach(s => {
    nfaTrans[s] = {};
    alphabet.forEach(a => { nfaTrans[s][a] = []; });
  });

  // Transitions from q0: for each position in firstpos(root), on that position's symbol
  const firstRoot = _gFirstpos(linearized);
  firstRoot.forEach(p => {
    const sym = positions[p - 1].symbol;
    nfaTrans['q0'][sym].push('q' + p);
  });

  // Transitions from qi: for each position in followpos(i), on that position's symbol
  positions.forEach(pi => {
    followpos[pi.pos].forEach(fpos => {
      const sym = positions[fpos - 1].symbol;
      const fromState = 'q' + pi.pos;
      const toState = 'q' + fpos;
      if (!nfaTrans[fromState][sym].includes(toState)) {
        nfaTrans[fromState][sym].push(toState);
      }
    });
  });

  // Final states: positions in lastpos(root)
  const lastRoot = _gLastpos(linearized);
  const finalStates = [...lastRoot].map(p => 'q' + p);

  // If the root is nullable, q0 is also a final state
  if (_gNullable(linearized)) {
    finalStates.unshift('q0');
  }

  return {
    states: stateNames,
    alphabet,
    start: 'q0',
    finals: [...new Set(finalStates)],
    trans: nfaTrans,
    positions, // for display purposes
  };
}

/* ════════════════════════════════════════
   REGEX CONVERT — uses Glushkov construction
   to produce an ε-free NFA, populates the
   manual panel, and auto-converts to DFA.
════════════════════════════════════════ */
function doRegexConvert() {
  const r = document.getElementById('regexInput').value.trim();
  const status = document.getElementById('regexStatus');
  if (!r) {
    if (typeof showErrorToast === 'function') showErrorToast('Enter a regular expression before converting.');
    status.style.color = 'var(--red)';
    status.textContent = '⚠ Enter a regular expression.';
    return;
  }
  try {
    const nfa = _glushkovBuild(r);

    // Populate the manual UI fields
    document.getElementById('states').value   = nfa.states.join(',');
    document.getElementById('alphabet').value = nfa.alphabet.join(',');
    document.getElementById('start').value    = nfa.start;
    document.getElementById('final').value    = nfa.finals.join(',');

    // Write transitions to hidden textarea
    const lines = [];
    nfa.states.forEach(s => {
      nfa.alphabet.forEach(sym => {
        const tgts = nfa.trans[s][sym] || [];
        if (tgts.length) lines.push(`${s},${sym}=${tgts.join(',')}`);
      });
    });
    document.getElementById('transitions').value = lines.join('\n');

    // Rebuild visible table (no ε column since Glushkov is ε-free)
    rebuildTransitionTable(false);
    setTimeout(() => {
      nfa.states.forEach(s => {
        nfa.alphabet.forEach(sym => {
          const el = document.getElementById(`cell_${s}_${sym}`);
          if (el) {
            const tgts = nfa.trans[s][sym] || [];
            el.value = tgts.join(',');
          }
        });
      });
      _syncTextarea();
    }, 30);

    // Switch to manual view so user sees the populated NFA
    switchInputMode('manual');

    // Build position-label mapping for status message
    const posInfo = nfa.positions.map(p => `q${p.pos}=${p.symbol}`).join(', ');
    status.style.color = 'var(--green)';
    status.textContent = `✓ Glushkov NFA built: ${nfa.states.length} states (ε-free). Positions: ${posInfo}. Converting to DFA...`;

    // Auto-click convert
    setTimeout(() => { document.getElementById('convertBtn').click(); }, 500);

  } catch(e) {
    if (typeof showErrorToast === 'function') showErrorToast('Invalid regex: ' + e.message);
    status.style.color = 'var(--red)';
    status.textContent = '⚠ Invalid regex: ' + e.message;
  }
}

/* ════════════════════════════════════════
   LEARN MODE  — Enhanced Teaching Mode
   With animations, toast messages, NFA
   highlighting, and detailed explanations
════════════════════════════════════════ */
let lFrames = [], lIdx = 0, lTimer = null, lSpeedMs = 1500;
let _lNfaNet = null, _lDfaNet = null;
let _lNfa = null, _lDfa = null;
let _lToastTimer = null;

/* ── Learn Toast System ── */
function showLearnToast(msg, type = '', duration = 2500) {
  const existing = document.querySelector('.learn-toast');
  if (existing) existing.remove();
  if (_lToastTimer) clearTimeout(_lToastTimer);

  const toast = document.createElement('div');
  toast.className = 'learn-toast' + (type ? ' toast-' + type : '');
  toast.innerHTML = msg;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => toast.classList.add('show'));
  });

  _lToastTimer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, duration);
}


/* ── Tab switching for learn mode ── */
function switchLearnTab(btn, tabId) {
  // Update tab buttons
  document.querySelectorAll('.learn-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  // Update panes
  document.querySelectorAll('.learn-tab-pane').forEach(p => p.classList.remove('active'));
  const pane = document.getElementById('pane-' + tabId);
  if (pane) pane.classList.add('active');
  // Re-render or re-fit when tab becomes visible
  setTimeout(() => {
    if (tabId === 'nfa-graph') {
      const box = document.getElementById('_tabNfaGraph');
      if (box && !box.querySelector('canvas')) _renderTabNFAGraph();
      else if (_lTabNfaNet) { try { _lTabNfaNet.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){} }
    }
    if (tabId === 'nfa-table') {
      const el = document.getElementById('_tabNfaTbl');
      if (el && !el.querySelector('table')) _renderTabNFATable();
    }
    if (tabId === 'dfa-graph') {
      const box = document.getElementById('_tabDfaGraph');
      const frame = lFrames[lIdx];
      if (box && !box.querySelector('canvas') && frame) _renderTabDFAGraph(frame);
      else if (_lTabDfaNet) { try { _lTabDfaNet.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){} }
    }
    if (tabId === 'dfa-table') {
      const frame = lFrames[lIdx];
      if (frame) _renderTabDFATable(frame);
    }
  }, 60);
}

function _activateLearnTab(tabId) {
  if (_l4ViewMode !== 'tabs') return; // Only applies in tab mode
  const btn = document.querySelector('.learn-tab[data-tab="' + tabId + '"]');
  if (btn) switchLearnTab(btn, tabId);
}

function openLearnMode() {
  _lDfa = window._dfa || null;

  const states = _parseList('states');
  const alpha  = _parseList('alphabet');
  const start  = document.getElementById('start').value.trim();
  const finals = _parseList('final');

  if (!states.length || !alpha.length || !start || !finals.length || !_lDfa) {
    if (typeof showErrorToast === 'function') {
      showErrorToast('Please fill in the NFA fields and click "Convert to DFA" first, then open Learn Mode.');
    }
    return;
  }

  /* ── Reset ALL global Learn Mode state from any previous session ── */
  if (lTimer) { clearInterval(lTimer); lTimer = null; }
  lFrames = []; lIdx = 0;
  // Destroy old vis.js networks so they don't fight for DOM space
  if (_lNfaNet) { try { _lNfaNet.destroy(); } catch(_){} _lNfaNet = null; }
  if (_lDfaNet) { try { _lDfaNet.destroy(); } catch(_){} _lDfaNet = null; }
  if (_lTabNfaNet) { try { _lTabNfaNet.destroy(); } catch(_){} _lTabNfaNet = null; }
  if (_lTabDfaNet) { try { _lTabDfaNet.destroy(); } catch(_){} _lTabDfaNet = null; }
  _lDfaTblManual = null;

  // Parse transitions from hidden textarea (including ε)
  const rawLines = document.getElementById('transitions').value.split('\n');
  const nfaTrans = {};
  states.forEach(s => {
    nfaTrans[s] = {};
    alpha.forEach(a => { nfaTrans[s][a] = []; });
    nfaTrans[s]['ε'] = [];
  });
  rawLines.forEach(line => {
    line = line.trim(); if (!line) return;
    const parts = line.split('='); if (parts.length < 2) return;
    const left = parts[0].split(','); if (left.length < 2) return;
    const from = left[0].trim(), symbol = left[1].trim();
    const toList = parts[1].split(',').map(s => s.trim()).filter(Boolean);
    if (nfaTrans[from]) {
      if (!nfaTrans[from][symbol]) nfaTrans[from][symbol] = [];
      nfaTrans[from][symbol].push(...toList);
    }
  });
  _lNfa = { states, alphabet: alpha, start, finals, trans: nfaTrans };

  // Scroll page to top — prevents weird interactions with scrolled page
  window.scrollTo(0, 0);

  // Clear graph containers so they start totally fresh
  const nfaG = document.getElementById('learnNfaGraph');
  if (nfaG) nfaG.innerHTML = '';
  const dfaG = document.getElementById('learnDfaGraph');
  if (dfaG) dfaG.innerHTML = '';

  // Show loading screen BEFORE opening overlay
  const loadingScreen = document.getElementById('learnLoadingScreen');
  loadingScreen.className = ''; // clear all classes — show it fresh
  loadingScreen.style.display = '';

  // Open overlay
  const overlay = document.getElementById('learnOverlay');
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  _buildLearnFrames();

  /* ── ROBUST INIT: poll until the graphs column actually has non-zero
     dimensions, THEN render. This guarantees the flexbox layout is
     fully computed before vis.js tries to measure its container.
     Falls back after 2s to prevent infinite loop. ── */
  const _pollStart = Date.now();
  let _pollCount = 0;
  function _pollAndRender() {
    _pollCount++;
    const graphsCol = document.getElementById('lmGraphsCol');
    const dfaArea   = document.getElementById('lmDfaArea');
    const colH = graphsCol ? graphsCol.offsetHeight : 0;
    const areaH = dfaArea ? dfaArea.offsetHeight : 0;

    // Wait until BOTH containers have real dimensions (> 50px as sanity check)
    // OR we've exceeded 2 seconds / 100 polls (fallback)
    if ((colH > 50 && areaH > 50) || (Date.now() - _pollStart > 2000) || _pollCount > 100) {
      // Force one more reflow for safety
      if (graphsCol) void graphsCol.getBoundingClientRect();
      if (dfaArea) void dfaArea.getBoundingClientRect();

      _renderLearnNFAGraph();
      _renderLearnNFATable();
      lIdx = 0;
      lGoto(0);

      // Refit graphs after vis.js initial draw settles
      setTimeout(() => {
        try { if (_lNfaNet) _lNfaNet.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){}
        try { if (_lDfaNet) _lDfaNet.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){}
      }, 300);

      // Fade out loading screen after graphs have had time to render
      setTimeout(() => {
        loadingScreen.classList.add('fade-out');
        setTimeout(() => loadingScreen.classList.add('hidden'), 350);
      }, 500);
    } else {
      // Containers not ready yet — poll again in ~20ms
      requestAnimationFrame(_pollAndRender);
    }
  }

  // Start polling after one animation frame to let display:flex take effect
  requestAnimationFrame(_pollAndRender);

  showLearnToast('🎓 Learn Mode activated! Use the controls to step through the conversion.', 'info', 3000);
}

function closeLearnMode() {
  document.getElementById('learnOverlay').classList.remove('open');
  document.body.style.overflow = '';
  if (lTimer) { clearInterval(lTimer); lTimer = null; }
  const existing = document.querySelector('.learn-toast');
  if (existing) existing.remove();

  // Destroy vis.js networks to free memory and prevent stale references
  if (_lNfaNet) { try { _lNfaNet.destroy(); } catch(_){} _lNfaNet = null; }
  if (_lDfaNet) { try { _lDfaNet.destroy(); } catch(_){} _lDfaNet = null; }
  if (_lTabNfaNet) { try { _lTabNfaNet.destroy(); } catch(_){} _lTabNfaNet = null; }
  if (_lTabDfaNet) { try { _lTabDfaNet.destroy(); } catch(_){} _lTabDfaNet = null; }

  // Reset global learn state
  lFrames = []; lIdx = 0;
  _lNfa = null; _lDfa = null;
  _lDfaTblManual = null;

  // Clear graph containers so next open starts fresh
  const nfaG = document.getElementById('learnNfaGraph');
  if (nfaG) nfaG.innerHTML = '';
  const dfaG = document.getElementById('learnDfaGraph');
  if (dfaG) dfaG.innerHTML = '';

  // Reset loading screen for next open
  const loadingScreen = document.getElementById('learnLoadingScreen');
  if (loadingScreen) {
    loadingScreen.classList.remove('hidden', 'fade-out');
    loadingScreen.style.display = ''; // ensure it's ready for next open
  }

  // Reset Learn Mode button — requires Convert to DFA again
  if (window._learnCooldownTick) { clearInterval(window._learnCooldownTick); window._learnCooldownTick = null; }
  const learnBtn = document.getElementById('learnModeBtn');
  const cooldownSpan = document.getElementById('learnModeCooldown');
  if (learnBtn) {
    learnBtn.disabled = true;
    learnBtn.style.border = '1px solid rgba(124,58,237,0.2)';
    learnBtn.style.color = 'rgba(167,139,250,0.35)';
    learnBtn.style.cursor = 'not-allowed';
    learnBtn.style.boxShadow = '';
    learnBtn.title = 'Convert to DFA first to unlock Learn Mode';
  }
  if (cooldownSpan) cooldownSpan.textContent = '';
}

/* ── Build rich step frames with detailed data ── */
function _buildLearnFrames() {
  lFrames = [];
  if (!_lNfa || !_lDfa) return;
  const { states, alphabet, start, finals, trans } = _lNfa;
  const dfa = _lDfa;
  const hasEps = states.some(s => (trans[s]?.['ε'] || []).length > 0);

  // Frame 0: intro
  lFrames.push({
    title: '🚀 Welcome to Subset Construction!',
    explain: `<b>Goal:</b> We want to turn this NFA into an equivalent DFA — a machine that makes exactly one choice at every step (no guessing, no branching).<br><br>
<b>The big idea:</b> In an NFA, the machine can be in <em>multiple states at once</em>. In a DFA, it must be in <em>exactly one state</em>. We solve this by making each DFA state represent a <em>group</em> of NFA states.<br><br>
<b>How it works (Subset Construction):</b><br>
1️⃣ Start with the NFA start state <b style="color:var(--accent)">${start}</b> — this becomes the first DFA state.<br>
2️⃣ For each DFA state, ask: "If I read symbol X, which NFA states could I end up in?" That set becomes a new DFA state.<br>
3️⃣ Repeat until no new DFA states appear.<br><br>
${hasEps ? '⚡ This NFA uses <b>ε-transitions</b> (free moves without reading any symbol). Before computing transitions, we always expand a set of states by following all ε-arrows — this is called the <b>ε-closure</b>.<br><br>' : ''}
<span style="color:var(--text-muted)">Use ▶ Next to step through the construction one move at a time.</span>`,
    formula: null,
    dfaNodes: new Map([['{' + start + '}', { isFinal: finals.includes(start), isStart: true }]]),
    dfaEdges: new Map(),
    activeNode: '{' + start + '}',
    tableRows: [],
    toastMsg: '🚀 Let\'s build the DFA step by step!',
    toastType: 'info',
    highlightNfaStates: [start],
    highlightSymbol: null,
    stepType: 'init',
    dfaStateName: '{' + start + '}',
  });

  // Use existing frames from nfa-dfa.js
  const rawFrames = dfa.frames || [];
  rawFrames.forEach((f, i) => {
    if (i === 0) return;
    const m = f.text.match(/δ\(<b>([^<]+)<\/b>, <b>([^<]+)<\/b>\) = <b>([^<]+)<\/b>/);
    const formula = m ? `δ(<b>${m[1]}</b>, <span style="color:var(--text-muted)">${m[2]}</span>) = <span style="color:var(--accent3)">${m[3]}</span>` : null;

    let title, explain, toastMsg, toastType, highlightNfaStates = [], highlightSymbol = null, stepType = 'transition', dfaStateName = null;

    if (f.type === 'done') {
      stepType = 'done';
      title = '✅ Conversion Complete!';
      explain = `<b>You did it!</b> The NFA has been fully converted to a DFA.<br><br>
<b>What just happened?</b><br>
Every possible group of NFA states is now a single DFA state. The DFA reads input exactly like the NFA would — but without any guessing or branching. Both machines accept <em>exactly the same strings</em>.<br><br>
<b>📊 Results:</b><br>
• <b style="color:var(--accent)">${dfa.dfaStates.length}</b> DFA state${dfa.dfaStates.length !== 1 ? 's' : ''} created<br>
• <b style="color:var(--accent3)">${dfa.dfaFinals.length}</b> of them are <b>accepting states</b> — states where the machine says "yes, I accept this string"<br>
• Every state now has <b>exactly one arrow per symbol</b> — that's what makes it deterministic!<br><br>
<span style="color:var(--text-muted)">You can scroll up to see the full DFA graph and transition table.</span>`;
      toastMsg = '✅ Done! ' + dfa.dfaStates.length + ' DFA states created.';
      toastType = 'success';
    } else if (f.type === 'highlight' && f.activeNode) {
      stepType = 'processing';
      const nfaStatesInDfa = f.activeNode.replace(/[{}]/g, '').split(',');
      highlightNfaStates = nfaStatesInDfa;
      dfaStateName = f.activeNode;
      title = `🔍 Processing DFA State ${f.activeNode}`;
      explain = `<b>Now working on DFA state ${f.activeNode}.</b><br><br>
Remember: this DFA state represents the situation where the NFA could be in <em>any</em> of these states at the same time: <b style="color:var(--accent)">[${nfaStatesInDfa.join(', ')}]</b>.<br><br>
<b>What we do next:</b> We go through each symbol in the alphabet — <b>{${alphabet.join(', ')}}</b> — one by one, and ask:<br>
<em>"If the NFA is currently in states [${nfaStatesInDfa.join(', ')}] and reads symbol X, which NFA states can it reach?"</em><br><br>
Each answer becomes a transition arrow from this DFA state. If the answer is a new group we haven't seen yet, it becomes a brand-new DFA state too.`;
      toastMsg = '🔍 Processing DFA state ' + f.activeNode;
      toastType = 'info';
    } else if (m) {
      const nfaStatesInSet = m[1].replace(/[{}]/g, '').split(',');
      const symbol = m[2];
      const result = m[3];
      const resultStates = result === '∅' ? [] : result.replace(/[{}]/g, '').split(',');
      const isDead = result === '∅';
      const isExistingState = !isDead && f.type !== 'final-state' && !f.text.includes('new state') && !f.text.includes('new final');
      const isFinalState = f.type === 'final-state' || f.text.includes('new final');

      highlightNfaStates = nfaStatesInSet;
      highlightSymbol = symbol;
      dfaStateName = m[1];

      title = `📝 Reading "${symbol}" from DFA state ${m[1]}`;

      if (isDead) {
        explain = `<b>Question:</b> If the NFA is in states <b style="color:var(--accent)">[${nfaStatesInSet.join(', ')}]</b> and reads <b style="color:var(--accent3)">"${symbol}"</b>, where can it go?<br><br>
<b>Check each NFA state:</b><br>
${nfaStatesInSet.map(s => {
  const tgts = _lNfa?.trans[s]?.[symbol] || [];
  return `• <b>${s}</b> has <em>no</em> arrow on "${symbol}" → contributes nothing`;
}).join('<br>')}<br><br>
<b>Result:</b> Nobody goes anywhere! The union is the <b style="color:var(--red)">empty set ∅</b>.<br><br>
This creates a <b style="color:var(--red)">dead/trap state ∅</b>. Once the DFA enters ∅, it's stuck there forever — the string will be rejected. This state exists to keep the DFA "complete" (every state must have an arrow for every symbol).`;
        toastMsg = `💀 No transitions on "${symbol}" → dead state ∅`;
        toastType = 'warning';
      } else if (isFinalState) {
        explain = `<b>Question:</b> If the NFA is in states <b style="color:var(--accent)">[${nfaStatesInSet.join(', ')}]</b> and reads <b style="color:var(--accent3)">"${symbol}"</b>, where can it go?<br><br>
<b>Check each NFA state:</b><br>
${nfaStatesInSet.map(s => {
  const tgts = _lNfa?.trans[s]?.[symbol] || [];
  return `• <b>${s}</b> → ${tgts.length ? '{' + tgts.join(', ') + '}' : '∅ (no arrow)'}`;
}).join('<br>')}<br><br>
<b>Take the union of all results → <span style="color:var(--accent)">${result}</span></b><br><br>
⭐ <b style="color:var(--accent3)">This is a new accepting/final DFA state!</b> Why? Because the group ${result} contains NFA state(s) <b>[${resultStates.filter(s => finals.includes(s)).join(', ')}]</b>, which are accepting states in the original NFA. Any DFA state that "contains" an NFA accepting state is itself accepting.`;
        toastMsg = '⭐ New accepting DFA state: ' + result;
        toastType = 'success';
      } else if (isExistingState) {
        explain = `<b>Question:</b> If the NFA is in states <b style="color:var(--accent)">[${nfaStatesInSet.join(', ')}]</b> and reads <b style="color:var(--accent3)">"${symbol}"</b>, where can it go?<br><br>
<b>Check each NFA state:</b><br>
${nfaStatesInSet.map(s => {
  const tgts = _lNfa?.trans[s]?.[symbol] || [];
  return `• <b>${s}</b> → ${tgts.length ? '{' + tgts.join(', ') + '}' : '∅ (no arrow)'}`;
}).join('<br>')}<br><br>
<b>Take the union → <span style="color:var(--accent)">${result}</span></b><br><br>
✔ Good news — this group already exists as a DFA state! We don't need to create a new one. We simply draw an arrow from <b>${m[1]}</b> to <b>${result}</b> on symbol "${symbol}".`;
        toastMsg = `δ(${m[1]}, ${symbol}) = ${result} — existing state, just add arrow`;
        toastType = '';
      } else {
        explain = `<b>Question:</b> If the NFA is in states <b style="color:var(--accent)">[${nfaStatesInSet.join(', ')}]</b> and reads <b style="color:var(--accent3)">"${symbol}"</b>, where can it go?<br><br>
<b>Check each NFA state:</b><br>
${nfaStatesInSet.map(s => {
  const tgts = _lNfa?.trans[s]?.[symbol] || [];
  return `• <b>${s}</b> → ${tgts.length ? '{' + tgts.join(', ') + '}' : '∅ (no arrow)'}`;
}).join('<br>')}<br><br>
<b>Take the union → <span style="color:var(--accent)">${result}</span></b><br><br>
🆕 This group of NFA states is <b>brand new</b> — we haven't seen it yet! It becomes a new DFA state. We add it to our to-do list and will process it in a future step.`;
        toastMsg = '🆕 New DFA state discovered: ' + result;
        toastType = 'info';
      }
    } else if (f.text.includes('Dead state')) {
      stepType = 'dead';
      title = '💀 Adding the Dead State ∅';
      explain = `<b>What is the dead state?</b><br><br>
The dead state <b style="color:var(--red)">∅</b> (also called the "trap state") is a special state that the DFA goes to when it reads a symbol with no valid NFA transition.<br><br>
<b>Why do we need it?</b> A DFA must be <em>complete</em> — every state needs an arrow for every symbol in the alphabet. If there was no valid move, we can't just leave the arrow missing. Instead we point it to ∅.<br><br>
<b>What happens in ∅?</b> Every symbol from ∅ loops right back to ∅. It's a one-way trap — once you're in, you never get out, and the string is always rejected. Think of it as "I've already failed, nothing can save me now."`;
      toastMsg = '💀 Dead state ∅ added to complete the DFA';
      toastType = 'warning';
    } else {
      title = f.text.replace(/<[^>]+>/g, '').substring(0, 60);
      explain = f.text;
      toastMsg = f.text.replace(/<[^>]+>/g, '').substring(0, 80);
      toastType = '';
    }

    // Build partial table rows
    const tableRows = [];
    if (f.nodes) {
      f.nodes.forEach((info, stateId) => {
        if (stateId === '__ghost__') return;
        const row = { state: stateId, cells: {} };
        alphabet.forEach(sym => { row.cells[sym] = dfa.dfaTransitions[stateId]?.[sym] || '—'; });
        tableRows.push(row);
      });
    }

    lFrames.push({
      title, explain, formula,
      dfaNodes: f.nodes || new Map(),
      dfaEdges: f.edges || new Map(),
      activeNode: f.activeNode || null,
      tableRows,
      done: f.type === 'done',
      toastMsg, toastType,
      highlightNfaStates,
      highlightSymbol,
      stepType,
      dfaStateName,
    });
  });
}

/* ══════════════════════════════════════
   CINEMATIC LEARN MODE — LAYOUT + FULLSCREEN CONTROLLER
══════════════════════════════════════════════════════ */
let _l4ViewMode = 'cinematic'; // 'cinematic' | 'tabs'

/* ── Toggle between cinematic and tabs view ── */
function lToggleView() {
  _l4ViewMode = _l4ViewMode === 'cinematic' ? 'tabs' : 'cinematic';
  const btn = document.getElementById('lViewToggle');
  const graphsCol = document.getElementById('lmGraphsCol');
  const stepCol   = document.getElementById('lmStepCol');
  const leftTab   = document.getElementById('learnLeft');
  const rightTab  = document.getElementById('learnRight');

  if (_l4ViewMode === 'cinematic') {
    graphsCol.style.display = '';
    stepCol.style.display   = '';
    leftTab.style.display   = 'none';
    rightTab.style.display  = 'none';
    if (btn) { btn.textContent = '⊞ Cinematic'; }
    setTimeout(() => {
      if (_lNfa) _renderLearnNFAGraph();
      if (lFrames[lIdx]) _renderLearnDFAGraph(lFrames[lIdx]);
    }, 60);
  } else {
    graphsCol.style.display = 'none';
    stepCol.style.display   = 'none';
    leftTab.style.display   = 'flex';
    rightTab.style.display  = 'flex';
    if (btn) { btn.textContent = '☰ Tabs'; }
    // Activate default tab
    const firstTabBtn = document.querySelector('.learn-tab[data-tab="nfa-graph"]');
    if (firstTabBtn) switchLearnTab(firstTabBtn, 'nfa-graph');
    setTimeout(() => {
      _renderTabNFAGraph();
      _renderTabNFATable();
      if (lFrames[lIdx]) {
        _renderTabDFAGraph(lFrames[lIdx]);
        _renderTabDFATable(lFrames[lIdx]);
      }
    }, 80);
  }
}

/* ── Tab-mode: render NFA graph into tab pane ── */
function _renderTabNFAGraph() {
  if (!_lNfa) return;
  const { states, alphabet, start, finals, trans } = _lNfa;
  const rawN = states.map(s => ({ id: s }));
  const rawE = [];
  const allSyms = [...alphabet, 'ε'];
  states.forEach(from => allSyms.forEach(sym =>
    (trans[from]?.[sym] || []).forEach(to => rawE.push({ from, to, label: sym }))
  ));
  const box = document.getElementById('_tabNfaGraph');
  if (!box) return;
  box.innerHTML = '';
  box.style.cssText = 'width:100%;height:100%;min-height:280px;overflow:hidden;position:relative;';
  const net = drawGraph(rawN, rawE, '_tabNfaGraph', start, finals);
  box.style.height = '100%';
  const vn = box.querySelector('div[style]');
  if (vn) { vn.style.height = '100%'; vn.style.minHeight = '280px'; }
  box.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
  if (net) setTimeout(() => { try { net.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){} }, 200);
  _lTabNfaNet = net;
}

/* ── Tab-mode: render NFA table into tab pane ── */
function _renderTabNFATable(highlightStates, highlightSym) {
  if (!_lNfa) return;
  const { states, alphabet, start, finals, trans } = _lNfa;
  const hasEps = states.some(s => (trans[s]?.['ε'] || []).length > 0);
  const cols = hasEps ? [...alphabet, 'ε'] : alphabet;
  const hlSet = new Set(highlightStates || []);
  let h = `<table class="learn-nfa-tbl"><thead><tr><th>State</th>${cols.map(a => `<th>${a === 'ε' ? '<span style="color:var(--accent2)">ε</span>' : a}</th>`).join('')}</tr></thead><tbody>`;
  states.forEach(s => {
    const isHl = hlSet.has(s);
    const prefix = (s === start ? '→' : '') + (finals.includes(s) ? '*' : '');
    h += `<tr class="${isHl ? 'hl-active' : ''}"><td>${prefix ? `<span style="color:var(--accent2);margin-right:4px;">${prefix}</span>` : ''}${s}</td>`;
    cols.forEach(sym => {
      const dests = (trans[s]?.[sym] || []);
      const isCellHl = isHl && sym === highlightSym;
      h += `<td class="${isCellHl ? 'cell-highlight' : ''}">${dests.length ? dests.join(',') : '—'}</td>`;
    });
    h += '</tr>';
  });
  h += '</tbody></table>';
  const el = document.getElementById('_tabNfaTbl');
  if (el) el.innerHTML = h;
}

/* ── Tab-mode: render DFA graph into tab pane ── */
function _renderTabDFAGraph(frame) {
  if (!frame || !frame.dfaNodes || !_lDfa) return;
  const dfaStart = _lDfa.dfaStates[0];
  const rawNodes = [], finalIds = [], deadIds = [];
  frame.dfaNodes.forEach(({ isFinal }, id) => {
    if (id === '__ghost__') return;
    rawNodes.push({ id });
    if (isFinal) finalIds.push(id);
    if (id === '∅' || id === 'qd') deadIds.push(id);
  });
  const rawEdges = [...(frame.dfaEdges?.values() || [])];
  const box = document.getElementById('_tabDfaGraph');
  if (!box) return;
  box.innerHTML = '';
  box.style.cssText = 'width:100%;height:100%;min-height:280px;overflow:hidden;position:relative;';
  const net = drawGraph(rawNodes, rawEdges, '_tabDfaGraph', dfaStart, finalIds, deadIds);
  box.style.height = '100%';
  const vn = box.querySelector('div[style]');
  if (vn) { vn.style.height = '100%'; vn.style.minHeight = '280px'; }
  box.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
  if (net) {
    setTimeout(() => { try { net.fit({ animation:{ duration:400, easingFunction:'easeInOutQuad' } }); } catch(_){} }, 250);
    if (frame.activeNode) {
      try {
        net.body.data.nodes.update({
          id: frame.activeNode,
          color: { background:'#7c3aed', border:'#c4b5fd', highlight:{ background:'#9d5cff', border:'#e0d0ff' }, hover:{ background:'#8b46f5', border:'#c4b5fd' } },
          shadow: { enabled:true, color:'rgba(167,139,250,0.6)', size:22, x:0, y:0 },
          font: { color:'#ffffff', size:14, bold:true },
        });
        net.redraw();
      } catch(_) {}
    }
  }
  _lTabDfaNet = net;
}

/* ── Tab-mode: render DFA table into tab pane ── */
function _renderTabDFATable(frame) {
  if (!frame || !_lDfa) return;
  const wrap = document.getElementById('_tabDfaTbl');
  if (!wrap) return;
  if (!frame.tableRows || !frame.tableRows.length) {
    wrap.innerHTML = '<p style="font-family:\'Space Mono\',monospace;font-size:12px;color:var(--text-muted);padding:12px;">Table fills as you step forward.</p>';
    return;
  }
  const alpha = _lDfa.alphabet;
  let h = `<table class="learn-dfa-tbl"><thead><tr><th>DFA State</th>${alpha.map(a => `<th>${a}</th>`).join('')}</tr></thead><tbody>`;
  frame.tableRows.forEach((row, ri) => {
    const isActive = row.state === frame.activeNode;
    const delay = ri * 60;
    const style = ` style="animation-delay:${delay}ms"`;
    h += `<tr class="${isActive ? 'active-row' : 'new-row'}"${isActive ? '' : style}><td>${row.state}</td>${alpha.map(a => `<td>${row.cells[a] || '—'}</td>`).join('')}</tr>`;
  });
  h += '</tbody></table>';
  wrap.innerHTML = h;
}

/* ── Expose tab nets globally for fit on tab switch ── */
let _lTabNfaNet = null, _lTabDfaNet = null;

/* ── Strip indicator update ── */
function _l4UpdateActiveCells(frame) {
  if (!frame) return;
  const type = frame.stepType;

  // Pulse dot
  const nfaPulse = document.getElementById('l4NfaPulse');
  if (nfaPulse) {
    if (type === 'init' || type === 'processing' || frame.highlightSymbol) {
      nfaPulse.style.background = 'var(--accent)';
      nfaPulse.style.boxShadow  = '0 0 6px var(--accent)';
      nfaPulse.style.animation  = 'pulseAnim 1s ease infinite';
    } else {
      nfaPulse.style.background = 'rgba(0,212,255,0.3)';
      nfaPulse.style.boxShadow  = 'none';
      nfaPulse.style.animation  = 'none';
    }
  }

  // Show/hide DFA table overlay + scanline on DFA area
  const overlay = document.getElementById('lmDfaTableOverlay');
  if (overlay) {
    const showTable = (_lDfaTblManual !== null) ? _lDfaTblManual : (frame.tableRows && frame.tableRows.length > 0);
    const wasVisible = overlay.classList.contains('visible');
    overlay.classList.toggle('visible', showTable);
    // Refit DFA graph after overlay transition if visibility changed
    if (wasVisible !== showTable) {
      setTimeout(() => {
        try { if (window._lDfaNet) window._lDfaNet.fit({ animation: { duration: 250, easingFunction: 'easeInOutQuad' } }); } catch(_) {}
      }, 450);
    }
  }
  // Trigger scanline shimmer on DFA area when a new state/transition is added
  const dfaAreaEl = document.getElementById('lmDfaArea');
  if (dfaAreaEl && (frame.highlightSymbol || frame.stepType === 'processing')) {
    dfaAreaEl.classList.remove('scanning');
    void dfaAreaEl.offsetWidth;
    dfaAreaEl.classList.add('scanning');
    setTimeout(() => dfaAreaEl.classList.remove('scanning'), 1600);
  }

  // NFA strip glow
  const nfaWrap = document.getElementById('lmNfaGraphWrap');
  if (nfaWrap) {
    const isNfaActive = type === 'init' || type === 'processing' || !!frame.highlightSymbol;
    nfaWrap.style.boxShadow = isNfaActive
      ? 'inset 0 0 0 2px rgba(0,212,255,0.35)' : 'none';
  }
  const nfaTblWrap = document.getElementById('lmNfaTableWrap');
  if (nfaTblWrap) {
    const isNfaTblActive = type === 'processing' || !!frame.highlightSymbol;
    nfaTblWrap.style.boxShadow = isNfaTblActive
      ? 'inset 0 0 0 2px rgba(0,212,255,0.35)' : 'none';
  }

  // DFA area glow
  const dfaArea = document.getElementById('lmDfaArea');
  if (dfaArea) {
    const isDfaActive = type === 'dead' || type === 'done' || !!frame.highlightSymbol;
    dfaArea.style.boxShadow = isDfaActive
      ? 'inset 0 0 0 2px rgba(124,58,237,0.45)' : 'none';
  }

  // Step banner colour
  const banner = document.getElementById('lmStepBanner');
  if (banner) {
    let bg = 'rgba(0,212,255,0.05)';
    if (type === 'done')        bg = 'rgba(16,185,129,0.08)';
    else if (type === 'dead')   bg = 'rgba(239,68,68,0.06)';
    else if (type === 'processing' || frame.highlightSymbol) bg = 'rgba(124,58,237,0.07)';
    banner.style.setProperty('--lm-banner-bg', bg);
  }

  // Strip items
  const strips = {
    'lstrip-nfa-graph': (type === 'init' || type === 'processing'),
    'lstrip-nfa-table': (type === 'processing' || !!frame.highlightSymbol),
    'lstrip-dfa-graph': (type === 'dead' || type === 'done' || !!frame.highlightSymbol),
    'lstrip-dfa-table': (!!frame.tableRows?.length),
  };
  Object.entries(strips).forEach(([id, active]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.color = active ? (id.includes('dfa') ? '#a78bfa' : 'var(--accent)') : 'var(--text-muted)';
    el.style.background = active
      ? (id.includes('dfa') ? 'rgba(124,58,237,0.07)' : 'rgba(0,212,255,0.05)')
      : 'transparent';
    const dot = el.querySelector('.nfa-dot, .dfa-dot');
    if (dot && active) {
      dot.style.background = id.includes('dfa') ? '#a78bfa' : 'var(--accent)';
      dot.style.boxShadow  = id.includes('dfa') ? '0 0 5px #a78bfa' : '0 0 5px var(--accent)';
    } else if (dot) {
      dot.style.background = '';
      dot.style.boxShadow = '';
    }
  });
}

/* ═══════════════════════════════════════════════════════
   FULLSCREEN MODAL — guaranteed z-index 19000
   Works for both NFA and DFA graphs
═══════════════════════════════════════════════════════ */
function _openLearnModal(redrawFn, title) {
  if (!redrawFn) return;

  /* Remove any existing modal */
  const existing = document.getElementById('_learnFsModal');
  if (existing) existing.remove();

  /* Pre-calculate canvas dimensions from viewport — avoids 0×0 paint timing bug */
  const HDR_H = 50; // header height in px
  const canvasW = Math.round(window.innerWidth  * 0.94);
  const canvasH = Math.round(window.innerHeight * 0.90) - HDR_H;

  /* Overlay */
  const overlay = document.createElement('div');
  overlay.id = '_learnFsModal';
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '19000',
    background: 'rgba(0,0,0,0.86)',
    backdropFilter: 'blur(10px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  });

  /* Box */
  const box = document.createElement('div');
  Object.assign(box.style, {
    position: 'relative',
    width: canvasW + 'px',
    height: (canvasH + HDR_H) + 'px',
    background: 'var(--bg-card)',
    border: '1px solid rgba(124,58,237,0.4)',
    borderRadius: '16px',
    display: 'flex', flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 0 80px rgba(0,0,0,0.6), 0 0 40px rgba(124,58,237,0.15)',
    transform: 'scale(0.93)', opacity: '0',
    transition: 'transform 0.25s cubic-bezier(0.34,1.2,0.64,1), opacity 0.2s ease',
  });

  /* Header */
  const hdr = document.createElement('div');
  Object.assign(hdr.style, {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '12px 20px', borderBottom: '1px solid var(--border)',
    flexShrink: '0', height: HDR_H + 'px', boxSizing: 'border-box',
    background: 'var(--bg-card)',
  });
  hdr.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;">
      <span style="font-family:\'Space Mono\',monospace;font-size:12px;color:var(--accent);font-weight:700;letter-spacing:1px;">${title || 'Graph'}</span>
      <span style="font-family:\'Space Mono\',monospace;font-size:9px;color:var(--text-muted);letter-spacing:1px;">DRAG • SCROLL TO ZOOM • DBL-CLICK TO FIT</span>
    </div>`;

  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕ Close';
  Object.assign(closeBtn.style, {
    background: 'var(--bg-mid)', border: '1px solid var(--border)',
    borderRadius: '8px', color: 'var(--text-muted)',
    fontFamily: "'Space Mono', monospace", fontSize: '11px',
    letterSpacing: '1px', padding: '7px 16px', cursor: 'pointer',
    transition: 'all 0.2s', flexShrink: '0',
  });
  closeBtn.onmouseover = () => { closeBtn.style.borderColor='var(--red)'; closeBtn.style.color='var(--red)'; };
  closeBtn.onmouseout  = () => { closeBtn.style.borderColor=''; closeBtn.style.color=''; };
  hdr.appendChild(closeBtn);

  /* Canvas — explicit pixel size set upfront so vis.js always gets a real container */
  const canvas = document.createElement('div');
  canvas.id = '_learnModalCanvas_' + Date.now();
  Object.assign(canvas.style, {
    display: 'block',
    width:  canvasW + 'px',
    height: canvasH + 'px',
    position: 'relative',
    overflow: 'hidden',
    flexShrink: '0',
  });

  box.appendChild(hdr);
  box.appendChild(canvas);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  /* Animate in */
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      box.style.transform = 'scale(1)';
      box.style.opacity   = '1';
    });
  });

  /* Draw graph — force a layout reflow first so vis.js sees real dimensions */
  function _doModalDraw() {
    // Force browser layout so clientWidth/clientHeight are non-zero
    void canvas.getBoundingClientRect();
    void canvas.offsetWidth;
    const modalNet = redrawFn(canvas);
    if (modalNet) {
      setTimeout(() => {
        try { modalNet.fit({ animation: { duration: 400, easingFunction: 'easeInOutQuad' } }); } catch(_) {}
      }, 300);
      canvas.addEventListener('dblclick', () => { try { modalNet.fit({ animation: true }); } catch(_) {} });
    }
  }
  // 200ms gives browser enough time to paint the DOM node before vis.js measures it
  setTimeout(_doModalDraw, 200);

  /* Dismiss */
  const dismiss = (e) => {
    if (e && e.target !== overlay && !closeBtn.contains(e.target)) return;
    box.style.transform = 'scale(0.94)';
    box.style.opacity   = '0';
    setTimeout(() => { if (overlay.parentNode) overlay.remove(); }, 250);
    document.removeEventListener('keydown', escH);
  };
  const escH = (e) => { if (e.key === 'Escape') { box.style.transform='scale(0.94)'; box.style.opacity='0'; setTimeout(()=>overlay.remove(),250); document.removeEventListener('keydown', escH); } };
  document.addEventListener('keydown', escH);
  closeBtn.addEventListener('click', () => { box.style.transform='scale(0.94)'; box.style.opacity='0'; setTimeout(()=>overlay.remove(),250); document.removeEventListener('keydown', escH); });
  overlay.addEventListener('click', dismiss);
}

/* ── Fullscreen launcher — builds the redrawFn for NFA or DFA ── */
function _l4Expand(which) {
  const isNfa = which === 'nfaGraph';
  const label = isNfa ? '✦ NFA Graph' : '✦ DFA — Subset Construction in Progress';

  const redrawFn = isNfa
    ? (canvasEl) => {
        if (!_lNfa) return null;
        const { states, alphabet, start, finals, trans } = _lNfa;
        const rawN = states.map(s => ({ id: s }));
        const rawE = [];
        [...alphabet, 'ε'].forEach(sym =>
          states.forEach(from =>
            (trans[from]?.[sym] || []).forEach(to => rawE.push({ from, to, label: sym }))
          )
        );
        canvasEl.id = '_fsNfa_' + Date.now();
        const net = drawGraph(rawN, rawE, canvasEl.id, start, finals);
        canvasEl.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
        return net;
      }
    : (canvasEl) => {
        const frame = lFrames[lIdx];
        if (!frame || !_lDfa) return null;
        const dfaStart = _lDfa.dfaStates[0];
        const rawNodes = [], finalIds = [], deadIds = [];
        frame.dfaNodes.forEach(({ isFinal }, id) => {
          if (id === '__ghost__') return;
          rawNodes.push({ id });
          if (isFinal) finalIds.push(id);
          if (id === '∅' || id === 'qd') deadIds.push(id);
        });
        const rawEdges = [...(frame.dfaEdges?.values() || [])];
        canvasEl.id = '_fsDfa_' + Date.now();
        const net = drawGraph(rawNodes, rawEdges, canvasEl.id, dfaStart, finalIds, deadIds);
        canvasEl.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
        if (net && frame.activeNode) {
          try {
            net.body.data.nodes.update({
              id: frame.activeNode,
              color: { background:'#7c3aed', border:'#a78bfa',
                       highlight:{ background:'#7c3aed', border:'#c4b5fd' },
                       hover:    { background:'#7c3aed', border:'#c4b5fd' } },
              shadow: { enabled:true, color:'#a78bfa', size:16, x:0, y:0 },
            });
            net.redraw();
          } catch(_){}
        }
        return net;
      };

  _openLearnModal(redrawFn, label);
}

/* ── Confetti burst on completion ── */
function _lBurst(cx, cy) {
  const colors = ['#00d4ff','#7c3aed','#10b981','#f59e0b','#ec4899','#a78bfa'];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('div');
    p.className = 'lm-particle';
    const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.5;
    const dist  = 80 + Math.random() * 120;
    p.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i%colors.length]};
      --px:${Math.cos(angle)*dist}px;--py:${Math.sin(angle)*dist - 40}px;
      animation-delay:${Math.random()*0.15}s;`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1500);
  }
}


/* ── DFA table overlay manual toggle ── */
let _lDfaTblManual = null; // null = auto, true/false = forced
function _lToggleDfaTable() {
  const overlay = document.getElementById('lmDfaTableOverlay');
  const btn = document.getElementById('lmDfaTblToggle');
  if (!overlay) return;
  const isVisible = overlay.classList.contains('visible');
  overlay.classList.toggle('visible', !isVisible);
  _lDfaTblManual = !isVisible;
  if (btn) btn.textContent = (!isVisible ? '⊟ δ-Table' : '⊞ δ-Table');
  // Refit DFA graph after overlay transition completes so it fills its new size
  setTimeout(() => {
    try { if (window._lDfaNet) window._lDfaNet.fit({ animation: { duration: 250, easingFunction: 'easeInOutQuad' } }); } catch(_) {}
  }, 450);
}

/* ── DFA Table fullscreen modal ── */
function _lExpandDfaTable() {
  const srcWrap = document.getElementById('learnDfaTblWrap');
  if (!srcWrap || !srcWrap.querySelector('table')) return; // nothing built yet

  const existing = document.getElementById('_learnDfaTblModal');
  if (existing) { existing.remove(); return; }

  const W = Math.round(window.innerWidth  * 0.88);
  const H = Math.round(window.innerHeight * 0.86);

  const overlay = document.createElement('div');
  overlay.id = '_learnDfaTblModal';
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '19000',
    background: 'rgba(0,0,0,0.86)', backdropFilter: 'blur(10px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  });

  const box = document.createElement('div');
  Object.assign(box.style, {
    width: W + 'px', height: H + 'px',
    background: 'var(--bg-card)',
    border: '1px solid rgba(124,58,237,0.4)',
    borderRadius: '16px', display: 'flex', flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 0 80px rgba(0,0,0,0.6), 0 0 40px rgba(124,58,237,0.15)',
    transform: 'scale(0.93)', opacity: '0',
    transition: 'transform 0.25s cubic-bezier(0.34,1.2,0.64,1), opacity 0.2s ease',
  });

  const hdr = document.createElement('div');
  Object.assign(hdr.style, {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '12px 20px', borderBottom: '1px solid var(--border)',
    flexShrink: '0', background: 'var(--bg-card)',
  });
  hdr.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;">
      <div style="width:8px;height:8px;border-radius:50%;background:#a78bfa;"></div>
      <span style="font-family:'Space Mono',monospace;font-size:12px;color:#a78bfa;font-weight:700;letter-spacing:1px;">DFA Transition Table</span>
    </div>`;

  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕ Close';
  Object.assign(closeBtn.style, {
    background: 'var(--bg-mid)', border: '1px solid var(--border)',
    borderRadius: '8px', color: 'var(--text-muted)',
    fontFamily: "'Space Mono', monospace", fontSize: '11px',
    letterSpacing: '1px', padding: '7px 16px', cursor: 'pointer',
    transition: 'all 0.2s',
  });
  closeBtn.onmouseover = () => { closeBtn.style.borderColor='var(--red)'; closeBtn.style.color='var(--red)'; };
  closeBtn.onmouseout  = () => { closeBtn.style.borderColor=''; closeBtn.style.color=''; };
  hdr.appendChild(closeBtn);

  const body = document.createElement('div');
  Object.assign(body.style, {
    flex: '1', overflowY: 'auto', padding: '16px 20px',
  });
  // Clone current table content into modal
  body.innerHTML = srcWrap.innerHTML;
  // Scale up table font slightly for readability
  const tbl = body.querySelector('table');
  if (tbl) { tbl.style.fontSize = '13px'; tbl.style.width = '100%'; }

  box.appendChild(hdr);
  box.appendChild(body);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  requestAnimationFrame(() => requestAnimationFrame(() => {
    box.style.transform = 'scale(1)';
    box.style.opacity   = '1';
  }));

  const closeModal = () => {
    box.style.transform = 'scale(0.94)'; box.style.opacity = '0';
    setTimeout(() => { if (overlay.parentNode) overlay.remove(); }, 250);
    document.removeEventListener('keydown', escH);
  };
  const escH = (e) => { if (e.key === 'Escape') closeModal(); };
  document.addEventListener('keydown', escH);
  closeBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
}

/* ── Render NFA graph ── */
function _renderLearnNFAGraph() {
  if (!_lNfa) return;
  const { states, alphabet, start, finals, trans } = _lNfa;
  const rawN = states.map(s => ({ id: s }));
  const rawE = [];
  const allSyms = [...alphabet, 'ε'];
  states.forEach(from => allSyms.forEach(sym =>
    (trans[from]?.[sym] || []).forEach(to => rawE.push({ from, to, label: sym }))
  ));
  const box = document.getElementById('learnNfaGraph');
  if (!box) return;
  // Destroy existing network to prevent stale canvases
  if (_lNfaNet) { try { _lNfaNet.destroy(); } catch(_){} _lNfaNet = null; }
  box.innerHTML = '';
  box.style.cssText = 'width:100%;height:100%;min-height:100%;overflow:hidden;position:relative;';
  // Force browser to compute the container's real dimensions before vis.js
  void box.offsetWidth; void box.offsetHeight;
  _lNfaNet = drawGraph(rawN, rawE, 'learnNfaGraph', start, finals);
  box.style.height = '100%'; box.style.minHeight = '100%';
  const vnNfa = box.querySelector('div[style]');
  if (vnNfa) { vnNfa.style.height = '100%'; vnNfa.style.minHeight = '100%'; }
  box.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
  if (_lNfaNet) setTimeout(() => { try { _lNfaNet.fit({ animation:{ duration:300, easingFunction:'easeInOutQuad' } }); } catch(_){} }, 200);
}

/* ── Render NFA table with highlighting ── */
function _renderLearnNFATable(highlightStates, highlightSym) {
  if (!_lNfa) return;
  const { states, alphabet, start, finals, trans } = _lNfa;
  const hasEps = states.some(s => (trans[s]?.['ε'] || []).length > 0);
  const cols = hasEps ? [...alphabet, 'ε'] : alphabet;
  const hlSet = new Set(highlightStates || []);

  let h = `<table class="learn-nfa-tbl"><thead><tr><th>State</th>${cols.map(a => `<th>${a === 'ε' ? '<span style="color:var(--accent2)">ε</span>' : a}</th>`).join('')}</tr></thead><tbody>`;
  states.forEach(s => {
    let lbl = s;
    if (finals.includes(s)) lbl = '* ' + lbl;
    if (s === start) lbl = '→ ' + lbl;
    const rowHl = hlSet.has(s) ? ' class="hl-active"' : '';
    h += `<tr${rowHl}><td style="text-align:left;font-family:\'Space Mono\',monospace;font-size:12px;padding:7px 12px;color:var(--text-muted)">${lbl}</td>`;
    h += cols.map(a => {
      const cellHl = hlSet.has(s) && highlightSym && a === highlightSym ? ' class="cell-highlight"' : '';
      return `<td${cellHl}>${(trans[s]?.[a] || []).join(',') || '—'}</td>`;
    }).join('');
    h += '</tr>';
  });
  h += '</tbody></table>';
  document.getElementById('learnNfaTbl').innerHTML = h;
}

/* ── Render DFA graph — uses drawGraph, fills the big lm-dfa-area ── */
function _renderLearnDFAGraph(frame) {
  if (!frame || !frame.dfaNodes || !_lDfa) return;
  const dfaStart = _lDfa.dfaStates[0];

  const rawNodes = [], finalIds = [], deadIds = [];
  frame.dfaNodes.forEach(({ isFinal }, id) => {
    if (id === '__ghost__') return;
    rawNodes.push({ id });
    if (isFinal) finalIds.push(id);
    if (id === '∅' || id === 'qd') deadIds.push(id);
  });
  const rawEdges = [...(frame.dfaEdges?.values() || [])];

  const cont = document.getElementById('learnDfaGraph');
  if (!cont) return;
  // Destroy existing network to prevent stale canvases
  if (_lDfaNet) { try { _lDfaNet.destroy(); } catch(_){} _lDfaNet = null; }
  cont.innerHTML = '';
  /* Let CSS control sizing — only set position/overflow */
  cont.style.cssText = 'width:100%;height:100%;overflow:hidden;position:relative;';
  // Force browser to compute the container's real dimensions before vis.js
  void cont.offsetWidth; void cont.offsetHeight;

  _lDfaNet = drawGraph(rawNodes, rawEdges, 'learnDfaGraph', dfaStart, finalIds, deadIds);
  /* Remove any expand btn injected by drawGraph */
  cont.querySelectorAll('.graph-expand-btn').forEach(b => b.remove());
  /* Force vis.js internal container to fill wrapper */
  const vn = cont.querySelector('div[style]');
  if (vn) { vn.style.cssText = 'width:100% !important;height:100% !important;'; }
  if (_lDfaNet && !frame.activeNode) {
    setTimeout(() => { try { _lDfaNet.fit({ animation:{ duration:400, easingFunction:'easeInOutQuad' } }); } catch(_){} }, 250);
  }

  /* Highlight active node with vivid purple glow */
  if (_lDfaNet && frame.activeNode) {
    try {
      _lDfaNet.body.data.nodes.update({
        id: frame.activeNode,
        color: { background:'#7c3aed', border:'#c4b5fd',
                 highlight:{ background:'#9d5cff', border:'#e0d0ff' },
                 hover:    { background:'#8b46f5', border:'#c4b5fd' } },
        shadow: { enabled:true, color:'rgba(167,139,250,0.6)', size:22, x:0, y:0 },
        font:   { color:'#ffffff', size:14, bold:true },
      });
      _lDfaNet.redraw();
      /* Smooth focus on the active node */
      setTimeout(() => {
        try { _lDfaNet.focus(frame.activeNode, { scale:1.1, animation:{ duration:500, easingFunction:'easeInOutQuad' } }); } catch(_){}
      }, 300);
    } catch(_) {}
  }
}

/* ── Render DFA table with highlighting ── */
function _renderLearnDFATable(frame) {
  const wrap = document.getElementById('learnDfaTblWrap');
  if (!frame || !frame.tableRows || !frame.tableRows.length) {
    wrap.innerHTML = '<p style="font-family:\'Space Mono\',monospace;font-size:12px;color:var(--text-muted);">Table fills as you step forward.</p>';
    return;
  }
  const alpha = _lDfa.alphabet;
  let h = `<table class="learn-dfa-tbl"><thead><tr><th>DFA State</th>${alpha.map(a => `<th>${a}</th>`).join('')}</tr></thead><tbody>`;
  frame.tableRows.forEach((row, ri) => {
    const isActive = row.state === frame.activeNode;
    const delay = ri * 60;
    const style = ` style="animation-delay:${delay}ms"`;
    h += `<tr class="${isActive ? 'active-row' : 'new-row'}"${isActive ? '' : style}><td>${row.state}</td>${alpha.map(a => `<td>${row.cells[a] || '—'}</td>`).join('')}</tr>`;
  });
  h += '</tbody></table>';
  wrap.innerHTML = h;
}

/* ── Build detail box content ── */
function _renderLearnDetailBox(frame) {
  const box = document.getElementById('learnDetailBox');
  if (!box || !_lNfa) { if (box) box.innerHTML = ''; return; }

  const { states, alphabet, finals, trans } = _lNfa;

  if (frame.stepType === 'init') {
    const startState = _lNfa.start;
    const isFinal = finals.includes(startState);
    box.innerHTML = `
      <div class="learn-detail-box">
        <div class="detail-label">Initial DFA State Breakdown</div>
        <div class="nfa-states-list">
          <span class="nfa-state-chip chip-active${isFinal ? ' chip-final' : ''}">${startState}${isFinal ? ' ⭐' : ''}</span>
        </div>
        <div style="margin-top:8px;">
          The first DFA state is <b style="color:var(--accent)">{${startState}}</b>${isFinal ? ' — this is also a <b style="color:var(--accent3)">final state</b> since it contains NFA final state ' + startState : ''}.
          <br>This state is added to the <b>processing queue</b>.
        </div>
      </div>`;
  } else if (frame.stepType === 'processing' && frame.dfaStateName) {
    const nfaStates = frame.dfaStateName.replace(/[{}]/g, '').split(',');
    box.innerHTML = `
      <div class="learn-detail-box">
        <div class="detail-label">NFA States in This DFA State</div>
        <div class="nfa-states-list">
          ${nfaStates.map(s => `<span class="nfa-state-chip chip-active${finals.includes(s) ? ' chip-final' : ''}">${s}${finals.includes(s) ? ' ⭐' : ''}</span>`).join('')}
        </div>
        <div style="margin-top:8px;">
          We will compute <b>δ(${frame.dfaStateName}, σ)</b> for each σ ∈ {${alphabet.join(', ')}}.
          For each symbol, we check what NFA transitions exist from each of these states.
        </div>
      </div>`;
  } else if (frame.highlightSymbol && frame.highlightNfaStates?.length) {
    const sym = frame.highlightSymbol;
    const srcStates = frame.highlightNfaStates;
    // Show per-state transitions
    const perState = srcStates.map(s => {
      const targets = trans[s]?.[sym] || [];
      return `<b>${s}</b> →<sub>${sym}</sub> ${targets.length ? '{' + targets.join(',') + '}' : '∅'}`;
    });
    box.innerHTML = `
      <div class="learn-detail-box">
        <div class="detail-label">Transition Breakdown: δ(${frame.dfaStateName || '?'}, ${sym})</div>
        <div style="margin:6px 0;">
          ${perState.map(p => `<div style="margin:3px 0;">• ${p}</div>`).join('')}
        </div>
        <div style="margin-top:8px;border-top:1px solid rgba(0,212,255,0.1);padding-top:8px;">
          <b>Union of results</b> = <span style="color:var(--accent3)">${frame.formula ? frame.formula.replace(/<[^>]+>/g, '').split('=').pop().trim() : '—'}</span>
        </div>
      </div>`;
  } else if (frame.stepType === 'done') {
    box.innerHTML = `
      <div class="learn-detail-box">
        <div class="detail-label">Conversion Summary</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;">
          <div style="text-align:center;padding:10px;border-radius:8px;background:rgba(0,212,255,0.06);border:1px solid rgba(0,212,255,0.1);">
            <div style="font-size:22px;font-weight:700;color:var(--accent);">${_lDfa.dfaStates.length}</div>
            <div style="font-size:10px;letter-spacing:1px;color:var(--text-muted);margin-top:2px;">DFA STATES</div>
          </div>
          <div style="text-align:center;padding:10px;border-radius:8px;background:rgba(245,158,11,0.06);border:1px solid rgba(245,158,11,0.1);">
            <div style="font-size:22px;font-weight:700;color:var(--accent3);">${_lDfa.dfaFinals.length}</div>
            <div style="font-size:10px;letter-spacing:1px;color:var(--text-muted);margin-top:2px;">FINAL STATES</div>
          </div>
        </div>
        <div style="margin-top:6px;">The DFA is now complete and deterministic — every state has exactly one transition per symbol.</div>
      </div>`;
  } else {
    box.innerHTML = '';
  }
}

/* ── Learn step navigation ── */
function lGoto(idx) {
  if (!lFrames.length) return;
  idx = Math.max(0, Math.min(idx, lFrames.length - 1));
  lIdx = idx;
  const frame = lFrames[idx];
  const total = lFrames.length;

  /* ── Top bar step counter ── */
  document.getElementById('learnStepNum').textContent = `STEP ${idx + 1} / ${total}`;

  /* ── Cinematic: step banner ── */
  const bannerType  = document.getElementById('learnStepNumBadge');
  const bannerTitle = document.getElementById('learnStepTitle');
  const explainEl   = document.getElementById('learnStepExplain');
  const detailEl    = document.getElementById('learnDetailBox');
  const fBar        = document.getElementById('lmFormulaBar');
  const fInner      = document.getElementById('learnFormula');

  if (bannerType)  bannerType.textContent  = `STEP ${idx + 1} / ${total}`;
  if (bannerTitle) {
    bannerTitle.style.animation = 'none';
    void bannerTitle.offsetWidth;
    bannerTitle.style.animation = 'stepSlideIn 0.3s cubic-bezier(0.22,1,0.36,1) both';
    bannerTitle.textContent = frame.title;
  }
  if (explainEl) {
    explainEl.classList.remove('anim-in');
    void explainEl.offsetWidth;
    explainEl.classList.add('anim-in');
    explainEl.innerHTML = frame.explain;
  }

  /* Formula bar */
  if (fBar && fInner) {
    if (frame.formula) {
      fInner.innerHTML = frame.formula;
      fBar.classList.add('open');
    } else {
      fBar.classList.remove('open');
    }
  }

  /* ── Legacy elements (tabbed view) ── */
  const legTitle   = document.getElementById('_legacyTitle');
  const legExplain = document.getElementById('_legacyExplain');
  const legFormula = document.getElementById('_legacyFormula');
  if (legTitle)   legTitle.textContent   = frame.title;
  if (legExplain) legExplain.innerHTML   = frame.explain;
  if (legFormula) {
    if (frame.formula) { legFormula.style.display='block'; legFormula.innerHTML=frame.formula; }
    else legFormula.style.display='none';
  }
  /* legacy step card anim */
  const stepCard = document.getElementById('learnStepCard');
  if (stepCard) { stepCard.classList.remove('step-animate'); void stepCard.offsetWidth; stepCard.classList.add('step-animate'); }

  /* ── Progress ── */
  document.getElementById('learnCounter').textContent = `Step ${idx + 1} / ${total}`;
  const pct = total > 1 ? ((idx / (total - 1)) * 100).toFixed(1) : '0';
  document.getElementById('lProgressBar').style.width = pct + '%';

  /* ── Buttons ── */
  document.getElementById('lPrevBtn').disabled = idx <= 0;
  document.getElementById('lNextBtn').disabled = idx >= total - 1;

  /* ── Render all panels ── */
  _renderLearnDetailBox(frame);
  if (detailEl) {
    // Mirror to cinematic detail box
    const lmDetail = document.getElementById('learnDetailBox');
    if (lmDetail && lmDetail !== detailEl) lmDetail.innerHTML = detailEl.innerHTML;
  }

  _renderLearnNFATable(frame.highlightNfaStates, frame.highlightSymbol);
  _renderLearnDFAGraph(frame);
  _renderLearnDFATable(frame);

  /* ── Also update tab-mode views if currently in tabs view ── */
  if (_l4ViewMode === 'tabs') {
    const activeTab = document.querySelector('.learn-tab.active');
    const activeTabId = activeTab ? activeTab.dataset.tab : '';
    if (activeTabId === 'nfa-table') _renderTabNFATable(frame.highlightNfaStates, frame.highlightSymbol);
    if (activeTabId === 'dfa-graph') _renderTabDFAGraph(frame);
    if (activeTabId === 'dfa-table') _renderTabDFATable(frame);
    // Always update inactive tab data so it's ready when switched to
    _renderTabNFATable(frame.highlightNfaStates, frame.highlightSymbol);
    _renderTabDFATable(frame);
    if (activeTabId === 'dfa-graph' || activeTabId === 'nfa-graph') _renderTabDFAGraph(frame);
  }

  /* ── Cell highlight + strip animations ── */
  _l4UpdateActiveCells(frame);

  /* ── Auto-switch legacy tab ── */
  if (frame.stepType === 'init')          _activateLearnTab('nfa-graph');
  else if (frame.stepType === 'processing') _activateLearnTab('nfa-table');
  else if (frame.highlightSymbol)           _activateLearnTab('nfa-table');
  else if (frame.stepType === 'dead')       _activateLearnTab('dfa-graph');
  else if (frame.stepType === 'done')       _activateLearnTab('dfa-graph');

  /* ── Toast ── */
  if (frame.toastMsg) showLearnToast(frame.toastMsg, frame.toastType || '', 2200);

  /* ── Completion confetti ── */
  if (frame.stepType === 'done') {
    setTimeout(() => {
      const banner = document.getElementById('lmStepBanner');
      if (banner) {
        const r = banner.getBoundingClientRect();
        _lBurst(r.left + r.width / 2, r.top + r.height / 2);
      }
    }, 300);
  }

  /* ── Scroll explanation to top ── */
  const scrollEl = document.querySelector('.lm-step-explain-wrap');
  if (scrollEl) scrollEl.scrollTop = 0;
  const legScroll = document.querySelector('.learn-step-scroll');
  if (legScroll) legScroll.scrollTop = 0;

  if (idx >= total - 1 && lTimer) lTogglePlay();
}

function lStep(d) { lGoto(lIdx + d); }

function lTogglePlay() {
  const btn = document.getElementById('lPlayBtn');
  if (lTimer) {
    clearInterval(lTimer); lTimer = null;
    if (btn) { btn.textContent = '▶ Play'; btn.classList.remove('lplaying'); }
  } else {
    if (lIdx >= lFrames.length - 1) lGoto(0);
    if (btn) { btn.textContent = '⏸ Pause'; btn.classList.add('lplaying'); }
    lTimer = setInterval(() => {
      if (lIdx >= lFrames.length - 1) { lTogglePlay(); return; }
      lGoto(lIdx + 1);
    }, lSpeedMs);
  }
}

/* ════════════════════════════════════════
   HOOK INTO EXISTING convertBtn & INIT
════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {

  /* Sync textarea on every keyup in the table cells (delegated) */
  document.getElementById('transTableWrap').addEventListener('input', _syncTextarea);

  /* Initial rebuild if fields already populated (e.g. via URL example param) */
  const statesEl = document.getElementById('states');
  const alphaEl  = document.getElementById('alphabet');
  if (statesEl && statesEl.value && alphaEl && alphaEl.value) {
    rebuildTransitionTable();
  }

  /* Watch for example loading via URL (?example=N) — load with enough delay
     for nfa-dfa.js to populate fields first */
  const urlEx = new URLSearchParams(location.search).get('example');
  if (urlEx && TABLE_EXAMPLES[urlEx]) {
    setTimeout(() => loadTableExample(parseInt(urlEx)), 100);
  }
});
