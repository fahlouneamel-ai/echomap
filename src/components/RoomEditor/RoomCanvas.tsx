import { useRef, useState, useCallback } from "react";
import { MATERIALS } from "@/contexts/ProjectContext";
import MeasurementGrid from "./MeasurementGrid";
import type { RoomEditorData, RoomElement, WallId, ToolMode, FloorRoom, ViewMode } from "./types";
import { getWallIds, getWallLabel, getWallLengths, getShapePolygon, getShapeBounds } from "./types";

interface Props {
  data: RoomEditorData;
  tool: ToolMode;
  selectedElement: string | null;
  onSelectElement: (id: string | null) => void;
  onSelectWall: (wall: WallId | null) => void;
  selectedWall: WallId | null;
  onAddElement: (element: Omit<RoomElement, "id">) => void;
  onUpdateElement: (id: string, updates: Partial<RoomElement>) => void;
  pdfDataUrl?: string | null;
  showGrid?: boolean;
  showHeatmap?: boolean;
  measurements?: Record<string, number>;
  onMeasurementsChange?: (measurements: Record<string, number>) => void;
  highlightedZone?: string | null;
  // Multi-room props
  allRooms?: FloorRoom[];
  activeRoomId?: string | null;
  onSelectRoom?: (id: string) => void;
  viewMode?: ViewMode;
}

const PADDING = 60;
const CANVAS_W = 560;
const CANVAS_H = 400;

const wallColors: Record<string, string> = {};
Object.keys(MATERIALS).forEach((key, i) => {
  const hues = [210, 30, 120, 180, 340, 60, 15, 270, 150, 200, 45, 90];
  wallColors[key] = `hsl(${hues[i % hues.length]}, 40%, 72%)`;
});

type WallSegment = { id: WallId; x1: number; y1: number; x2: number; y2: number; len: number };

