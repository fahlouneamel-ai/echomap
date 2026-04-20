import { useState, useRef, useEffect, useCallback } from "react";
import type { RoomEditorData } from "./types";

interface Props {
  data: RoomEditorData;
  showGrid: boolean;
  showHeatmap: boolean;
  measurements: Record<string, number>;
  onMeasurementsChange: (measurements: Record<string, number>) => void;
  highlightedZone?: string | null;
  /** SVG polygon vertices to clip the grid to (optional, for PDF mode) */
  clipPolygon?: { x: number; y: number }[] | null;
}

const PADDING = 60;
const CANVAS_W = 560;
const CANVAS_H = 400;

function getCellKey(col: number, row: number) {
  return `${col},${row}`;
}

function getBoundingBox(data: RoomEditorData) {
  const maxSize = Math.min(CANVAS_W - PADDING * 2, CANVAS_H - PADDING * 2);

  switch (data.shape) {
    case "square": {
      const scale = maxSize / data.length;
      const s = data.length * scale;
      return { ox: CANVAS_W / 2 - s / 2, oy: CANVAS_H / 2 - s / 2, w: s, h: s, realW: data.length, realH: data.length };
    }
    case "rectangle": {
      const scale = Math.min(maxSize / data.length, maxSize / data.width);
      const rw = data.length * scale;
      const rh = data.width * scale;
      return { ox: CANVAS_W / 2 - rw / 2, oy: CANVAS_H / 2 - rh / 2, w: rw, h: rh, realW: data.length, realH: data.width };
    }
    case "circle": {
      const r = data.radius ?? data.length / 2;
      const scale = maxSize / (r * 2);
      const d = r * 2 * scale;
      return { ox: CANVAS_W / 2 - d / 2, oy: CANVAS_H / 2 - d / 2, w: d, h: d, realW: r * 2, realH: r * 2 };
    }
    case "triangle": {
      const a = data.sideA ?? data.length;
      const b = data.sideB ?? data.width;
      const c = data.sideC ?? Math.sqrt(a * a + b * b);
      const cosA = (a * a + b * b - c * c) / (2 * a * b);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const pts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: b * cosA, y: -b * sinA }];
      const minX = Math.min(...pts.map(p => p.x));
      const maxX = Math.max(...pts.map(p => p.x));
      const minY = Math.min(...pts.map(p => p.y));
      const maxY = Math.max(...pts.map(p => p.y));
      const tw = maxX - minX;
      const th = maxY - minY;
      const scale = Math.min(maxSize / tw, maxSize / th);
      return { ox: CANVAS_W / 2 - tw * scale / 2, oy: CANVAS_H / 2 - th * scale / 2, w: tw * scale, h: th * scale, realW: tw, realH: th };
    }
    case "hexagon": {
      const side = data.hexSide ?? data.length;
      const scale = maxSize / (side * 2);
      const d = side * 2 * scale;
      const h = Math.sqrt(3) * side * scale;
      return { ox: CANVAS_W / 2 - d / 2, oy: CANVAS_H / 2 - h / 2, w: d, h, realW: side * 2, realH: Math.sqrt(3) * side };
    }
    default:
      return { ox: PADDING, oy: PADDING, w: CANVAS_W - PADDING * 2, h: CANVAS_H - PADDING * 2, realW: data.length, realH: data.width };
  }
}

// Inverse Distance Weighting interpolation
function idwInterpolate(
  x: number,
  y: number,
  points: { x: number; y: number; val: number }[],
  power: number = 3
): number {
  let numerator = 0;
  let denominator = 0;

  for (const p of points) {
    const dist = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2);
    if (dist < 0.001) return p.val;
    const w = 1 / Math.pow(dist, power);
    numerator += w * p.val;
    denominator += w;
  }

  return denominator > 0 ? numerator / denominator : 0;
}

