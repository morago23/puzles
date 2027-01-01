// Batería integrada de 240 ilustraciones originales renderizadas localmente (4:3)
// 100% offline, con miniaturas ligeras (400×300) para galería y alta calidad (960×720) para jugar.

const FULL_W = 960;
const FULL_H = 720;
const THUMB_W = 400;
const THUMB_H = 300;
const W = FULL_W;
const H = FULL_H;

export const CATEGORIES = [
  { id: 'all', label: 'Todas', emoji: '✨' },
  { id: 'custom', label: 'Mis fotos', emoji: '📷' },
  { id: 'naturaleza', label: 'Naturaleza', emoji: '🌲' },
  { id: 'animales', label: 'Animales', emoji: '🦊' },
  { id: 'viajes', label: 'Viajes', emoji: '🎈' },
  { id: 'espacio', label: 'Espacio y fantasía', emoji: '🪐' },
  { id: 'arte', label: 'Arte y mosaicos', emoji: '🎨' },
  { id: 'hogar', label: 'Comida y hogar', emoji: '☕' },
];

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function linGrad(ctx, x1, y1, x2, y2, stops) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  stops.forEach(([pos, col]) => g.addColorStop(pos, col));
  return g;
}

function radGrad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([pos, col]) => g.addColorStop(pos, col));
  return g;
}

function drawStars(ctx, count, maxY, seed, color = '#FFFDF5') {
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * maxY;
    const r = 0.8 + rand() * 2.5;
    ctx.globalAlpha = 0.3 + rand() * 0.7;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCloud(ctx, x, y, s, color = '#FFFFFF', alpha = 0.9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.arc(28, -12, 34, 0, Math.PI * 2);
  ctx.arc(62, -6, 28, 0, Math.PI * 2);
  ctx.arc(88, 6, 22, 0, Math.PI * 2);
  ctx.arc(-26, 8, 22, 0, Math.PI * 2);
  ctx.roundRect(-26, 2, 114, 28, 14);
  ctx.fill();
  ctx.restore();
}

function drawPine(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  const w = h * 0.42;
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.24;
    const bot = top + h * 0.42;
    const tw = w * (0.6 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - tw, bot);
    ctx.lineTo(x + tw, bot);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - h * 0.05, y - h * 0.12, h * 0.1, h * 0.14);
}

function drawBird(ctx, x, y, s, color = '#2B2420') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.quadraticCurveTo(-7, -8, 0, 0);
  ctx.quadraticCurveTo(7, -8, 14, 2);
  ctx.stroke();
  ctx.restore();
}

