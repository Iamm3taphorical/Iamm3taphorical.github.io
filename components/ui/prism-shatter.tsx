"use client";

import { useEffect } from "react";

const SVG_NS = "http://www.w3.org/2000/svg";

const PRISM_COLORS = [
  "#ff4d5a", // Red
  "#ff9440", // Orange
  "#ffe047", // Yellow
  "#38e29d", // Green
  "#38d6ff", // Cyan
  "#637dff", // Indigo
  "#b86bff", // Violet
] as const;

const SHATTER_SECTIONS =
  "section#about, section#experience, section#education, section#projects, section#skills, section#focus, section#awards, section#certifications, section#contact";

const DRAG_THRESHOLD_PX = 6;
const MAX_CRACKS = 5;
const SURGE_DURATION_MS = 300;
const SPIN_DURATION_MS = 1380;
const REDUCED_SPIN_DURATION_MS = 760;
const HEAL_DURATION_MS = 520;
const REDUCED_HEAL_DURATION_MS = 460;

type ShatterPhase = "cracked" | "surging" | "spinning" | "healing";

interface Point {
  x: number;
  y: number;
}

interface DiamondGeometry {
  cl: number;
  cr: number;
  gl: number;
  gr: number;
  pl: number;
  pr: number;
}

interface ActiveBoxState {
  uid: number;
  box: HTMLElement;
  overlay: HTMLDivElement;
  rippleHost: HTMLDivElement;
  cracksSvg: SVGSVGElement;
  width: number;
  height: number;
  cracks: Point[];
  phase: ShatterPhase;
  timers: Set<number>;
  autoHealTimer: number | null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | number>
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, String(val));
    }
  }
  return el;
}

function findShatterBox(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const candidate = target.closest<HTMLElement>(
    '[data-glass="true"], [data-shatter-box="true"]'
  );
  if (!candidate) return null;
  if (!candidate.closest(SHATTER_SECTIONS)) return null;
  if (
    candidate.matches("button, summary, [role='tab'], [data-shatter-ignore]") ||
    candidate.classList.contains("rounded-full")
  ) {
    return null;
  }
  return candidate;
}

function computeDiamondGeometry(width: number, height: number): DiamondGeometry {
  const aspect = height > 0 ? width / height : 1;
  const spread = clamp(1.5 / Math.max(aspect, 1), 0.44, 1);
  return {
    cl: Number((50 - 26 * spread).toFixed(2)),
    cr: Number((50 + 26 * spread).toFixed(2)),
    gl: Number((50 - 44 * spread).toFixed(2)),
    gr: Number((50 + 44 * spread).toFixed(2)),
    pl: Number((50 - 22 * spread).toFixed(2)),
    pr: Number((50 + 22 * spread).toFixed(2)),
  };
}

function getIntensityForLevel(level: number): number {
  switch (clamp(level, 1, MAX_CRACKS)) {
    case 1:
      return 0.30;
    case 2:
      return 0.50;
    case 3:
      return 0.72;
    case 4:
      return 0.90;
    default:
      return 1.0;
  }
}

function getAutoHealDelayMs(level: number): number {
  if (level <= 2) return 3200;
  if (level === 3) return 1800;
  return 750;
}

function rayDistanceToBounds(
  ox: number,
  oy: number,
  cos: number,
  sin: number,
  width: number,
  height: number
): number {
  let maxDist = Infinity;
  if (cos > 1e-4) {
    maxDist = Math.min(maxDist, (width - ox) / cos);
  } else if (cos < -1e-4) {
    maxDist = Math.min(maxDist, -ox / cos);
  }
  if (sin > 1e-4) {
    maxDist = Math.min(maxDist, (height - oy) / sin);
  } else if (sin < -1e-4) {
    maxDist = Math.min(maxDist, -oy / sin);
  }
  return Number.isFinite(maxDist) ? Math.max(18, maxDist) : Math.hypot(width, height) * 0.5;
}

function pointsToPath(points: Point[]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  return d;
}

function createStarPath(cx: number, cy: number, radius: number): string {
  const r = radius;
  const inner = radius * 0.16;
  return [
    `M ${cx.toFixed(1)} ${(cy - r).toFixed(1)}`,
    `Q ${(cx + inner).toFixed(1)} ${(cy - inner).toFixed(1)} ${(cx + r).toFixed(1)} ${cy.toFixed(1)}`,
    `Q ${(cx + inner).toFixed(1)} ${(cy + inner).toFixed(1)} ${cx.toFixed(1)} ${(cy + r).toFixed(1)}`,
    `Q ${(cx - inner).toFixed(1)} ${(cy + inner).toFixed(1)} ${(cx - r).toFixed(1)} ${cy.toFixed(1)}`,
    `Q ${(cx - inner).toFixed(1)} ${(cy - inner).toFixed(1)} ${cx.toFixed(1)} ${(cy - r).toFixed(1)}`,
    "Z",
  ].join(" ");
}