function computeShapeGeometry(data: RoomEditorData): {
  wallSegments: WallSegment[];
  floorPath: string;
  cx: number;
  cy: number;
} {
  const maxSize = Math.min(CANVAS_W - PADDING * 2, CANVAS_H - PADDING * 2);
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2;

  // For shapes with cardinal walls (square/rectangle/corridor), keep existing logic
  if (data.shape === "square" || data.shape === "rectangle" || data.shape === "corridor") {
    const l = data.shape === "square" ? data.length : data.length;
    const w = data.shape === "square" ? data.length : data.width;
    const scale = Math.min(maxSize / l, maxSize / w);
    const rw = l * scale;
    const rh = w * scale;
    const ox = cx - rw / 2;
    const oy = cy - rh / 2;
    return {
      floorPath: `M ${ox} ${oy} h ${rw} v ${rh} h ${-rw} Z`,
      wallSegments: [
        { id: "north", x1: ox, y1: oy, x2: ox + rw, y2: oy, len: l },
        { id: "south", x1: ox, y1: oy + rh, x2: ox + rw, y2: oy + rh, len: l },
        { id: "west", x1: ox, y1: oy, x2: ox, y2: oy + rh, len: w },
        { id: "east", x1: ox + rw, y1: oy, x2: ox + rw, y2: oy + rh, len: w },
      ],
      cx, cy,
    };
  }

  // Circle: special case
  if (data.shape === "circle") {
    const r = data.radius ?? data.length / 2;
    const scale = maxSize / (r * 2);
    const pr = r * scale;
    const perimeter = 2 * Math.PI * r;
    return {
      floorPath: `M ${cx + pr} ${cy} A ${pr} ${pr} 0 1 1 ${cx - pr} ${cy} A ${pr} ${pr} 0 1 1 ${cx + pr} ${cy}`,
      wallSegments: [
        { id: "wall-0" as WallId, x1: cx + pr, y1: cy, x2: cx + pr, y2: cy, len: perimeter },
      ],
      cx, cy,
    };
  }

  // Ellipse: special case
  if (data.shape === "ellipse") {
    const rx = data.radiusX ?? data.length / 2;
    const ry = data.radiusY ?? data.width / 2;
    const scale = Math.min(maxSize / (rx * 2), maxSize / (ry * 2));
    const prx = rx * scale;
    const pry = ry * scale;
    const perimeter = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    return {
      floorPath: `M ${cx + prx} ${cy} A ${prx} ${pry} 0 1 1 ${cx - prx} ${cy} A ${prx} ${pry} 0 1 1 ${cx + prx} ${cy}`,
      wallSegments: [
        { id: "wall-0" as WallId, x1: cx + prx, y1: cy, x2: cx + prx, y2: cy, len: perimeter },
      ],
      cx, cy,
    };
  }

  // Ring: render as outer circle (inner void is visual only)
  if (data.shape === "ring") {
    const or2 = data.outerRadius ?? data.length;
    const ir = data.innerRadius ?? or2 * 0.4;
    const scale = maxSize / (or2 * 2);
    const por = or2 * scale;
    const pir = ir * scale;
    return {
      floorPath: `M ${cx + por} ${cy} A ${por} ${por} 0 1 1 ${cx - por} ${cy} A ${por} ${por} 0 1 1 ${cx + por} ${cy} M ${cx + pir} ${cy} A ${pir} ${pir} 0 1 0 ${cx - pir} ${cy} A ${pir} ${pir} 0 1 0 ${cx + pir} ${cy}`,
      wallSegments: [
        { id: "wall-0" as WallId, x1: cx + por, y1: cy, x2: cx + por, y2: cy, len: 2 * Math.PI * or2 },
        { id: "wall-1" as WallId, x1: cx + pir, y1: cy, x2: cx + pir, y2: cy, len: 2 * Math.PI * ir },
      ],
      cx, cy,
    };
  }

  // Generic polygon-based shapes (triangle, hexagon, L, U, T, polygon)
  const pts = getShapePolygon(data);
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const tw = maxX - minX || 1;
  const th = maxY - minY || 1;
  const scale = Math.min(maxSize / tw, maxSize / th);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const scaled = pts.map(p => ({
    x: cx + (p.x - centerX) * scale,
    y: cy + (p.y - centerY) * scale,
  }));

  const wallLengths = getWallLengths(data);
  const wallIds = Object.keys(wallLengths);

  const wallSegments: WallSegment[] = scaled.map((p, i) => {
    const j = (i + 1) % scaled.length;
    const wid = wallIds[i] ?? `wall-${i}`;
    return {
      id: wid as WallId,
      x1: p.x,
      y1: p.y,
      x2: scaled[j].x,
      y2: scaled[j].y,
      len: wallLengths[wid as WallId] ?? Math.hypot(pts[(i + 1) % pts.length].x - pts[i].x, pts[(i + 1) % pts.length].y - pts[i].y),
    };
  });

  const floorPath = scaled.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ") + " Z";

  return { floorPath, wallSegments, cx, cy };
}

