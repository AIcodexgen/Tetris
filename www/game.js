'use strict';

// ═══════════════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════════════
const COLS = 10;
const ROWS = 20;

// Classic, muted piece colours — no neon
const COLORS = {
  I: '#1a8f8f',
  O: '#8f8f00',
  T: '#7a1a7a',
  S: '#1a7a1a',
  Z: '#8f1a1a',
  J: '#1a1a8f',
  L: '#8f5500',
};

const BG_COLOR     = '#0d0d0d';
const GRID_COLOR   = '#1c1c1c';
const GHOST_ALPHA  = 0.22;

// SRS piece shapes — all 4 rotations pre-defined
const ROTATIONS = {
  I: [
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
    [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
    [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
  ],
  O: [
    [[0,1,1,0],[0,1,1,0],[0,0,0,0]],
    [[0,1,1,0],[0,1,1,0],[0,0,0,0]],
    [[0,1,1,0],[0,1,1,0],[0,0,0,0]],
    [[0,1,1,0],[0,1,1,0],[0,0,0,0]],
  ],
  T: [
    [[0,1,0],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,1],[0,1,0]],
    [[0,0,0],[1,1,1],[0,1,0]],
    [[0,1,0],[1,1,0],[0,1,0]],
  ],
  S: [
    [[0,1,1],[1,1,0],[0,0,0]],
    [[0,1,0],[0,1,1],[0,0,1]],
    [[0,0,0],[0,1,1],[1,1,0]],
    [[1,0,0],[1,1,0],[0,1,0]],
  ],
  Z: [
    [[1,1,0],[0,1,1],[0,0,0]],
    [[0,0,1],[0,1,1],[0,1,0]],
    [[0,0,0],[1,1,0],[0,1,1]],
    [[0,1,0],[1,1,0],[1,0,0]],
  ],
  J: [
    [[1,0,0],[1,1,1],[0,0,0]],
    [[0,1,1],[0,1,0],[0,1,0]],
    [[0,0,0],[1,1,1],[0,0,1]],
    [[0,1,0],[0,1,0],[1,1,0]],
  ],
  L: [
    [[0,0,1],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,0],[0,1,1]],
    [[0,0,0],[1,1,1],[1,0,0]],
    [[1,1,0],[0,1,0],[0,1,0]],
  ],
};

// SRS wall-kick data for JLSTZ
const KICKS_JLSTZ = {
  '0>1': [[-1,0],[-1,1],[0,-2],[-1,-2]],
  '1>0': [[ 1,0],[ 1,-1],[0, 2],[ 1, 2]],
  '1>2': [[ 1,0],[ 1,-1],[0, 2],[ 1, 2]],
  '2>1': [[-1,0],[-1, 1],[0,-2],[-1,-2]],
  '2>3': [[ 1,0],[ 1, 1],[0,-2],[ 1,-2]],
  '3>2': [[-1,0],[-1,-1],[0, 2],[-1, 2]],
  '3>0': [[-1,0],[-1,-1],[0, 2],[-1, 2]],
  '0>3': [[ 1,0],[ 1, 1],[0,-2],[ 1,-2]],
};

// SRS wall-kick data for I
const KICKS_I = {
  '0>1': [[-2,0],[ 1,0],[-2,-1],[ 1, 2]],
  '1>0': [[ 2,0],[-1,0],[ 2, 1],[-1,-2]],
  '1>2': [[-1,0],[ 2,0],[-1, 2],[ 2,-1]],
  '2>1': [[ 1,0],[-2,0],[ 1,-2],[-2, 1]],
  '2>3': [[ 2,0],[-1,0],[ 2, 1],[-1,-2]],
  '3>2': [[-2,0],[ 1,0],[-2,-1],[ 1, 2]],
  '3>0': [[ 1,0],[-2,0],[ 1,-2],[-2, 1]],
  '0>3': [[-1,0],[ 2,0],[-1, 2],[ 2,-1]],
};