function appendLayeredCrack(
  parent: SVGGElement,
  d: string,
  color: string,
  durationMs: number,
  delayMs: number,
  isSecondary = false
): void {
  const group = createSvgEl("g", isSecondary ? { class: "prism-crack-sub" } : undefined);
  const style = `--crack-dur:${durationMs}ms;--crack-delay:${delayMs}ms;`;

  const layers: Array<{ cls: string; stroke?: string }> = isSecondary
    ? [
        { cls: "prism-crack-path prism-crack-bleed", stroke: color },
        { cls: "prism-crack-path prism-crack-chroma", stroke: color },
        { cls: "prism-crack-path prism-crack-core" },
      ]
    : [
        { cls: "prism-crack-path prism-crack-bleed", stroke: color },
        { cls: "prism-crack-path prism-crack-depth" },
        { cls: "prism-crack-path prism-crack-chroma", stroke: color },
        { cls: "prism-crack-path prism-crack-chroma-shift" },
        { cls: "prism-crack-path prism-crack-core" },
      ];

  for (const layer of layers) {
    const attrs: Record<string, string | number> = {
      d,
      pathLength: 100,
      class: layer.cls,
      style,
    };
    if (layer.stroke) {
      attrs.stroke = layer.stroke;
    }
    group.appendChild(createSvgEl("path", attrs));
  }

  parent.appendChild(group);
}

function buildCausticsSvg(uid: number): SVGSVGElement {
  const svg = createSvgEl("svg", {
    class: "prism-caustics-svg",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });

  const defs = createSvgEl("defs");

  const gradients: Array<{ id: string; x1: string; y1: string; x2: string; y2: string; stops: Array<[string, string, string]> }> = [
    {
      id: `ps-c1-${uid}`,
      x1: "0%",
      y1: "0%",
      x2: "100%",
      y2: "100%",
      stops: [
        ["0%", "#ff4d5a", "0.34"],
        ["48%", "#ffe047", "0.22"],
        ["100%", "#38d6ff", "0.02"],
      ],
    },
    {
      id: `ps-c2-${uid}`,
      x1: "100%",
      y1: "0%",
      x2: "0%",
      y2: "100%",
      stops: [
        ["0%", "#38d6ff", "0.34"],
        ["52%", "#637dff", "0.24"],
        ["100%", "#b86bff", "0.04"],
      ],
    },
    {
      id: `ps-c3-${uid}`,
      x1: "0%",
      y1: "100%",
      x2: "100%",
      y2: "0%",
      stops: [
        ["0%", "#b86bff", "0.30"],
        ["45%", "#38e29d", "0.24"],
        ["100%", "#ffffff", "0.36"],
      ],
    },
    {
      id: `ps-c4-${uid}`,
      x1: "15%",
      y1: "0%",
      x2: "85%",
      y2: "100%",
      stops: [
        ["0%", "#ffffff", "0.40"],
        ["42%", "#ff9440", "0.22"],
        ["100%", "#637dff", "0.06"],
      ],
    },
  ];

  for (const g of gradients) {
    const lg = createSvgEl("linearGradient", {
      id: g.id,
      x1: g.x1,
      y1: g.y1,
      x2: g.x2,
      y2: g.y2,
    });
    for (const [offset, color, opacity] of g.stops) {
      lg.appendChild(
        createSvgEl("stop", {
          offset,
          "stop-color": color,
          "stop-opacity": opacity,
        })
      );
    }
    defs.appendChild(lg);
  }
  svg.appendChild(defs);

  const planes: Array<{ points: string; fill: string }> = [
    { points: "0,0 44,0 24,48", fill: `url(#ps-c1-${uid})` },
    { points: "44,0 82,0 52,54 24,48", fill: `url(#ps-c4-${uid})` },
    { points: "82,0 100,0 100,46 52,54", fill: `url(#ps-c2-${uid})` },
    { points: "0,44 24,48 42,100 0,100", fill: `url(#ps-c3-${uid})` },
    { points: "24,48 52,54 74,100 42,100", fill: `url(#ps-c1-${uid})` },
    { points: "52,54 100,46 100,100 74,100", fill: `url(#ps-c2-${uid})` },
    { points: "14,18 56,10 68,62 28,74", fill: `url(#ps-c3-${uid})` },
  ];

  for (const plane of planes) {
    svg.appendChild(
      createSvgEl("polygon", {
        points: plane.points,
        fill: plane.fill,
        class: "prism-caustic-plane",
      })
    );
  }

  return svg;
}