export default function RoomCanvas({
  data,
  tool,
  selectedElement,
  onSelectElement,
  onSelectWall,
  selectedWall,
  onAddElement,
  onUpdateElement,
  pdfDataUrl,
  showGrid = false,
  showHeatmap = false,
  measurements = {},
  onMeasurementsChange,
  highlightedZone,
  allRooms,
  activeRoomId,
  onSelectRoom,
  viewMode,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const { wallSegments, floorPath } = computeShapeGeometry(data);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPosition, setDragPosition] = useState<number | null>(null);
  const [dragWallLen, setDragWallLen] = useState<number>(0);

  // Convert mouse event to SVG coordinates
  const toSvgPoint = useCallback((e: React.MouseEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const svgP = pt.matrixTransform(ctm.inverse());
    return { x: svgP.x, y: svgP.y };
  }, []);

  // Project point onto wall segment, return 0-1 fraction (clamped)
  const projectOnWall = useCallback((px: number, py: number, seg: typeof wallSegments[0]) => {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return 0.5;
    const t = ((px - seg.x1) * dx + (py - seg.y1) * dy) / lenSq;
    return Math.max(0.02, Math.min(0.98, t));
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!draggingId) return;
    const el = data.elements.find(el => el.id === draggingId);
    if (!el) return;
    const seg = wallSegments.find(s => s.id === el.wall);
    if (!seg) return;
    const { x, y } = toSvgPoint(e);
    const pos = projectOnWall(x, y, seg);
    setDragPosition(pos);
    setDragWallLen(seg.len);
  }, [draggingId, data.elements, wallSegments, toSvgPoint, projectOnWall]);

  const handleMouseUp = useCallback(() => {
    if (draggingId && dragPosition !== null) {
      onUpdateElement(draggingId, { position: dragPosition });
    }
    setDraggingId(null);
    setDragPosition(null);
  }, [draggingId, dragPosition, onUpdateElement]);

  const getWallColor = (wallId: WallId) => {
    const mat = data.wallMaterials[wallId] ?? data.wallMaterial;
    return wallColors[mat] || "hsl(var(--border))";
  };

  const handleWallClick = (wallId: WallId, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tool === "select") {
      onSelectWall(wallId);
      onSelectElement(null);
      return;
    }
    // Place element at click position on wall
    const seg = wallSegments.find(s => s.id === wallId);
    const { x, y } = toSvgPoint(e);
    const pos = seg ? projectOnWall(x, y, seg) : 0.5;
    onAddElement({
      type: tool as "door" | "window",
      wall: wallId,
      position: pos,
      width: tool === "door" ? 0.9 : 1.2,
      height: tool === "door" ? 2.1 : 1.2,
    });
  };

  const handleBgClick = () => {
    onSelectElement(null);
    onSelectWall(null);
  };

  const renderElement = (el: RoomElement) => {
    const seg = wallSegments.find((s) => s.id === el.wall);
    if (!seg) return null;
    const segPx = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    const elWidthPx = (el.width / seg.len) * segPx;
    const isSelected = selectedElement === el.id;
    const isDragging = draggingId === el.id;
    const currentPos = isDragging && dragPosition !== null ? dragPosition : el.position;

    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const cx = seg.x1 + dx * currentPos;
    const cy = seg.y1 + dy * currentPos;
    const halfW = elWidthPx / 2;
    const ux = segPx > 0 ? dx / segPx : 1;
    const uy = segPx > 0 ? dy / segPx : 0;
    // Normal vector (perpendicular, pointing outward from center)
    const nx = -uy;
    const ny = ux;

    const color = el.type === "door" ? "hsl(var(--accent))" : "hsl(var(--info))";
    const distFromCorner = currentPos * seg.len;

    // Door arc swing indicator
    const renderDoorArc = () => {
      if (el.type !== "door") return null;
      const arcR = elWidthPx * 0.8;
      const startAngle = Math.atan2(uy, ux);
      const sweepAngle = Math.PI / 2;
      const ax1 = cx + ux * halfW;
      const ay1 = cy + uy * halfW;
      const ax2 = ax1 + Math.cos(startAngle + sweepAngle) * arcR * nx > 0 ? arcR : -arcR;
      return (
        <path
          d={`M ${cx + ux * halfW} ${cy + uy * halfW} A ${arcR} ${arcR} 0 0 1 ${cx + ux * halfW + nx * arcR} ${cy + uy * halfW + ny * arcR}`}
          fill="none"
          stroke={color}
          strokeWidth={1}
          strokeDasharray="3 2"
          opacity={0.5}
        />
      );
    };

    return (
      <g
        key={el.id}
        onClick={(e) => { e.stopPropagation(); onSelectElement(el.id); onSelectWall(null); }}
        onMouseDown={(e) => {
          if (tool === "select") {
            e.stopPropagation();
            e.preventDefault();
            setDraggingId(el.id);
            setDragPosition(el.position);
            setDragWallLen(seg.len);
            onSelectElement(el.id);
            onSelectWall(null);
          }
        }}
        className={isDragging ? "cursor-grabbing" : "cursor-grab"}
      >
        {/* Wider invisible hit area for easier grabbing */}
        <line
          x1={cx - ux * halfW}
          y1={cy - uy * halfW}
          x2={cx + ux * halfW}
          y2={cy + uy * halfW}
          stroke="transparent"
          strokeWidth={16}
        />
        {/* Window: double line style */}
        {el.type === "window" ? (
          <>
            <line
              x1={cx - ux * halfW} y1={cy - uy * halfW}
              x2={cx + ux * halfW} y2={cy + uy * halfW}
              stroke={color} strokeWidth={isSelected || isDragging ? 7 : 5} strokeLinecap="round"
            />
            <line
              x1={cx - ux * halfW + nx * 2} y1={cy - uy * halfW + ny * 2}
              x2={cx + ux * halfW + nx * 2} y2={cy + uy * halfW + ny * 2}
              stroke={color} strokeWidth={1.5} strokeLinecap="round" opacity={0.6}
            />
          </>
        ) : (
          <line
            x1={cx - ux * halfW} y1={cy - uy * halfW}
            x2={cx + ux * halfW} y2={cy + uy * halfW}
            stroke={color} strokeWidth={isSelected || isDragging ? 7 : 5} strokeLinecap="round"
          />
        )}
        {/* Door arc */}
        {renderDoorArc()}
        {/* Selection / drag indicator */}
        {(isSelected || isDragging) && (
          <>
            <circle cx={cx} cy={cy} r={6} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} />
            {/* Drag handle dots at endpoints */}
            <circle cx={cx - ux * halfW} cy={cy - uy * halfW} r={3} fill={color} />
            <circle cx={cx + ux * halfW} cy={cy + uy * halfW} r={3} fill={color} />
          </>
        )}
        {/* Distance label while dragging or selected */}
        {(isDragging || isSelected) && (
          <g>
            {/* Line from wall start to element */}
            <line
              x1={seg.x1} y1={seg.y1}
              x2={cx} y2={cy}
              stroke={color} strokeWidth={0.8} strokeDasharray="4 3" opacity={0.6}
            />
            {/* Distance badge */}
            <rect
              x={cx + nx * 18 - 22} y={cy + ny * 18 - 8}
              width={44} height={16} rx={3}
              fill="hsl(var(--popover))" stroke={color} strokeWidth={0.8}
            />
            <text
              x={cx + nx * 18} y={cy + ny * 18 + 3}
              textAnchor="middle"
              className="text-[9px] fill-foreground font-mono font-semibold pointer-events-none"
            >
              {distFromCorner.toFixed(2)} m
            </text>
          </g>
        )}
      </g>
    );
  };

  // Dimension labels for rectangular/square shapes
  const showRectLabels = data.shape === "rectangle" || data.shape === "square";

  // Floor view: compute geometry for all rooms with offsets
  const floorViewRooms = viewMode === "floor" && allRooms && allRooms.length > 1 ? (() => {
    // Compute bounding box of all rooms in meters
    const roomBounds = allRooms.map((room) => {
      const d = room.data;
      let w = d.length;
      let h = d.width;
      if (d.shape === "circle") { w = (d.radius ?? d.length / 2) * 2; h = w; }
      else if (d.shape === "square") { h = d.length; }
      else if (d.shape === "hexagon") { w = (d.hexSide ?? d.length) * 2; h = Math.sqrt(3) * (d.hexSide ?? d.length); }
      return {
        room,
        x: room.offsetX,
        y: room.offsetY,
        w,
        h,
      };
    });
    const minX = Math.min(...roomBounds.map((r) => r.x));
    const minY = Math.min(...roomBounds.map((r) => r.y));
    const maxX = Math.max(...roomBounds.map((r) => r.x + r.w));
    const maxY = Math.max(...roomBounds.map((r) => r.y + r.h));
    const totalW = maxX - minX || 1;
    const totalH = maxY - minY || 1;
    const availW = CANVAS_W - PADDING * 2;
    const availH = CANVAS_H - PADDING * 2;
    const scale = Math.min(availW / totalW, availH / totalH);

    return roomBounds.map((rb) => {
      const ox = PADDING + (rb.x - minX) * scale;
      const oy = PADDING + (rb.y - minY) * scale;
      const rw = rb.w * scale;
      const rh = rb.h * scale;
      const isActive = rb.room.id === activeRoomId;
      return { ...rb, ox, oy, rw, rh, isActive };
    });
  })() : null;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
      className="w-full h-full select-none"
      onClick={handleBgClick}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Floor view: render all rooms */}
      {floorViewRooms && floorViewRooms.map((fr) => (
        <g
          key={fr.room.id}
          className="cursor-pointer"
          onClick={(e) => { e.stopPropagation(); onSelectRoom?.(fr.room.id); }}
        >
          <rect
            x={fr.ox}
            y={fr.oy}
            width={fr.rw}
            height={fr.rh}
            fill={fr.isActive ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.1)"}
            stroke={fr.isActive ? "hsl(var(--primary))" : "hsl(var(--border))"}
            strokeWidth={fr.isActive ? 3 : 1.5}
            rx={3}
          />
          {/* Room name label */}
          <text
            x={fr.ox + fr.rw / 2}
            y={fr.oy + fr.rh / 2 - 6}
            textAnchor="middle"
            dominantBaseline="middle"
            className={`text-[10px] font-semibold pointer-events-none ${fr.isActive ? "fill-primary" : "fill-muted-foreground"}`}
          >
            {fr.room.name}
          </text>
          <text
            x={fr.ox + fr.rw / 2}
            y={fr.oy + fr.rh / 2 + 8}
            textAnchor="middle"
            dominantBaseline="middle"
            className="text-[8px] fill-muted-foreground font-mono pointer-events-none"
          >
            {fr.w.toFixed(1)}×{fr.h.toFixed(1)}m
          </text>
          {/* Measurement count indicator */}
          {Object.keys(fr.room.measurements).length > 0 && (
            <g transform={`translate(${fr.ox + fr.rw - 12}, ${fr.oy + 12})`}>
              <circle r={8} fill="hsl(var(--accent))" fillOpacity={0.2} />
              <text textAnchor="middle" dominantBaseline="middle" className="text-[7px] fill-accent font-bold pointer-events-none">
                {Object.keys(fr.room.measurements).length}
              </text>
            </g>
          )}
          {/* Door indicators between rooms */}
          {fr.room.data.elements.filter((el) => el.type === "door").map((el) => {
            const segLen = fr.rw; // simplified
            const doorX = fr.ox + el.position * segLen;
            const doorW = (el.width / fr.w) * fr.rw;
            return (
              <rect
                key={el.id}
                x={doorX - doorW / 2}
                y={fr.oy - 2}
                width={doorW}
                height={4}
                fill="hsl(var(--accent))"
                rx={1}
                className="pointer-events-none"
              />
            );
          })}
        </g>
      ))}

      {/* Single room view: existing rendering */}
      {!floorViewRooms && (
        <>
          {/* PDF background overlay */}
          {pdfDataUrl && (
            <foreignObject x={PADDING} y={PADDING} width={CANVAS_W - PADDING * 2} height={CANVAS_H - PADDING * 2}>
              <iframe
                src={pdfDataUrl}
                style={{ width: "100%", height: "100%", border: "none", opacity: 0.2, pointerEvents: "none" }}
                title="PDF plan"
              />
            </foreignObject>
          )}

          {/* Floor fill */}
          <path
            d={floorPath}
            fill={wallColors[data.floorMaterial] || "hsl(var(--muted))"}
            fillOpacity={0.15}
            stroke="none"
          />

          {/* Walls */}
          {wallSegments.map((seg) => {
            if (data.shape === "circle" || data.shape === "ellipse" || data.shape === "ring") {
              // For circular/elliptical walls, render the path directly from floorPath
              return (
                <path
                  key={seg.id}
                  d={floorPath}
                  fill="none"
                  stroke={getWallColor(seg.id)}
                  strokeWidth={selectedWall === seg.id ? 8 : 5}
                  className="cursor-pointer transition-all"
                  onClick={(e) => handleWallClick(seg.id, e)}
                  fillRule="evenodd"
                />
              );
            }
            return (
              <line
                key={seg.id}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={getWallColor(seg.id)}
                strokeWidth={selectedWall === seg.id ? 8 : 5}
                strokeLinecap="square"
                className="cursor-pointer transition-all"
                onClick={(e) => handleWallClick(seg.id, e)}
              />
            );
          })}

          {/* Wall labels */}
          {wallSegments.map((seg) => {
            if (data.shape === "circle" || data.shape === "ellipse" || data.shape === "ring") {
              return (
                <text
                  key={`label-${seg.id}`}
                  x={CANVAS_W / 2}
                  y={PADDING / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-[9px] fill-muted-foreground font-medium pointer-events-none"
                >
                  {getWallLabel(data.shape, seg.id)} — {MATERIALS[data.wallMaterials[seg.id] ?? data.wallMaterial]?.name ?? ""}
                </text>
              );
            }
            const mx = (seg.x1 + seg.x2) / 2;
            const my = (seg.y1 + seg.y2) / 2;
            const centerX = CANVAS_W / 2;
            const centerY = CANVAS_H / 2;
            const dx = mx - centerX;
            const dy = my - centerY;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const lx = mx + (dx / dist) * 16;
            const ly = my + (dy / dist) * 16;
            return (
              <text
                key={`label-${seg.id}`}
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-[9px] fill-muted-foreground font-medium pointer-events-none"
              >
                {getWallLabel(data.shape, seg.id)}
              </text>
            );
          })}

          {/* Elements */}
          {data.elements.map(renderElement)}

          {/* Dimension labels for rect/square */}
          {showRectLabels && wallSegments.length >= 4 && (
            <>
              <text
                x={(wallSegments[0].x1 + wallSegments[0].x2) / 2}
                y={wallSegments[0].y1 - 20}
                textAnchor="middle"
                className="text-[11px] fill-foreground font-mono font-medium pointer-events-none"
              >
                {data.length} m
              </text>
              <text
                x={wallSegments[3].x1 + 20}
                y={(wallSegments[3].y1 + wallSegments[3].y2) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(90, ${wallSegments[3].x1 + 20}, ${(wallSegments[3].y1 + wallSegments[3].y2) / 2})`}
                className="text-[11px] fill-foreground font-mono font-medium pointer-events-none"
              >
                {data.shape === "square" ? data.length : data.width} m
              </text>
            </>
          )}

          {/* Dimension label for circle */}
          {data.shape === "circle" && (
            <text
              x={CANVAS_W / 2}
              y={CANVAS_H / 2 + 4}
              textAnchor="middle"
              className="text-[11px] fill-foreground font-mono font-medium pointer-events-none"
            >
              r = {data.radius ?? data.length / 2} m
            </text>
          )}

          {/* Wall length labels for polygon shapes */}
          {(data.shape === "triangle" || data.shape === "hexagon") &&
            wallSegments.map((seg) => {
              const mx = (seg.x1 + seg.x2) / 2;
              const my = (seg.y1 + seg.y2) / 2;
              const centerX = CANVAS_W / 2;
              const centerY = CANVAS_H / 2;
              const dx = mx - centerX;
              const dy = my - centerY;
              const dist = Math.sqrt(dx * dx + dy * dy) || 1;
              return (
                <text
                  key={`dim-${seg.id}`}
                  x={mx + (dx / dist) * 28}
                  y={my + (dy / dist) * 28}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-[10px] fill-foreground font-mono font-medium pointer-events-none"
                >
                  {seg.len} m
                </text>
              );
            })
          }

          {/* Measurement grid & heatmap */}
          <MeasurementGrid
            data={data}
            showGrid={showGrid}
            showHeatmap={showHeatmap}
            measurements={measurements}
            onMeasurementsChange={onMeasurementsChange ?? (() => {})}
            highlightedZone={highlightedZone}
          />
        </>
      )}

      {/* Compass */}
      <g transform={`translate(${CANVAS_W - 30}, 30)`}>
        <circle r={14} fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth={1} />
        <text y={-2} textAnchor="middle" dominantBaseline="middle" className="text-[8px] fill-foreground font-bold">N</text>
        <line x1={0} y1={3} x2={0} y2={9} stroke="hsl(var(--muted-foreground))" strokeWidth={1} />
      </g>
    </svg>
  );
}