// Original NES Tetris scoring (× level)
const LINE_SCORES = [0, 40, 100, 300, 1200];

// Drop speed in ms per row, indexed by (level − 1). Follows classic curve.
const SPEEDS = [
  800, 717, 633, 550, 467, 383, 300, 217, 133, 100,
   83,  83,  83,  67,  67,  67,  50,  50,  50,  33,
   33,  33,  33,  33,  33,  33,  33,  33,  33,  17,
];

// ═══════════════════════════════════════════════════════════════
//  7-BAG RANDOMISER
// ═══════════════════════════════════════════════════════════════
const PIECE_TYPES = ['I','O','T','S','Z','J','L'];

class Bag {
  constructor() { this._bag = []; }
  next() {
    if (this._bag.length === 0) {
      this._bag = [...PIECE_TYPES];
      for (let i = this._bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this._bag[i], this._bag[j]] = [this._bag[j], this._bag[i]];
      }
    }
    return this._bag.pop();
  }
}

// ═══════════════════════════════════════════════════════════════
//  TETRIS GAME
// ═══════════════════════════════════════════════════════════════
class Tetris {
  constructor() {
    // ── Canvas references ──────────────────────────────────
    this.canvas     = document.getElementById('game-canvas');
    this.ctx        = this.canvas.getContext('2d');
    this.holdCanvas = document.getElementById('hold-canvas');
    this.holdCtx    = this.holdCanvas.getContext('2d');
    this.nextCanvas = document.getElementById('next-canvas');
    this.nextCtx    = this.nextCanvas.getContext('2d');

    // ── UI elements ────────────────────────────────────────
    this.scoreEl      = document.getElementById('score');
    this.bestEl       = document.getElementById('best');
    this.levelEl      = document.getElementById('level');
    this.linesEl      = document.getElementById('lines');
    this.overlay      = document.getElementById('overlay');
    this.overlayTitle = document.getElementById('overlay-title');
    this.overlaySub   = document.getElementById('overlay-sub');
    this.overlayBtn   = document.getElementById('overlay-btn');

    // ── Persistent best score ──────────────────────────────
    this.best = parseInt(localStorage.getItem('tetris_best') || '0', 10);
    this.bestEl.textContent = this.best;

    // ── Layout (set by calcLayout) ─────────────────────────
    this.BLOCK = 24;
    this.MINI  = 16;
    this.PANEL_W = 72;

    this.calcLayout();

    // ── Game state ─────────────────────────────────────────
    this.state         = 'idle';
    this.board         = [];
    this.bag           = new Bag();
    this.preview       = [];
    this.current       = null;
    this.hold          = null;
    this.canHold       = true;
    this.score         = 0;
    this.level         = 1;
    this.lines         = 0;
    this.dropAcc       = 0;
    this.lockDelay     = 0;
    this.lockMoveCount = 0;
    this.isLocking     = false;
    this.lastTime      = 0;

    // ── Flash animation state ──────────────────────────────
    this.flashRows  = [];
    this.flashTimer = 0;
    this.FLASH_MS   = 160;

    this.loop = this._gameLoop.bind(this);

    this._showOverlay('TETRIS', 'Tap Start to play', 'START');
    this.overlayBtn.addEventListener('click', () => this._handleOverlayBtn());
    this._setupControls();
  }

  // ── Layout ────────────────────────────────────────────────
  calcLayout() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Reserve: stats bar ~44px, controls ~126px, vertical padding 4px
    const reservedH = 44 + 126 + 4;
    const reservedW_panels = Math.floor(vw * 0.38); // ~19% each side

    const maxBlockW = Math.floor((vw - reservedW_panels) / COLS);
    const maxBlockH = Math.floor((vh - reservedH) / ROWS);
    this.BLOCK   = Math.max(18, Math.min(30, Math.min(maxBlockW, maxBlockH)));
    this.PANEL_W = Math.floor((vw - this.BLOCK * COLS) / 2);
    this.MINI    = Math.max(12, Math.floor(this.PANEL_W / 5));