function buildDiamondShellSvg(uid: number, geo: DiamondGeometry): SVGSVGElement {
  const { cl, cr, gl, gr, pl, pr } = geo;
  const tl = Number((cl + (50 - cl) * 0.22).toFixed(2));
  const tr = Number((cr - (cr - 50) * 0.22).toFixed(2));
  const gml = Number((cl + (50 - cl) * 0.34).toFixed(2));
  const gmr = Number((cr - (cr - 50) * 0.34).toFixed(2));

  const svg = createSvgEl("svg", {
    class: "prism-diamond-shell",
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
  });

  const defs = createSvgEl("defs");

  // Main crystalline iridescent body gradient
  const bodyGrad = createSvgEl("linearGradient", {
    id: `ps-db-${uid}`,
    x1: "8%",
    y1: "4%",
    x2: "92%",
    y2: "96%",
  });
  const bodyStops: Array<[string, string, string]> = [
    ["0%", "#ffffff", "0.86"],
    ["16%", "#38d6ff", "0.68"],
    ["34%", "#637dff", "0.66"],
    ["52%", "#f8fbff", "0.88"],
    ["68%", "#b86bff", "0.68"],
    ["84%", "#ff4d5a", "0.56"],
    ["100%", "#ffe047", "0.72"],
  ];
  for (const [offset, color, opacity] of bodyStops) {
    bodyGrad.appendChild(
      createSvgEl("stop", { offset, "stop-color": color, "stop-opacity": opacity })
    );
  }
  defs.appendChild(bodyGrad);

  // Crown table bright diamond sheen
  const tableGrad = createSvgEl("linearGradient", {
    id: `ps-dt-${uid}`,
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
  });
  tableGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.96" }));
  tableGrad.appendChild(createSvgEl("stop", { offset: "55%", "stop-color": "#dbeafe", "stop-opacity": "0.76" }));
  tableGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#a5b4fc", "stop-opacity": "0.62" }));
  defs.appendChild(tableGrad);

  // Warm spectral left facet
  const warmGrad = createSvgEl("linearGradient", {
    id: `ps-dw-${uid}`,
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
  });
  warmGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#ff4d5a", "stop-opacity": "0.58" }));
  warmGrad.appendChild(createSvgEl("stop", { offset: "48%", "stop-color": "#ff9440", "stop-opacity": "0.48" }));
  warmGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#ffe047", "stop-opacity": "0.56" }));
  defs.appendChild(warmGrad);

  // Cool spectral right facet
  const coolGrad = createSvgEl("linearGradient", {
    id: `ps-dc-${uid}`,
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "100%",
  });
  coolGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#38e29d", "stop-opacity": "0.52" }));
  coolGrad.appendChild(createSvgEl("stop", { offset: "52%", "stop-color": "#38d6ff", "stop-opacity": "0.62" }));
  coolGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#637dff", "stop-opacity": "0.66" }));
  defs.appendChild(coolGrad);

  // Deep pavilion violet-cyan crystal refraction (right)
  const pavGrad = createSvgEl("linearGradient", {
    id: `ps-dp-${uid}`,
    x1: "50%",
    y1: "0%",
    x2: "50%",
    y2: "100%",
  });
  pavGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.78" }));
  pavGrad.appendChild(createSvgEl("stop", { offset: "45%", "stop-color": "#38d6ff", "stop-opacity": "0.55" }));
  pavGrad.appendChild(createSvgEl("stop", { offset: "80%", "stop-color": "#b86bff", "stop-opacity": "0.64" }));
  pavGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#ffffff", "stop-opacity": "0.94" }));
  defs.appendChild(pavGrad);

  // Complementary pavilion emerald-indigo refraction (left)
  const pavLeftGrad = createSvgEl("linearGradient", {
    id: `ps-dpl-${uid}`,
    x1: "25%",
    y1: "0%",
    x2: "75%",
    y2: "100%",
  });
  pavLeftGrad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": "#f8fbff", "stop-opacity": "0.82" }));
  pavLeftGrad.appendChild(createSvgEl("stop", { offset: "40%", "stop-color": "#38e29d", "stop-opacity": "0.52" }));
  pavLeftGrad.appendChild(createSvgEl("stop", { offset: "78%", "stop-color": "#637dff", "stop-opacity": "0.62" }));
  pavLeftGrad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": "#ffe047", "stop-opacity": "0.78" }));
  defs.appendChild(pavLeftGrad);

  // 7-color rainbow dispersion band gradient
  const rainbowGrad = createSvgEl("linearGradient", {
    id: `ps-dr-${uid}`,
    x1: "0%",
    y1: "0%",
    x2: "100%",
    y2: "25%",
  });
  PRISM_COLORS.forEach((color, idx) => {
    rainbowGrad.appendChild(
      createSvgEl("stop", {
        offset: `${Math.round((idx / (PRISM_COLORS.length - 1)) * 100)}%`,
        "stop-color": color,
        "stop-opacity": "0.66",
      })
    );
  });
  defs.appendChild(rainbowGrad);

  // Clip path matching exact diamond silhouette
  const clip = createSvgEl("clipPath", { id: `ps-dclip-${uid}` });
  const outerOutline = `${cl},5 50,2 ${cr},5 ${gr},36 ${pr},72 50,97 ${pl},72 ${gl},36`;
  clip.appendChild(createSvgEl("polygon", { points: outerOutline }));
  defs.appendChild(clip);

  svg.appendChild(defs);

  const clipped = createSvgEl("g", { "clip-path": `url(#ps-dclip-${uid})` });

  // Base diamond body
  clipped.appendChild(
    createSvgEl("polygon", {
      points: outerOutline,
      fill: `url(#ps-db-${uid})`,
    })
  );

  // Cut-diamond internal facets
  const facets: Array<{ points: string; fill: string; opacity?: string }> = [
    // Top crown table
    { points: `${cl},5 50,2 ${cr},5 ${tr},16 ${tl},16`, fill: `url(#ps-dt-${uid})`, opacity: "0.92" },
    // Left crown bezel
    { points: `${cl},5 ${tl},16 ${gml},36 ${gl},36`, fill: `url(#ps-dw-${uid})`, opacity: "0.78" },
    // Right crown bezel
    { points: `${cr},5 ${gr},36 ${gmr},36 ${tr},16`, fill: `url(#ps-dc-${uid})`, opacity: "0.78" },
    // Center crown star prism
    { points: `${tl},16 ${tr},16 ${gmr},36 50,36 ${gml},36`, fill: `url(#ps-dt-${uid})`, opacity: "0.72" },
    // Left outer pavilion
    { points: `${gl},36 ${gml},36 ${pl},72`, fill: `url(#ps-dc-${uid})`, opacity: "0.72" },
    // Right outer pavilion
    { points: `${gmr},36 ${gr},36 ${pr},72`, fill: `url(#ps-dw-${uid})`, opacity: "0.72" },
    // Left main pavilion to culet
    { points: `${gml},36 50,36 50,97 ${pl},72`, fill: `url(#ps-dpl-${uid})`, opacity: "0.78" },
    // Right main pavilion to culet
    { points: `50,36 ${gmr},36 ${pr},72 50,97`, fill: `url(#ps-dp-${uid})`, opacity: "0.84" },
  ];

  for (const f of facets) {
    clipped.appendChild(
      createSvgEl("polygon", {
        points: f.points,
        fill: f.fill,
        opacity: f.opacity ?? "0.8",
      })
    );
  }

  // Sweeping 7-color prismatic dispersion ribbons across the diamond
  const dispGroup = createSvgEl("g", { class: "prism-diamond-dispersion" });
  dispGroup.appendChild(
    createSvgEl("polygon", {
      points: `${gl},22 ${cr},4 ${gr},44 ${pl},82`,
      fill: `url(#ps-dr-${uid})`,
      opacity: "0.42",
    })
  );
  dispGroup.appendChild(
    createSvgEl("polygon", {
      points: `${cl},42 ${gr},20 ${pr},84 50,97`,
      fill: `url(#ps-dr-${uid})`,
      opacity: "0.34",
    })
  );
  clipped.appendChild(dispGroup);

  // Crisp luminous facet bevel lines
  const bevelLines = [
    // Girdle horizon
    `M ${gl} 36 L ${gr} 36`,
    // Table ridge
    `M ${tl} 16 L ${tr} 16`,
    // Crown facet ribs
    `M ${cl} 5 L ${tl} 16 L ${gml} 36`,
    `M ${cr} 5 L ${tr} 16 L ${gmr} 36`,
    `M 50 2 L ${tl} 16`,
    `M 50 2 L ${tr} 16`,
    `M ${tl} 16 L 50 36 L ${tr} 16`,
    // Pavilion facet ribs to culet
    `M ${gl} 36 L ${pl} 72 L 50 97`,
    `M ${gr} 36 L ${pr} 72 L 50 97`,
    `M ${gml} 36 L 50 97`,
    `M ${gmr} 36 L 50 97`,
    `M 50 36 L 50 97`,
    `M ${gml} 36 L ${pl} 72`,
    `M ${gmr} 36 L ${pr} 72`,
  ];

  for (const d of bevelLines) {
    clipped.appendChild(
      createSvgEl("path", {
        d,
        fill: "none",
        stroke: "rgba(255, 255, 255, 0.86)",
        "stroke-width": "0.55",
        "vector-effect": "non-scaling-stroke",
      })
    );
  }

  // Outer crystal rim highlight
  clipped.appendChild(
    createSvgEl("polygon", {
      points: outerOutline,
      fill: "none",
      stroke: `url(#ps-dr-${uid})`,
      "stroke-width": "2.2",
      "vector-effect": "non-scaling-stroke",
    })
  );
  clipped.appendChild(
    createSvgEl("polygon", {
      points: outerOutline,
      fill: "none",
      stroke: "rgba(255, 255, 255, 0.96)",
      "stroke-width": "1.1",
      "vector-effect": "non-scaling-stroke",
    })
  );

  // Sparkling diamond glints at key vertices
  const sparks: Array<[number, number, number]> = [
    [50, 5, 5.2],
    [tl, 16, 4.4],
    [gr - 2, 36, 4.6],
    [50, 93, 5.5],
    [gml, 36, 3.6],
  ];
  for (const [sx, sy, sr] of sparks) {
    clipped.appendChild(
      createSvgEl("path", {
        d: createStarPath(sx, sy, sr),
        fill: "#ffffff",
        class: "prism-diamond-spark",
      })
    );
  }

  svg.appendChild(clipped);
  return svg;
}