// HSL color interpolation for smooth gradients
function getDbColorRGBA(db: number): [number, number, number, number] {
  const minDb = 20;
  const maxDb = 100;
  const t = Math.max(0, Math.min(1, (db - minDb) / (maxDb - minDb)));

  // Color stops: green -> yellow -> orange -> red
  let r: number, g: number, b: number;
  if (t < 0.33) {
    const lt = t / 0.33;
    r = Math.round(40 + lt * 215);
    g = Math.round(180 - lt * 10);
    b = Math.round(60 - lt * 30);
  } else if (t < 0.66) {
    const lt = (t - 0.33) / 0.33;
    r = Math.round(255);
    g = Math.round(170 - lt * 90);
    b = Math.round(30 - lt * 10);
  } else {
    const lt = (t - 0.66) / 0.34;
    r = Math.round(255 - lt * 40);
    g = Math.round(80 - lt * 60);
    b = Math.round(20 + lt * 10);
  }

  return [r, g, b, 180]; // alpha ~70%
}

// Generate contour lines at specific dB levels
function generateContourPaths(
  grid: Float32Array,
  gridW: number,
  gridH: number,
  bb: { ox: number; oy: number; w: number; h: number },
  levels: number[]
): { level: number; path: string }[] {
  const results: { level: number; path: string }[] = [];

  for (const level of levels) {
    const segments: { x1: number; y1: number; x2: number; y2: number }[] = [];

    // Marching squares
    for (let gy = 0; gy < gridH - 1; gy++) {
      for (let gx = 0; gx < gridW - 1; gx++) {
        const tl = grid[gy * gridW + gx];
        const tr = grid[gy * gridW + gx + 1];
        const br = grid[(gy + 1) * gridW + gx + 1];
        const bl = grid[(gy + 1) * gridW + gx];

        const cellCase =
          (tl >= level ? 8 : 0) |
          (tr >= level ? 4 : 0) |
          (br >= level ? 2 : 0) |
          (bl >= level ? 1 : 0);

        if (cellCase === 0 || cellCase === 15) continue;

        const lerp = (a: number, b: number) => {
          const d = b - a;
          return Math.abs(d) < 0.001 ? 0.5 : (level - a) / d;
        };

        const toSvg = (fx: number, fy: number) => ({
          x: bb.ox + (fx / (gridW - 1)) * bb.w,
          y: bb.oy + (fy / (gridH - 1)) * bb.h,
        });

        const top = lerp(tl, tr);
        const right = lerp(tr, br);
        const bottom = lerp(bl, br);
        const left = lerp(tl, bl);

        const pTop = toSvg(gx + top, gy);
        const pRight = toSvg(gx + 1, gy + right);
        const pBottom = toSvg(gx + bottom, gy + 1);
        const pLeft = toSvg(gx, gy + left);

        const addSeg = (a: { x: number; y: number }, b: { x: number; y: number }) =>
          segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });

        switch (cellCase) {
          case 1: addSeg(pBottom, pLeft); break;
          case 2: addSeg(pRight, pBottom); break;
          case 3: addSeg(pRight, pLeft); break;
          case 4: addSeg(pTop, pRight); break;
          case 5: addSeg(pTop, pLeft); addSeg(pRight, pBottom); break;
          case 6: addSeg(pTop, pBottom); break;
          case 7: addSeg(pTop, pLeft); break;
          case 8: addSeg(pLeft, pTop); break;
          case 9: addSeg(pBottom, pTop); break;
          case 10: addSeg(pLeft, pTop); addSeg(pBottom, pRight); break;
          case 11: addSeg(pRight, pTop); break;
          case 12: addSeg(pLeft, pRight); break;
          case 13: addSeg(pRight, pBottom); break;
          case 14: addSeg(pBottom, pLeft); break;
        }
      }
    }

    if (segments.length > 0) {
      const path = segments
        .map((s) => `M${s.x1.toFixed(1)},${s.y1.toFixed(1)}L${s.x2.toFixed(1)},${s.y2.toFixed(1)}`)
        .join("");
      results.push({ level, path });
    }
  }

  return results;
}

