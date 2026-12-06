/** Castle part: GRAVES. Headstones in the castle grounds, from data/graves.json. */
(function () {
  const AT = (window.AgentTown = window.AgentTown || {});
  const TILE = 16;
  const DEFAULT_W = 10;
  const DEFAULT_H = 6;
  let graves = [];
  let loaded = false;

  function valid(g) {
    return g && Number.isFinite(Number(g.x)) && Number.isFinite(Number(g.y)) && Array.isArray(g.lines) && g.lines.length;
  }

  function normalize(g) {
    return {
      id: String(g.id || "grave"),
      x: Number(g.x),
      y: Number(g.y),
      w: Math.max(4, Number(g.w) || DEFAULT_W),
      h: Math.max(4, Number(g.h) || DEFAULT_H),
      lines: g.lines.map((s) => String(s)),
    };
  }

  function box(g) {
    return { x: g.x * TILE, y: g.y * TILE, w: g.w * TILE, h: g.h * TILE };
  }

  function applySolid(world) {
    if (!world || !world.solid) return;
    for (const g of graves) {
      const x0 = Math.floor(g.x);
      const y0 = Math.floor(g.y);
      for (let iy = 0; iy < g.h; iy++) {
        for (let ix = 0; ix < g.w; ix++) {
          const tx = x0 + ix;
          const ty = y0 + iy;
          if (ty >= 0 && ty < world.h && tx >= 0 && tx < world.w) world.solid[ty][tx] = true;
        }
      }
    }
  }

  function drawStone(ctx, g, pix) {
    const fill = pix.fill;
    const b = box(g);
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    const w = Math.round(b.w);
    const h = Math.round(b.h);
    // Dirt mound at the base
    fill(ctx, x + 6, y + h - 14, w - 12, 12, "#4a3018");
    fill(ctx, x + 10, y + h - 18, w - 20, 8, "#6b4a2c");
    fill(ctx, x + 18, y + h - 21, w - 36, 5, "#7a5634");
    // A few grass tufts
    fill(ctx, x + 8, y + h - 16, 2, 5, "#3e7a32");
    fill(ctx, x + 11, y + h - 18, 2, 6, "#4a8e3c");
    fill(ctx, x + w - 14, y + h - 17, 2, 6, "#3e7a32");
    fill(ctx, x + w - 11, y + h - 15, 2, 4, "#4a8e3c");
    // Shadow
    fill(ctx, x + 14, y + 16, w - 24, h - 32, "rgba(0,0,0,0.28)");
    // Stone body (arched top)
    const sx = x + 16;
    const sy = y + 2;
    const sw = w - 32;
    const sh = h - 16;
    const r = 22;
    // Dark outline, then body, then highlight — pixel steps for the arch
    const outline = "#2b2b28";
    const body = "#8d8d7e";
    const mid = "#7a7a6e";
    const light = "#b8b8a8";
    const carve = "#2a2a24";
    function archFill(ox, oy, ww, hh, col) {
      fill(ctx, ox, oy + r, ww, hh - r, col);
      for (let i = 0; i < r; i++) {
        const inset = Math.round(r - Math.sqrt(Math.max(0, r * r - (r - i) * (r - i))));
        fill(ctx, ox + inset, oy + i, ww - inset * 2, 1, col);
      }
    }
    archFill(sx - 2, sy - 2, sw + 4, sh + 4, outline);
    archFill(sx, sy, sw, sh, body);
    archFill(sx + 2, sy + 2, 5, sh - 10, light);
    fill(ctx, sx + 6, sy + r, 3, sh - r - 8, light);
    fill(ctx, sx + sw - 7, sy + 10, 3, sh - 18, mid);
    // Moss flecks
    fill(ctx, sx + 8, sy + sh - 14, 5, 3, "#4f6b3a");
    fill(ctx, sx + 12, sy + sh - 12, 3, 2, "#3e7a32");
    fill(ctx, sx + sw - 16, sy + 18, 4, 3, "#4f6b3a");
    // Carved lines
    const lines = g.lines;
    const innerW = sw - 12;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let px = 8;
    const fontFor = (size) => "bold " + size + "px ui-monospace, Menlo, Consolas, monospace";
    for (; px >= 5; px--) {
      ctx.font = fontFor(px);
      if (lines.every((ln) => ctx.measureText(ln).width <= innerW)) break;
    }
    ctx.font = fontFor(px);
    const cx = sx + sw / 2;
    const textTop = sy + r + 4;
    const gap = Math.max(px + 4, 12);
    lines.forEach((ln, i) => {
      const ty = textTop + i * gap + px;
      ctx.fillStyle = carve;
      ctx.fillText(ln, cx, ty);
    });
    ctx.restore();
  }

  const part = {
    id: "graves",
    order: 45,
    decorate(world) {
      applySolid(world);
    },
    drawOver(ctx, town, world, now, pix) {
      if (world.castle) for (const g of graves) drawStone(ctx, g, pix);
    },
    hit(town, worldX, worldY, ui) {
      const pad = (ui && ui.radius) || 10;
      for (const g of graves) {
        const b = box(g);
        if (worldX >= b.x - pad && worldX <= b.x + b.w + pad && worldY >= b.y - pad && worldY <= b.y + b.h + pad) {
          if (ui && ui.showTip) ui.showTip(g.lines[0] || "", g.lines.slice(1).join("\n"));
          return true;
        }
      }
      return false;
    },
  };

  function setList(list) {
    graves = (Array.isArray(list) ? list : []).filter(valid).map(normalize);
    loaded = true;
    const world = AT.debug && AT.debug.world;
    if (world) applySolid(world);
  }

  const gravesReady = (async () => {
    try {
      const res = await fetch(new URL("data/graves.json", document.baseURI).href, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setList(await res.json());
    } catch (_) {
      setList([]);
    }
  })();

  AT.castleParts = AT.castleParts || [];
  AT.castleParts.push(part);
  AT.gravesReady = gravesReady;
  AT.graves = () => graves.slice();
})();
