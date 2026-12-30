import { APP_CONFIG } from "@/lib/app-config";
import {
  formatChantingDuration,
  type DailyProgressSummary,
} from "@/lib/daily-summary";

export type ShareCardFormat = "story" | "portrait34" | "feed45" | "square";
export type ShareCardTheme = "dark" | "light";

export interface FormatSpec {
  readonly key: ShareCardFormat;
  readonly label: string;
  readonly ratio: string;
  readonly width: number;
  readonly height: number;
  readonly hint: string;
}

export const SHARE_CARD_FORMATS: readonly FormatSpec[] = [
  {
    key: "story",
    label: "Story",
    ratio: "9:16",
    width: 1080,
    height: 1920,
    hint: "IG Story / WhatsApp Status",
  },
  {
    key: "portrait34",
    label: "Portrait",
    ratio: "3:4",
    width: 1080,
    height: 1440,
    hint: "Vertical Post",
  },
  {
    key: "feed45",
    label: "Feed",
    ratio: "4:5",
    width: 1080,
    height: 1350,
    hint: "Instagram Feed",
  },
  {
    key: "square",
    label: "Square",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    hint: "Classic Square",
  },
] as const;

export interface CardRenderOptions {
  summary: DailyProgressSummary;
  format: ShareCardFormat;
  theme: ShareCardTheme;
  devoteeName?: string;
  reflection?: string;
}

interface CardPalette {
  bgCanvas: string;
  bgCanvasAlt: string;
  shyamaGlow: string;
  goldGlow: string;
  surface: string;
  surfaceBorder: string;
  brass: string;
  gold: string;
  saffron: string;
  teal: string;
  emerald: string;
  cobalt: string;
  tulsiLight: string;
  tulsiMid: string;
  tulsiDark: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  mantraInk: string;
}

const DARK_PALETTE: CardPalette = {
  bgCanvas: "#120E0B",
  bgCanvasAlt: "#1B130D",
  shyamaGlow: "rgba(20, 30, 54, 0.92)",
  goldGlow: "rgba(230, 184, 77, 0.16)",
  surface: "rgba(29, 21, 15, 0.88)",
  surfaceBorder: "rgba(184, 138, 50, 0.52)",
  brass: "#B88A32",
  gold: "#E6B84D",
  saffron: "#F2B705",
  teal: "#3B9C9C",
  emerald: "#4FA87D",
  cobalt: "#1E4D92",
  tulsiLight: "#F1E4CE",
  tulsiMid: "#DFCAA8",
  tulsiDark: "#A98C64",
  inkPrimary: "#FBF4E6",
  inkSecondary: "#D4C3A3",
  inkMuted: "#A89578",
  mantraInk: "rgba(230, 184, 77, 0.82)",
};

