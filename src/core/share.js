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

/**
 * Renders a crisp Crowzero-branded PNG lineup card and downloads or shares it.
 */
export async function exportTeamCardPNG({
  teams = [],
  bench = [],
  mode = 'balanced',
  schedule = [],
  createdAt = null,
  logoSrc = './assets/crowzero-logo.jpg',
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

  // Obsidian backdrop gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#07080b');
  bg.addColorStop(0.45, '#0e1116');
  bg.addColorStop(1, '#080a0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle cyan atmospheric mist behind logo
  const glow = ctx.createRadialGradient(130, 128, 10, 130, 128, 280);
  glow.addColorStop(0, 'rgba(140, 236, 255, 0.16)');
  glow.addColorStop(1, 'rgba(140, 236, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 320);

  // Outer forged silver border
  ctx.strokeStyle = 'rgba(196, 206, 218, 0.2)';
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

    ctx.strokeStyle = 'rgba(140, 236, 255, 0.45)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 16);
    ctx.stroke();
  }

  // Title text
  const textX = logoX + logoSize + 30;
  ctx.fillStyle = '#8cecff';
  ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
  ctx.fillText('SF LEGENDS CLAN ARENA', textX, logoY + 34);

  ctx.fillStyle = '#e7ecf2';
  ctx.font = '700 54px Cinzel, Georgia, serif';
  ctx.fillText('CROWZERO', textX, logoY + 88);

  const modeLabel = mode === 'balanced' ? 'ROLE-BALANCED 5V5' : 'QUICK RANDOM SQUADS';
  ctx.fillStyle = '#8f9aa8';
  ctx.font = '600 20px Rajdhani, system-ui, sans-serif';
  ctx.fillText(`${modeLabel}  •  ${formatDateStamp(createdAt).toUpperCase()}`, textX, logoY + 122);

  // Divider line
  const divY = pad + headerH - 12;
  const divGrad = ctx.createLinearGradient(pad, divY, W - pad, divY);
  divGrad.addColorStop(0, 'rgba(140, 236, 255, 0.6)');
  divGrad.addColorStop(0.5, 'rgba(196, 206, 218, 0.28)');
  divGrad.addColorStop(1, 'rgba(196, 206, 218, 0.05)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(pad, divY, W - pad * 2, 2);

  // Squad cards
  let curY = pad + headerH + 14;
  let teamIdx = 0;
  for (let r = 0; r < rowHeights.length; r += 1) {
    const h = rowHeights[r];
    for (let c = 0; c < cols; c += 1) {
      const team = teams[teamIdx];
      teamIdx += 1;
      if (!team) continue;
      const x = pad + c * (cardW + colGap);

      ctx.fillStyle = '#12151b';
      drawRoundedRect(ctx, x, curY, cardW, h, 14);
      ctx.fill();

      ctx.strokeStyle = 'rgba(196, 206, 218, 0.16)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, x, curY, cardW, h, 14);
      ctx.stroke();

      // Top accent bar
      ctx.fillStyle = c % 2 === 0 ? '#8cecff' : '#d8d0bd';
      ctx.fillRect(x + 18, curY, 64, 3);

      // Squad title
      ctx.fillStyle = '#e7ecf2';
      ctx.font = '700 28px Rajdhani, system-ui, sans-serif';
      ctx.fillText(team.name, x + 22, curY + 42);

      if (mode === 'balanced' && team.strength) {
        const badgeText = `STR ${team.strength}`;
        ctx.font = '700 18px "JetBrains Mono", monospace';
        const tw = ctx.measureText(badgeText).width + 22;
        ctx.fillStyle = 'rgba(140, 236, 255, 0.12)';
        drawRoundedRect(ctx, x + cardW - tw - 20, curY + 18, tw, 30, 6);
        ctx.fill();
        ctx.fillStyle = '#8cecff';
        ctx.fillText(badgeText, x + cardW - tw - 9, curY + 39);
      }

      // Members
      let my = curY + 66;
      for (const m of team.members || []) {
        ctx.fillStyle = '#191d24';
        drawRoundedRect(ctx, x + 18, my, cardW - 36, 34, 7);
        ctx.fill();

        const roleColor = ROLE_COLORS[m.role] || '#8f9aa8';
        const shortRole = ROLE_SHORT[m.role] || 'PLY';

        ctx.fillStyle = roleColor;
        ctx.beginPath();
        ctx.arc(x + 34, my + 17, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e7ecf2';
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
    ctx.fillStyle = '#14171e';
    drawRoundedRect(ctx, pad, curY, W - pad * 2, benchH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 208, 189, 0.22)';
    ctx.stroke();

    ctx.fillStyle = '#d8d0bd';
    ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
    ctx.fillText(`BENCH / SUBS (${bench.length})`, pad + 22, curY + 30);

    ctx.fillStyle = '#cfd6e0';
    ctx.font = '500 18px Inter, system-ui, sans-serif';
    ctx.fillText(bench.map((p) => p.name).join('   •   '), pad + 22, curY + 58);
    curY += benchH;
  }

  // Map schedule section
  if (schedule.length > 0) {
    curY += 20;
    ctx.fillStyle = '#11151b';
    drawRoundedRect(ctx, pad, curY, W - pad * 2, scheduleH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 236, 255, 0.22)';
    ctx.stroke();

    ctx.fillStyle = '#8cecff';
    ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
    ctx.fillText('SF LEGENDS MAP SCHEDULE', pad + 22, curY + 32);

    let sy = curY + 62;
    for (const stage of schedule) {
      ctx.fillStyle = '#e7ecf2';
      ctx.font = '700 18px Rajdhani, system-ui, sans-serif';
      const label = `${stage.label} (${stage.format}):`;
      ctx.fillText(label, pad + 22, sy);

      ctx.fillStyle = '#a8b4c4';
      ctx.font = '500 18px Inter, system-ui, sans-serif';
      ctx.fillText(stage.maps.join('  •  '), pad + 220, sy);
      sy += 36;
    }
  }

  // Footer
  ctx.fillStyle = '#6f7b8a';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('CROWZERO SHUFFLE • GENERATED FOR CLAN SCRIMS', pad, H - 28);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not generate PNG image.');

  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `crowzero-teams-${stamp}.png`;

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

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { downloaded: true, fileName };
}