function appendFractureAtPoint(
  state: ActiveBoxState,
  x: number,
  y: number,
  crackIndex: number
): void {
  const { cracksSvg, width, height, cracks } = state;
  const group = createSvgEl("g", { class: "prism-crack-group" });

  // Organic 7–9 primary radial cracks ensuring every click lights all 7 prism colors
  const rayCount = 7 + ((crackIndex + Math.floor(Math.random() * 3)) % 3);
  const baseAngleOffset = Math.random() * Math.PI * 2;
  const colorStartOffset = (crackIndex * 2) % PRISM_COLORS.length;
  const reachScale = clamp(0.54 + crackIndex * 0.11, 0.54, 0.96);

  const rayAnchors: Point[][] = [];
  const starCandidates: Point[] = [{ x, y }];

  for (let i = 0; i < rayCount; i += 1) {
    const sector = (Math.PI * 2) / rayCount;
    const jitter = (Math.random() - 0.5) * sector * 0.42;
    let angle = baseAngleOffset + i * sector + jitter;

    const maxReach = rayDistanceToBounds(
      x,
      y,
      Math.cos(angle),
      Math.sin(angle),
      width,
      height
    );
    const totalLen = maxReach * (reachScale * (0.76 + Math.random() * 0.24));
    const segments = 4 + Math.floor(Math.random() * 3);
    const pts: Point[] = [{ x, y }];

    let curX = x;
    let curY = y;
    const stepLen = totalLen / segments;

    for (let s = 1; s <= segments; s += 1) {
      const kink = (Math.random() - 0.5) * (s === 1 ? 0.26 : 0.42);
      angle += kink;
      const segDist = stepLen * (0.8 + Math.random() * 0.42);
      curX = clamp(curX + Math.cos(angle) * segDist, 0, width);
      curY = clamp(curY + Math.sin(angle) * segDist, 0, height);
      pts.push({ x: curX, y: curY });
    }

    rayAnchors.push(pts);
    const color = PRISM_COLORS[(colorStartOffset + i) % PRISM_COLORS.length];
    const dur = 195 + Math.floor(Math.random() * 55);
    const delay = Math.floor(Math.random() * 32);

    appendLayeredCrack(group, pointsToPath(pts), color, dur, delay, false);

    // Branching secondary hairlines (1–2 per primary ray)
    const branchCount = Math.random() > 0.35 ? 2 : 1;
    for (let b = 0; b < branchCount; b += 1) {
      const originIdx = clamp(1 + b + Math.floor(Math.random() * 2), 1, pts.length - 2);
      const origin = pts[originIdx];
      if (!origin) continue;

      const branchSign = Math.random() > 0.5 ? 1 : -1;
      let bAngle = angle + branchSign * (0.42 + Math.random() * 0.5);
      const bLen = totalLen * (0.2 + Math.random() * 0.22);
      const bSegs = 2 + Math.floor(Math.random() * 2);
      const bPts: Point[] = [origin];
      let bx = origin.x;
      let by = origin.y;

      for (let bs = 0; bs < bSegs; bs += 1) {
        bAngle += (Math.random() - 0.5) * 0.34;
        bx = clamp(bx + Math.cos(bAngle) * (bLen / bSegs), 0, width);
        by = clamp(by + Math.sin(bAngle) * (bLen / bSegs), 0, height);
        bPts.push({ x: bx, y: by });
      }

      const branchColor =
        PRISM_COLORS[(colorStartOffset + i + 1 + b) % PRISM_COLORS.length];
      appendLayeredCrack(
        group,
        pointsToPath(bPts),
        branchColor,
        180 + Math.floor(Math.random() * 45),
        75 + b * 45,
        true
      );

      if (b === 0 && Math.random() > 0.55) {
        starCandidates.push(origin);
      }
    }
  }

  // Concentric impact spiderweb cross-bridges (2–3 organic rings)
  const ringIndices = [1, 2, 3];
  for (let r = 0; r < ringIndices.length; r += 1) {
    const ptIdx = ringIndices[r];
    for (let i = 0; i < rayAnchors.length; i += 1) {
      // Keep outer ring sparse and organic like tempered glass
      if (r === 2 && Math.random() > 0.56) continue;
      if (r === 1 && Math.random() > 0.80) continue;

      const a = rayAnchors[i][ptIdx];
      const b = rayAnchors[(i + 1) % rayAnchors.length][ptIdx];
      if (!a || !b) continue;

      const midX = (a.x + b.x) * 0.5 + (Math.random() - 0.5) * 6;
      const midY = (a.y + b.y) * 0.5 + (Math.random() - 0.5) * 6;
      const bridgePath = pointsToPath([
        a,
        { x: clamp(midX, 0, width), y: clamp(midY, 0, height) },
        b,
      ]);
      const bridgeColor = PRISM_COLORS[(colorStartOffset + i + r + 2) % PRISM_COLORS.length];
      appendLayeredCrack(
        group,
        bridgePath,
        bridgeColor,
        150 + r * 30,
        55 + r * 52,
        true
      );
    }
  }

  // Tiny faceted impact shard polygons clustered around epicenter
  const shardCount = 5 + Math.floor(Math.random() * 3);
  for (let s = 0; s < shardCount; s += 1) {
    const a1 = baseAngleOffset + (s / shardCount) * Math.PI * 2 + Math.random() * 0.25;
    const a2 = a1 + 0.34 + Math.random() * 0.36;
    const rInner = 3 + Math.random() * 7;
    const rOuter = 11 + Math.random() * 14;

    const p1x = clamp(x + Math.cos(a1) * rInner, 0, width);
    const p1y = clamp(y + Math.sin(a1) * rInner, 0, height);
    const p2x = clamp(x + Math.cos(a1 + 0.08) * rOuter, 0, width);
    const p2y = clamp(y + Math.sin(a1 + 0.08) * rOuter, 0, height);
    const p3x = clamp(x + Math.cos(a2) * (rOuter * 0.84), 0, width);
    const p3y = clamp(y + Math.sin(a2) * (rOuter * 0.84), 0, height);

    const shardColor = PRISM_COLORS[(colorStartOffset + s) % PRISM_COLORS.length];
    group.appendChild(
      createSvgEl("polygon", {
        points: `${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}`,
        fill: shardColor,
        "fill-opacity": "0.24",
        stroke: "#ffffff",
        "stroke-opacity": "0.78",
        "stroke-width": "0.7",
        class: "prism-shard-poly",
        style: `--shard-delay:${20 + s * 18}ms;`,
      })
    );
  }

  // Cross-fractures connecting this new epicenter to nearest previous crack hubs
  if (cracks.length > 0) {
    const sortedPrev = [...cracks].sort(
      (pA, pB) =>
        Math.hypot(pA.x - x, pA.y - y) - Math.hypot(pB.x - x, pB.y - y)
    );
    const targets = sortedPrev.slice(0, 2);

    targets.forEach((hub, hIdx) => {
      const dx = hub.x - x;
      const dy = hub.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) return;

      const steps = clamp(Math.round(dist / 36), 3, 7);
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const pts: Point[] = [{ x, y }];

      for (let st = 1; st < steps; st += 1) {
        const t = st / steps;
        const offset = (Math.random() - 0.5) * Math.min(22, dist * 0.14);
        pts.push({
          x: clamp(x + dx * t + perpX * offset, 0, width),
          y: clamp(y + dy * t + perpY * offset, 0, height),
        });
      }
      pts.push({ x: hub.x, y: hub.y });

      const crossColor =
        PRISM_COLORS[(colorStartOffset + hIdx * 3 + 4) % PRISM_COLORS.length];
      appendLayeredCrack(group, pointsToPath(pts), crossColor, 210, 40 + hIdx * 45, false);

      // Add diamond glint at midpoint of cross-fracture bridge
      const midPt = pts[Math.floor(pts.length / 2)];
      if (midPt) {
        starCandidates.push(midPt);
      }
    });
  }

  // Sparkling 4-point diamond star glints at epicenter & fracture intersections
  const maxStars = Math.min(starCandidates.length, 2 + Math.min(crackIndex, 2));
  for (let i = 0; i < maxStars; i += 1) {
    const pt = starCandidates[i];
    const radius = i === 0 ? 7.5 + crackIndex * 1.4 : 4.5 + crackIndex * 0.8;
    const starColor = i === 0 ? "#ffffff" : PRISM_COLORS[(colorStartOffset + i * 2) % PRISM_COLORS.length];

    group.appendChild(
      createSvgEl("path", {
        d: createStarPath(pt.x, pt.y, radius),
        fill: starColor,
        stroke: "#ffffff",
        "stroke-width": "0.45",
        class: "prism-star-glint",
        style: `--star-delay:${65 + i * 55}ms;`,
      })
    );
  }

  cracksSvg.appendChild(group);
}