const LIGHT_PALETTE: CardPalette = {
  bgCanvas: "#FAF3E3",
  bgCanvasAlt: "#EFE0C3",
  shyamaGlow: "rgba(209, 222, 238, 0.72)",
  goldGlow: "rgba(184, 134, 40, 0.14)",
  surface: "rgba(255, 249, 238, 0.88)",
  surfaceBorder: "rgba(158, 114, 33, 0.45)",
  brass: "#9E7221",
  gold: "#9C6D14",
  saffron: "#C97A00",
  teal: "#195C5C",
  emerald: "#246A48",
  cobalt: "#1A4380",
  tulsiLight: "#EAD7B7",
  tulsiMid: "#D4B68C",
  tulsiDark: "#8F704A",
  inkPrimary: "#22180E",
  inkSecondary: "#543E28",
  inkMuted: "#745B3F",
  mantraInk: "rgba(143, 82, 0, 0.82)",
};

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

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPeacockCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: CardPalette
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass ring
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30, 107, 107, 0.24)";
  ctx.fill();
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.strokeStyle = palette.gold;
  ctx.stroke();

  // Inner feather vane
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.68);
  ctx.bezierCurveTo(
    radius * 0.56,
    -radius * 0.34,
    radius * 0.58,
    radius * 0.28,
    0,
    radius * 0.56
  );
  ctx.bezierCurveTo(
    -radius * 0.58,
    radius * 0.28,
    -radius * 0.56,
    -radius * 0.34,
    0,
    -radius * 0.68
  );
  ctx.fillStyle = "rgba(47, 125, 87, 0.72)";
  ctx.fill();

  // Peacock eye cobalt
  ctx.beginPath();
  ctx.ellipse(0, -radius * 0.05, radius * 0.31, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = palette.cobalt;
  ctx.fill();

  // Inner dark eye
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.01, radius * 0.14, radius * 0.19, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#0B132B";
  ctx.fill();

  // Specular sparkle
  ctx.beginPath();
  ctx.arc(-radius * 0.06, -radius * 0.08, radius * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = "#FFF3D6";
  ctx.fill();

  ctx.restore();
}

function drawBrassDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfWidth: number,
  palette: CardPalette
) {
  const grad = ctx.createLinearGradient(cx - halfWidth, y, cx + halfWidth, y);
  grad.addColorStop(0, "rgba(184, 138, 50, 0)");
  grad.addColorStop(0.5, palette.gold);
  grad.addColorStop(1, "rgba(184, 138, 50, 0)");

  ctx.save();
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx - 18, y);
  ctx.moveTo(cx + 18, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();
  drawDiamond(ctx, cx, y, 7, palette.gold);
  ctx.restore();
}

function drawTulsiBeadArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  beadCount: number,
  beadRadius: number,
  palette: CardPalette
) {
  ctx.save();
  // Subtle mala cord
  ctx.beginPath();
  ctx.arc(cx, cy, radius, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const start = -Math.PI * 0.78;
  const end = -Math.PI * 0.22;
  for (let i = 0; i < beadCount; i++) {
    const t = beadCount === 1 ? 0.5 : i / (beadCount - 1);
    const angle = start + t * (end - start);
    const bx = cx + Math.cos(angle) * radius;
    const by = cy + Math.sin(angle) * radius;
    const isCenter = i === Math.floor(beadCount / 2);
    const r = isCenter ? beadRadius * 1.28 : beadRadius;

    const grad = ctx.createRadialGradient(
      bx - r * 0.3,
      by - r * 0.3,
      r * 0.1,
      bx,
      by,
      r
    );
    if (isCenter) {
      grad.addColorStop(0, "#FFFDF5");
      grad.addColorStop(0.55, "#FFE9A3");
      grad.addColorStop(1, palette.saffron);
    } else {
      grad.addColorStop(0, palette.tulsiLight);
      grad.addColorStop(0.6, palette.tulsiMid);
      grad.addColorStop(1, palette.tulsiDark);
    }

    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let last = words.slice(i).join(" ");
        while (
          last.length > 3 &&
          ctx.measureText(`${last}…`).width > maxWidth
        ) {
          last = last.slice(0, -1).trimEnd();
        }
        lines.push(
          ctx.measureText(words.slice(i).join(" ")).width <= maxWidth
            ? words.slice(i).join(" ")
            : `${last}…`
        );
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawCarvedFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: CardPalette,
  margin: number
) {
  ctx.save();
  // Outer carved brass border
  drawRoundedRect(ctx, margin, margin, width - margin * 2, height - margin * 2, 42);
  ctx.strokeStyle = palette.brass;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner delicate gold hairline
  const inset = margin + 16;
  drawRoundedRect(ctx, inset, inset, width - inset * 2, height - inset * 2, 30);
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Corner diamonds
  const corner = inset + 26;
  drawDiamond(ctx, corner, corner, 6, palette.gold);
  drawDiamond(ctx, width - corner, corner, 6, palette.gold);
  drawDiamond(ctx, corner, height - corner, 6, palette.gold);
  drawDiamond(ctx, width - corner, height - corner, 6, palette.gold);

  // Top subtle temple arch accent curve
  const archHalf = Math.min(260, width * 0.25);
  ctx.beginPath();
  ctx.moveTo(width / 2 - archHalf, inset);
  ctx.quadraticCurveTo(width / 2, inset - 30, width / 2 + archHalf, inset);
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawDiamond(ctx, width / 2, inset - 15, 7, palette.gold);

  ctx.restore();
}

export async function waitForCardFonts(): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with fallback serif/sans
    }
  }
}

