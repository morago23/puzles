import { sound } from './audio.js';

// Dibuja un lado de pieza de puzle (0 = recto, 1 = saliente, -1 = entrante)
function traceEdge(ctx, x1, y1, x2, y2, type, tabRatio = 0.22) {
  if (type === 0) {
    ctx.lineTo(x2, y2);
    return;
  }
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // Normal perpendicular hacia "afuera" (sentido horario)
  const nx = uy * type;
  const ny = -ux * type;
  const t = len * tabRatio;

  const pt = (along, perp) => [x1 + ux * along + nx * perp, y1 + uy * along + ny * perp];

  const [a1x, a1y] = pt(len * 0.36, 0);
  const [c1x, c1y] = pt(len * 0.39, t * 0.04);
  const [c2x, c2y] = pt(len * 0.42, t * 0.32);
  const [n1x, n1y] = pt(len * 0.38, t * 0.56);

  const [c3x, c3y] = pt(len * 0.32, t * 0.96);
  const [c4x, c4y] = pt(len * 0.68, t * 0.96);
  const [n2x, n2y] = pt(len * 0.62, t * 0.56);

  const [c5x, c5y] = pt(len * 0.58, t * 0.32);
  const [c6x, c6y] = pt(len * 0.61, t * 0.04);
  const [a2x, a2y] = pt(len * 0.64, 0);

  ctx.lineTo(a1x, a1y);
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, n1x, n1y);
  ctx.bezierCurveTo(c3x, c3y, c4x, c4y, n2x, n2y);
  ctx.bezierCurveTo(c5x, c5y, c6x, c6y, a2x, a2y);
  ctx.lineTo(x2, y2);
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function buildPiecePath(ctx, ox, oy, pw, ph, edges, tabSize) {
  const ratio = Math.min(0.26, tabSize / Math.min(pw, ph) * 1.15);
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  traceEdge(ctx, ox, oy, ox + pw, oy, edges.top, ratio);
  traceEdge(ctx, ox + pw, oy, ox + pw, oy + ph, edges.right, ratio);
  traceEdge(ctx, ox + pw, oy + ph, ox, oy + ph, edges.bottom, ratio);
  traceEdge(ctx, ox, oy + ph, ox, oy, edges.left, ratio);
  ctx.closePath();
}