function triggerRipple(state: ActiveBoxState, x: number, y: number): void {
  const maxCornerDist = Math.max(
    Math.hypot(x, y),
    Math.hypot(state.width - x, y),
    Math.hypot(x, state.height - y),
    Math.hypot(state.width - x, state.height - y)
  );
  const size = Math.max(120, Math.min(maxCornerDist * 1.65, 560));

  const burst = document.createElement("div");
  burst.className = "prism-ripple-burst";
  burst.style.setProperty("--rx", `${x.toFixed(1)}px`);
  burst.style.setProperty("--ry", `${y.toFixed(1)}px`);
  burst.style.setProperty("--r-size", `${size.toFixed(0)}px`);

  const flash = document.createElement("span");
  flash.className = "prism-ripple-flash";

  const ringPrimary = document.createElement("span");
  ringPrimary.className = "prism-ripple-ring prism-ripple-ring--primary";

  const ringChromaA = document.createElement("span");
  ringChromaA.className = "prism-ripple-ring prism-ripple-ring--chroma-a";

  const ringChromaB = document.createElement("span");
  ringChromaB.className = "prism-ripple-ring prism-ripple-ring--chroma-b";

  burst.append(flash, ringPrimary, ringChromaA, ringChromaB);
  state.rippleHost.appendChild(burst);

  const removeTimer = window.setTimeout(() => {
    state.timers.delete(removeTimer);
    burst.remove();
  }, 660);
  state.timers.add(removeTimer);
}