/**
 * Renders the daily progress summary card onto the supplied HTML5 Canvas at
 * full social-media resolution (1080px wide).
 */
export function renderDailySummaryCard(
  canvas: HTMLCanvasElement,
  options: CardRenderOptions
): void {
  const spec =
    SHARE_CARD_FORMATS.find((f) => f.key === options.format) ??
    SHARE_CARD_FORMATS[0];
  const palette = options.theme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
  const { summary } = options;
  const { width, height } = spec;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cx = width / 2;
  const isStory = options.format === "story";
  const isSquare = options.format === "square";
  const margin = isSquare ? 42 : 54;
  const contentWidth = width - margin * 2 - 110;

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, palette.bgCanvas);
  bgGrad.addColorStop(1, palette.bgCanvasAlt);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Shyama celestial radial wash near upper center
  const shyama = ctx.createRadialGradient(
    cx,
    height * 0.24,
    40,
    cx,
    height * 0.24,
    Math.max(width, height) * 0.56
  );
  shyama.addColorStop(0, palette.shyamaGlow);
  shyama.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shyama;
  ctx.fillRect(0, 0, width, height);

  // Soft lamp gold halo behind title
  const halo = ctx.createRadialGradient(
    cx,
    height * 0.42,
    20,
    cx,
    height * 0.42,
    width * 0.52
  );
  halo.addColorStop(0, palette.goldGlow);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Subtle concentric mandala stipple ring
  ctx.save();
  ctx.setLineDash([4, 18]);
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, height * (isStory ? 0.34 : 0.42), width * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, height * (isStory ? 0.34 : 0.42), width * 0.29, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 2. Carved antique-brass frame
  drawCarvedFrame(ctx, width, height, palette, margin);

  // Layout vertical anchors scaled cleanly for each aspect ratio
  const topBrandY = isStory ? 175 : isSquare ? 128 : 148;
  const crestRadius = isStory ? 44 : 36;
  drawPeacockCrest(ctx, cx, topBrandY, crestRadius, palette);

  // Brand name
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = palette.inkPrimary;
  ctx.font = `600 ${isStory ? 42 : 34}px "Cinzel", Georgia, serif`;
  ctx.fillText(APP_CONFIG.name.toUpperCase(), cx, topBrandY + crestRadius + 46);

  // Date subtitle
  const dateY = topBrandY + crestRadius + 94;
  ctx.fillStyle = palette.gold;
  ctx.font = `500 ${isStory ? 26 : 22}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(summary.formattedDate.toUpperCase(), cx, dateY);

  // Main Headline
  const headlineY = dateY + (isStory ? 140 : isSquare ? 80 : 102);
  ctx.fillStyle = palette.inkPrimary;
  ctx.font = `600 ${isStory ? 76 : isSquare ? 58 : 66}px "Cinzel", Georgia, serif`;
  ctx.fillText(
    summary.isToday ? "Today’s Sādhana" : "Daily Sādhana",
    cx,
    headlineY
  );

  const cleanName = options.devoteeName?.trim() ?? "";
  let afterHeaderY = headlineY + (isStory ? 56 : 44);
  if (cleanName) {
    ctx.fillStyle = palette.inkSecondary;
    ctx.font = `italic 500 ${isStory ? 34 : 28}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(`Offered by ${cleanName}`, cx, headlineY + (isStory ? 62 : 48));
    afterHeaderY = headlineY + (isStory ? 112 : 84);
  }

  drawBrassDivider(ctx, cx, afterHeaderY, isSquare ? 200 : 250, palette);

  // 3. Real Activity Metric Cards
  const hasRounds = summary.roundsToday > 0;
  const hasNaamOnly = !hasRounds && summary.totalNaamToday > 0;
  const hasChanting = hasRounds || hasNaamOnly;
  const hasTexts = summary.textsTotalToday > 0;
  const cleanReflection = options.reflection?.trim() ?? "";

  const cardsTopY = afterHeaderY + (isStory ? 105 : isSquare ? 58 : 74);
  const cardHeight = isStory ? 380 : isSquare ? 280 : 320;
  const cardGap = 32;

  if (hasChanting || hasTexts) {
    const dualMode = hasChanting && hasTexts;
    const cardW = dualMode ? (contentWidth - cardGap) / 2 : Math.min(contentWidth, 680);
    const startX = dualMode ? cx - contentWidth / 2 : cx - cardW / 2;

    const drawMetricCard = (
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      bigValue: string,
      accentColor: string,
      subline1: string,
      subline2: string,
      withMalaArc: boolean
    ) => {
      ctx.save();
      drawRoundedRect(ctx, x, y, w, h, 30);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.surfaceBorder;
      ctx.stroke();

      const midX = x + w / 2;

      if (withMalaArc) {
        drawTulsiBeadArc(
          ctx,
          midX,
          y + h * 0.48,
          Math.min(w, h) * 0.36,
          11,
          isStory ? 8.5 : 7,
          palette
        );
      }

      ctx.textAlign = "center";
      ctx.fillStyle = palette.inkMuted;
      ctx.font = `600 ${isStory ? 24 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(label.toUpperCase(), midX, y + (isStory ? 62 : 48));

      ctx.fillStyle = accentColor;
      ctx.font = `700 ${
        dualMode ? (isStory ? 116 : isSquare ? 88 : 102) : isStory ? 138 : 112
      }px "Cinzel", Georgia, serif`;
      ctx.fillText(bigValue, midX, y + h * 0.5);

      ctx.fillStyle = palette.inkPrimary;
      ctx.font = `500 ${isStory ? 28 : 23}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(subline1, midX, y + h - (subline2 ? (isStory ? 90 : 72) : isStory ? 68 : 54));

      if (subline2) {
        ctx.fillStyle = palette.inkSecondary;
        ctx.font = `400 ${isStory ? 23 : 19}px "Plus Jakarta Sans", system-ui, sans-serif`;
        const wrapped = wrapText(ctx, subline2, w - 48, 1);
        ctx.fillText(wrapped[0] ?? "", midX, y + h - (isStory ? 46 : 36));
      }
      ctx.restore();
    };

    const durationText = formatChantingDuration(summary.chantingSecondsToday);
    const formattedNaam = new Intl.NumberFormat("en-US").format(summary.totalNaamToday);

    if (hasRounds) {
      const roundSub2 =
        summary.extraBeadsToday > 0
          ? `+ ${summary.extraBeadsToday} beads (${formattedNaam} naam)`
          : durationText
          ? `${durationText} · ${formattedNaam} naam`
          : `${formattedNaam} naam japa`;

      drawMetricCard(
        startX,
        cardsTopY,
        cardW,
        cardHeight,
        "Japa Rounds",
        String(summary.roundsToday),
        palette.gold,
        summary.roundsToday === 1 ? "round chanted" : "rounds chanted",
        roundSub2,
        true
      );
    } else if (hasNaamOnly) {
      drawMetricCard(
        startX,
        cardsTopY,
        cardW,
        cardHeight,
        "Naam Japa",
        formattedNaam,
        palette.gold,
        summary.isToday ? "names chanted today" : "names chanted",
        "on sacred Tulsi beads",
        true
      );
    }

    if (hasTexts) {
      const tx = dualMode ? startX + cardW + cardGap : startX;
      const parts: string[] = [];
      if (summary.readCountToday > 0) parts.push(`${summary.readCountToday} read`);
      if (summary.studiedCountToday > 0) parts.push(`${summary.studiedCountToday} studied`);
      if (summary.memorizedCountToday > 0) parts.push(`${summary.memorizedCountToday} memorized`);
      const chText =
        summary.chaptersToday.length > 0
          ? `Ch. ${summary.chaptersToday.join(", ")}`
          : "";
      const sub2 = parts.length > 1 ? parts.join(" · ") : chText || parts[0] || "";

      drawMetricCard(
        tx,
        cardsTopY,
        cardW,
        cardHeight,
        "Gītā Study",
        String(summary.textsTotalToday),
        palette.emerald,
        summary.textsTotalToday === 1
          ? summary.isToday
            ? "text read today"
            : "text read"
          : summary.isToday
          ? "texts read today"
          : "texts read",
        sub2,
        false
      );
    }
  } else {
    // Honest empty / saṅkalpa card if user shares without logged counts yet
    ctx.save();
    drawRoundedRect(ctx, cx - 390, cardsTopY, 780, isSquare ? 210 : 250, 30);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.stroke();

    ctx.fillStyle = palette.inkPrimary;
    ctx.font = `italic 500 ${isStory ? 44 : 36}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(
      summary.isToday
        ? "Setting today’s devotional saṅkalpa"
        : "A quiet day of remembrance",
      cx,
      cardsTopY + (isSquare ? 105 : 125)
    );
    ctx.restore();
  }

  let cursorY =
    cardsTopY +
    (hasChanting || hasTexts ? cardHeight : isSquare ? 210 : 250) +
    (isStory ? 74 : 44);

  // Sample verse chips if texts were read today
  if (summary.sampleVersesToday.length > 0 && !isSquare) {
    const label =
      summary.sampleVersesToday.map((v) => `BG ${v}`).join("  ·  ") +
      (summary.textsTotalToday > summary.sampleVersesToday.length ? "  ·  …" : "");
    ctx.fillStyle = palette.inkSecondary;
    ctx.font = `500 ${isStory ? 26 : 22}px "EB Garamond", Georgia, serif`;
    const chipLines = wrapText(ctx, label, contentWidth - 40, 2);
    for (const line of chipLines) {
      ctx.fillText(line, cx, cursorY);
      cursorY += isStory ? 36 : 30;
    }
    cursorY += isStory ? 28 : 16;
  }

  // Optional personal reflection note
  if (cleanReflection) {
    ctx.save();
    const quoteFontSize = isStory ? 36 : isSquare ? 28 : 31;
    ctx.font = `italic 500 ${quoteFontSize}px "Cormorant Garamond", Georgia, serif`;
    const maxLines = isSquare ? 2 : 3;
    const lines = wrapText(ctx, `“${cleanReflection}”`, contentWidth - 60, maxLines);
    const boxH = lines.length * (quoteFontSize + 14) + 52;
    if (cursorY + boxH < height - (isStory ? 250 : 180)) {
      ctx.fillStyle = palette.inkPrimary;
      let ly = cursorY + 26;
      for (const line of lines) {
        ctx.fillText(line, cx, ly);
        ly += quoteFontSize + 14;
      }
      cursorY = ly + 22;
    }
    ctx.restore();
  }

  // 4. Bottom Sacred Mantra & App Attribution
  const footerY = height - margin - (isStory ? 115 : isSquare ? 82 : 95);
  drawBrassDivider(ctx, cx, footerY - (isStory ? 72 : 52), isSquare ? 160 : 210, palette);

  ctx.fillStyle = palette.mantraInk;
  ctx.font = `500 ${isStory ? 28 : isSquare ? 21 : 24}px "Noto Serif Devanagari", serif`;
  ctx.fillText(
    "हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥",
    cx,
    footerY - (isStory ? 18 : 10)
  );

  ctx.fillStyle = palette.inkMuted;
  ctx.font = `500 ${isStory ? 22 : 18}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(
    `Daily Japa & Gītā Progress  ·  ${APP_CONFIG.name}`,
    cx,
    footerY + (isStory ? 36 : 28)
  );
}