export class PuzzleEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks; // { onProgress, onComplete, onTrayChange, trayEl, onTrayHover }
    this.isHoveringTray = false;

    this.image = null;
    this.cols = 4;
    this.rows = 4;
    this.guideOpacity = 0.16;
    this.allowRotation = false;
    this.edgesOnlyTray = false;

    this.pieces = [];
    this.particles = [];
    this.board = { x: 0, y: 0, w: 0, h: 0, pw: 0, ph: 0, tab: 0 };
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = 0;
    this.viewH = 0;

    this.dragging = null; // { pointerId, cluster, offsetX, offsetY, startX, startY, moved, startRot }
    this.rafId = null;
    this.resizeTimer = null;
    this.isComplete = false;
    this.nextZ = 10;

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onResize = this._scheduleResize.bind(this);

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('resize', this._onResize);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('resize', this._onResize);
  }

  load({ image, cols, rows, guideOpacity = 0.16, allowRotation = false, savedState = null }) {
    this.image = image;
    this.cols = cols;
    this.rows = rows;
    this.guideOpacity = guideOpacity;
    this.allowRotation = allowRotation;
    this.edgesOnlyTray = false;
    this.isComplete = false;
    this.particles = [];
    this.dragging = null;
    this.nextZ = 10;

    this._computeBoardLayout();
    if (
      savedState &&
      savedState.cols === cols &&
      savedState.rows === rows &&
      Array.isArray(savedState.pieces) &&
      savedState.pieces.length === cols * rows
    ) {
      this._restorePieces(savedState);
    } else {
      this._generatePieces();
    }
    this._renderAllSprites();
    this._notifyTray();
    this._notifyProgress();
    this._requestDraw();
  }

  hasProgress() {
    return this.pieces.some((p) => !p.inTray || p.locked);
  }

  exportState() {
    if (!this.image || this.isComplete || this.pieces.length === 0) return null;
    const { x: bx, y: by, pw, ph } = this.board;
    return {
      cols: this.cols,
      rows: this.rows,
      guideOpacity: this.guideOpacity,
      allowRotation: this.allowRotation,
      edgesOnlyTray: this.edgesOnlyTray,
      nextZ: this.nextZ,
      pieces: this.pieces.map((p) => ({
        id: p.id,
        row: p.row,
        col: p.col,
        edges: p.edges,
        inTray: p.inTray,
        locked: p.locked,
        relX: pw > 0 ? Number(((p.x - bx) / pw).toFixed(4)) : 0,
        relY: ph > 0 ? Number(((p.y - by) / ph).toFixed(4)) : 0,
        z: p.z,
        rotation: p.rotation,
        groupId: p.groupId,
      })),
    };
  }

  setGuideOpacity(val) {
    this.guideOpacity = val;
    this._requestDraw();
    this._notifyStateChange();
  }

  setEdgesOnlyTray(val) {
    this.edgesOnlyTray = Boolean(val);
    this._notifyTray();
    this._notifyStateChange();
  }

  _computeBoardLayout() {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(300, rect.width || window.innerWidth);
    this.viewH = Math.max(260, rect.height || window.innerHeight - 180);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);

    if (!this.image) return;

    const imgAspect = this.image.naturalWidth / this.image.naturalHeight;
    const isNarrow = this.viewW < 500;
    const padX = isNarrow ? 12 : Math.max(24, this.viewW * 0.06);
    const padY = isNarrow ? 14 : Math.max(22, this.viewH * 0.07);
    const maxW = this.viewW - padX * 2;
    const maxH = this.viewH - padY * 2;

    let bw = maxW;
    let bh = bw / imgAspect;
    if (bh > maxH) {
      bh = maxH;
      bw = bh * imgAspect;
    }

    const bx = (this.viewW - bw) / 2;
    const by = (this.viewH - bh) / 2;
    const pw = bw / this.cols;
    const ph = bh / this.rows;
    const tab = Math.min(pw, ph) * 0.24;

    this.board = { x: bx, y: by, w: bw, h: bh, pw, ph, tab };
  }

  _scheduleResize() {
    if (!this.image || this.pieces.length === 0) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      this.resizeTimer = null;
      this.resize();
    }, 120);
  }

  resize() {
    if (!this.image || this.pieces.length === 0) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    if (this.dragging) {
      this.dragging = null;
      this._setTrayHover(false);
    }

    const oldBoard = { ...this.board };
    this._computeBoardLayout();

    // Reescalar posición de piezas sueltas y reanclar las colocadas
    for (const p of this.pieces) {
      if (p.locked) {
        p.x = this.board.x + p.col * this.board.pw;
        p.y = this.board.y + p.row * this.board.ph;
      } else if (!p.inTray && oldBoard.w > 0 && oldBoard.h > 0) {
        const relX = (p.x - oldBoard.x) / oldBoard.pw;
        const relY = (p.y - oldBoard.y) / oldBoard.ph;
        p.x = this.board.x + relX * this.board.pw;
        p.y = this.board.y + relY * this.board.ph;
      }
    }
    this._clampAllLooseClusters();

    this._renderAllSprites();
    this._notifyTray();
    this._requestDraw();
  }

  _restorePieces(savedState) {
    const { cols, rows } = this;
    this.edgesOnlyTray = Boolean(savedState.edgesOnlyTray);
    this.nextZ = Math.max(10, Number(savedState.nextZ) || 10);

    this.pieces = savedState.pieces.map((sp) => {
      const r = sp.row;
      const c = sp.col;
      const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      const locked = Boolean(sp.locked);
      const inTray = locked ? false : Boolean(sp.inTray);
      const rotation = this.allowRotation && !locked ? (Number(sp.rotation) || 0) % 4 : 0;
      let x = 0;
      let y = 0;
      if (locked) {
        x = this.board.x + c * this.board.pw;
        y = this.board.y + r * this.board.ph;
      } else if (!inTray) {
        x = this.board.x + (Number(sp.relX) || 0) * this.board.pw;
        y = this.board.y + (Number(sp.relY) || 0) * this.board.ph;
      }
      return {
        id: sp.id,
        row: r,
        col: c,
        edges: sp.edges,
        isEdge,
        inTray,
        locked,
        x,
        y,
        z: Number(sp.z) || 1,
        rotation,
        groupId: sp.groupId ?? sp.id,
        sprite: null,
        thumbCanvas: null,
        pad: 0,
      };
    });

    this._clampAllLooseClusters();
  }

  _generatePieces() {
    const { cols, rows } = this;
    // Aristas horizontales (entre filas) y verticales (entre columnas)
    const hEdges = Array.from({ length: rows - 1 }, () =>
      Array.from({ length: cols }, () => (Math.random() < 0.5 ? 1 : -1))
    );
    const vEdges = Array.from({ length: rows }, () =>
      Array.from({ length: cols - 1 }, () => (Math.random() < 0.5 ? 1 : -1))
    );

    const list = [];
    let id = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const top = r === 0 ? 0 : -hEdges[r - 1][c];
        const right = c === cols - 1 ? 0 : vEdges[r][c];
        const bottom = r === rows - 1 ? 0 : hEdges[r][c];
        const left = c === 0 ? 0 : -vEdges[r][c - 1];
        const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
        list.push({
          id: id++,
          row: r,
          col: c,
          edges: { top, right, bottom, left },
          isEdge,
          inTray: true,
          locked: false,
          x: 0,
          y: 0,
          z: 0,
          rotation: this.allowRotation ? 1 + Math.floor(Math.random() * 3) : 0,
          groupId: id - 1,
          sprite: null,
          thumbCanvas: null,
          pad: 0,
        });
      }
    }

    // Mezclar orden en la bandeja
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }

    this.pieces = list;
  }

  _renderAllSprites() {
    const { pw, ph, tab } = this.board;
    const pad = Math.ceil(tab * 1.15) + 4;
    const spriteW = Math.ceil(pw + pad * 2);
    const spriteH = Math.ceil(ph + pad * 2);

    const imgW = this.image.naturalWidth;
    const imgH = this.image.naturalHeight;
    const scaleX = imgW / this.board.w;
    const scaleY = imgH / this.board.h;

    for (const p of this.pieces) {
      p.pad = pad;
      const sc = document.createElement('canvas');
      sc.width = Math.max(1, Math.round(spriteW * this.dpr));
      sc.height = Math.max(1, Math.round(spriteH * this.dpr));
      const sctx = sc.getContext('2d');
      sctx.scale(this.dpr, this.dpr);

      // Clip con forma de pieza
      sctx.save();
      buildPiecePath(sctx, pad, pad, pw, ph, p.edges, tab);
      sctx.clip();

      // Dibujar porción exacta de la imagen recortando el rectángulo origen a los límites reales
      // (evita artefactos/duplicados de drawImage en Safari/WebKit cuando sx/sy son negativos o se salen).
      const rawSx = (p.col * pw - pad) * scaleX;
      const rawSy = (p.row * ph - pad) * scaleY;
      const rawSw = spriteW * scaleX;
      const rawSh = spriteH * scaleY;

      const srcX = Math.max(0, rawSx);
      const srcY = Math.max(0, rawSy);
      const srcRight = Math.min(imgW, rawSx + rawSw);
      const srcBottom = Math.min(imgH, rawSy + rawSh);
      const srcW = srcRight - srcX;
      const srcH = srcBottom - srcY;

      if (srcW > 0 && srcH > 0) {
        const dstX = (srcX - rawSx) / scaleX;
        const dstY = (srcY - rawSy) / scaleY;
        const dstW = srcW / scaleX;
        const dstH = srcH / scaleY;
        sctx.drawImage(this.image, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);
      }

      // Sutil bisel interno (luz arriba-izquierda)
      buildPiecePath(sctx, pad + 0.8, pad + 0.8, pw, ph, p.edges, tab);
      sctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      sctx.lineWidth = 2.4;
      sctx.stroke();

      // Sombra interna suave abajo-derecha
      buildPiecePath(sctx, pad - 0.8, pad - 0.8, pw, ph, p.edges, tab);
      sctx.strokeStyle = 'rgba(35, 26, 18, 0.22)';
      sctx.lineWidth = 2;
      sctx.stroke();
      sctx.restore();

      // Borde exterior nítido
      buildPiecePath(sctx, pad, pad, pw, ph, p.edges, tab);
      sctx.strokeStyle = 'rgba(35, 28, 20, 0.38)';
      sctx.lineWidth = 1.25;
      sctx.stroke();

      p.sprite = sc;

      // Miniatura para la bandeja (76×76 máx)
      if (!p.thumbCanvas) {
        const tc = document.createElement('canvas');
        const size = 76;
        tc.width = size * 2;
        tc.height = size * 2;
        tc.style.width = `${size}px`;
        tc.style.height = `${size}px`;
        const tctx = tc.getContext('2d');
        const fit = Math.min((tc.width - 10) / spriteW, (tc.height - 10) / spriteH);
        const dw = spriteW * fit;
        const dh = spriteH * fit;
        tctx.drawImage(sc, (tc.width - dw) / 2, (tc.height - dh) / 2, dw, dh);
        p.thumbCanvas = tc;
      }
    }
  }

  getTrayPieces() {
    return this.pieces.filter((p) => p.inTray && (!this.edgesOnlyTray || p.isEdge));
  }

  getTotalTrayCount() {
    return this.pieces.filter((p) => p.inTray).length;
  }

  getLockedCount() {
    return this.pieces.filter((p) => p.locked).length;
  }

  getLooseSingleCount() {
    const counts = new Map();
    for (const p of this.pieces) {
      if (p.inTray || p.locked) continue;
      counts.set(p.groupId, (counts.get(p.groupId) || 0) + 1);
    }
    let singles = 0;
    for (const c of counts.values()) {
      if (c === 1) singles++;
    }
    return singles;
  }

  returnLooseSinglesToTray() {
    const counts = new Map();
    for (const p of this.pieces) {
      if (p.inTray || p.locked) continue;
      counts.set(p.groupId, (counts.get(p.groupId) || 0) + 1);
    }
    let returned = 0;
    for (const p of this.pieces) {
      if (p.inTray || p.locked) continue;
      if (counts.get(p.groupId) === 1) {
        p.inTray = true;
        p.groupId = p.id;
        if (!this.allowRotation) p.rotation = 0;
        returned++;
      }
    }
    if (returned > 0) {
      this.dragging = null;
      this._setTrayHover(false);
      sound.playPickup();
      this._notifyTray();
      this._notifyStateChange();
      this._requestDraw();
    }
    return returned;
  }

  // Saca una pieza de la bandeja al tablero (por toque o arrastre)
  spawnFromTray(pieceId, clientX = null, clientY = null, startDragPointerId = null, deferTrayRender = false) {
    const p = this.pieces.find((item) => item.id === pieceId);
    if (!p || !p.inTray) return;

    p.inTray = false;
    p.z = ++this.nextZ;

    if (clientX !== null && clientY !== null) {
      const rect = this.canvas.getBoundingClientRect();
      p.x = clientX - rect.left - this.board.pw / 2;
      p.y = clientY - rect.top - this.board.ph / 2;
    } else {
      // Colocar en una posición visible cerca del centro o borde libre
      const jitterX = (Math.random() - 0.5) * Math.min(180, this.viewW * 0.25);
      const jitterY = (Math.random() - 0.5) * Math.min(140, this.viewH * 0.22);
      p.x = this.viewW / 2 - this.board.pw / 2 + jitterX;
      p.y = this.viewH / 2 - this.board.ph / 2 + jitterY;
    }
    this._clampPieceToView(p);
    sound.playPickup();

    if (startDragPointerId !== null && !this.dragging) {
      this.dragging = {
        pointerId: startDragPointerId,
        cluster: [p],
        anchor: p,
        offsetX: this.board.pw / 2,
        offsetY: this.board.ph / 2,
        startX: clientX || 0,
        startY: clientY || 0,
        moved: true, // ya viene arrastrada desde la bandeja
        fromTray: true,
        leftTray: false,
        needsTrayRender: deferTrayRender,
        startRot: p.rotation,
      };
    }

    if (!deferTrayRender) {
      this._notifyTray();
      this._notifyStateChange();
    }
    this._requestDraw();
  }

  shuffleLoose() {
    // Recoger grupos sueltos (manteniendo uniones ya hechas) y ordenarlos limpiamente
    // alrededor del perímetro del tablero en vez de amontonarlos al azar.
    const seenGroups = new Set();
    const clusters = [];
    for (const p of this.pieces) {
      if (p.locked || p.inTray || seenGroups.has(p.groupId)) continue;
      seenGroups.add(p.groupId);
      clusters.push(this._getCluster(p.groupId));
    }

    // Ordenar colocando primero bloques pequeños y luego grandes para mejor distribución
    clusters.sort((a, b) => a.length - b.length);

    if (clusters.length > 0) {
      const { x: bx, y: by, w: bw, h: bh, pw, ph } = this.board;
      const pad = 14;
      const stepX = Math.max(42, pw * 0.92);
      const stepY = Math.max(42, ph * 0.92);
      const slots = [];

      // Columnas limpias a izquierda y derecha del tablero
      const leftX = Math.max(pad, Math.min(bx - pw - 10, (bx - pw) / 2));
      const rightX = Math.min(
        this.viewW - pw - pad,
        Math.max(bx + bw + 10, bx + bw + (this.viewW - (bx + bw) - pw) / 2)
      );
      const rowCount = Math.max(1, Math.floor((this.viewH - pad * 2 - ph) / stepY) + 1);
      const ySpacing =
        rowCount > 1 ? (this.viewH - pad * 2 - ph) / (rowCount - 1) : 0;

      for (let i = 0; i < rowCount; i++) {
        const y = pad + i * ySpacing;
        slots.push({ x: leftX, y });
        slots.push({ x: rightX, y });
      }

      // Si sobra margen arriba o abajo (p. ej. fotos panorámicas o móvil vertical), añadir filas
      if (by > ph * 0.65 || this.viewH - (by + bh) > ph * 0.65) {
        const colCount = Math.max(1, Math.floor((this.viewW - pad * 2 - pw) / stepX) + 1);
        const xSpacing =
          colCount > 1 ? (this.viewW - pad * 2 - pw) / (colCount - 1) : 0;
        const topY = Math.max(pad, (by - ph) / 2);
        const botY = Math.min(
          this.viewH - ph - pad,
          by + bh + Math.max(8, (this.viewH - (by + bh) - ph) / 2)
        );
        for (let i = 0; i < colCount; i++) {
          const x = pad + i * xSpacing;
          if (by > ph * 0.65) slots.push({ x, y: topY });
          if (this.viewH - (by + bh) > ph * 0.65) slots.push({ x, y: botY });
        }
      }

      clusters.forEach((cluster, idx) => {
        const slot = slots[idx % slots.length];
        const layer = Math.floor(idx / slots.length);
        const jitter = layer * 10;

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const m of cluster) {
          if (m.x < minX) minX = m.x;
          if (m.y < minY) minY = m.y;
          if (m.x + pw > maxX) maxX = m.x + pw;
          if (m.y + ph > maxY) maxY = m.y + ph;
        }
        const curCenterX = (minX + maxX) / 2;
        const curCenterY = (minY + maxY) / 2;
        const targetCenterX = slot.x + pw / 2 + (slot.x < this.viewW / 2 ? jitter : -jitter);
        const targetCenterY = slot.y + ph / 2 + jitter * 0.5;
        const dx = targetCenterX - curCenterX;
        const dy = targetCenterY - curCenterY;
        const z = ++this.nextZ;

        cluster.forEach((m) => {
          m.x += dx;
          m.y += dy;
          m.z = z;
        });
        this._clampClusterToView(cluster);
      });
    }

    const tray = this.pieces.filter((p) => p.inTray);
    for (let i = tray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const idxA = this.pieces.indexOf(tray[i]);
      const idxB = this.pieces.indexOf(tray[j]);
      [this.pieces[idxA], this.pieces[idxB]] = [this.pieces[idxB], this.pieces[idxA]];
    }
    sound.playRotate();
    this._notifyTray();
    this._notifyStateChange();
    this._requestDraw();
  }

  _clampPieceToView(p) {
    this._clampClusterToView([p]);
  }

  _clampClusterToView(cluster) {
    if (!cluster || cluster.length === 0) return;
    const margin = 10;
    const minX = -this.board.pw * 0.25 + margin;
    const maxX = this.viewW - this.board.pw * 0.75 - margin;
    const minY = -this.board.ph * 0.25 + margin;
    const maxY = this.viewH - this.board.ph * 0.75 - margin;

    let shiftX = 0;
    let shiftY = 0;
    for (const p of cluster) {
      if (p.x + shiftX < minX) shiftX = minX - p.x;
      if (p.x + shiftX > maxX) shiftX = maxX - p.x;
      if (p.y + shiftY < minY) shiftY = minY - p.y;
      if (p.y + shiftY > maxY) shiftY = maxY - p.y;
    }
    if (shiftX !== 0 || shiftY !== 0) {
      for (const p of cluster) {
        p.x += shiftX;
        p.y += shiftY;
      }
    }
  }

  _clampAllLooseClusters() {
    const seen = new Set();
    for (const p of this.pieces) {
      if (p.inTray || p.locked || seen.has(p.groupId)) continue;
      seen.add(p.groupId);
      this._clampClusterToView(this._getCluster(p.groupId));
    }
  }

  _getCluster(groupId) {
    return this.pieces.filter((p) => !p.inTray && !p.locked && p.groupId === groupId);
  }

  _hitTest(px, py) {
    // Buscar de arriba (mayor z) hacia abajo
    const loose = this.pieces
      .filter((p) => !p.inTray && !p.locked)
      .sort((a, b) => b.z - a.z);

    for (const p of loose) {
      const cx = p.x + this.board.pw / 2;
      const cy = p.y + this.board.ph / 2;
      const isRotated90 = p.rotation % 2 === 1;
      const halfW = (isRotated90 ? this.board.ph : this.board.pw) * 0.56;
      const halfH = (isRotated90 ? this.board.pw : this.board.ph) * 0.56;
      // Comprobación rápida rectangular teniendo en cuenta la rotación (con margen para dedos en iPad)
      if (Math.abs(px - cx) <= halfW && Math.abs(py - cy) <= halfH) {
        return p;
      }
    }
    return null;
  }

  _handlePointerDown(e) {
    if (this.dragging || this.isComplete) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const hit = this._hitTest(x, y);
    if (!hit) return;

    e.preventDefault();
    const cluster = this._getCluster(hit.groupId);
    const z = ++this.nextZ;
    cluster.forEach((p) => (p.z = z));

    this.dragging = {
      pointerId: e.pointerId,
      cluster,
      anchor: hit,
      offsetX: x - hit.x,
      offsetY: y - hit.y,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      startRot: hit.rotation,
    };

    sound.playPickup();
    this._requestDraw();
  }

  _isPointInTray(clientX, clientY) {
    const el = this.cb.trayEl;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const pad = 10;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  }

  _setTrayHover(val) {
    if (this.isHoveringTray === val) return;
    this.isHoveringTray = val;
    if (this.cb.onTrayHover) this.cb.onTrayHover(val);
  }

  _handlePointerMove(e) {
    if (!this.dragging || e.pointerId !== this.dragging.pointerId) return;
    e.preventDefault();

    const dist = Math.hypot(e.clientX - this.dragging.startX, e.clientY - this.dragging.startY);
    if (dist > 7) this.dragging.moved = true;

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const anchor = this.dragging.anchor || this.dragging.cluster[0];
    const dx = x - this.dragging.offsetX - anchor.x;
    const dy = y - this.dragging.offsetY - anchor.y;

    for (const p of this.dragging.cluster) {
      p.x += dx;
      p.y += dy;
    }

    const inTrayNow = this._isPointInTray(e.clientX, e.clientY);
    if (this.dragging.fromTray && !inTrayNow) {
      this.dragging.leftTray = true;
    }
    const canReturn =
      this.dragging.moved &&
      this.dragging.cluster.length === 1 &&
      (!this.dragging.fromTray || this.dragging.leftTray);
    this._setTrayHover(canReturn && inTrayNow);

    this._requestDraw();
  }

  _handlePointerUp(e) {
    if (!this.dragging || e.pointerId !== this.dragging.pointerId) return;

    const isCancelled = e.type === 'pointercancel';
    const { cluster, moved, fromTray, leftTray, needsTrayRender } = this.dragging;
    this.dragging = null;
    this._setTrayHover(false);

    if (isCancelled) {
      if (needsTrayRender) {
        this._notifyTray();
      }
      this._clampClusterToView(cluster);
      this._requestDraw();
      return;
    }

    const droppedInTray =
      moved &&
      cluster.length === 1 &&
      (!fromTray || leftTray) &&
      this._isPointInTray(e.clientX, e.clientY);

    // Devolver pieza suelta a la bandeja (derecha / abajo)
    if (droppedInTray) {
      const p = cluster[0];
      p.inTray = true;
      p.locked = false;
      p.groupId = p.id;
      if (!this.allowRotation) p.rotation = 0;
      sound.playPickup();
      this._notifyTray();
      this._notifyStateChange();
      this._requestDraw();
      return;
    }

    if (needsTrayRender) {
      this._notifyTray();
    }

    // Toque corto -> rotar pieza si el modo rotación está activo
    if (!moved && this.allowRotation && cluster.length === 1) {
      const p = cluster[0];
      p.rotation = (p.rotation + 1) % 4;
      sound.playRotate();
    }

    // Comprobar si alguna pieza del grupo encaja en el tablero
    const snapDist = Math.max(18, Math.min(this.board.pw, this.board.ph) * 0.34);
    let activeCluster = cluster;
    let snappedToBoard = this._trySnapClusterToBoard(activeCluster, snapDist);

    // Si no encajó en el tablero, comprobar encaje con todos los vecinos sueltos posibles
    if (!snappedToBoard) {
      const mergeRes = this._tryClusterMerge(activeCluster, snapDist);
      activeCluster = mergeRes.cluster;
      if (mergeRes.merged) {
        snappedToBoard = this._trySnapClusterToBoard(activeCluster, snapDist);
      }
    }

    // Asegurar que no queden perdidas fuera de pantalla
    if (!snappedToBoard) {
      this._clampClusterToView(activeCluster);
    }

    if (!this.isComplete) {
      this._notifyStateChange();
    }
    this._requestDraw();
  }

  _trySnapClusterToBoard(cluster, snapDist) {
    for (const p of cluster) {
      if (p.rotation % 4 !== 0) continue;
      const targetX = this.board.x + p.col * this.board.pw;
      const targetY = this.board.y + p.row * this.board.ph;
      if (Math.hypot(p.x - targetX, p.y - targetY) <= snapDist) {
        cluster.forEach((m) => {
          m.x = this.board.x + m.col * this.board.pw;
          m.y = this.board.y + m.row * this.board.ph;
          m.locked = true;
          m.z = 1;
          this._spawnSparkles(m.x + this.board.pw / 2, m.y + this.board.ph / 2, 7);
        });
        sound.playSnap(true);
        this._notifyProgress();
        this._checkVictory();
        return true;
      }
    }
    return false;
  }

  _tryClusterMerge(initialCluster, snapDist) {
    let currentCluster = [...initialCluster];
    let didMerge = false;
    let keepChecking = true;

    while (keepChecking) {
      keepChecking = false;
      const clusterIds = new Set(currentCluster.map((p) => p.id));
      const looseOthers = this.pieces.filter((p) => !p.inTray && !p.locked && !clusterIds.has(p.id));

      outer: for (const a of currentCluster) {
        // Solo unir piezas sueltas cuando ambas están en la orientación correcta (0°),
        // evitando uniones desplazadas o grupos girados que ya no podrían rotarse.
        if (a.rotation % 4 !== 0) continue;
        for (const b of looseOthers) {
          if (b.rotation % 4 !== 0) continue;
          const dc = a.col - b.col;
          const dr = a.row - b.row;
          if (Math.abs(dc) + Math.abs(dr) !== 1) continue;

          const expectedX = b.x + dc * this.board.pw;
          const expectedY = b.y + dr * this.board.ph;
          if (Math.hypot(a.x - expectedX, a.y - expectedY) <= snapDist) {
            const otherCluster = this._getCluster(b.groupId);
            const targetGroup = b.groupId;
            const newZ = ++this.nextZ;

            if (!didMerge) {
              // Primer encaje: desplazamos el grupo soltado para alinear con el vecino
              const shiftX = expectedX - a.x;
              const shiftY = expectedY - a.y;
              currentCluster.forEach((m) => {
                m.x += shiftX;
                m.y += shiftY;
              });
            } else {
              // Encajes adicionales (pieza entre dos bloques): alineamos el otro bloque al grupo actual
              const shiftX = a.x - expectedX;
              const shiftY = a.y - expectedY;
              otherCluster.forEach((m) => {
                m.x += shiftX;
                m.y += shiftY;
              });
            }

            currentCluster = [...currentCluster, ...otherCluster];
            currentCluster.forEach((m) => {
              m.groupId = targetGroup;
              m.z = newZ;
            });

            this._spawnSparkles(
              (a.x + b.x + this.board.pw) / 2,
              (a.y + b.y + this.board.ph) / 2,
              5
            );
            didMerge = true;
            keepChecking = true;
            break outer;
          }
        }
      }
    }

    if (didMerge) {
      sound.playSnap(false);
    }
    return { merged: didMerge, cluster: currentCluster };
  }

  _spawnSparkles(x, y, count = 8) {
    const colors = ['#FFD166', '#FFF3B0', '#D96B38', '#3D8B6E'];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 2.6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        r: 3 + Math.random() * 3.5,
        color: colors[i % colors.length],
      });
    }
  }

  _checkVictory() {
    if (this.pieces.every((p) => p.locked)) {
      this.isComplete = true;
      sound.playVictory();
      this._spawnSparkles(this.board.x + this.board.w / 2, this.board.y + this.board.h / 2, 24);
      if (this.cb.onComplete) this.cb.onComplete();
    }
  }

  _notifyTray() {
    if (this.cb.onTrayChange) {
      this.cb.onTrayChange({
        items: this.getTrayPieces(),
        totalRemaining: this.getTotalTrayCount(),
        edgesOnly: this.edgesOnlyTray,
      });
    }
  }

  _notifyProgress() {
    if (this.cb.onProgress) {
      this.cb.onProgress({
        locked: this.getLockedCount(),
        total: this.pieces.length,
      });
    }
  }

  _notifyStateChange() {
    if (this.cb.onStateChange && !this.isComplete) {
      this.cb.onStateChange();
    }
  }

  _requestDraw() {
    if (this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this._draw();
      if (this.particles.length > 0) {
        this._requestDraw();
      }
    });
  }

  _draw() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    const { x: bx, y: by, w: bw, h: bh, pw, ph } = this.board;

    // Marco cálido del tablero
    if (bw > 0 && bh > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(35, 28, 20, 0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#EFE6D5';
      ctx.beginPath();
      traceRoundedRect(ctx, bx - 10, by - 10, bw + 20, bh + 20, 14);
      ctx.fill();
      ctx.restore();

      // Superficie interior del tablero
      ctx.fillStyle = '#E6DCC8';
      ctx.fillRect(bx, by, bw, bh);

      // Guía de fondo semitransparente
      if (this.guideOpacity > 0 && this.image) {
        ctx.save();
        ctx.globalAlpha = this.guideOpacity;
        ctx.drawImage(this.image, bx, by, bw, bh);
        ctx.restore();
      }

      // Rejilla sutil
      if (!this.isComplete) {
        ctx.strokeStyle = 'rgba(35, 28, 20, 0.08)';
        ctx.lineWidth = 1;
        for (let c = 1; c < this.cols; c++) {
          ctx.beginPath();
          ctx.moveTo(bx + c * pw, by);
          ctx.lineTo(bx + c * pw, by + bh);
          ctx.stroke();
        }
        for (let r = 1; r < this.rows; r++) {
          ctx.beginPath();
          ctx.moveTo(bx, by + r * ph);
          ctx.lineTo(bx + bw, by + r * ph);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = 'rgba(35, 28, 20, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Dibujar primero piezas colocadas, luego sueltas ordenadas por z
    const active = this.pieces.filter((p) => !p.inTray);
    const locked = active.filter((p) => p.locked);
    const loose = active.filter((p) => !p.locked).sort((a, b) => a.z - b.z);
    const draggedSet = new Set(this.dragging ? this.dragging.cluster.map((p) => p.id) : []);

    for (const p of locked) {
      if (!p.sprite) continue;
      const dw = p.sprite.width / this.dpr;
      const dh = p.sprite.height / this.dpr;
      ctx.drawImage(p.sprite, p.x - p.pad, p.y - p.pad, dw, dh);
    }

    const useFastRestingShadow = loose.length > 16;

    for (const p of loose) {
      if (!p.sprite) continue;
      const isDragged = draggedSet.has(p.id);
      const cx = p.x + pw / 2;
      const cy = p.y + ph / 2;
      const dw = p.sprite.width / this.dpr;
      const dh = p.sprite.height / this.dpr;

      ctx.save();
      ctx.translate(cx, cy);
      if (p.rotation % 4 !== 0) {
        ctx.rotate((p.rotation * Math.PI) / 2);
      }
      if (isDragged) {
        ctx.scale(1.045, 1.045);
        ctx.shadowColor = 'rgba(28, 22, 16, 0.32)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 10;
      } else if (useFastRestingShadow) {
        ctx.shadowColor = 'rgba(28, 22, 16, 0.16)';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 3;
      } else {
        ctx.shadowColor = 'rgba(28, 22, 16, 0.22)';
        ctx.shadowBlur = 9;
        ctx.shadowOffsetY = 4;
      }
      ctx.drawImage(p.sprite, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    // Partículas de destello
    this.particles = this.particles.filter((pt) => pt.life > 0.03);
    for (const pt of this.particles) {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life *= 0.9;
      ctx.save();
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}
