import QRCode from 'qrcode';
import logoColorUrl from '../assets/logo.webp';

export interface SharePosterParams {
  title: string;
  description: string | null;
  visibilityLabel: string;
  isPublic: boolean;
  hostName: string;
  hostLabel: string;
  dateRange: string;
  dateRangeLabel: string;
  slotsSummary: string;
  shareUrl: string;
  appName: string;
  slogan: string;
  scanHint: string;
  timezoneLabel: string;
}

const FONT_SERIF = '"Newsreader", "Noto Serif SC", "Noto Serif TC", Georgia, serif';
const FONT_SANS = '"Instrument Sans", "Noto Sans SC", "Noto Sans TC", system-ui, sans-serif';
const FONT_MONO = '"DM Mono", ui-monospace, SFMono-Regular, monospace';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Wraps mixed CJK and Latin text cleanly to fit within maxWidth, preserving explicit newlines.
 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }

    // Tokenize into words (Latin/numbers/punctuation) and individual CJK characters
    const tokens = para.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|\s+|[^\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g) || [para];
    let current = '';

    for (const token of tokens) {
      const candidate = current ? current + token : token.trimStart();
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current.trimEnd());
          current = '';
        }
        // If a single token is wider than maxWidth (e.g. a long URL), break by character
        if (ctx.measureText(token).width > maxWidth) {
          let chunk = '';
          for (const ch of token) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = token.trimStart();
        }
      }
    }

    if (current) {
      lines.push(current.trimEnd());
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Generates a tileable warm organic paper grain pattern matching the site's SVG grain texture.
 */
function createGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  const imgData = tctx.createImageData(tile.width, tile.height);
  const data = imgData.data;
  // Deterministic lightweight PRNG for crisp, consistent paper grain
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const n = nextRand();
    // Warm paper tone grain (subtle olive-sepia tint)
    data[i] = 90;
    data[i + 1] = 82;
    data[i + 2] = 58;
    data[i + 3] = n > 0.55 ? Math.floor((n - 0.55) * 44) : 0;
  }
  tctx.putImageData(imgData, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

export async function generateSharePosterDataUrl(
  params: SharePosterParams
): Promise<string> {
  // Ensure web fonts are loaded before measuring & drawing
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading errors
    }
  }

  const dpr = 2;
  const width = 750;
  const outerPad = 40;
  const cardX = outerPad;
  const cardW = width - outerPad * 2;
  const innerPadX = 44;
  const contentW = cardW - innerPadX * 2;

  // Measurement canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('CANVAS_UNSUPPORTED');

  // Measure title lines
  mctx.font = `700 42px ${FONT_SERIF}`;
  const titleLines = wrapText(mctx, params.title.trim() || '—', contentW);
  const titleLineHeight = 56;
  const titleBlockH = titleLines.length * titleLineHeight;

  // Measure description lines
  const cleanDesc = params.description?.trim() || '';
  mctx.font = `400 25px ${FONT_SANS}`;
  const descLines = cleanDesc ? wrapText(mctx, cleanDesc, contentW) : [];
  const descLineHeight = 40;
  const descBlockH = descLines.length > 0 ? descLines.length * descLineHeight : 0;

  // Measure slogan lines in footer (left of QR code)
  const qrBoxSize = 158;
  const footerPad = 28;
  const footerLeftW = contentW - footerPad * 2 - qrBoxSize - 28;
  mctx.font = `400 20px ${FONT_SANS}`;
  const sloganLines = wrapText(mctx, params.slogan, footerLeftW);
  const sloganLineH = 29;

  // Compute vertical layout positions
  const topAccentH = 8;
  const badgeRowH = 38;
  const metaBoxH = 92;
  const footerContentH = Math.max(
    qrBoxSize,
    46 + 14 + sloganLines.length * sloganLineH + 14 + 22
  );
  const footerBoxH = footerContentH + footerPad * 2;

  let cursorY = outerPad + topAccentH + 38; // start inside card
  cursorY += badgeRowH + 26; // badges
  cursorY += titleBlockH + 28; // title
  cursorY += metaBoxH + 30; // host & date range meta box
  if (descBlockH > 0) {
    cursorY += descBlockH + 36; // description
  } else {
    cursorY += 12;
  }
  cursorY += 1 + 32; // divider + gap
  cursorY += footerBoxH + 38; // footer card + bottom card padding

  const cardH = cursorY - outerPad;
  const totalHeight = Math.ceil(outerPad + cardH + outerPad);

  // Create final high-DPI canvas
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNSUPPORTED');
  ctx.scale(dpr, dpr);

  // 1. Background canvas (#F8F7EE + subtle warm radial sunlight + grain)
  ctx.fillStyle = '#F8F7EE';
  ctx.fillRect(0, 0, width, totalHeight);

  const grad1 = ctx.createRadialGradient(width * 0.88, totalHeight * 0.08, 20, width * 0.88, totalHeight * 0.08, width * 0.85);
  grad1.addColorStop(0, 'rgba(235, 229, 200, 0.55)');
  grad1.addColorStop(1, 'rgba(248, 247, 238, 0)');
  ctx.fillStyle = grad1;
  ctx.fillRect(0, 0, width, totalHeight);

  const grad2 = ctx.createRadialGradient(width * 0.12, totalHeight * 0.06, 10, width * 0.12, totalHeight * 0.06, width * 0.65);
  grad2.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  grad2.addColorStop(1, 'rgba(248, 247, 238, 0)');
  ctx.fillStyle = grad2;
  ctx.fillRect(0, 0, width, totalHeight);

  const grain = createGrainPattern(ctx);
  if (grain) {
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, width, totalHeight);
  }

  // 2. Main warm paper card
  ctx.save();
  ctx.shadowColor = 'rgba(23, 60, 48, 0.14)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  const cardGrad = ctx.createLinearGradient(0, outerPad, 0, outerPad + cardH);
  cardGrad.addColorStop(0, '#FFFFFF');
  cardGrad.addColorStop(1, '#FAF9F2');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.restore();

  // Clip inside card for top emerald accent bar & subtle grain
  ctx.save();
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  ctx.clip();

  const accentGrad = ctx.createLinearGradient(cardX, outerPad, cardX + cardW, outerPad);
  accentGrad.addColorStop(0, '#107A57');
  accentGrad.addColorStop(1, '#0C6548');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(cardX, outerPad, cardW, topAccentH);

  // Very subtle paper grain across card too so the whole poster feels unified
  if (grain) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = grain;
    ctx.fillRect(cardX, outerPad + topAccentH, cardW, cardH - topAccentH);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Card crisp border
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, 22);
  ctx.strokeStyle = '#D6DFD4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3. Draw content
  const contentX = cardX + innerPadX;
  let y = outerPad + topAccentH + 38;

  // 3a. Top badge row (Visibility pill + GMT+8)
  ctx.font = `600 18px ${FONT_SANS}`;
  const pillTextW = ctx.measureText(params.visibilityLabel).width;
  const pillW = pillTextW + 30;
  const pillH = 34;

  drawRoundedRect(ctx, contentX, y, pillW, pillH, 999);
  ctx.fillStyle = params.isPublic ? '#E6F5EE' : '#FDF7E7';
  ctx.fill();
  ctx.strokeStyle = params.isPublic ? 'rgba(16, 122, 87, 0.35)' : 'rgba(154, 110, 20, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = params.isPublic ? '#084D37' : '#78540D';
  ctx.textBaseline = 'middle';
  ctx.fillText(params.visibilityLabel, contentX + 15, y + pillH / 2 + 0.5);

  ctx.font = `500 18px ${FONT_MONO}`;
  ctx.fillStyle = '#5F746C';
  const tzW = ctx.measureText(params.timezoneLabel).width;
  ctx.fillText(params.timezoneLabel, contentX + contentW - tzW, y + pillH / 2 + 0.5);

  y += badgeRowH + 26;

  // 3b. Meeting title (Bold Serif)
  ctx.font = `700 42px ${FONT_SERIF}`;
  ctx.fillStyle = '#172622';
  ctx.textBaseline = 'top';
  for (const line of titleLines) {
    ctx.fillText(line, contentX, y);
    y += titleLineHeight;
  }

  y += 28;

  // 3c. Meta box (Host & Candidate Dates)
  drawRoundedRect(ctx, contentX, y, contentW, metaBoxH, 14);
  ctx.fillStyle = '#F1F5F1';
  ctx.fill();
  ctx.strokeStyle = '#D6DFD4';
  ctx.lineWidth = 1;
  ctx.stroke();

  const metaCol1X = contentX + 20;
  const metaCol2X = contentX + Math.floor(contentW * 0.42);
  ctx.textBaseline = 'top';

  // Host column
  ctx.font = `500 15px ${FONT_MONO}`;
  ctx.fillStyle = '#5F746C';
  ctx.fillText(params.hostLabel.toUpperCase(), metaCol1X, y + 16);

  ctx.font = `600 21px ${FONT_SANS}`;
  ctx.fillStyle = '#172622';
  const hostDisplay =
    params.hostName.length > 16 ? params.hostName.slice(0, 15) + '…' : params.hostName;
  ctx.fillText(hostDisplay, metaCol1X, y + 46);

  // Vertical divider inside meta box
  ctx.beginPath();
  ctx.moveTo(metaCol2X - 18, y + 16);
  ctx.lineTo(metaCol2X - 18, y + metaBoxH - 16);
  ctx.strokeStyle = '#D6DFD4';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Date range column
  ctx.font = `500 15px ${FONT_MONO}`;
  ctx.fillStyle = '#5F746C';
  ctx.fillText(params.dateRangeLabel.toUpperCase(), metaCol2X, y + 16);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = '#107A57';
  ctx.fillText(`${params.dateRange}  ·  ${params.slotsSummary}`, metaCol2X, y + 47);

  y += metaBoxH + 30;

  // 3d. Meeting description (full, unwrapped truncation)
  if (descLines.length > 0) {
    ctx.font = `400 25px ${FONT_SANS}`;
    ctx.fillStyle = '#344741';
    ctx.textBaseline = 'top';
    for (const line of descLines) {
      if (line) {
        ctx.fillText(line, contentX, y);
      }
      y += descLineHeight;
    }
    y += 36;
  } else {
    y += 12;
  }

  // 3e. Divider
  ctx.beginPath();
  ctx.moveTo(contentX, y);
  ctx.lineTo(contentX + contentW, y);
  ctx.strokeStyle = '#D6DFD4';
  ctx.lineWidth = 1;
  ctx.stroke();
  y += 33;

  // 3f. Bottom Brand + QR Footer Box
  drawRoundedRect(ctx, contentX, y, contentW, footerBoxH, 16);
  ctx.fillStyle = '#FDFCF8';
  ctx.fill();
  ctx.strokeStyle = '#B8C9BA';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const footerInnerX = contentX + footerPad;
  const footerInnerY = y + footerPad;

  // Load logo & QR code in parallel
  const qrDataUrl = await QRCode.toDataURL(params.shareUrl, {
    width: qrBoxSize * 2,
    margin: 1,
    color: {
      dark: '#172622',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });

  const [logoImg, qrImg] = await Promise.all([
    loadImage(logoColorUrl).catch(() => null),
    loadImage(qrDataUrl),
  ]);

  // Left: Logo + Wordmark + Slogan + Scan hint
  let leftY = footerInnerY + 4;
  if (logoImg) {
    ctx.drawImage(logoImg, footerInnerX, leftY, 42, 42);
  }
  ctx.font = `700 32px ${FONT_SERIF}`;
  ctx.fillStyle = '#172622';
  ctx.textBaseline = 'middle';
  ctx.fillText(params.appName, footerInnerX + (logoImg ? 54 : 0), leftY + 23);

  leftY += 56;
  ctx.font = `400 20px ${FONT_SANS}`;
  ctx.fillStyle = '#344741';
  ctx.textBaseline = 'top';
  for (const sLine of sloganLines) {
    ctx.fillText(sLine, footerInnerX, leftY);
    leftY += sloganLineH;
  }

  leftY += 14;
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillStyle = '#107A57';
  ctx.fillText(params.scanHint, footerInnerX, leftY);

  // Right: QR Code framed in crisp white box
  const qrX = contentX + contentW - footerPad - qrBoxSize;
  const qrY = y + Math.floor((footerBoxH - qrBoxSize) / 2);

  drawRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D6DFD4';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const qrPad = 10;
  ctx.drawImage(qrImg, qrX + qrPad, qrY + qrPad, qrBoxSize - qrPad * 2, qrBoxSize - qrPad * 2);

  return canvas.toDataURL('image/png');
}
