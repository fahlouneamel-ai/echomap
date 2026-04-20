import { useState, useCallback } from "react";
import type { DrawingShape, DrawingShapeType, ToolMode } from "./types";

interface Props {
  shapes: DrawingShape[];
  onShapesChange: (shapes: DrawingShape[]) => void;
  tool: ToolMode;
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  canvasW: number;
  canvasH: number;
  svgRef: React.RefObject<SVGSVGElement>;
}

const DEFAULT_STROKE = "hsl(210, 80%, 55%)";
const DEFAULT_FILL = "hsl(210, 80%, 55%)";
const DOOR_COLOR = "hsl(30, 80%, 50%)";
const WINDOW_COLOR = "hsl(190, 80%, 50%)";
const DOOR_WIDTH = 20;
const WINDOW_WIDTH = 24;
const ELEMENT_THICKNESS = 4;

function toSvgPoint(svg: SVGSVGElement, e: React.MouseEvent) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const svgP = pt.matrixTransform(ctm.inverse());
  return { x: svgP.x, y: svgP.y };
}

function getDrawingType(tool: ToolMode): DrawingShapeType | null {
  switch (tool) {
    case "draw-line": return "line";
    case "draw-rect": return "rect";
    case "draw-circle": return "circle";
    case "draw-triangle": return "triangle";
    case "draw-polygon": return "polygon";
    default: return null;
  }
}

/** Get all wall segments from shapes (lines + edges of rects/polygons) */
function getWallSegments(shapes: DrawingShape[]): { id: string; x1: number; y1: number; x2: number; y2: number }[] {
  const segs: { id: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const s of shapes) {
    if (s.type === "door" || s.type === "window") continue;
    if (s.type === "line") {
      segs.push({ id: s.id, x1: s.x, y1: s.y, x2: s.x2!, y2: s.y2! });
    } else if (s.type === "rect") {
      const x = s.x, y = s.y, w = s.width ?? 0, h = s.height ?? 0;
      segs.push({ id: s.id, x1: x, y1: y, x2: x + w, y2: y });
      segs.push({ id: s.id, x1: x + w, y1: y, x2: x + w, y2: y + h });
      segs.push({ id: s.id, x1: x + w, y1: y + h, x2: x, y2: y + h });
      segs.push({ id: s.id, x1: x, y1: y + h, x2: x, y2: y });
    } else if ((s.type === "polygon" || s.type === "triangle") && s.points) {
      for (let i = 0; i < s.points.length; i++) {
        const j = (i + 1) % s.points.length;
        segs.push({ id: s.id, x1: s.points[i].x, y1: s.points[i].y, x2: s.points[j].x, y2: s.points[j].y });
      }
    }
  }
  return segs;
}

/** Find closest wall segment and snap point */
function snapToWall(
  pt: { x: number; y: number },
  segments: { id: string; x1: number; y1: number; x2: number; y2: number }[],
  maxDist = 20
): { wallId: string; position: number; point: { x: number; y: number }; angle: number } | null {
  let best: { wallId: string; position: number; point: { x: number; y: number }; angle: number; dist: number } | null = null;

  for (const seg of segments) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;

    let t = ((pt.x - seg.x1) * dx + (pt.y - seg.y1) * dy) / (len * len);
    t = Math.max(0.05, Math.min(0.95, t));

    const px = seg.x1 + t * dx;
    const py = seg.y1 + t * dy;
    const dist = Math.hypot(pt.x - px, pt.y - py);

    if (dist < maxDist && (!best || dist < best.dist)) {
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      best = { wallId: seg.id, position: t, point: { x: px, y: py }, angle, dist };
    }
  }

  return best;
}