    // Size the board canvas
    this.canvas.width  = COLS * this.BLOCK;
    this.canvas.height = ROWS * this.BLOCK;

    // Size the side panel canvases
    const pw = this.PANEL_W - 4;
    this.holdCanvas.width  = pw;
    this.holdCanvas.height = Math.floor(pw * 0.8);
    this.nextCanvas.width  = pw;
    this.nextCanvas.height = Math.floor(pw * 0.8) * 3 + 8;
  }

  // ── Board ─────────────────────────────────────────────────
  _initBoard() {
    this.board = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
  }

  // ── Pieces ────────────────────────────────────────────────
  _makePiece(type) {
    const shape = ROTATIONS[type][0];
    const x = Math.floor((COLS - shape[0].length) / 2);
    const y = type === 'I' ? -1 : 0;
    return { type, rotation: 0, x, y };
  }

  _getShape(piece) {
    const rots = ROTATIONS[piece.type];
    return rots[piece.rotation % rots.length];
  }

  _spawnPiece() {
    while (this.preview.length < 3) this.preview.push(this.bag.next());
    this.current = this._makePiece(this.preview.shift());
    this.preview.push(this.bag.next());
    this.canHold       = true;
    this.isLocking     = false;
    this.lockDelay     = 0;
    this.lockMoveCount = 0;
    this.dropAcc       = 0;

    if (this._collides(this.current, 0, 0)) {
      this._gameOver();
    }
  }

  // ── Collision ─────────────────────────────────────────────
  _collides(piece, dx, dy, dr = 0) {
    const rots = ROTATIONS[piece.type];
    const newRot = ((piece.rotation + dr) % rots.length + rots.length) % rots.length;
    const shape  = rots[newRot];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = piece.x + c + dx;
        const ny = piece.y + r + dy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && this.board[ny][nx] !== null) return true;
      }
    }
    return false;
  }

  // ── Movement ──────────────────────────────────────────────
  moveLeft() {
    if (this.state !== 'playing' || !this.current) return;
    if (!this._collides(this.current, -1, 0)) {
      this.current.x--;
      this._resetLock();
    }
  }

  moveRight() {
    if (this.state !== 'playing' || !this.current) return;
    if (!this._collides(this.current, 1, 0)) {
      this.current.x++;
      this._resetLock();
    }
  }

  softDrop() {
    if (this.state !== 'playing' || !this.current) return;
    if (!this._collides(this.current, 0, 1)) {
      this.current.y++;
      this.score += 1;
      this.dropAcc   = 0;
      this.isLocking = false;
      this.lockDelay = 0;
    }
  }

  hardDrop() {
    if (this.state !== 'playing' || !this.current) return;
    let dropped = 0;
    while (!this._collides(this.current, 0, dropped + 1)) dropped++;
    this.current.y += dropped;
    this.score += dropped * 2;
    this._lockPiece();
  }

  rotateCW()  { this._rotate( 1); }
  rotateCCW() { this._rotate(-1); }

  _rotate(dir) {
    if (this.state !== 'playing' || !this.current) return;
    const p       = this.current;
    const rotLen  = ROTATIONS[p.type].length;
    const from    = p.rotation;
    const to      = ((from + dir) % rotLen + rotLen) % rotLen;

    // Try unassisted rotation first
    if (!this._collides(p, 0, 0, dir)) {
      p.rotation = to;
      this._resetLock();
      return;
    }

    // SRS wall kicks
    const kicks = p.type === 'I' ? KICKS_I : (p.type === 'O' ? null : KICKS_JLSTZ);
    if (!kicks) return;
    const key   = `${from}>${to}`;
    const tests = kicks[key] || [];
    for (const [kx, ky] of tests) {
      if (!this._collides({ ...p, rotation: to }, kx, ky)) {
        p.rotation = to;
        p.x += kx;
        p.y += ky;
        this._resetLock();
        return;
      }
    }
  }

  holdPiece() {
    if (this.state !== 'playing' || !this.current || !this.canHold) return;
    const savedType = this.current.type;
    if (this.hold !== null) {
      this.current = this._makePiece(this.hold);
    } else {
      this.current = this._makePiece(this.preview.shift());
      this.preview.push(this.bag.next());
    }
    this.hold          = savedType;
    this.canHold       = false;
    this.dropAcc       = 0;
    this.isLocking     = false;
    this.lockDelay     = 0;
    this.lockMoveCount = 0;
  }

  _resetLock() {
    if (this.isLocking && this.lockMoveCount < 15) {
      this.lockDelay = 0;
      this.lockMoveCount++;
    }
  }

  // ── Ghost ─────────────────────────────────────────────────
  _ghostY() {
    if (!this.current) return 0;
    let dy = 0;
    while (!this._collides(this.current, 0, dy + 1)) dy++;
    return this.current.y + dy;
  }

  // ── Lock & clear ──────────────────────────────────────────
  _lockPiece() {
    const p     = this.current;
    const shape = this._getShape(p);
    let topOut  = false;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const ny = p.y + r;
        const nx = p.x + c;
        if (ny < 0) { topOut = true; continue; }
        this.board[ny][nx] = COLORS[p.type];
      }
    }
    if (topOut) { this._gameOver(); return; }
    this._clearLines();
    this._spawnPiece();
  }

  _clearLines() {
    const full = [];
    for (let r = 0; r < ROWS; r++) {
      if (this.board[r].every(c => c !== null)) full.push(r);
    }
    if (full.length === 0) return;

    // Remove rows immediately (simple classic behaviour)
    for (const r of full.slice().reverse()) {
      this.board.splice(r, 1);
      this.board.unshift(new Array(COLS).fill(null));
    }

    this.score += LINE_SCORES[full.length] * this.level;
    this.lines += full.length;
    this.level  = Math.floor(this.lines / 10) + 1;
    this._updateUI();
  }

  // ── Game flow ─────────────────────────────────────────────
  _start() {
    this._initBoard();
    this.score         = 0;
    this.level         = 1;
    this.lines         = 0;
    this.hold          = null;
    this.canHold       = true;
    this.bag           = new Bag();
    this.preview       = [this.bag.next(), this.bag.next(), this.bag.next()];
    this.dropAcc       = 0;
    this.isLocking     = false;
    this.lockDelay     = 0;
    this.lockMoveCount = 0;
    this._updateUI();
    this.state = 'playing';
    this._hideOverlay();
    this._spawnPiece();
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  _pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this._showOverlay('PAUSED', '', 'RESUME');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this._hideOverlay();
      this.lastTime = performance.now();
      requestAnimationFrame(this.loop);
    }
  }

  _gameOver() {
    this.state = 'over';
    if (this.score > this.best) {
      this.best = this.score;
      localStorage.setItem('tetris_best', String(this.best));
      this.bestEl.textContent = this.best;
    }
    this._showOverlay('GAME OVER', `Score: ${this.score}`, 'PLAY AGAIN');
  }

  _handleOverlayBtn() {
    if (this.state === 'idle' || this.state === 'over') {
      this._start();
    } else if (this.state === 'paused') {
      this._pause();
    }
  }

  _showOverlay(title, sub, btn) {
    this.overlayTitle.textContent = title;
    this.overlaySub.textContent   = sub;
    this.overlayBtn.textContent   = btn;
    this.overlay.classList.remove('hidden');
  }

  _hideOverlay() {
    this.overlay.classList.add('hidden');
  }

  _updateUI() {
    this.scoreEl.textContent = this.score;
    this.levelEl.textContent = this.level;
    this.linesEl.textContent = this.lines;
    this.bestEl.textContent  = Math.max(this.best, this.score);
  }

  // ── Game loop ─────────────────────────────────────────────
  _gameLoop(time) {
    if (this.state !== 'playing') return;

    const delta   = Math.min(time - this.lastTime, 100); // cap delta
    this.lastTime = time;

    const speed = SPEEDS[Math.min(this.level - 1, SPEEDS.length - 1)];

    this.dropAcc += delta;
    if (this.dropAcc >= speed) {
      this.dropAcc -= speed;
      if (!this._collides(this.current, 0, 1)) {
        this.current.y++;
        this.isLocking = false;
        this.lockDelay = 0;
      } else {
        this.isLocking = true;
      }
    }

    // Lock delay: 500ms
    if (this.isLocking) {
      this.lockDelay += delta;
      if (this.lockDelay >= 500) {
        this._lockPiece();
        requestAnimationFrame(this.loop);
        return;
      }
    }

    this._render();
    requestAnimationFrame(this.loop);
  }

  // ── Rendering ─────────────────────────────────────────────
  _render() {
    const ctx = this.ctx;
    const W   = this.canvas.width;
    const H   = this.canvas.height;
    const B   = this.BLOCK;

    // Background
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth   = 0.5;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * B, 0); ctx.lineTo(c * B, H); ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * B); ctx.lineTo(W, r * B); ctx.stroke();
    }

    // Locked board cells
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c]) this._drawBlock(ctx, c, r, this.board[r][c], B);
      }
    }

    if (this.current) {
      // Ghost piece
      const gy    = this._ghostY();
      const shape = this._getShape(this.current);
      if (gy !== this.current.y) {
        ctx.globalAlpha = GHOST_ALPHA;
        for (let r = 0; r < shape.length; r++) {
          for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c] && (this.current.y + r) !== (gy + r)) {
              this._drawBlock(ctx, this.current.x + c, gy + r, COLORS[this.current.type], B);
            }
          }
        }
        // draw ghost where it actually lands
        for (let r = 0; r < shape.length; r++) {
          for (let c = 0; c < shape[r].length; c++) {
            if (shape[r][c]) {
              this._drawBlock(ctx, this.current.x + c, gy + r, COLORS[this.current.type], B);
            }
          }
        }
        ctx.globalAlpha = 1;
      }

      // Active piece
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (shape[r][c] && this.current.y + r >= 0) {
            this._drawBlock(ctx, this.current.x + c, this.current.y + r, COLORS[this.current.type], B);
          }
        }
      }
    }

    this._renderHold();
    this._renderNext();
  }

  _drawBlock(ctx, col, row, color, size) {
    const x   = col * size;
    const y   = row * size;
    const pad = size > 20 ? 1 : 0;
    const s   = size - pad * 2;

    // Main fill
    ctx.fillStyle = color;
    ctx.fillRect(x + pad, y + pad, s, s);

    // Top-left highlight
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + pad, y + pad, s, Math.max(2, Math.floor(s * 0.12)));
    ctx.fillRect(x + pad, y + pad, Math.max(2, Math.floor(s * 0.12)), s);

    // Bottom-right shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    const sh = Math.max(2, Math.floor(s * 0.12));
    ctx.fillRect(x + pad, y + pad + s - sh, s, sh);
    ctx.fillRect(x + pad + s - sh, y + pad, sh, s);
  }

  _renderMiniPiece(ctx, canvas, type, dimmed) {
    const M    = this.MINI;
    const cw   = canvas.width;
    const ch   = canvas.height;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, cw, ch);
    if (!type) return;

    const shape = ROTATIONS[type][0];
    const cols  = shape[0].length;
    const rows  = shape.length;
    const offX  = Math.floor((cw - cols * M) / 2);
    const offY  = Math.floor((ch - rows * M) / 2);
    const color = dimmed ? '#444444' : COLORS[type];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!shape[r][c]) continue;
        const bx = offX + c * M;
        const by = offY + r * M;
        const p  = M > 14 ? 1 : 0;
        ctx.fillStyle = color;
        ctx.fillRect(bx + p, by + p, M - p * 2, M - p * 2);
        if (!dimmed) {
          ctx.fillStyle = 'rgba(255,255,255,0.15)';
          ctx.fillRect(bx + p, by + p, M - p * 2, Math.max(1, Math.floor((M - p * 2) * 0.15)));
        }
      }
    }
  }

  _renderHold() {
    this._renderMiniPiece(this.holdCtx, this.holdCanvas, this.hold, !this.canHold);
  }

  _renderNext() {
    const ctx    = this.nextCtx;
    const canvas = this.nextCanvas;
    const M      = this.MINI;
    const slotH  = Math.floor(canvas.height / 3);

    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < Math.min(3, this.preview.length); i++) {
      const type  = this.preview[i];
      const shape = ROTATIONS[type][0];
      const cols  = shape[0].length;
      const rows  = shape.length;
      const offX  = Math.floor((canvas.width - cols * M) / 2);
      const offY  = i * slotH + Math.floor((slotH - rows * M) / 2);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!shape[r][c]) continue;
          const bx = offX + c * M;
          const by = offY + r * M;
          const p  = M > 14 ? 1 : 0;
          ctx.fillStyle = COLORS[type];
          ctx.fillRect(bx + p, by + p, M - p * 2, M - p * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.15)';
          ctx.fillRect(bx + p, by + p, M - p * 2, Math.max(1, Math.floor((M - p * 2) * 0.15)));
        }
      }
    }
  }

  // ── Controls ──────────────────────────────────────────────
  _setupControls() {
    // Keyboard
    document.addEventListener('keydown', e => {
      switch (e.code) {
        case 'ArrowLeft':            e.preventDefault(); this.moveLeft();  break;
        case 'ArrowRight':           e.preventDefault(); this.moveRight(); break;
        case 'ArrowDown':            e.preventDefault(); this.softDrop();  break;
        case 'ArrowUp': case 'KeyX': e.preventDefault(); this.rotateCW();  break;
        case 'KeyZ':                 e.preventDefault(); this.rotateCCW(); break;
        case 'Space':                e.preventDefault(); this.hardDrop();  break;
        case 'KeyC': case 'ShiftLeft': e.preventDefault(); this.holdPiece(); break;
        case 'KeyP': case 'Escape':
          e.preventDefault();
          if (this.state === 'playing' || this.state === 'paused') this._pause();
          break;
      }
    });

    // On-screen buttons
    const btns = [
      ['btn-left',       () => this.moveLeft()],
      ['btn-right',      () => this.moveRight()],
      ['btn-down',       () => this.softDrop()],
      ['btn-drop',       () => this.hardDrop()],
      ['btn-rotate-cw',  () => this.rotateCW()],
      ['btn-rotate-ccw', () => this.rotateCCW()],
      ['btn-hold-btn',   () => this.holdPiece()],
      ['btn-pause',      () => {
        if (this.state === 'playing' || this.state === 'paused') this._pause();
      }],
    ];

    for (const [id, fn] of btns) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.addEventListener('touchstart', e => { e.preventDefault(); fn(); }, { passive: false });
      el.addEventListener('mousedown',  e => { e.preventDefault(); fn(); });
    }

    // Swipe / tap on the board canvas
    let tx = 0, ty = 0, tt = 0;
    this.canvas.addEventListener('touchstart', e => {
      e.preventDefault();
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
      tt = Date.now();
    }, { passive: false });

    this.canvas.addEventListener('touchend', e => {
      e.preventDefault();
      const dx   = e.changedTouches[0].clientX - tx;
      const dy   = e.changedTouches[0].clientY - ty;
      const dt   = Date.now() - tt;
      const dist = Math.hypot(dx, dy);

      if (dist < 12 && dt < 250) {
        this.rotateCW();
      } else if (Math.abs(dx) > Math.abs(dy)) {
        if (dx >  20) this.moveRight();
        else if (dx < -20) this.moveLeft();
      } else {
        if (dy >  20) this.softDrop();
        else if (dy < -40) this.hardDrop();
      }
    }, { passive: false });
  }
}

// ═══════════════════════════════════════════════════════════════
//  BOOT
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  new Tetris();
});
