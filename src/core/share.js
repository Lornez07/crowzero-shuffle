import { ROLE_COLORS, ROLE_SHORT } from './constants.js';

export function formatDateStamp(isoString) {
  const date = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTeamsText({ teams = [], bench = [], mode = 'balanced', schedule = [], createdAt = null }) {
  const dateStr = formatDateStamp(createdAt);
  const modeLabel = mode === 'balanced' ? 'Role-Balanced 5v5' : 'Quick Random';
  const lines = [
    `⚔️ CROWZERO — SF Legends Lineup`,
    `Mode: ${modeLabel}${dateStr ? ` | ${dateStr}` : ''}`,
    '',
  ];

  for (const team of teams) {
    const strPart = mode === 'balanced' && team.strength ? ` (STR ${team.strength})` : '';
    lines.push(`▸ ${team.name}${strPart}`);
    for (const m of team.members || []) {
      const roleTag = mode === 'balanced' && m.role ? `[${m.role}] ` : '';
      lines.push(`  • ${roleTag}${m.name}`);
    }
    lines.push('');
  }

  if (bench && bench.length > 0) {
    lines.push(`Bench / Subs: ${bench.map((p) => p.name).join(', ')}`);
    lines.push('');
  }

  if (schedule && schedule.length > 0) {
    lines.push('🗺️ Map Schedule:');
    for (const stage of schedule) {
      lines.push(`  • ${stage.label} (${stage.format}): ${stage.maps.join(' • ')}`);
    }
  }

  return lines.join('\n').trim();
}

export function formatMatchupText(cup, standings = []) {
  const lines = [
    `🏆 CROWZERO — ${cup.name}`,
    `Teams: ${cup.teams?.length || 0} | Status: ${cup.bracket?.championId ? 'Completed' : 'Live'}`,
    '',
  ];

  if (standings.length > 0) {
    lines.push('Standings:');
    for (const row of standings) {
      const crown = row.isChampion ? ' 👑' : '';
      lines.push(
        `  ${row.rankLabel} ${row.name}${crown} — ${row.points} pts (${row.wins}W-${row.losses}L)`
      );
    }
    lines.push('');
  }

  if (cup.schedule?.length) {
    lines.push('Maps:');
    for (const stage of cup.schedule) {
      lines.push(`  • ${stage.label} (${stage.format}): ${stage.maps.join(' • ')}`);
    }
  }

  return lines.join('\n').trim();
}

export async function copyToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      document.body.removeChild(ta);
      return false;
    }
  }
  return false;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate PNG image.'));
    }, 'image/png');
  });
}

