import type { Captions } from "@/lib/edit";
import { type Caption, captionAt } from "@/lib/words";
import { longSide, type Size } from "./geometry";
import type { Ctx } from "./wallpapers";

const FONT = '"Instrument Sans Variable", system-ui, sans-serif';
const MAX_LINES = 2;

/**
 * Draws the subtitle for a moment over the finished picture. Every look keeps clear of the
 * edge and stays readable on any background: a shadow, a box or a thick outline.
 */
export function drawCaption(
  ctx: Ctx,
  settings: Captions,
  captions: readonly Caption[],
  timeMs: number,
  stage: Size,
) {
  const caption = captionAt(captions, timeMs);
  if (!caption) return;
  const { style, size, position, color } = settings;
  const isBold = style === "bold";
  // Vertical videos are narrow, so their words are sized from the width.
  const unit = Math.min(longSide(stage), stage.width * 1.5);
  const fontSize = unit * (isBold ? 0.04 : 0.03) * size;
  ctx.save();
  ctx.font = `${isBold ? 800 : 650} ${fontSize}px ${FONT}`;
  ctx.textBaseline = "middle";

  const words = caption.words.map((word) => ({
    word,
    text: isBold ? word.text.toUpperCase() : word.text,
  }));
  const space = ctx.measureText(" ").width;
  const maxWidth = stage.width * 0.82;
  const lines: (typeof words)[] = [[]];
  let lineWidth = 0;
  for (const item of words) {
    const width = ctx.measureText(item.text).width;
    const line = lines[lines.length - 1];
    if (line.length > 0 && lineWidth + space + width > maxWidth && lines.length < MAX_LINES) {
      lines.push([item]);
      lineWidth = width;
    } else {
      line.push(item);
      lineWidth += (line.length > 1 ? space : 0) + width;
    }
  }

  const lineHeight = fontSize * 1.3;
  const blockHeight = lines.length * lineHeight;
  const edge = stage.height * 0.07;
  const top = position === "top" ? edge : stage.height - edge - blockHeight;
  const padX = fontSize * 0.45;
  const padY = fontSize * 0.22;

  lines.forEach((line, row) => {
    const widths = line.map((item) => ctx.measureText(item.text).width);
    const total = widths.reduce((sum, width) => sum + width, 0) + space * (line.length - 1);
    let x = (stage.width - total) / 2;
    const y = top + row * lineHeight + lineHeight / 2;

    if (style === "boxed" || style === "highlight") {
      ctx.fillStyle = "rgb(8 6 14 / 0.72)";
      ctx.beginPath();
      ctx.roundRect(
        x - padX,
        y - lineHeight / 2 - padY / 2,
        total + padX * 2,
        lineHeight + padY,
        fontSize * 0.3,
      );
      ctx.fill();
    }

    line.forEach((item, index) => {
      const isSaid = timeMs >= item.word.startMs;
      const isNow = isSaid && timeMs < (line[index + 1]?.word.startMs ?? item.word.endMs + 400);
      if (style === "clean") {
        ctx.shadowColor = "rgb(0 0 0 / 0.75)";
        ctx.shadowBlur = fontSize * 0.35;
        ctx.shadowOffsetY = fontSize * 0.06;
      }
      if (isBold) {
        ctx.lineJoin = "round";
        ctx.lineWidth = fontSize * 0.16;
        ctx.strokeStyle = "#000";
        ctx.strokeText(item.text, x, y);
      }
      ctx.fillStyle =
        (style === "highlight" || isBold) && isNow
          ? color
          : style === "highlight" && !isSaid
            ? "rgb(255 255 255 / 0.6)"
            : "#fff";
      ctx.fillText(item.text, x, y);
      x += widths[index] + space;
    });
  });
  ctx.restore();
}