// Point-in-polygon test (ray casting)
function pointInPolygon(px: number, py: number, polygon: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

export default function MeasurementGrid({ data, showGrid, showHeatmap, measurements, onMeasurementsChange, highlightedZone, clipPolygon }: Props) {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [popupPos, setPopupPos] = useState({ x: 0, y: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const [heatmapUrl, setHeatmapUrl] = useState<string | null>(null);
  const [contours, setContours] = useState<{ level: number; path: string }[]>([]);
const [measuredDb, setMeasuredDb] = useState<number | null>(null);
const [isMeasuring, setIsMeasuring] = useState(false);
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingCell]);

  const bb = getBoundingBox(data);
  const cols = Math.max(1, Math.ceil(bb.realW));
  const rows = Math.max(1, Math.ceil(bb.realH));
  const cellW = bb.w / cols;
  const cellH = bb.h / rows;

  // Generate smooth heatmap when measurements change
  const generateHeatmap = useCallback(() => {
    const points = Object.entries(measurements).map(([key, val]) => {
      const [c, r] = key.split(",").map(Number);
      return { x: c + 0.5, y: r + 0.5, val };
    });

    if (points.length < 1) {
      setHeatmapUrl(null);
      setContours([]);
      return;
    }

    const resolution = 2; // pixels per grid unit for smooth rendering
    const gridW = Math.max(2, cols * resolution);
    const gridH = Math.max(2, rows * resolution);

    const canvas = document.createElement("canvas");
    canvas.width = gridW;
    canvas.height = gridH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const imageData = ctx.createImageData(gridW, gridH);
    const interpGrid = new Float32Array(gridW * gridH);

    // Normalize point coordinates to grid space
    const normalizedPoints = points.map((p) => ({
      x: (p.x / cols) * gridW,
      y: (p.y / rows) * gridH,
      val: p.val,
    }));

    for (let py = 0; py < gridH; py++) {
      for (let px = 0; px < gridW; px++) {
        const val = idwInterpolate(px, py, normalizedPoints, 2.5);
        interpGrid[py * gridW + px] = val;

        const [r, g, b, a] = getDbColorRGBA(val);
        const idx = (py * gridW + px) * 4;
        imageData.data[idx] = r;
        imageData.data[idx + 1] = g;
        imageData.data[idx + 2] = b;
        imageData.data[idx + 3] = a;
      }
    }

    ctx.putImageData(imageData, 0, 0);

    // Apply gaussian-like blur for smoother appearance
    const blurCanvas = document.createElement("canvas");
    blurCanvas.width = gridW;
    blurCanvas.height = gridH;
    const blurCtx = blurCanvas.getContext("2d");
    if (blurCtx) {
      blurCtx.filter = "blur(2px)";
      blurCtx.drawImage(canvas, 0, 0);
      setHeatmapUrl(blurCanvas.toDataURL());
    } else {
      setHeatmapUrl(canvas.toDataURL());
    }

    // Generate contour lines
    const contourLevels = [30, 40, 50, 60, 70, 80, 90];
    const contourPaths = generateContourPaths(interpGrid, gridW, gridH, bb, contourLevels);
    setContours(contourPaths);
  }, [measurements, cols, rows, bb.ox, bb.oy, bb.w, bb.h]);

 useEffect(() => {
  if (showHeatmap) {
    generateHeatmap();
  } else {
    setHeatmapUrl(null);
    setContours([]);
  }
}, [showHeatmap, generateHeatmap]);

useEffect(() => {
  if (!isMeasuring) return;

  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let stream: MediaStream | null = null;
  let animationId = 0;

  navigator.mediaDevices.getUserMedia({ audio: true }).then((mediaStream) => {
    stream = mediaStream;
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    analyser.fftSize = 256;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const update = () => {
      if (!analyser) return;

      analyser.getByteFrequencyData(dataArray);

      const avg =
        dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

      const db = Math.round(avg * 1.5);

      console.log("DB:", db);
      setMeasuredDb(db);

      animationId = requestAnimationFrame(update);
    };

    update();
  }).catch((error) => {
    console.error("Erreur micro :", error);
    setIsMeasuring(false);
  });

  return () => {
    cancelAnimationFrame(animationId);
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (audioContext) {
      audioContext.close();
    }
  };
}, [isMeasuring]);
    
 

  if (!showGrid && !showHeatmap) return null;

  const handleCellClick = (col: number, row: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = getCellKey(col, row);
    setEditingCell(key);
    setInputValue(measurements[key]?.toString() ?? "");
    setPopupPos({ x: bb.ox + col * cellW + cellW / 2, y: bb.oy + row * cellH + cellH / 2 });
  };

  const handleSave = () => {
    if (editingCell && inputValue.trim()) {
      const val = parseFloat(inputValue);

      if (!isNaN(val)) {
        onMeasurementsChange({ ...measurements, [editingCell]: val });
      }
    }
        setEditingCell(null);
        setInputValue("");
  setMeasuredDb(null);
  setIsMeasuring(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") setEditingCell(null);
  };

  // Measurement point markers
  const measurementPoints = Object.entries(measurements).map(([key, val]) => {
    const [c, r] = key.split(",").map(Number);
    return { key, col: c, row: r, val };
  });

  // Build clip path ID if we have a clip polygon
  const clipId = clipPolygon ? "grid-clip-boundary" : null;
  const clipPathD = clipPolygon ? clipPolygon.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ") + " Z" : null;

  return (
    <>
      {/* Clip path definition */}
      {clipId && clipPathD && (
        <defs>
          <clipPath id={clipId}>
            <path d={clipPathD} />
          </clipPath>
        </defs>
      )}
      {/* Smooth heatmap overlay */}
      {showHeatmap && heatmapUrl && (
        <image
          href={heatmapUrl}
          x={bb.ox}
          y={bb.oy}
          width={bb.w}
          height={bb.h}
          preserveAspectRatio="none"
          style={{ imageRendering: "auto" }}
        />
      )}

      {/* Contour lines */}
      {showHeatmap && contours.map((c) => (
        <path
          key={`contour-${c.level}`}
          d={c.path}
          fill="none"
          stroke="hsl(var(--foreground))"
          strokeWidth={0.6}
          strokeOpacity={0.35}
          className="pointer-events-none"
        />
      ))}

      {/* Contour level labels */}
      {showHeatmap && contours.map((c) => {
        // Place label at first segment midpoint
        const match = c.path.match(/M([\d.]+),([\d.]+)L([\d.]+),([\d.]+)/);
        if (!match) return null;
        const lx = (parseFloat(match[1]) + parseFloat(match[3])) / 2;
        const ly = (parseFloat(match[2]) + parseFloat(match[4])) / 2;
        return (
          <text
            key={`clabel-${c.level}`}
            x={lx}
            y={ly - 3}
            textAnchor="middle"
            className="text-[6px] fill-foreground font-mono pointer-events-none"
            fillOpacity={0.5}
          >
            {c.level}dB
          </text>
        );
      })}

      {/* Grid cells (clickable) - clipped to boundary if available */}
      {showGrid && (
        <g clipPath={clipId ? `url(#${clipId})` : undefined}>
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: cols }, (_, col) => {
            const key = getCellKey(col, row);
            const x = bb.ox + col * cellW;
            const y = bb.oy + row * cellH;
            const centerX = x + cellW / 2;
            const centerY = y + cellH / 2;

            // Skip cells whose center is outside the clip polygon
            if (clipPolygon && !pointInPolygon(centerX, centerY, clipPolygon)) return null;

            return (
              <rect
                key={key}
                x={x}
                y={y}
                width={cellW}
                height={cellH}
                fill="transparent"
                stroke="hsl(var(--border))"
                strokeWidth={0.5}
                strokeDasharray="3 2"
                strokeOpacity={showHeatmap ? 0.2 : 0.6}
                className="cursor-pointer hover:fill-[hsl(var(--primary)/0.1)] transition-colors"
                onClick={(e) => handleCellClick(col, row, e)}
              />
            );
          })
        )}
        </g>
      )}
      {measurementPoints.map((p) => {
        const cx = bb.ox + p.col * cellW + cellW / 2;
        const cy = bb.oy + p.row * cellH + cellH / 2;
        return (
          <g key={`marker-${p.key}`} className="pointer-events-none">
            {/* Outer ring */}
            <circle
              cx={cx}
              cy={cy}
              r={6}
              fill="hsl(var(--background))"
              fillOpacity={0.85}
              stroke="hsl(var(--foreground))"
              strokeWidth={1.2}
              strokeOpacity={0.6}
            />
            {/* Inner dot */}
            <circle
              cx={cx}
              cy={cy}
              r={2}
              fill="hsl(var(--foreground))"
              fillOpacity={0.8}
            />
            {/* Value label */}
            <text
              x={cx}
              y={cy - 10}
              textAnchor="middle"
              className="text-[7px] fill-foreground font-mono font-bold pointer-events-none"
            >
              {p.val} dB
            </text>
          </g>
        );
      })}

      {/* Highlighted noisy zone indicator */}
      {highlightedZone && (() => {
        const [c, r] = highlightedZone.split(",").map(Number);
        if (isNaN(c) || isNaN(r)) return null;
        const x = bb.ox + c * cellW;
        const y = bb.oy + r * cellH;
        return (
          <rect
            x={x}
            y={y}
            width={cellW}
            height={cellH}
            fill="none"
            stroke="hsl(var(--destructive))"
            strokeWidth={2.5}
            strokeDasharray="6 3"
            className="pointer-events-none animate-pulse"
          />
        );
      })()}
      {showHeatmap && heatmapUrl && (
        <g transform={`translate(${bb.ox + bb.w + 8}, ${bb.oy})`}>
          <defs>
            <linearGradient id="heatmap-legend-grad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="rgb(40,180,60)" />
              <stop offset="33%" stopColor="rgb(255,170,30)" />
              <stop offset="66%" stopColor="rgb(255,80,20)" />
              <stop offset="100%" stopColor="rgb(215,20,30)" />
            </linearGradient>
          </defs>
          <rect x={0} y={0} width={10} height={bb.h * 0.7} rx={2} fill="url(#heatmap-legend-grad)" stroke="hsl(var(--border))" strokeWidth={0.5} />
          {[20, 40, 60, 80, 100].map((db, i) => {
            const yPos = bb.h * 0.7 * (1 - (db - 20) / 80);
            return (
              <text
                key={db}
                x={14}
                y={yPos + 3}
                className="text-[6px] fill-muted-foreground font-mono pointer-events-none"
              >
                {db}dB
              </text>
            );
          })}
        </g>
      )}

      {/* Input popup */}
      {editingCell && (
        <foreignObject
          x={popupPos.x - 60}
          y={popupPos.y - 40}
          width={140}
          height={160}
        >
          <div className="flex flex-col items-center gap-2 p-2 bg-popover border border-border rounded-md shadow-lg">
            <input
              ref={inputRef}
              type="number"
             value={isMeasuring ? measuredDb ?? "" : inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="dB"
              className="w-full h-7 px-2 text-xs bg-background border border-input rounded text-foreground text-center"
            />
           {!inputValue && (
  <button
    onClick={() => {
      if (isMeasuring && measuredDb !== null) {
        setInputValue(String(measuredDb));
        setIsMeasuring(false);
        return;
      }

      if (inputValue) {
        handleSave();
        return;
      }

      setIsMeasuring(true);
    }}
    className="bg-green-500 text-white px-2 py-1 rounded mt-1"
  >
    {isMeasuring ? "Stop" : "Mesurer"}
  </button>
)}


  <div className="flex gap-1">
  {!isMeasuring && inputValue && (
    <button
      onClick={handleSave}
      className="px-2 py-0.5 text-[10px] bg-green-500 text-white rounded"
    >
      OK
    </button>
  )}

  {!isMeasuring && inputValue && (
    <button
      onClick={() => {
        if (editingCell) {
          const newMeasurements = { ...measurements };
          delete newMeasurements[editingCell];
          onMeasurementsChange(newMeasurements);

          setInputValue("");
          setMeasuredDb(null);
          setEditingCell(null);
          setIsMeasuring(false);
        }
      }}
      className="px-2 py-0.5 text-[10px] bg-red-500 text-white rounded"
    >
      Supprimer
    </button>
  )}
</div>
</div>
</foreignObject>
      )}
    </>
  );
}