function triggerMicroImpact(box: HTMLElement, reducedMotion: boolean): void {
  if (reducedMotion || typeof box.animate !== "function") return;

  // Experience cards animate individual translate/rotate/scale on scroll-timeline,
  // whereas other glass cards animate transform on scroll-timeline.
  // Animating the complementary property composes cleanly at 60fps with zero jump!
  const isExperienceCard = box.classList.contains("experience-card-surface");
  try {
    if (isExperienceCard) {
      box.animate(
        [
          { transform: "translate3d(0, 0, 0)" },
          { transform: "translate3d(-2.5px, 1.5px, 0)" },
          { transform: "translate3d(2.5px, -1.5px, 0)" },
          { transform: "translate3d(-1.5px, -1px, 0)" },
          { transform: "translate3d(1px, 0.8px, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 110, easing: "ease-out" }
      );
    } else {
      box.animate(
        [
          { translate: "0 0" },
          { translate: "-2.5px 1.5px" },
          { translate: "2.5px -1.5px" },
          { translate: "-1.5px -1px" },
          { translate: "1px 0.8px" },
          { translate: "0 0" },
        ],
        { duration: 110, easing: "ease-out" }
      );
    }
  } catch {
    // Gracefully skip if WAAPI rejects in any constrained environment
  }
}

export function PrismShatterEngine() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const activeBoxes = new Map<HTMLElement, ActiveBoxState>();
    let uidCounter = 0;

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery?.matches ?? false;

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
    };
    motionQuery?.addEventListener("change", handleMotionChange);

    const scheduleTimer = (
      state: ActiveBoxState,
      fn: () => void,
      delayMs: number
    ): number => {
      const id = window.setTimeout(() => {
        state.timers.delete(id);
        if (!state.box.isConnected) {
          cleanupBox(state.box);
          return;
        }
        fn();
      }, delayMs);
      state.timers.add(id);
      return id;
    };

    const cleanupBox = (box: HTMLElement) => {
      const state = activeBoxes.get(box);
      if (!state) return;

      if (state.autoHealTimer !== null) {
        window.clearTimeout(state.autoHealTimer);
      }
      for (const timerId of state.timers) {
        window.clearTimeout(timerId);
      }
      state.timers.clear();
      state.overlay.remove();

      box.removeAttribute("data-shatter-phase");
      box.removeAttribute("data-shatter-level");
      box.style.removeProperty("--shatter-intensity");
      box.style.removeProperty("--shatter-x");
      box.style.removeProperty("--shatter-y");
      box.style.removeProperty("--d-cl");
      box.style.removeProperty("--d-cr");
      box.style.removeProperty("--d-gl");
      box.style.removeProperty("--d-gr");
      box.style.removeProperty("--d-pl");
      box.style.removeProperty("--d-pr");

      activeBoxes.delete(box);
    };

    const beginHealSequence = (state: ActiveBoxState) => {
      if (state.phase !== "cracked") return;
      state.autoHealTimer = null;

      // Stage 1: Diamond Radiance Surge (~300ms)
      state.phase = "surging";
      state.box.setAttribute("data-shatter-phase", "surging");

      scheduleTimer(
        state,
        () => {
          // Stage 2: Left-to-Right 3D Diamond Spin (or reduced-motion flare)
          state.phase = "spinning";
          state.box.setAttribute("data-shatter-phase", "spinning");

          const spinMs = reducedMotion
            ? REDUCED_SPIN_DURATION_MS
            : SPIN_DURATION_MS;

          scheduleTimer(
            state,
            () => {
              // Stage 3: Prismatic Healing Wave & Seal
              state.phase = "healing";
              state.box.setAttribute("data-shatter-phase", "healing");

              const healMs = reducedMotion
                ? REDUCED_HEAL_DURATION_MS
                : HEAL_DURATION_MS;

              scheduleTimer(
                state,
                () => {
                  cleanupBox(state.box);
                },
                healMs
              );
            },
            spinMs
          );
        },
        SURGE_DURATION_MS
      );
    };

    const createBoxState = (box: HTMLElement): ActiveBoxState => {
      const rect = box.getBoundingClientRect();
      const width = Math.max(40, Math.round(rect.width));
      const height = Math.max(40, Math.round(rect.height));
      const uid = ++uidCounter;
      const geo = computeDiamondGeometry(width, height);

      box.style.setProperty("--d-cl", `${geo.cl}%`);
      box.style.setProperty("--d-cr", `${geo.cr}%`);
      box.style.setProperty("--d-gl", `${geo.gl}%`);
      box.style.setProperty("--d-gr", `${geo.gr}%`);
      box.style.setProperty("--d-pl", `${geo.pl}%`);
      box.style.setProperty("--d-pr", `${geo.pr}%`);

      const overlay = document.createElement("div");
      overlay.className = "prism-shatter-overlay";
      overlay.setAttribute("aria-hidden", "true");

      const rim = document.createElement("div");
      rim.className = "prism-shatter-rim";

      const causticsSvg = buildCausticsSvg(uid);

      const cracksSvg = createSvgEl("svg", {
        class: "prism-cracks-svg",
        viewBox: `0 0 ${width} ${height}`,
        preserveAspectRatio: "none",
        "aria-hidden": "true",
      });

      const rippleHost = document.createElement("div");
      rippleHost.className = "prism-ripple-host";

      const surgeFlare = document.createElement("div");
      surgeFlare.className = "prism-surge-flare";

      const diamondShellSvg = buildDiamondShellSvg(uid, geo);

      const healWave = document.createElement("div");
      healWave.className = "prism-heal-wave";

      overlay.append(
        rim,
        causticsSvg,
        cracksSvg,
        rippleHost,
        surgeFlare,
        diamondShellSvg,
        healWave
      );

      box.appendChild(overlay);

      const state: ActiveBoxState = {
        uid,
        box,
        overlay,
        rippleHost,
        cracksSvg,
        width,
        height,
        cracks: [],
        phase: "cracked",
        timers: new Set<number>(),
        autoHealTimer: null,
      };
      activeBoxes.set(box, state);
      return state;
    };

    const handleCrackBox = (
      box: HTMLElement,
      clientX: number,
      clientY: number
    ) => {
      let state = activeBoxes.get(box);
      if (state && state.phase !== "cracked") {
        // Already surging, spinning, or healing — let regeneration finish cleanly
        return;
      }

      if (!state) {
        state = createBoxState(box);
      }

      const rect = box.getBoundingClientRect();
      const rawX =
        clientX === 0 && clientY === 0 ? rect.width * 0.5 : clientX - rect.left;
      const rawY =
        clientX === 0 && clientY === 0 ? rect.height * 0.5 : clientY - rect.top;

      // Map into the overlay's viewBox coordinate space
      const scaleX = rect.width > 0 ? state.width / rect.width : 1;
      const scaleY = rect.height > 0 ? state.height / rect.height : 1;
      const localX = clamp(rawX * scaleX, 6, Math.max(6, state.width - 6));
      const localY = clamp(rawY * scaleY, 6, Math.max(6, state.height - 6));

      const xPct = rect.width > 0 ? clamp((rawX / rect.width) * 100, 5, 95) : 50;
      const yPct = rect.height > 0 ? clamp((rawY / rect.height) * 100, 5, 95) : 50;

      box.style.setProperty("--shatter-x", `${xPct.toFixed(1)}%`);
      box.style.setProperty("--shatter-y", `${yPct.toFixed(1)}%`);

      // Trigger expanding glass shockwave ripple at exact local (rawX, rawY)
      triggerRipple(
        state,
        clamp(rawX, 0, rect.width || state.width),
        clamp(rawY, 0, rect.height || state.height)
      );
      triggerMicroImpact(box, reducedMotion);

      if (state.cracks.length < MAX_CRACKS) {
        const crackIndex = state.cracks.length;
        appendFractureAtPoint(state, localX, localY, crackIndex);
        state.cracks.push({ x: localX, y: localY });
      }

      const level = state.cracks.length;
      const intensity = getIntensityForLevel(level);

      box.setAttribute("data-shatter-phase", "cracked");
      box.setAttribute("data-shatter-level", String(level));
      box.style.setProperty("--shatter-intensity", intensity.toFixed(2));

      // Reset / shorten auto-heal timer smoothly as cracks stack
      if (state.autoHealTimer !== null) {
        window.clearTimeout(state.autoHealTimer);
        state.timers.delete(state.autoHealTimer);
      }

      const healDelay = getAutoHealDelayMs(level);
      state.autoHealTimer = scheduleTimer(
        state,
        () => {
          if (state) beginHealSequence(state);
        },
        healDelay
      );
    };

    // ------------------------------------------------------------------
    // Delegated pointer drag guard (< 6px threshold) + click listener
    // ------------------------------------------------------------------
    let downX = 0;
    let downY = 0;
    let hasPointerDown = false;
    let ignoreClickUntil = 0;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        hasPointerDown = false;
        return;
      }
      downX = event.clientX;
      downY = event.clientY;
      hasPointerDown = true;
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!hasPointerDown) return;
      hasPointerDown = false;
      const dist = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (dist >= DRAG_THRESHOLD_PX) {
        ignoreClickUntil = performance.now() + 240;
      }
    };

    const handlePointerCancel = () => {
      hasPointerDown = false;
    };

    const handleClick = (event: MouseEvent) => {
      if (performance.now() < ignoreClickUntil) return;

      // Ignore if user actively highlighted text
      const selection = window.getSelection?.();
      if (selection && selection.toString().trim().length > 0) return;

      // Ignore pure keyboard activation (Enter/Space on links/buttons) so keyboard nav stays calm
      if (event.detail === 0 && event.clientX === 0 && event.clientY === 0) {
        return;
      }

      const box = findShatterBox(event.target);
      if (!box) return;

      // Never preventDefault() or stopPropagation() — links, Copy Address, Role details still work!
      handleCrackBox(box, event.clientX, event.clientY);
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      passive: true,
    });
    document.addEventListener("pointerup", handlePointerUp, {
      passive: true,
    });
    document.addEventListener("pointercancel", handlePointerCancel, {
      passive: true,
    });
    document.addEventListener("click", handleClick, {
      passive: true,
    });

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerCancel);
      document.removeEventListener("click", handleClick);
      motionQuery?.removeEventListener("change", handleMotionChange);

      for (const box of Array.from(activeBoxes.keys())) {
        cleanupBox(box);
      }
    };
  }, []);

  return null;
}

export default PrismShatterEngine;