export default function PdfDrawingLayer({
  shapes,
  onShapesChange,
  tool,
  selectedShapeId,
  onSelectShape,
  canvasW,
  canvasH,
  svgRef,
}: Props) {
  const [drawing, setDrawing] = useState(false);
  const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null);
  const [currentPt, setCurrentPt] = useState<{ x: number; y: number } | null>(null);
  const [polygonPts, setPolygonPts] = useState<{ x: number; y: number }[]>([]);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const drawType = getDrawingType(tool);
  const isDrawTool = drawType !== null;
  const isElementTool = tool === "door" || tool === "window";

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!svgRef.current) return;
    const pt = toSvgPoint(svgRef.current, e);

    // Door/window placement
    if (isElementTool) {
      const segments = getWallSegments(shapes);
      const snap = snapToWall(pt, segments);
      if (!snap) return;

      const elemType: DrawingShapeType = tool === "door" ? "door" : "window";
      const elemWidth = tool === "door" ? DOOR_WIDTH : WINDOW_WIDTH;
      const color = tool === "door" ? DOOR_COLOR : WINDOW_COLOR;

      const newShape: DrawingShape = {
        id: crypto.randomUUID(),
        type: elemType,
        x: snap.point.x,
        y: snap.point.y,
        wallShapeId: snap.wallId,
        wallPosition: snap.position,
        angle: snap.angle,
        elementWidth: elemWidth,
        stroke: color,
        strokeWidth: 2,
        fill: color,
        fillOpacity: 0.3,
      };

      onShapesChange([...shapes, newShape]);
      onSelectShape(newShape.id);
      return;
    }

    if (tool === "draw-polygon") {
      setPolygonPts(prev => [...prev, pt]);
      return;
    }

    if (isDrawTool) {
      setDrawing(true);
      setStartPt(pt);
      setCurrentPt(pt);
      return;
    }

    if (tool === "select" && selectedShapeId) {
      const shape = shapes.find(s => s.id === selectedShapeId);
      if (shape) {
        if (shape.type === "door" || shape.type === "window") {
          // Drag along wall
          setDragging(true);
          setDragOffset({ x: pt.x - shape.x, y: pt.y - shape.y });
        } else {
          setDragging(true);
          setDragOffset({ x: pt.x - shape.x, y: pt.y - shape.y });
        }
      }
    }
  }, [tool, isDrawTool, isElementTool, svgRef, selectedShapeId, shapes, onShapesChange, onSelectShape]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!svgRef.current) return;
    const pt = toSvgPoint(svgRef.current, e);

    if (drawing && startPt) {
      setCurrentPt(pt);
      return;
    }

    if (dragging && selectedShapeId && dragOffset) {
      const shape = shapes.find(s => s.id === selectedShapeId);
      if (!shape) return;

      if ((shape.type === "door" || shape.type === "window") && shape.wallShapeId) {
        // Re-snap to wall while dragging
        const segments = getWallSegments(shapes);
        const wallSegs = segments.filter(s => s.id === shape.wallShapeId);
        const snap = snapToWall(pt, wallSegs.length > 0 ? wallSegs : segments, 50);
        if (snap) {
          const updated = shapes.map(s => {
            if (s.id !== selectedShapeId) return s;
            return { ...s, x: snap.point.x, y: snap.point.y, wallPosition: snap.position, angle: snap.angle, wallShapeId: snap.wallId };
          });
          onShapesChange(updated);
        }
      } else {
        const updated = shapes.map(s => {
          if (s.id !== selectedShapeId) return s;
          return { ...s, x: pt.x - dragOffset.x, y: pt.y - dragOffset.y };
        });
        onShapesChange(updated);
      }
    }
  }, [drawing, startPt, dragging, selectedShapeId, dragOffset, shapes, onShapesChange, svgRef]);

  const handleMouseUp = useCallback(() => {
    if (dragging) {
      setDragging(false);
      setDragOffset(null);
      return;
    }

    if (!drawing || !startPt || !currentPt || !drawType) return;

    const dx = currentPt.x - startPt.x;
    const dy = currentPt.y - startPt.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 3) {
      setDrawing(false);
      setStartPt(null);
      setCurrentPt(null);
      return;
    }

    const newShape: DrawingShape = {
      id: crypto.randomUUID(),
      type: drawType,
      x: Math.min(startPt.x, currentPt.x),
      y: Math.min(startPt.y, currentPt.y),
      width: Math.abs(dx),
      height: Math.abs(dy),
      stroke: DEFAULT_STROKE,
      strokeWidth: 2,
      fill: DEFAULT_FILL,
      fillOpacity: 0.1,
    };

    if (drawType === "line") {
      newShape.x = startPt.x;
      newShape.y = startPt.y;
      newShape.x2 = currentPt.x;
      newShape.y2 = currentPt.y;
    } else if (drawType === "circle") {
      newShape.x = startPt.x;
      newShape.y = startPt.y;
      newShape.radius = dist;
    } else if (drawType === "triangle") {
      const mx = (startPt.x + currentPt.x) / 2;
      newShape.points = [
        { x: mx, y: Math.min(startPt.y, currentPt.y) },
        { x: currentPt.x, y: Math.max(startPt.y, currentPt.y) },
        { x: startPt.x, y: Math.max(startPt.y, currentPt.y) },
      ];
      newShape.x = startPt.x;
      newShape.y = Math.min(startPt.y, currentPt.y);
    }

    onShapesChange([...shapes, newShape]);
    onSelectShape(newShape.id);
    setDrawing(false);
    setStartPt(null);
    setCurrentPt(null);
  }, [drawing, startPt, currentPt, drawType, shapes, onShapesChange, onSelectShape, dragging]);

  const handleDoubleClick = useCallback(() => {
    if (tool === "draw-polygon" && polygonPts.length >= 3) {
      const xs = polygonPts.map(p => p.x);
      const ys = polygonPts.map(p => p.y);
      const newShape: DrawingShape = {
        id: crypto.randomUUID(),
        type: "polygon",
        x: Math.min(...xs),
        y: Math.min(...ys),
        points: polygonPts,
        stroke: DEFAULT_STROKE,
        strokeWidth: 2,
        fill: DEFAULT_FILL,
        fillOpacity: 0.1,
      };
      onShapesChange([...shapes, newShape]);
      onSelectShape(newShape.id);
      setPolygonPts([]);
    }
  }, [tool, polygonPts, shapes, onShapesChange, onSelectShape]);

  const renderDoorWindow = (shape: DrawingShape) => {
    const isSelected = shape.id === selectedShapeId;
    const angle = shape.angle ?? 0;
    const w = shape.elementWidth ?? (shape.type === "door" ? DOOR_WIDTH : WINDOW_WIDTH);
    const h = ELEMENT_THICKNESS;
    const color = isSelected ? "hsl(var(--primary))" : shape.stroke;

    if (shape.type === "door") {
      // Door: rectangle + arc swing indicator
      return (
        <g key={shape.id} transform={`translate(${shape.x}, ${shape.y}) rotate(${angle})`}
          className="cursor-pointer"
          onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }}
        >
          {/* Door body */}
          <rect x={-w / 2} y={-h / 2} width={w} height={h}
            fill={shape.fill} fillOpacity={0.4} stroke={color} strokeWidth={isSelected ? 2.5 : 1.5} rx={1} />
          {/* Door swing arc */}
          <path
            d={`M ${-w / 2} ${-h / 2} A ${w * 0.7} ${w * 0.7} 0 0 0 ${-w / 2} ${-h / 2 - w * 0.6}`}
            fill="none" stroke={color} strokeWidth={1} strokeDasharray="3 2" strokeOpacity={0.6}
          />
          {/* Door line */}
          <line x1={-w / 2} y1={-h / 2} x2={-w / 2} y2={-h / 2 - w * 0.6}
            stroke={color} strokeWidth={1} strokeOpacity={0.4} />
          {/* Label */}
          <text x={0} y={h + 8} textAnchor="middle" className="text-[6px] font-mono pointer-events-none" fill={color} fillOpacity={0.8}>
            Porte
          </text>
        </g>
      );
    }

    // Window: double line
    return (
      <g key={shape.id} transform={`translate(${shape.x}, ${shape.y}) rotate(${angle})`}
        className="cursor-pointer"
        onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }}
      >
        <rect x={-w / 2} y={-h / 2} width={w} height={h}
          fill={shape.fill} fillOpacity={0.3} stroke={color} strokeWidth={isSelected ? 2.5 : 1.5} rx={0.5} />
        {/* Window cross lines */}
        <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke={color} strokeWidth={1} />
        <line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke={color} strokeWidth={0.8} strokeOpacity={0.5} />
        <text x={0} y={h + 8} textAnchor="middle" className="text-[6px] font-mono pointer-events-none" fill={color} fillOpacity={0.8}>
          Fenêtre
        </text>
      </g>
    );
  };

  const renderShape = (shape: DrawingShape) => {
    if (shape.type === "door" || shape.type === "window") {
      return renderDoorWindow(shape);
    }

    const isSelected = shape.id === selectedShapeId;
    const strokeColor = isSelected ? "hsl(var(--primary))" : shape.stroke;
    const sw = isSelected ? shape.strokeWidth + 1 : shape.strokeWidth;

    switch (shape.type) {
      case "line":
        return (
          <g key={shape.id}>
            <line x1={shape.x} y1={shape.y} x2={shape.x2!} y2={shape.y2!}
              stroke="transparent" strokeWidth={12} className="cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }} />
            <line x1={shape.x} y1={shape.y} x2={shape.x2!} y2={shape.y2!}
              stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" className="pointer-events-none" />
          </g>
        );
      case "rect":
        return (
          <rect key={shape.id} x={shape.x} y={shape.y} width={shape.width} height={shape.height}
            fill={shape.fill} fillOpacity={shape.fillOpacity} stroke={strokeColor} strokeWidth={sw}
            className="cursor-pointer"
            onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }} />
        );
      case "circle":
        return (
          <circle key={shape.id} cx={shape.x} cy={shape.y} r={shape.radius!}
            fill={shape.fill} fillOpacity={shape.fillOpacity} stroke={strokeColor} strokeWidth={sw}
            className="cursor-pointer"
            onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }} />
        );
      case "triangle":
      case "polygon": {
        const pts = shape.points!;
        const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ") + " Z";
        return (
          <path key={shape.id} d={d}
            fill={shape.fill} fillOpacity={shape.fillOpacity} stroke={strokeColor} strokeWidth={sw}
            className="cursor-pointer"
            onClick={(e) => { e.stopPropagation(); onSelectShape(shape.id); }} />
        );
      }
    }
  };

  const renderPreview = () => {
    if (!drawing || !startPt || !currentPt || !drawType) return null;
    const previewStroke = "hsl(var(--primary))";

    if (drawType === "line") {
      return <line x1={startPt.x} y1={startPt.y} x2={currentPt.x} y2={currentPt.y} stroke={previewStroke} strokeWidth={2} strokeDasharray="4 3" className="pointer-events-none" />;
    }
    if (drawType === "rect") {
      return <rect x={Math.min(startPt.x, currentPt.x)} y={Math.min(startPt.y, currentPt.y)} width={Math.abs(currentPt.x - startPt.x)} height={Math.abs(currentPt.y - startPt.y)} fill="hsl(var(--primary))" fillOpacity={0.08} stroke={previewStroke} strokeWidth={2} strokeDasharray="4 3" className="pointer-events-none" />;
    }
    if (drawType === "circle") {
      const r = Math.hypot(currentPt.x - startPt.x, currentPt.y - startPt.y);
      return <circle cx={startPt.x} cy={startPt.y} r={r} fill="hsl(var(--primary))" fillOpacity={0.08} stroke={previewStroke} strokeWidth={2} strokeDasharray="4 3" className="pointer-events-none" />;
    }
    if (drawType === "triangle") {
      const mx = (startPt.x + currentPt.x) / 2;
      const top = { x: mx, y: Math.min(startPt.y, currentPt.y) };
      const br = { x: currentPt.x, y: Math.max(startPt.y, currentPt.y) };
      const bl = { x: startPt.x, y: Math.max(startPt.y, currentPt.y) };
      return <polygon points={`${top.x},${top.y} ${br.x},${br.y} ${bl.x},${bl.y}`} fill="hsl(var(--primary))" fillOpacity={0.08} stroke={previewStroke} strokeWidth={2} strokeDasharray="4 3" className="pointer-events-none" />;
    }
    return null;
  };

  const renderPolygonPreview = () => {
    if (tool !== "draw-polygon" || polygonPts.length === 0) return null;
    const d = polygonPts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
    return (
      <g className="pointer-events-none">
        <path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth={2} strokeDasharray="4 3" />
        {polygonPts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3} fill="hsl(var(--primary))" />
        ))}
        {polygonPts.length >= 3 && (
          <text x={polygonPts[0].x} y={polygonPts[0].y - 8} textAnchor="middle" className="text-[8px] fill-primary font-mono pointer-events-none">
            Double-clic pour fermer
          </text>
        )}
      </g>
    );
  };

  const renderSelectionHandles = () => {
    if (!selectedShapeId) return null;
    const shape = shapes.find(s => s.id === selectedShapeId);
    if (!shape) return null;

    if (shape.type === "door" || shape.type === "window") {
      const w = shape.elementWidth ?? DOOR_WIDTH;
      return (
        <g transform={`translate(${shape.x}, ${shape.y}) rotate(${shape.angle ?? 0})`} className="pointer-events-none">
          <rect x={-w / 2 - 3} y={-ELEMENT_THICKNESS / 2 - 3} width={w + 6} height={ELEMENT_THICKNESS + 6}
            fill="none" stroke="hsl(var(--primary))" strokeWidth={1} strokeDasharray="4 2" />
        </g>
      );
    }

    let bounds: { x: number; y: number; w: number; h: number };
    if (shape.type === "line") {
      const minX = Math.min(shape.x, shape.x2!);
      const minY = Math.min(shape.y, shape.y2!);
      bounds = { x: minX - 4, y: minY - 4, w: Math.abs(shape.x2! - shape.x) + 8, h: Math.abs(shape.y2! - shape.y) + 8 };
    } else if (shape.type === "circle") {
      const r = shape.radius!;
      bounds = { x: shape.x - r, y: shape.y - r, w: r * 2, h: r * 2 };
    } else if (shape.type === "triangle" || shape.type === "polygon") {
      const pts = shape.points!;
      const xs = pts.map(p => p.x);
      const ys = pts.map(p => p.y);
      bounds = { x: Math.min(...xs) - 4, y: Math.min(...ys) - 4, w: Math.max(...xs) - Math.min(...xs) + 8, h: Math.max(...ys) - Math.min(...ys) + 8 };
    } else {
      bounds = { x: shape.x - 4, y: shape.y - 4, w: (shape.width ?? 0) + 8, h: (shape.height ?? 0) + 8 };
    }

    return (
      <rect x={bounds.x} y={bounds.y} width={bounds.w} height={bounds.h}
        fill="none" stroke="hsl(var(--primary))" strokeWidth={1} strokeDasharray="4 2" className="pointer-events-none" />
    );
  };

  return (
    <g
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDoubleClick={handleDoubleClick}
    >
      {(isDrawTool || isElementTool) && (
        <rect x={0} y={0} width={canvasW} height={canvasH} fill="transparent"
          className={isElementTool ? "cursor-copy" : "cursor-crosshair"} />
      )}

      {shapes.map(renderShape)}
      {renderPreview()}
      {renderPolygonPreview()}
      {renderSelectionHandles()}
    </g>
  );
}