export function cardFileName(kind = 'teams') {
  const stamp = new Date().toISOString().slice(0, 10);
  return `crowzero-${kind}-${stamp}.png`;
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Copies a PNG blob to the system clipboard as an image (Chrome, Edge, Safari, Firefox 127+).
 * Returns false when the browser/context does not allow image clipboard writes.
 */
export async function copyImageToClipboard(blob) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    return false;
  }
  try {
    // Safari requires the ClipboardItem value to be a Promise<Blob>; Chromium/Firefox accept both.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': Promise.resolve(blob) })]);
    return true;
  } catch {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Draws the shared obsidian background, border, emblem, header text, and divider.
 * Returns the Y coordinate where card content should start.
 */
async function drawCardHeader(ctx, { W, H, pad, eyebrow, title, subtitle, logoSrc }) {
  const headerH = 190;

  // Obsidian backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07040c');
  bg.addColorStop(0.45, '#130c1f');
  bg.addColorStop(1, '#090611');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle violet atmospheric mist behind logo
  const glow = ctx.createRadialGradient(130, 128, 10, 130, 128, 280);
  glow.addColorStop(0, 'rgba(160, 92, 255, 0.2)');
  glow.addColorStop(1, 'rgba(160, 92, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 320);

  // Outer forged silver border
  ctx.strokeStyle = 'rgba(214, 192, 246, 0.2)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 18);
  ctx.stroke();

  // Logo emblem
  const logo = await loadImage(logoSrc);
  const logoX = pad;
  const logoY = pad + 8;
  const logoSize = 132;
  if (logo) {
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 16);
    ctx.clip();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = 'rgba(230, 189, 122, 0.55)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 16);
    ctx.stroke();
  }

  // Title text
  const textX = logoX + logoSize + 30;
  ctx.fillStyle = '#e6bd7a';
  ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
  ctx.fillText(eyebrow, textX, logoY + 34);

  ctx.fillStyle = '#f1ebf8';
  ctx.font = '700 54px Cinzel, Georgia, serif';
  ctx.fillText(title, textX, logoY + 88);

  ctx.fillStyle = '#9a8eb0';
  ctx.font = '600 20px Rajdhani, system-ui, sans-serif';
  ctx.fillText(subtitle, textX, logoY + 122);

  // Divider line
  const divY = pad + headerH - 12;
  const divGrad = ctx.createLinearGradient(pad, divY, W - pad, divY);
  divGrad.addColorStop(0, 'rgba(230, 189, 122, 0.65)');
  divGrad.addColorStop(0.5, 'rgba(214, 192, 246, 0.28)');
  divGrad.addColorStop(1, 'rgba(214, 192, 246, 0.05)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(pad, divY, W - pad * 2, 2);

  return { headerH, contentY: pad + headerH + 14 };
}

function drawCardFooter(ctx, W, H, pad) {
  ctx.fillStyle = '#8a7f9c';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('CROWZERO SHUFFLE • GENERATED FOR CLAN SCRIMS', pad, H - 28);
}

/**
 * Renders the Crowzero-branded PNG lineup card and returns it as a Blob.
 */
export async function renderTeamCardBlob({
  teams = [],
  bench = [],
  mode = 'balanced',
  schedule = [],
  createdAt = null,
  logoSrc = './assets/CROWZERO-LOGO.png',
}) {
  const W = 1200;
  const pad = 48;
  const colGap = 24;
  const cols = teams.length === 1 ? 1 : 2;
  const cardW = (W - pad * 2 - colGap * (cols - 1)) / cols;
  const rowGap = 22;

  const rowHeights = [];
  for (let i = 0; i < teams.length; i += cols) {
    let maxMembers = 0;
    for (let c = 0; c < cols; c += 1) {
      const t = teams[i + c];
      if (t) maxMembers = Math.max(maxMembers, (t.members || []).length);
    }
    rowHeights.push(64 + maxMembers * 42 + 20);
  }

  const headerH = 190;
  const teamsH = rowHeights.reduce((s, h) => s + h, 0) + Math.max(0, rowHeights.length - 1) * rowGap;
  const benchH = bench.length > 0 ? 78 : 0;
  const scheduleH = schedule.length > 0 ? 52 + schedule.length * 36 + 24 : 0;
  const footerH = 56;
  const H = pad + headerH + 20 + teamsH + (benchH ? benchH + 20 : 0) + (scheduleH ? scheduleH + 20 : 0) + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const modeLabel = mode === 'balanced' ? 'ROLE-BALANCED 5V5' : 'QUICK RANDOM SQUADS';
  const { contentY } = await drawCardHeader(ctx, {
    W,
    H,
    pad,
    eyebrow: 'SF LEGENDS CLAN ARENA',
    title: 'CROWZERO',
    subtitle: `${modeLabel}  •  ${formatDateStamp(createdAt).toUpperCase()}`,
    logoSrc,
  });

  // Squad cards
  let curY = contentY;
  let teamIdx = 0;
  for (let r = 0; r < rowHeights.length; r += 1) {
    const h = rowHeights[r];
    for (let c = 0; c < cols; c += 1) {
      const team = teams[teamIdx];
      teamIdx += 1;
      if (!team) continue;
      const x = pad + c * (cardW + colGap);

      ctx.fillStyle = '#150f20';
      drawRoundedRect(ctx, x, curY, cardW, h, 14);
      ctx.fill();

      ctx.strokeStyle = 'rgba(214, 192, 246, 0.16)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, x, curY, cardW, h, 14);
      ctx.stroke();

      // Top accent bar
      ctx.fillStyle = c % 2 === 0 ? '#b678ff' : '#e6bd7a';
      ctx.fillRect(x + 18, curY, 64, 3);

      // Squad title
      ctx.fillStyle = '#f1ebf8';
      ctx.font = '700 28px Rajdhani, system-ui, sans-serif';
      ctx.fillText(team.name, x + 22, curY + 42);

      if (mode === 'balanced' && team.strength) {
        const badgeText = `STR ${team.strength}`;
        ctx.font = '700 18px "JetBrains Mono", monospace';
        const tw = ctx.measureText(badgeText).width + 22;
        ctx.fillStyle = 'rgba(182, 120, 255, 0.16)';
        drawRoundedRect(ctx, x + cardW - tw - 20, curY + 18, tw, 30, 6);
        ctx.fill();
        ctx.fillStyle = '#c79bff';
        ctx.fillText(badgeText, x + cardW - tw - 9, curY + 39);
      }

      // Members
      let my = curY + 66;
      for (const m of team.members || []) {
        ctx.fillStyle = '#1e1529';
        drawRoundedRect(ctx, x + 18, my, cardW - 36, 34, 7);
        ctx.fill();

        const roleColor = ROLE_COLORS[m.role] || '#9a8eb0';
        const shortRole = ROLE_SHORT[m.role] || 'PLY';

        ctx.fillStyle = roleColor;
        ctx.beginPath();
        ctx.arc(x + 34, my + 17, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f1ebf8';
        ctx.font = '600 19px Inter, system-ui, sans-serif';
        ctx.fillText(m.name, x + 48, my + 23);

        ctx.fillStyle = roleColor;
        ctx.font = '700 14px "JetBrains Mono", monospace';
        const rw = ctx.measureText(shortRole).width;
        ctx.fillText(shortRole, x + cardW - rw - 32, my + 22);

        my += 42;
      }
    }
    curY += h + rowGap;
  }

  // Bench section
  if (bench.length > 0) {
    curY -= rowGap;
    curY += 20;
    ctx.fillStyle = '#1a1325';
    drawRoundedRect(ctx, pad, curY, W - pad * 2, benchH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 189, 122, 0.24)';
    ctx.stroke();

    ctx.fillStyle = '#e6bd7a';
    ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
    ctx.fillText(`BENCH / SUBS (${bench.length})`, pad + 22, curY + 30);

    ctx.fillStyle = '#d6cbe6';
    ctx.font = '500 18px Inter, system-ui, sans-serif';
    ctx.fillText(bench.map((p) => p.name).join('   •   '), pad + 22, curY + 58);
    curY += benchH;
  }

  // Map schedule section
  if (schedule.length > 0) {
    curY += 20;
    ctx.fillStyle = '#150f20';
    drawRoundedRect(ctx, pad, curY, W - pad * 2, scheduleH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(182, 120, 255, 0.28)';
    ctx.stroke();

    ctx.fillStyle = '#b678ff';
    ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
    ctx.fillText('SF LEGENDS MAP SCHEDULE', pad + 22, curY + 32);

    let sy = curY + 62;
    for (const stage of schedule) {
      ctx.fillStyle = '#f1ebf8';
      ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
      const label = `${stage.label} (${stage.format}):`;
      ctx.fillText(label, pad + 22, sy);

      ctx.fillStyle = '#b3a6c4';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText(stage.maps.join('  •  '), pad + 220, sy);
      sy += 36;
    }
  }

  drawCardFooter(ctx, W, H, pad);

  return canvasToPngBlob(canvas);
}

/**
 * Renders a crisp Crowzero-branded PNG lineup card and downloads or shares it.
 */
export async function exportTeamCardPNG(opts) {
  const blob = await renderTeamCardBlob(opts);
  const fileName = cardFileName('teams');

  // Try native share on mobile when supported
  if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.canShare) {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Crowzero Lineup',
          text: 'Crowzero SF Legends shuffled squads',
        });
        return { shared: true, fileName };
      } catch (err) {
        if (err?.name === 'AbortError') return { cancelled: true, fileName };
        // Fall through to standard download
      }
    }
  }

  downloadBlob(blob, fileName);
  return { downloaded: true, fileName };
}