function drawRidge(ctx, points, baseY, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  points.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.lineTo(W, baseY);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ======================================================
//  PALETAS ATMOSFÉRICAS (12 estilos ricos)
// ======================================================

const SKY_PALETTES = [
  ['#2B2E5C', '#7D416E', '#DE6E4B', '#FFD27A', '#FFF3C4', '#492542', '#6B385C', '#1C1829'], // atardecer cálido
  ['#0F2027', '#203A43', '#2C5364', '#72C2C7', '#E3FFF9', '#14333D', '#1F4B58', '#0D1E26'], // fiordo azul
  ['#1F2A56', '#4E54A8', '#E07A9F', '#FFD1A9', '#FFF6DC', '#3A3261', '#5D487D', '#211B3D'], // alba rosa
  ['#133D3B', '#28756C', '#72C4A5', '#E8F2C6', '#FFFDE0', '#1B4F4A', '#2F7A6F', '#10302E'], // esmeralda brumoso
  ['#2E1C4A', '#6E3B8A', '#CF6BA9', '#FFC8A2', '#FFF2D6', '#3C2359', '#61397D', '#1F1230'], // crepúsculo violeta
  ['#0B1830', '#19355C', '#2E618F', '#83B9DB', '#FFF5D6', '#162C47', '#24476E', '#0D1B2E'], // noche lunar
  ['#3D2314', '#8A3E21', '#D97B29', '#FFD166', '#FFF5C4', '#542A1B', '#7D4023', '#2B150E'], // otoño ámbar
  ['#29518A', '#5FA2DB', '#9AD7F2', '#E8F7FF', '#FFF9D6', '#3C6A82', '#5C8EA8', '#1F3E4F'], // día alpino
  ['#261E3B', '#5A325C', '#B84A62', '#F59A73', '#FFE8C2', '#3B2038', '#6B344D', '#1F121F'], // carmesí
  ['#0F2B46', '#1D5B79', '#468B97', '#F3AA60', '#FFF0C2', '#174059', '#2A627A', '#0D2433'], // mediterráneo
  ['#1D3557', '#457B9D', '#A8DADC', '#F1FAEE', '#FFF9E6', '#2A4E6E', '#4F7FA3', '#15283B'], // invierno nórdico
  ['#382147', '#7A3E65', '#C86D51', '#F2C14E', '#FFF6CC', '#4A2B4F', '#784463', '#28172B'], // sabana dorada
];

const VIVID_SETS = [
  ['#E63946', '#F4A261', '#E9C46A', '#2A9D8F', '#264653'],
  ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93'],
  ['#2B5E6B', '#3C8C74', '#E9B949', '#E06D53', '#1E2A38'],
  ['#F72585', '#7209B7', '#3A0CA3', '#4361EE', '#4CC9F0'],
  ['#D96B38', '#E9B949', '#3D8B6E', '#5D8AA8', '#3B2822'],
  ['#264653', '#287271', '#2A9D8F', '#E9C46A', '#F4A261'],
  ['#5F0F40', '#9A031E', '#FB8B24', '#E36414', '#0F4C5C'],
  ['#4ECDC4', '#FF6B6B', '#FFE66D', '#1A535C', '#F7FFF7'],
  ['#6D597A', '#B56576', '#E56B6F', '#EAAC8B', '#355070'],
  ['#006D77', '#83C5BE', '#EDF6F9', '#FFDDD2', '#E29578'],
];

// ======================================================
//  FAMILIAS DE ESCENAS PARAMÉTRICAS (alta variedad)
// ======================================================

function paintMountainLake(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H * 0.68, [
    [0, p[0]],
    [0.35, p[1]],
    [0.7, p[2]],
    [1, p[3]],
  ]);
  ctx.fillRect(0, 0, W, H * 0.72);

  if (palIdx === 5 || palIdx === 1 || palIdx === 4) {
    drawStars(ctx, 70 + Math.floor(rand() * 90), 280, seed + 7);
  }

  const sunX = 180 + rand() * 600;
  const sunY = 175 + rand() * 195;
  const sunR = 46 + rand() * 44;
  ctx.fillStyle = radGrad(ctx, sunX, sunY, 10, sunR * 3.1, [
    [0, p[4]],
    [0.3, p[3] + '88'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p[4];
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  const clouds = 2 + Math.floor(rand() * 3);
  for (let i = 0; i < clouds; i++) {
    drawCloud(ctx, rand() * (W - 120), 75 + rand() * 180, 0.7 + rand() * 0.75, p[4], 0.32 + rand() * 0.25);
  }

  // Tres cordilleras aleatorias
  for (let layer = 0; layer < 2; layer++) {
    const pts = [];
    const segs = 5 + Math.floor(rand() * 4);
    for (let i = 0; i <= segs; i++) {
      const px = (W / segs) * i;
      const py = 240 + layer * 48 + rand() * (145 - layer * 25);
      pts.push([px, py]);
    }
    drawRidge(ctx, pts, 510, layer === 0 ? p[6] : p[5]);
  }

  // Lago y reflejos
  const lakeY = 465 + rand() * 35;
  ctx.fillStyle = linGrad(ctx, 0, lakeY, 0, H, [
    [0, p[2]],
    [0.5, p[1]],
    [1, p[7]],
  ]);
  ctx.fillRect(0, lakeY, W, H - lakeY);

  for (let i = 0; i < 16; i++) {
    const y = lakeY + 8 + i * 14;
    const hw = Math.max(12, sunR * 1.15 - i * 3 + Math.sin(i * 1.8 + seed) * 18);
    ctx.fillStyle = p[4];
    ctx.globalAlpha = Math.max(0.08, 0.65 - i * 0.032);
    roundRect(ctx, sunX - hw, y, hw * 2, 5 + (i % 2) * 2, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Orillas con pinos
  const treeCount = 6 + Math.floor(rand() * 7);
  for (let i = 0; i < treeCount; i++) {
    const onLeft = i % 2 === 0;
    const tx = onLeft ? 20 + rand() * 210 : W - 230 + rand() * 210;
    drawPine(ctx, tx, lakeY + 60 + rand() * 25, 85 + rand() * 95, p[7]);
  }

  const birds = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < birds; i++) {
    drawBird(ctx, 180 + rand() * 600, 120 + rand() * 140, 0.7 + rand() * 0.55, p[5]);
  }
}

function paintAuroraNight(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, '#070E20'],
    [0.55, p[0]],
    [1, p[1]],
  ]);
  ctx.fillRect(0, 0, W, H);
  drawStars(ctx, 130 + Math.floor(rand() * 90), 430, seed + 13);

  // Luna
  const mx = rand() > 0.5 ? 150 + rand() * 180 : 650 + rand() * 190;
  const my = 95 + rand() * 85;
  ctx.fillStyle = '#FFF7D6';
  ctx.beginPath();
  ctx.arc(mx, my, 36 + rand() * 18, 0, Math.PI * 2);
  ctx.fill();
  if (rand() > 0.4) {
    ctx.fillStyle = '#091429';
    ctx.beginPath();
    ctx.arc(mx + 16, my - 8, 34 + rand() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const glowCols = [
    ['rgba(56,242,175,0.58)', 'rgba(120,90,255,0.22)'],
    ['rgba(90,210,255,0.56)', 'rgba(255,95,180,0.22)'],
    ['rgba(120,255,160,0.52)', 'rgba(50,180,220,0.2)'],
    ['rgba(255,140,210,0.5)', 'rgba(100,240,220,0.22)'],
  ];
  const gc = glowCols[Math.floor(rand() * glowCols.length)];
  for (let b = 0; b < 3; b++) {
    const by = 135 + b * 62 + rand() * 25;
    const phase = rand() * Math.PI * 2;
    const amp = 35 + rand() * 45;
    ctx.beginPath();
    ctx.moveTo(0, by + 90);
    for (let x = 0; x <= W; x += 24) {
      ctx.lineTo(x, by + Math.sin(x * 0.007 + phase) * amp);
    }
    ctx.lineTo(W, by - 140);
    ctx.lineTo(0, by - 140);
    ctx.closePath();
    ctx.fillStyle = linGrad(ctx, 0, by - 120, 0, by + 80, [
      [0, 'rgba(0,0,0,0)'],
      [0.45, gc[1]],
      [0.82, gc[0]],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fill();
  }

  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push([(W / 6) * i, 330 + rand() * 140]);
  drawRidge(ctx, pts, H, '#172C42');

  ctx.fillStyle = linGrad(ctx, 0, 520, 0, H, [
    [0, '#D4ECFF'],
    [1, '#7198BD'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, 545);
  ctx.quadraticCurveTo(W * 0.35, 495 + rand() * 35, W * 0.65, 560);
  ctx.quadraticCurveTo(W * 0.85, 595, W, 520);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  const cabX = 250 + rand() * 460;
  ctx.fillStyle = '#38241E';
  ctx.fillRect(cabX, 512, 82, 56);
  ctx.fillStyle = '#1B1A24';
  ctx.beginPath();
  ctx.moveTo(cabX - 14, 516);
  ctx.lineTo(cabX + 41, 472);
  ctx.lineTo(cabX + 96, 516);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFD36B';
  ctx.fillRect(cabX + 18, 526, 20, 20);
  ctx.fillRect(cabX + 48, 526, 18, 20);

  for (let i = 0; i < 6; i++) {
    const tx = i < 3 ? 65 + i * 85 + rand() * 35 : W - 90 - (i - 3) * 80 - rand() * 25;
    drawPine(ctx, tx, 610 + rand() * 35, 130 + rand() * 75, '#0D1E2E');
  }
}

function paintForest(ctx, seed, palIdx) {
  const rand = rng(seed);
  const forestCols = [
    ['#2C5C4A', '#4A8564', '#1E3C2F', '#3D784B', '#D9433D'],
    ['#6B3E26', '#C97B36', '#3B2314', '#8C5229', '#E8833A'], // otoño
    ['#2B4A6E', '#5E8FB8', '#1C3047', '#E3F2FD', '#D96B38'], // bosque nevado
    ['#4A2F5C', '#8F599E', '#2B1B38', '#52346B', '#FF78A5'], // bosque mágico
    ['#365E3B', '#76A665', '#213D25', '#4E824D', '#F4A261'], // primaveral
  ];
  const f = forestCols[palIdx % forestCols.length];

  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, f[0]],
    [0.5, f[1]],
    [1, f[2]],
  ]);
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 5; i++) {
    const rx = 80 + i * 195 + (rand() - 0.5) * 60;
    ctx.fillStyle = linGrad(ctx, rx, 0, rx - 180, H, [
      [0, 'rgba(255,240,180,0.28)'],
      [1, 'rgba(255,240,180,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 85, 0);
    ctx.lineTo(rx - 140, H);
    ctx.lineTo(rx - 240, H);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 7; i++) {
    const tx = 50 + i * 140 + (rand() - 0.5) * 45;
    ctx.fillStyle = f[2];
    ctx.globalAlpha = 0.72;
    ctx.fillRect(tx, 0, 26 + rand() * 24, 600);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = linGrad(ctx, 0, 520, 0, H, [
    [0, f[3]],
    [1, f[2]],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, 545);
  ctx.quadraticCurveTo(W * 0.35, 495 + rand() * 40, W * 0.65, 555);
  ctx.quadraticCurveTo(W * 0.85, 595, W, 530);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  const mush = 2 + Math.floor(rand() * 3);
  for (let i = 0; i < mush; i++) {
    const mx = 160 + i * 240 + rand() * 90;
    const my = 575 + rand() * 40;
    const s = 0.75 + rand() * 0.65;
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(s, s);
    ctx.fillStyle = '#F7EBD5';
    roundRect(ctx, -14, -18, 28, 60, 10);
    ctx.fill();
    ctx.fillStyle = f[4];
    ctx.beginPath();
    ctx.arc(0, -16, 46, Math.PI, 0);
    ctx.quadraticCurveTo(46, 4, 0, 4);
    ctx.quadraticCurveTo(-46, 4, -46, -16);
    ctx.fill();
    ctx.fillStyle = '#FFF7EA';
    [[-20, -32, 8], [6, -42, 9], [22, -26, 7]].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  for (let i = 0; i < 28; i++) {
    const fx = rand() * W;
    const fy = 110 + rand() * 520;
    const r = 8 + rand() * 14;
    ctx.fillStyle = radGrad(ctx, fx, fy, 1, r, [
      [0, '#FFF8B8'],
      [0.4, 'rgba(255,220,110,0.45)'],
      [1, 'rgba(255,220,110,0)'],
    ]);
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintReef(ctx, seed, palIdx) {
  const rand = rng(seed);
  const water = [
    ['#1BC5D6', '#0D89B2', '#083252'],
    ['#1D7DA8', '#114B7A', '#07223B'],
    ['#2BBAA8', '#0D787E', '#073B42'],
    ['#3B8AC4', '#264E86', '#101F42'],
  ][palIdx % 4];
  const fishCols = VIVID_SETS[palIdx % VIVID_SETS.length];

  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, water[0]],
    [0.5, water[1]],
    [1, water[2]],
  ]);
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 5; i++) {
    const x = 80 + i * 190;
    ctx.fillStyle = linGrad(ctx, x, 0, x + 80, 560, [
      [0, 'rgba(210,255,255,0.28)'],
      [1, 'rgba(210,255,255,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 75, 0);
    ctx.lineTo(x + 190, 590);
    ctx.lineTo(x - 10, 590);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = linGrad(ctx, 0, 570, 0, H, [
    [0, '#F0C987'],
    [1, '#BE8B4D'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(320, 540 + rand() * 40, 600, 610);
  ctx.quadraticCurveTo(800, 645, W, 580);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const cx = 100 + i * 250 + (rand() - 0.5) * 80;
    const len = 120 + rand() * 90;
    const dir = rand() > 0.5 ? 1 : -1;
    ctx.strokeStyle = fishCols[i % fishCols.length];
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, 665);
    ctx.quadraticCurveTo(cx + dir * 24, 665 - len * 0.55, cx + dir * 48, 665 - len);
    ctx.stroke();
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 18, 665 - len * 0.48);
    ctx.lineTo(cx - dir * 24, 665 - len * 0.88);
    ctx.stroke();
  }

  const fishCount = 6 + Math.floor(rand() * 5);
  for (let i = 0; i < fishCount; i++) {
    const fx = 100 + rand() * 760;
    const fy = 110 + rand() * 400;
    const s = 0.7 + rand() * 0.9;
    const dir = rand() > 0.5 ? 1 : -1;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(s * dir, s);
    ctx.fillStyle = fishCols[i % fishCols.length];
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-42, -16);
    ctx.lineTo(-42, 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(-6, -14, 6, 28);
    ctx.fillStyle = '#102438';
    ctx.beginPath();
    ctx.arc(14, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 26; i++) {
    const bx = rand() * W;
    const by = 40 + rand() * 550;
    const br = 4 + rand() * 14;
    ctx.strokeStyle = 'rgba(220,255,255,0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function paintAnimalCard(ctx, seed, palIdx, kind) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, p[0]],
    [0.55, p[2]],
    [1, p[3]],
  ]);
  ctx.fillRect(0, 0, W, H);
  drawStars(ctx, kind === 'buho' || kind === 'ballena' ? 110 : 35, 380, seed + 5, '#FFFDF5');

  const moonX = kind === 'buho' ? 480 : 180 + rand() * 600;
  const moonY = kind === 'buho' ? 265 : 140 + rand() * 120;
  ctx.fillStyle = radGrad(ctx, moonX, moonY, 30, kind === 'buho' ? 250 : 150, [
    [0, '#FFF8DA'],
    [0.65, p[4] + 'DD'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.beginPath();
  ctx.arc(moonX, moonY, kind === 'buho' ? 250 : 150, 0, Math.PI * 2);
  ctx.fill();

  const shiftX = (rand() - 0.5) * 90;
  if (kind === 'zorro') {
    ctx.fillStyle = p[4];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.quadraticCurveTo(480, 395, W, 485);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
    ctx.globalAlpha = 1;
    drawPine(ctx, 130, 435, 165, p[7]);
    drawPine(ctx, 835, 445, 175, p[7]);

    const foxColors = ['#E87735', '#D65B3A', '#F2A33C', '#8E99A2', '#C95F28'];
    const fc = foxColors[palIdx % foxColors.length];
    ctx.save();
    ctx.translate(480 + shiftX, 430);
    ctx.fillStyle = fc;
    ctx.beginPath();
    ctx.ellipse(-108, 74, 112, 56, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5E8';
    ctx.beginPath();
    ctx.ellipse(-188, 56, 44, 34, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fc;
    ctx.beginPath();
    ctx.ellipse(0, 42, 94, 124, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF4E6';
    ctx.beginPath();
    ctx.ellipse(0, 56, 52, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fc;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(dir * 86, -108);
      ctx.lineTo(dir * 100, -225);
      ctx.lineTo(dir * 18, -152);
      ctx.closePath();
      ctx.fill();
    });
    ctx.beginPath();
    ctx.ellipse(0, -106, 104, 84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5E8';
    ctx.beginPath();
    ctx.moveTo(-104, -95);
    ctx.quadraticCurveTo(-48, -88, 0, -24);
    ctx.quadraticCurveTo(48, -88, 104, -95);
    ctx.quadraticCurveTo(75, -28, 0, -22);
    ctx.quadraticCurveTo(-75, -28, -104, -95);
    ctx.fill();
    ctx.fillStyle = '#241B17';
    ctx.beginPath();
    ctx.arc(-40, -110, 9, 0, Math.PI * 2);
    ctx.arc(40, -110, 9, 0, Math.PI * 2);
    ctx.ellipse(0, -68, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'buho') {
    ctx.strokeStyle = '#38231B';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 535);
    ctx.quadraticCurveTo(450, 500, 990, 565);
    ctx.stroke();

    const owlBody = ['#73503C', '#5C4D6E', '#4F615A', '#8C6239', '#615D78'][palIdx % 5];
    ctx.save();
    ctx.translate(480 + shiftX * 0.4, 392);
    ctx.fillStyle = owlBody;
    ctx.beginPath();
    ctx.ellipse(0, 10, 116, 146, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DFC3A1';
    ctx.beginPath();
    ctx.ellipse(0, 42, 76, 94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F7E7C8';
    ctx.beginPath();
    ctx.arc(-42, -68, 42, 0, Math.PI * 2);
    ctx.arc(42, -68, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5A623';
    ctx.beginPath();
    ctx.arc(-42, -68, 26, 0, Math.PI * 2);
    ctx.arc(42, -68, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141214';
    ctx.beginPath();
    ctx.arc(-42, -68, 14, 0, Math.PI * 2);
    ctx.arc(42, -68, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E89B2D';
    ctx.beginPath();
    ctx.moveTo(-15, -42);
    ctx.lineTo(15, -42);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === 'ballena') {
    ctx.fillStyle = p[7];
    ctx.beginPath();
    ctx.moveTo(0, 475);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 475 + Math.sin(x * 0.015 + seed) * 16);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
    ctx.save();
    ctx.translate(465 + shiftX * 0.5, 385);
    ctx.rotate(-0.28 + (rand() - 0.5) * 0.14);
    ctx.fillStyle = '#2B5B8C';
    ctx.beginPath();
    ctx.ellipse(0, 0, 205, 84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9E7F7';
    ctx.beginPath();
    ctx.ellipse(20, 34, 160, 42, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#1E466E';
    ctx.beginPath();
    ctx.moveTo(-185, 0);
    ctx.quadraticCurveTo(-260, -72, -305, -52);
    ctx.quadraticCurveTo(-245, 0, -240, 0);
    ctx.quadraticCurveTo(-255, 42, -300, 82);
    ctx.quadraticCurveTo(-235, 70, -185, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0D1E30';
    ctx.beginPath();
    ctx.arc(134, 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Mariposa
    const wing = VIVID_SETS[palIdx % VIVID_SETS.length];
    ctx.save();
    ctx.translate(480, 355);
    ctx.rotate((rand() - 0.5) * 0.3);
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(60, -165, 270, -200, 250, -58);
      ctx.bezierCurveTo(235, 30, 88, 36, 0, 12);
      ctx.fill();
      ctx.fillStyle = wing[0];
      ctx.beginPath();
      ctx.moveTo(16, -12);
      ctx.bezierCurveTo(62, -135, 218, -160, 208, -56);
      ctx.bezierCurveTo(194, 10, 82, 20, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.bezierCurveTo(92, 24, 192, 92, 142, 174);
      ctx.bezierCurveTo(90, 226, 15, 164, 0, 92);
      ctx.fill();
      ctx.fillStyle = wing[1];
      ctx.beginPath();
      ctx.moveTo(14, 24);
      ctx.bezierCurveTo(80, 34, 152, 90, 114, 146);
      ctx.bezierCurveTo(76, 186, 22, 142, 14, 86);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.ellipse(0, 26, 15, 90, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintBalloons(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, p[0]],
    [0.48, p[2]],
    [0.85, p[3]],
    [1, p[4]],
  ]);
  ctx.fillRect(0, 0, W, H);
  drawCloud(ctx, 80 + rand() * 140, 160 + rand() * 90, 1.15, p[4], 0.72);
  drawCloud(ctx, 560 + rand() * 180, 220 + rand() * 90, 1.3, p[4], 0.68);
  drawRidge(ctx, [[0, 525], [280, 480], [560, 540], [820, 490], [960, 525]], H, p[6]);
  drawRidge(ctx, [[0, 590], [340, 545], [680, 610], [960, 565]], H, p[5]);

  const count = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const bx = 130 + i * (700 / count) + (rand() - 0.5) * 65;
    const by = 140 + rand() * 250;
    const s = 0.65 + rand() * 0.72;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(s, s);
    ctx.strokeStyle = '#6B4E35';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, 72);
    ctx.lineTo(-10, 96);
    ctx.moveTo(14, 72);
    ctx.lineTo(10, 96);
    ctx.stroke();
    ctx.fillStyle = '#8C5E3B';
    roundRect(ctx, -16, 96, 32, 24, 5);
    ctx.fill();
    ctx.fillStyle = pal[i % pal.length];
    ctx.beginPath();
    ctx.arc(0, 0, 66, Math.PI, 0);
    ctx.bezierCurveTo(66, 32, 28, 56, 20, 74);
    ctx.lineTo(-20, 74);
    ctx.bezierCurveTo(-28, 56, -66, 32, -66, 0);
    ctx.fill();
    ctx.fillStyle = pal[(i + 2) % pal.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 66, 0, Math.PI, 0);
    ctx.bezierCurveTo(24, 32, 10, 56, 8, 74);
    ctx.lineTo(-8, 74);
    ctx.bezierCurveTo(-10, 56, -24, 32, -24, 0);
    ctx.fill();
    ctx.restore();
  }
}

function paintCity(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, 520, [
    [0, p[0]],
    [0.6, p[1]],
    [1, p[2]],
  ]);
  ctx.fillRect(0, 0, W, 520);
  drawStars(ctx, 85, 310, seed + 17);
  ctx.fillStyle = p[4];
  ctx.beginPath();
  ctx.arc(140 + rand() * 680, 120 + rand() * 80, 38 + rand() * 20, 0, Math.PI * 2);
  ctx.fill();

  const winCols = ['#FFD479', '#6FF2EE', '#FFE7B3', '#FF99C8'];
  for (let i = 0; i < 9; i++) {
    const x = i * 108 + (rand() - 0.5) * 14;
    const w = 78 + rand() * 44;
    const h = 175 + rand() * 205;
    const y = 515 - h;
    ctx.fillStyle = i % 2 === 0 ? p[7] : p[5];
    ctx.fillRect(x, y, w, h);
    for (let wy = y + 18; wy < 495; wy += 22) {
      for (let wx = x + 12; wx < x + w - 16; wx += 20) {
        if (rand() > 0.34) {
          ctx.fillStyle = winCols[Math.floor(rand() * winCols.length)];
          ctx.fillRect(wx, wy, 9, 12);
        }
      }
    }
  }
  ctx.fillStyle = linGrad(ctx, 0, 510, 0, H, [
    [0, p[1]],
    [1, p[7]],
  ]);
  ctx.fillRect(0, 510, W, H - 510);
  for (let i = 0; i < 38; i++) {
    ctx.fillStyle = winCols[i % winCols.length];
    ctx.globalAlpha = 0.42;
    ctx.fillRect(20 + rand() * 920, 520 + rand() * 190, 24 + rand() * 52, 4);
  }
  ctx.globalAlpha = 1;
}

function paintLighthouse(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, 480, [
    [0, p[0]],
    [0.55, p[2]],
    [1, p[3]],
  ]);
  ctx.fillRect(0, 0, W, 480);
  drawCloud(ctx, 130 + rand() * 200, 110 + rand() * 70, 1.1, p[4], 0.72);
  ctx.fillStyle = linGrad(ctx, 0, 440, 0, H, [
    [0, p[1]],
    [1, p[7]],
  ]);
  ctx.fillRect(0, 440, W, H - 440);

  const flip = palIdx % 2 === 0 ? 1 : -1;
  ctx.save();
  if (flip < 0) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = '#5D6366';
  ctx.beginPath();
  ctx.moveTo(520, H);
  ctx.lineTo(580, 495);
  ctx.lineTo(960, 455);
  ctx.lineTo(960, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4B8B59';
  ctx.beginPath();
  ctx.moveTo(575, 495);
  ctx.quadraticCurveTo(730, 455, 960, 450);
  ctx.lineTo(960, 488);
  ctx.lineTo(568, 520);
  ctx.closePath();
  ctx.fill();

  const stripe = ['#D9433D', '#2A5D8F', '#E67E22', '#2A9D8F'][palIdx % 4];
  ctx.save();
  ctx.translate(715, 480);
  for (let i = 0; i < 5; i++) {
    const y0 = -i * 62;
    const w0 = 54 - i * 5;
    const w1 = 54 - (i + 1) * 5;
    ctx.fillStyle = i % 2 === 0 ? '#FFFDF8' : stripe;
    ctx.beginPath();
    ctx.moveTo(-w0, y0);
    ctx.lineTo(w0, y0);
    ctx.lineTo(w1, y0 - 62);
    ctx.lineTo(-w1, y0 - 62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2B303A';
  ctx.fillRect(-38, -322, 76, 14);
  ctx.fillStyle = '#FFE37A';
  ctx.fillRect(-26, -366, 52, 44);
  ctx.fillStyle = linGrad(ctx, -26, -344, -520, -240, [
    [0, 'rgba(255,244,175,0.6)'],
    [1, 'rgba(255,244,175,0)'],
  ]);
  ctx.beginPath();
  ctx.moveTo(-26, -360);
  ctx.lineTo(-600, -470);
  ctx.lineTo(-600, -160);
  ctx.lineTo(-26, -328);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.arc(0, -366, 30, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function paintCosmos(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = VIVID_SETS[palIdx % VIVID_SETS.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, W, H, [
    [0, '#090B1C'],
    [0.5, '#19143A'],
    [1, '#0C1730'],
  ]);
  ctx.fillRect(0, 0, W, H);
  // Nebulosas
  for (let i = 0; i < 3; i++) {
    const nx = rand() * W;
    const ny = rand() * H;
    ctx.fillStyle = radGrad(ctx, nx, ny, 20, 320, [
      [0, p[i % p.length] + '55'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(0, 0, W, H);
  }
  drawStars(ctx, 210, H, seed + 23);

  const px = 420 + (rand() - 0.5) * 200;
  const py = 355 + (rand() - 0.5) * 80;
  const pr = 115 + rand() * 55;
  const tilt = -0.35 + rand() * 0.7;

  if (palIdx % 2 === 0) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    ctx.strokeStyle = p[2] + 'BB';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.95, pr * 0.44, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = linGrad(ctx, px - pr, py - pr, px + pr, py + pr, [
    [0, p[2]],
    [0.5, p[0]],
    [1, p[4]],
  ]);
  ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(px - pr, py - pr * 0.25, pr * 2, 18);
  ctx.fillRect(px - pr, py + pr * 0.2, pr * 2, 14);
  ctx.restore();

  if (palIdx % 2 === 0) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    ctx.strokeStyle = p[2] + 'E6';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.ellipse(0, 0, pr * 1.95, pr * 0.44, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Lunas
  ctx.fillStyle = p[3];
  ctx.beginPath();
  ctx.arc(140 + rand() * 140, 140 + rand() * 440, 26 + rand() * 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p[1];
  ctx.beginPath();
  ctx.arc(730 + rand() * 140, 120 + rand() * 440, 18 + rand() * 24, 0, Math.PI * 2);
  ctx.fill();
}

function paintCastleOrIsland(ctx, seed, palIdx) {
  const rand = rng(seed);
  const p = SKY_PALETTES[palIdx % SKY_PALETTES.length];
  ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
    [0, p[0]],
    [0.45, p[1]],
    [0.85, p[2]],
    [1, p[3]],
  ]);
  ctx.fillRect(0, 0, W, H);
  // Arcoíris
  const rb = ['#FF6B6B', '#FFD166', '#6BCB77', '#4D96FF', '#9B72CF'];
  rb.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(480, 630, 430 - i * 16, Math.PI, 0);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  const tower = (x, y, w, h, roofCol) => {
    ctx.fillStyle = '#FFF5EE';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4);
    ctx.lineTo(x + w / 2, y - w * 1.1);
    ctx.lineTo(x + w + 10, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4A3F6B';
    roundRect(ctx, x + w * 0.34, y + 26, w * 0.32, 34, 12);
    ctx.fill();
  };
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  const off = (rand() - 0.5) * 60;
  tower(305 + off, 290, 64, 240, pal[0]);
  tower(590 + off, 290, 64, 240, pal[0]);
  tower(370 + off, 235, 220, 295, pal[3]);
  tower(442 + off, 155, 76, 175, pal[4]);

  ctx.fillStyle = '#5B3A4D';
  ctx.beginPath();
  ctx.roundRect(442 + off, 430, 76, 110, [38, 38, 0, 0]);
  ctx.fill();
  for (let x = -20; x <= 960; x += 130) {
    drawCloud(ctx, x, 585 + (x % 2) * 18, 1.9, '#FFF8F2', 0.96);
  }
}

function paintMandala(ctx, seed, palIdx) {
  const rand = rng(seed);
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  ctx.fillStyle = '#1E1A18';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2;
  const rings = 3 + Math.floor(rand() * 2);
  for (let r = rings; r >= 1; r--) {
    const rad = r * 115 + 65;
    const slices = 8 + r * 4;
    for (let i = 0; i < slices; i++) {
      const a0 = (i * Math.PI * 2) / slices + seed * 0.01;
      const a1 = ((i + 1) * Math.PI * 2) / slices + seed * 0.01;
      ctx.fillStyle = pal[(i + r) % pal.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rad, a0, a1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1E1A18';
      ctx.lineWidth = 7;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#FFF3C4';
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1E1A18';
  ctx.lineWidth = 9;
  ctx.stroke();
}

function paintTileMosaic(ctx, seed, palIdx) {
  const rand = rng(seed);
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  const size = [96, 120, 120][palIdx % 3];
  for (let row = 0; row < Math.ceil(H / size); row++) {
    for (let col = 0; col < Math.ceil(W / size); col++) {
      const x = col * size;
      const y = row * size;
      const c0 = pal[(row + col + Math.floor(rand() * 2)) % pal.length];
      const c1 = pal[(row * 2 + col + 1) % pal.length];
      const c2 = pal[(row + col * 3 + 2) % pal.length];
      ctx.fillStyle = c0;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.save();
      ctx.translate(x + size / 2, y + size / 2);
      const petals = 4 + (palIdx % 2) * 4;
      for (let k = 0; k < petals; k++) {
        ctx.rotate((Math.PI * 2) / petals);
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.ellipse(size * 0.2, 0, size * 0.18, size * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function paintGeoArt(ctx, seed, palIdx) {
  const rand = rng(seed);
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  ctx.fillStyle = '#F7EFE2';
  ctx.fillRect(0, 0, W, H);
  // Sol
  ctx.fillStyle = pal[1];
  ctx.beginPath();
  ctx.arc(180 + rand() * 600, 140 + rand() * 190, 90 + rand() * 55, 0, Math.PI * 2);
  ctx.fill();
  // Arcos
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = pal[(i + 2) % pal.length];
    ctx.beginPath();
    ctx.arc(140 + rand() * 680, H, 190 + (3 - i) * 95 + rand() * 40, Math.PI, 0);
    ctx.fill();
  }
}

function paintCozyTable(ctx, seed, palIdx) {
  const rand = rng(seed);
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  const sz = 64;
  if (palIdx % 2 === 0) {
    for (let y = 0; y < H; y += sz) {
      for (let x = 0; x < W; x += sz) {
        const even = (x / sz + y / sz) % 2 === 0;
        ctx.fillStyle = even ? '#FFF5E8' : pal[1] + '66';
        ctx.fillRect(x, y, sz, sz);
      }
    }
  } else {
    ctx.fillStyle = linGrad(ctx, 0, 0, 0, H, [
      [0, '#D4A574'],
      [1, '#9A6B42'],
    ]);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(72,44,24,0.14)';
    ctx.lineWidth = 4;
    for (let y = 40; y < H; y += 68) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(480, y + 18, W, y - 8);
      ctx.stroke();
    }
  }

  // Plato y taza
  const cx = 300 + (rand() - 0.5) * 90;
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(cx, 375, 192, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal[0] + '88';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.arc(cx, 375, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palIdx % 3 === 0 ? '#7A4B2E' : palIdx % 3 === 1 ? '#5E8A49' : '#B8543A';
  ctx.beginPath();
  ctx.arc(cx, 375, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF6E8';
  ctx.beginPath();
  ctx.arc(cx - 26, 358, 30, 0, Math.PI * 2);
  ctx.arc(cx + 26, 358, 30, 0, Math.PI * 2);
  ctx.moveTo(cx - 56, 372);
  ctx.lineTo(cx + 56, 372);
  ctx.lineTo(cx, 438);
  ctx.closePath();
  ctx.fill();

  // Libros / pastel
  ctx.fillStyle = pal[0];
  roundRect(ctx, 590, 120, 260, 320, 14);
  ctx.fill();
  ctx.fillStyle = pal[2];
  roundRect(ctx, 555, 175, 240, 295, 14);
  ctx.fill();
  ctx.fillStyle = '#FFF8EE';
  ctx.fillRect(595, 235, 160, 56);
}

function paintSweets(ctx, seed, palIdx) {
  const rand = rng(seed);
  const pal = VIVID_SETS[palIdx % VIVID_SETS.length];
  for (let i = -4; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? pal[2] + '55' : '#FFF8F2';
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.lineTo(i * 110 + 110, 0);
    ctx.lineTo(i * 110 - 90, H);
    ctx.lineTo(i * 110 - 200, H);
    ctx.closePath();
    ctx.fill();
  }
  const xs = [215, 480, 745];
  xs.forEach((x, idx) => {
    const y = 355 + (rand() - 0.5) * 65;
    const s = 0.92 + (idx === 1 ? 0.24 : 0.05);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#E0A96D';
    ctx.beginPath();
    ctx.moveTo(-62, 20);
    ctx.lineTo(62, 20);
    ctx.lineTo(0, 210);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal[(idx + 1) % pal.length];
    ctx.beginPath();
    ctx.arc(0, -64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal[idx % pal.length];
    ctx.beginPath();
    ctx.arc(0, 8, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E63946';
    ctx.beginPath();
    ctx.arc(0, -134, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ======================================================
//  CONSTRUCTOR DE LOS 240 PUZLES (40 por categoría)
// ======================================================

const TITLES = {
  naturaleza: [
    'Atardecer en el lago', 'Aurora boreal', 'Arrecife de coral', 'Bosque encantado',
    'Alba en la sierra', 'Fiordo de esmeralda', 'Cumbres de ámbar', 'Nieve bajo la luna',
    'Valle de neblina', 'Pinos al crepúsculo', 'Lago violeta', 'Amanecer alpino',
    'Costa de zafiro', 'Pradera dorada', 'Noche boreal verde', 'Cabaña invernal',
    'Reflejo carmesí', 'Glaciar turquesa', 'Sendero de otoño', 'Bosque de luciérnagas',
    'Setas del claro', 'Río de cristal', 'Horizonte salmón', 'Ladera nevada',
    'Puesta de sol boreal', 'Cueva submarina', 'Banco de peces', 'Fondo de anémonas',
    'Aguas tropicales', 'Tortuga en el azul', 'Laguna de coral rosa', 'Brisa del arrecife',
    'Sierra dorada', 'Pico de invierno', 'Tarde en el fiordo', 'Bosque púrpura',
    'Amanecer en el pinar', 'Noche ártica', 'Estanque de jade', 'Montaña de fuego',
  ],
  animales: [
    'Zorro en la nieve', 'Búho de luna llena', 'Ballena estelar', 'Mariposa monarca',
    'Zorro de otoño', 'Zorro ártico', 'Zorro del bosque', 'Zorro al amanecer',
    'Búho violeta', 'Búho guardián', 'Búho del alba', 'Búho otoñal',
    'Ballena azul', 'Ballena de plata', 'Ballena en el ocaso', 'Ballena del norte',
    'Mariposa turquesa', 'Mariposa solar', 'Mariposa coral', 'Mariposa de jade',
    'Zorro bajo estrellas', 'Zorro de montaña', 'Zorro en la pradera', 'Zorro escarlata',
    'Búho de medianoche', 'Búho de nieve', 'Búho dorado', 'Búho de la niebla',
    'Ballena cósmica', 'Ballena de coral', 'Ballena en calma', 'Ballena boreal',
    'Mariposa violeta', 'Mariposa esmeralda', 'Mariposa de fuego', 'Mariposa de alba',
    'Zorro del crepúsculo', 'Búho silencioso', 'Ballena luminosa', 'Mariposa del jardín',
  ],
  viajes: [
    'Faro junto al mar', 'Globos al amanecer', 'Ciudad de neón', 'Campos de tulipanes',
    'Faro del norte', 'Faro al anochecer', 'Faro turquesa', 'Faro de ámbar',
    'Faro en calma', 'Faro del atlántico', 'Faro en la bruma', 'Faro de coral',
    'Globos sobre el valle', 'Globos de colores', 'Festival del aire', 'Alba en globo',
    'Globos en otoño', 'Globos al atardecer', 'Nubes y globos', 'Viaje de papel',
    'Horizonte eléctrico', 'Noche en la bahía', 'Luces del puerto', 'Ciudad violeta',
    'Rascacielos al ocaso', 'Puente iluminado', 'Metrópolis nocturna', 'Reflejos urbanos',
    'Faro del acantilado', 'Faro esmeralda', 'Globos de fiesta', 'Paseo por las nubes',
    'Ciudad de invierno', 'Avenida de luces', 'Faro del mediodía', 'Globos del desierto',
    'Ciudad sobre el río', 'Cielo de globos', 'Faro mediterráneo', 'Noche en la costa',
  ],
  espacio: [
    'Planeta anillado', 'Castillo en las nubes', 'Isla flotante', 'Rumbo al cosmos',
    'Saturno dorado', 'Nebulosa rosa', 'Planeta esmeralda', 'Luna de zafiro',
    'Anillos de hielo', 'Galaxia violeta', 'Órbita carmesí', 'Mundo océano',
    'Planeta volcánico', 'Estrella fugaz', 'Constelación azul', 'Nube estelar',
    'Castillo del alba', 'Torres de cristal', 'Palacio violeta', 'Fortaleza solar',
    'Castillo de ensueño', 'Torre del arcoíris', 'Reino de nubes', 'Cúpula dorada',
    'Planeta turquesa', 'Luna creciente', 'Órbita de ámbar', 'Cosmos profundo',
    'Castillo rosado', 'Bastión del cielo', 'Planeta de jade', 'Nebulosa marina',
    'Torres del viento', 'Planeta coral', 'Luna de plata', 'Palacio en la niebla',
    'Astro brillante', 'Castillo nocturno', 'Galaxia en calma', 'Mundo de anillos',
  ],
  arte: [
    'Vidriera solar', 'Olas y montaña', 'Mosaico cerámico', 'Arcos modernos',
    'Mandala turquesa', 'Mandala de fuego', 'Mandala imperial', 'Mandala del mar',
    'Mandala floral', 'Mandala nocturno', 'Mandala pastel', 'Mandala esmeralda',
    'Mandala de otoño', 'Mandala de cristal', 'Azulejo andaluz', 'Mosaico azul',
    'Mosaico terracota', 'Mosaico de primavera', 'Cerámica dorada', 'Baldosa marina',
    'Mosaico coral', 'Teselas violetas', 'Mosaico retro', 'Azulejo del patio',
    'Sol y arcos', 'Curvas cálidas', 'Geometría viva', 'Siluetas del alba',
    'Arcos mediterráneos', 'Formas serenas', 'Ondas de color', 'Composición ámbar',
    'Vidriera gótica', 'Mandala de verano', 'Mosaico de invierno', 'Arcos del sur',
    'Rueda cromática', 'Mosaico de jade', 'Curvas nórdicas', 'Sol de cerámica',
  ],
  hogar: [
    'Bodegón de frutas', 'Café y lectura', 'Helados de verano', 'Bici con flores',
    'Mañana de café', 'Té verde y libros', 'Tarde de chocolate', 'Mesa de madera',
    'Desayuno soleado', 'Rincón de lectura', 'Café de otoño', 'Mantel de cuadros',
    'Taza de porcelana', 'Pausa de domingo', 'Té de menta', 'Espresso y novela',
    'Helados de fresa', 'Copa de verano', 'Conos pastel', 'Sorbete tropical',
    'Dulce merienda', 'Helado de limón', 'Heladería clásica', 'Cono de arándanos',
    'Helados de menta', 'Fiesta dulce', 'Tarde de helados', 'Mesa campestre',
    'Merienda cálida', 'Café con leche', 'Libros y té', 'Mesa de domingo',
    'Helado de vainilla', 'Dulce estación', 'Rincón acogedor', 'Café de medianoche',
    'Té de frutos rojos', 'Helados al sol', 'Mesa de cocina', 'Pausa de tarde',
  ],
};

function makePainter(cat, idx, id) {
  const seed = hashStr(id) + idx * 97;
  const pal = idx % SKY_PALETTES.length;

  if (cat === 'naturaleza') {
    if (idx % 4 === 0) return (ctx) => paintMountainLake(ctx, seed, pal);
    if (idx % 4 === 1) return (ctx) => paintAuroraNight(ctx, seed, pal);
    if (idx % 4 === 2) return (ctx) => paintReef(ctx, seed, pal);
    return (ctx) => paintForest(ctx, seed, pal);
  }
  if (cat === 'animales') {
    const kinds = ['zorro', 'buho', 'ballena', 'mariposa'];
    return (ctx) => paintAnimalCard(ctx, seed, pal, kinds[idx % 4]);
  }
  if (cat === 'viajes') {
    if (idx % 3 === 0) return (ctx) => paintLighthouse(ctx, seed, pal);
    if (idx % 3 === 1) return (ctx) => paintBalloons(ctx, seed, pal);
    return (ctx) => paintCity(ctx, seed, pal);
  }
  if (cat === 'espacio') {
    return (ctx) => (idx % 2 === 0 ? paintCosmos(ctx, seed, pal) : paintCastleOrIsland(ctx, seed, pal));
  }
  if (cat === 'arte') {
    if (idx % 3 === 0) return (ctx) => paintMandala(ctx, seed, pal);
    if (idx % 3 === 1) return (ctx) => paintTileMosaic(ctx, seed, pal);
    return (ctx) => paintGeoArt(ctx, seed, pal);
  }
  return (ctx) => (idx % 2 === 0 ? paintCozyTable(ctx, seed, pal) : paintSweets(ctx, seed, pal));
}

export const BUILTIN_PUZZLES = [];
const PAINTER_MAP = new Map();

Object.entries(TITLES).forEach(([cat, titles]) => {
  titles.forEach((title, idx) => {
    const id = `${cat}_${idx + 1}`;
    BUILTIN_PUZZLES.push({ id, title, category: cat });
    PAINTER_MAP.set(id, makePainter(cat, idx, id));
  });
});

const fullCache = new Map();
const thumbCache = new Map();

function renderToCanvas(id, w, h, quality) {
  const painter = PAINTER_MAP.get(id);
  if (!painter) return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.scale(w / FULL_W, h / FULL_H);
  painter(ctx);
  return canvas.toDataURL('image/jpeg', quality);
}

export function renderBuiltinThumb(id) {
  if (thumbCache.has(id)) return thumbCache.get(id);
  const url = renderToCanvas(id, THUMB_W, THUMB_H, 0.78);
  if (url) thumbCache.set(id, url);
  return url;
}

export function renderBuiltinImage(id) {
  if (fullCache.has(id)) return fullCache.get(id);
  const url = renderToCanvas(id, FULL_W, FULL_H, 0.88);
  if (url) fullCache.set(id, url);
  return url;
}

export function getCategoryLabel(catId) {
  return CATEGORIES.find((c) => c.id === catId)?.label || 'Galería';
}