/**
 * Renders a Crowzero-branded PNG card of the assigned stage maps (one card per stage)
 * and returns it as a Blob.
 */
export async function renderMapCardBlob({
  schedule = [],
  createdAt = null,
  logoSrc = './assets/CROWZERO-LOGO.png',
}) {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    throw new Error('Generate the bracket first to assign stage maps.');
  }

  const W = 1200;
  const pad = 48;
  const headerH = 190;
  const footerH = 56;
  const cardGap = 18;
  const innerW = W - pad * 2;
  const cardPadX = 22;
  const maxRowW = innerW - cardPadX * 2;
  const pillH = 38;
  const pillGapX = 10;
  const pillGapY = 10;
  const pillPadX = 14;
  const pillInnerGap = 9;

  const measure = document.createElement('canvas').getContext('2d');
  const prefixFont = '700 16px "JetBrains Mono", monospace';
  const nameFont = '600 18px Inter, system-ui, sans-serif';

  // Measure and wrap pills per stage so the canvas height fits every row.
  const stages = schedule.map((stage) => {
    const maps = Array.isArray(stage.maps) ? stage.maps : [];
    const pills = maps.map((name, idx) => {
      const prefix = `G${idx + 1}`;
      measure.font = prefixFont;
      const prefixW = measure.measureText(prefix).width;
      measure.font = nameFont;
      const nameW = measure.measureText(String(name)).width;
      return { prefix, name: String(name), prefixW, nameW, width: Math.ceil(pillPadX + prefixW + pillInnerGap + nameW + pillPadX) };
    });

    const rows = [];
    let row = [];
    let rowW = 0;
    for (const pill of pills) {
      const add = row.length > 0 ? pillGapX + pill.width : pill.width;
      if (row.length > 0 && rowW + add > maxRowW) {
        rows.push(row);
        row = [pill];
        rowW = pill.width;
      } else {
        row.push(pill);
        rowW += add;
      }
    }
    if (row.length > 0) rows.push(row);

    const pillRows = rows.length;
    const h = pillRows > 0 ? 62 + pillRows * pillH + (pillRows - 1) * pillGapY + 22 : 62 + 36;
    return { label: String(stage.label || 'Stage'), format: String(stage.format || ''), winTarget: stage.winTarget, rows, h };
  });

  const cardsH = stages.reduce((s, st) => s + st.h, 0) + (stages.length - 1) * cardGap;
  const H = pad + headerH + 20 + cardsH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const dateStr = formatDateStamp(createdAt).toUpperCase();
  const { contentY } = await drawCardHeader(ctx, {
    W,
    H,
    pad,
    eyebrow: 'SF LEGENDS CLAN ARENA',
    title: 'MATCH MAPS',
    subtitle: `SF LEGENDS MAP POOL  •  ${dateStr}`,
    logoSrc,
  });

  let curY = contentY - 4;
  stages.forEach((stage, stageIdx) => {
    // Stage card surface
    ctx.fillStyle = '#150f20';
    drawRoundedRect(ctx, pad, curY, innerW, stage.h, 14);
    ctx.fill();

    ctx.strokeStyle = 'rgba(214, 192, 246, 0.16)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, pad, curY, innerW, stage.h, 14);
    ctx.stroke();

    // Top accent bar (alternating violet / gold)
    ctx.fillStyle = stageIdx % 2 === 0 ? '#b678ff' : '#e6bd7a';
    ctx.fillRect(pad + 18, curY, 64, 3);

    // Stage label
    ctx.fillStyle = '#f1ebf8';
    ctx.font = '700 27px Rajdhani, system-ui, sans-serif';
    ctx.fillText(stage.label.toUpperCase(), pad + cardPadX, curY + 42);

    // Format badge
    if (stage.format) {
      const badgeText = stage.winTarget ? `${stage.format}  •  FT${stage.winTarget}` : stage.format;
      ctx.font = '700 16px "JetBrains Mono", monospace';
      const bw = ctx.measureText(badgeText).width + 24;
      ctx.fillStyle = 'rgba(182, 120, 255, 0.16)';
      drawRoundedRect(ctx, pad + innerW - bw - 20, curY + 16, bw, 32, 6);
      ctx.fill();
      ctx.fillStyle = '#c79bff';
      ctx.fillText(badgeText, pad + innerW - bw - 8, curY + 38);
    }

    if (stage.rows.length === 0) {
      ctx.fillStyle = '#9a8eb0';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText('No maps assigned to this stage.', pad + cardPadX, curY + 82);
    } else {
      let py = curY + 62;
      for (const row of stage.rows) {
        let px = pad + cardPadX;
        for (const pill of row) {
          ctx.fillStyle = '#1e1529';
          drawRoundedRect(ctx, px, py, pill.width, pillH, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(182, 120, 255, 0.26)';
          ctx.lineWidth = 1.25;
          drawRoundedRect(ctx, px, py, pill.width, pillH, 8);
          ctx.stroke();

          ctx.fillStyle = '#e6bd7a';
          ctx.font = prefixFont;
          ctx.fillText(pill.prefix, px + pillPadX, py + 25);

          ctx.fillStyle = '#f1ebf8';
          ctx.font = nameFont;
          ctx.fillText(pill.name, px + pillPadX + pill.prefixW + pillInnerGap, py + 25);

          px += pill.width + pillGapX;
        }
        py += pillH + pillGapY;
      }
    }

    curY += stage.h + cardGap;
  });

  drawCardFooter(ctx, W, H, pad);

  return canvasToPngBlob(canvas);
}
