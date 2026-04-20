export type RoomShape =
  | "square"
  | "rectangle"
  | "circle"
  | "triangle"
  | "hexagon"
  | "l-shape"
  | "u-shape"
  | "t-shape"
  | "corridor"
  | "polygon"
  | "ellipse"
  | "arc"
  | "rounded-rect"
  | "ring"
  | "rect-semicircle";

// Multi-room floor plan
export interface FloorRoom {
  id: string;
  name: string;
  offsetX: number; // meters from origin
  offsetY: number; // meters from origin
  data: RoomEditorData;
  measurements: Record<string, number>;
  drawingShapes?: DrawingShape[];
}

export type ViewMode = "single" | "floor";

export interface RoomElement {
  id: string;
  type: "door" | "window";
  wall: WallId;
  position: number; // 0-1 fraction along wall
  width: number; // meters
  height: number; // meters
}

export interface RoomEditorData {
  shape: RoomShape;
  length: number;
  width: number;
  height: number;
  // Shape-specific dimensions
  radius?: number; // circle
  sideA?: number; // triangle side a
  sideB?: number; // triangle side b
  sideC?: number; // triangle side c
  hexSide?: number; // hexagon side
  // Composite shape dimensions
  mainLength?: number; // L/U/T main body length
  mainWidth?: number; // L/U/T main body width
  wingLength?: number; // L wing / U wing / T top length
  wingWidth?: number; // L wing / U wing / T top width
  wingDepth?: number; // U-shape wing depth
  // Free polygon
  polygonPoints?: { x: number; y: number }[];
  // Ellipse
  radiusX?: number;
  radiusY?: number;
  // Arc / sector
  arcRadius?: number;
  arcAngle?: number; // degrees of the arc sector
  // Rounded rectangle
  cornerRadius?: number;
  // Ring (donut)
  outerRadius?: number;
  innerRadius?: number;
  // Rect + semicircle
  semiCircleSide?: "east" | "west" | "north" | "south";
  // Materials
  wallMaterial: string;
  floorMaterial: string;
  ceilingMaterial: string;
  wallMaterials: Record<WallId, string>;
  elements: RoomElement[];
}

export type WallId =
  | "north" | "south" | "east" | "west"
  | "wall-0" | "wall-1" | "wall-2" | "wall-3" | "wall-4" | "wall-5"
  | "wall-6" | "wall-7" | "wall-8" | "wall-9" | "wall-10" | "wall-11";

export type ToolMode = "select" | "door" | "window" | "polygon-draw" | "draw-line" | "draw-rect" | "draw-circle" | "draw-triangle" | "draw-polygon";

// Drawing shapes for PDF overlay
export type DrawingShapeType = "line" | "rect" | "circle" | "triangle" | "polygon" | "door" | "window";

export interface DrawingShape {
  id: string;
  type: DrawingShapeType;
  // All coordinates in SVG viewBox space
  x: number;
  y: number;
  width?: number;
  height?: number;
  // Line endpoints
  x2?: number;
  y2?: number;
  // Circle
  radius?: number;
  // Polygon / triangle vertices
  points?: { x: number; y: number }[];
  // Door/window: snapped wall reference and angle
  wallShapeId?: string; // ID of the wall shape it's attached to
  wallPosition?: number; // 0-1 fraction along the wall
  angle?: number; // rotation angle in degrees
  elementWidth?: number; // width in SVG units
  // Style
  stroke: string;
  strokeWidth: number;
  fill: string;
  fillOpacity: number;
  // Flag for room boundary
  isRoomBoundary?: boolean;
}

/** Extract the closed boundary polygon from drawing shapes (first closed rect or polygon marked as boundary, or largest closed shape) */
export function getRoomBoundaryPolygon(shapes: DrawingShape[]): { x: number; y: number }[] | null {
  // Prefer shapes explicitly marked as boundary
  const boundary = shapes.find(s => s.isRoomBoundary);
  if (boundary) return getShapeVertices(boundary);

  // Otherwise find the largest closed shape (rect, polygon, triangle, circle)
  const closedShapes = shapes.filter(s => s.type === "rect" || s.type === "polygon" || s.type === "triangle" || s.type === "circle");
  if (closedShapes.length === 0) return null;

  // Pick the one with largest area
  let best: DrawingShape | null = null;
  let bestArea = 0;
  for (const s of closedShapes) {
    const area = getDrawingShapeArea(s);
    if (area > bestArea) { bestArea = area; best = s; }
  }
  return best ? getShapeVertices(best) : null;
}

function getDrawingShapeArea(s: DrawingShape): number {
  switch (s.type) {
    case "rect": return (s.width ?? 0) * (s.height ?? 0);
    case "circle": return Math.PI * (s.radius ?? 0) ** 2;
    case "triangle":
    case "polygon": {
      if (!s.points || s.points.length < 3) return 0;
      let area = 0;
      for (let i = 0; i < s.points.length; i++) {
        const j = (i + 1) % s.points.length;
        area += s.points[i].x * s.points[j].y - s.points[j].x * s.points[i].y;
      }
      return Math.abs(area) / 2;
    }
    default: return 0;
  }
}

function getShapeVertices(s: DrawingShape): { x: number; y: number }[] {
  switch (s.type) {
    case "rect":
      return [
        { x: s.x, y: s.y },
        { x: s.x + (s.width ?? 0), y: s.y },
        { x: s.x + (s.width ?? 0), y: s.y + (s.height ?? 0) },
        { x: s.x, y: s.y + (s.height ?? 0) },
      ];
    case "circle": {
      const r = s.radius ?? 0;
      return Array.from({ length: 32 }, (_, i) => {
        const a = (2 * Math.PI * i) / 32;
        return { x: s.x + r * Math.cos(a), y: s.y + r * Math.sin(a) };
      });
    }
    case "triangle":
    case "polygon":
      return s.points ?? [];
    default:
      return [];
  }
}

// ─── Polygon helpers for composite shapes ───

/** Get the polygon vertices (in meters, origin at 0,0) for a given shape */
export function getShapePolygon(data: RoomEditorData): { x: number; y: number }[] {
  switch (data.shape) {
    case "square": {
      const s = data.length;
      return [{ x: 0, y: 0 }, { x: s, y: 0 }, { x: s, y: s }, { x: 0, y: s }];
    }
    case "rectangle":
      return [
        { x: 0, y: 0 }, { x: data.length, y: 0 },
        { x: data.length, y: data.width }, { x: 0, y: data.width },
      ];
    case "l-shape": {
      const mL = data.mainLength ?? 8;
      const mW = data.mainWidth ?? 4;
      const wL = data.wingLength ?? 4;
      const wW = data.wingWidth ?? 3;
      return [
        { x: 0, y: 0 }, { x: mL, y: 0 }, { x: mL, y: mW },
        { x: wL, y: mW }, { x: wL, y: mW + wW }, { x: 0, y: mW + wW },
      ];
    }
    case "u-shape": {
      const mL = data.mainLength ?? 8;
      const mW = data.mainWidth ?? 2;
      const wD = data.wingDepth ?? 4;
      const wW = data.wingWidth ?? 2;
      return [
        { x: 0, y: 0 }, { x: wW, y: 0 }, { x: wW, y: wD },
        { x: mL - wW, y: wD }, { x: mL - wW, y: 0 }, { x: mL, y: 0 },
        { x: mL, y: wD + mW }, { x: 0, y: wD + mW },
      ];
    }
    case "t-shape": {
      const mL = data.mainLength ?? 3;
      const mW = data.mainWidth ?? 6;
      const tL = data.wingLength ?? 8;
      const tW = data.wingWidth ?? 2;
      const offsetX = (tL - mL) / 2;
      return [
        { x: offsetX, y: 0 }, { x: offsetX + mL, y: 0 },
        { x: offsetX + mL, y: mW }, { x: tL, y: mW },
        { x: tL, y: mW + tW }, { x: 0, y: mW + tW },
        { x: 0, y: mW }, { x: offsetX, y: mW },
      ];
    }
    case "corridor":
      return [
        { x: 0, y: 0 }, { x: data.length, y: 0 },
        { x: data.length, y: data.width }, { x: 0, y: data.width },
      ];
    case "polygon":
      return data.polygonPoints && data.polygonPoints.length >= 3
        ? data.polygonPoints
        : [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }];
    case "triangle": {
      const a = data.sideA ?? data.length;
      const b = data.sideB ?? data.width;
      const c = data.sideC ?? Math.sqrt(a * a + b * b);
      const cosA = (a * a + b * b - c * c) / (2 * a * b);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: b * cosA, y: b * sinA }];
    }
    case "hexagon": {
      const side = data.hexSide ?? data.length;
      return Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        return { x: side + side * Math.cos(angle), y: side + side * Math.sin(angle) };
      });
    }
    case "circle": {
      const r = data.radius ?? data.length / 2;
      return Array.from({ length: 32 }, (_, i) => {
        const angle = (2 * Math.PI * i) / 32;
        return { x: r + r * Math.cos(angle), y: r + r * Math.sin(angle) };
      });
    }
    case "ellipse": {
      const rx = data.radiusX ?? data.length / 2;
      const ry = data.radiusY ?? data.width / 2;
      return Array.from({ length: 32 }, (_, i) => {
        const angle = (2 * Math.PI * i) / 32;
        return { x: rx + rx * Math.cos(angle), y: ry + ry * Math.sin(angle) };
      });
    }
    case "arc": {
      const ar = data.arcRadius ?? data.length;
      const deg = data.arcAngle ?? 90;
      const rad = (deg * Math.PI) / 180;
      const segs = Math.max(8, Math.round(deg / 5));
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      for (let i = 0; i <= segs; i++) {
        const a = (rad * i) / segs;
        pts.push({ x: ar * Math.sin(a), y: ar - ar * Math.cos(a) });
      }
      return pts;
    }
    case "rounded-rect": {
      const l = data.length;
      const w = data.width;
      const cr = Math.min(data.cornerRadius ?? 0.5, l / 2, w / 2);
      const pts: { x: number; y: number }[] = [];
      const arcSegs = 8;
      // Top-right corner
      for (let i = 0; i <= arcSegs; i++) {
        const a = -Math.PI / 2 + (Math.PI / 2) * (i / arcSegs);
        pts.push({ x: l - cr + cr * Math.cos(a), y: cr + cr * Math.sin(a) });
      }
      // Bottom-right corner
      for (let i = 0; i <= arcSegs; i++) {
        const a = (Math.PI / 2) * (i / arcSegs);
        pts.push({ x: l - cr + cr * Math.cos(a), y: w - cr + cr * Math.sin(a) });
      }
      // Bottom-left corner
      for (let i = 0; i <= arcSegs; i++) {
        const a = Math.PI / 2 + (Math.PI / 2) * (i / arcSegs);
        pts.push({ x: cr + cr * Math.cos(a), y: w - cr + cr * Math.sin(a) });
      }
      // Top-left corner
      for (let i = 0; i <= arcSegs; i++) {
        const a = Math.PI + (Math.PI / 2) * (i / arcSegs);
        pts.push({ x: cr + cr * Math.cos(a), y: cr + cr * Math.sin(a) });
      }
      return pts;
    }
    case "ring": {
      // Outer ring only (inner void is conceptual; polygon = outer boundary)
      const or2 = data.outerRadius ?? data.length;
      return Array.from({ length: 32 }, (_, i) => {
        const angle = (2 * Math.PI * i) / 32;
        return { x: or2 + or2 * Math.cos(angle), y: or2 + or2 * Math.sin(angle) };
      });
    }
    case "rect-semicircle": {
      const l = data.length;
      const w = data.width;
      const side = data.semiCircleSide ?? "east";
      const pts: { x: number; y: number }[] = [];
      const arcSegs = 16;
      if (side === "east") {
        pts.push({ x: 0, y: 0 }, { x: l, y: 0 });
        for (let i = 0; i <= arcSegs; i++) {
          const a = -Math.PI / 2 + Math.PI * (i / arcSegs);
          pts.push({ x: l + (w / 2) * Math.cos(a), y: w / 2 + (w / 2) * Math.sin(a) });
        }
        pts.push({ x: l, y: w }, { x: 0, y: w });
      } else if (side === "west") {
        pts.push({ x: l, y: 0 }, { x: l, y: w });
        for (let i = 0; i <= arcSegs; i++) {
          const a = Math.PI / 2 + Math.PI * (i / arcSegs);
          pts.push({ x: (w / 2) * Math.cos(a), y: w / 2 + (w / 2) * Math.sin(a) });
        }
        pts.push({ x: 0, y: 0 });
      } else if (side === "north") {
        pts.push({ x: 0, y: w }, { x: 0, y: 0 });
        for (let i = 0; i <= arcSegs; i++) {
          const a = Math.PI + Math.PI * (i / arcSegs);
          pts.push({ x: l / 2 + (l / 2) * Math.cos(a), y: (l / 2) * Math.sin(a) });
        }
        pts.push({ x: l, y: 0 }, { x: l, y: w });
      } else {
        pts.push({ x: 0, y: 0 }, { x: l, y: 0 }, { x: l, y: w });
        for (let i = 0; i <= arcSegs; i++) {
          const a = -Math.PI * (i / arcSegs);
          pts.push({ x: l / 2 + (l / 2) * Math.cos(a), y: w + (l / 2) * Math.sin(a) });
        }
        pts.push({ x: 0, y: w });
      }
      return pts;
    }
    default:
      return [{ x: 0, y: 0 }, { x: data.length, y: 0 }, { x: data.length, y: data.width }, { x: 0, y: data.width }];
  }
}

/** Compute polygon area using shoelace formula */
function polygonArea(pts: { x: number; y: number }[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y;
    area -= pts[j].x * pts[i].y;
  }
  return Math.abs(area) / 2;
}

/** Compute polygon perimeter */
function polygonPerimeter(pts: { x: number; y: number }[]): number {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    p += Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y);
  }
  return p;
}

// Helper: compute floor area for any shape
export function getFloorArea(data: RoomEditorData): number {
  switch (data.shape) {
    case "square":
      return data.length * data.length;
    case "rectangle":
    case "corridor":
      return data.length * data.width;
    case "circle": {
      const r = data.radius ?? data.length / 2;
      return Math.PI * r * r;
    }
    case "ellipse": {
      const rx = data.radiusX ?? data.length / 2;
      const ry = data.radiusY ?? data.width / 2;
      return Math.PI * rx * ry;
    }
    case "ring": {
      const or2 = data.outerRadius ?? data.length;
      const ir = data.innerRadius ?? or2 * 0.4;
      return Math.PI * (or2 * or2 - ir * ir);
    }
    case "triangle": {
      const a = data.sideA ?? data.length;
      const b = data.sideB ?? data.width;
      const c = data.sideC ?? Math.sqrt(a * a + b * b);
      const s = (a + b + c) / 2;
      return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
    }
    case "hexagon": {
      const side = data.hexSide ?? data.length;
      return (3 * Math.sqrt(3) / 2) * side * side;
    }
    case "l-shape":
    case "u-shape":
    case "t-shape":
    case "polygon":
    case "arc":
    case "rounded-rect":
    case "rect-semicircle":
      return polygonArea(getShapePolygon(data));
    default:
      return data.length * data.width;
  }
}

// Helper: compute wall perimeter for any shape
export function getPerimeter(data: RoomEditorData): number {
  switch (data.shape) {
    case "square":
      return 4 * data.length;
    case "rectangle":
    case "corridor":
      return 2 * (data.length + data.width);
    case "circle": {
      const r = data.radius ?? data.length / 2;
      return 2 * Math.PI * r;
    }
    case "ellipse": {
      const rx = data.radiusX ?? data.length / 2;
      const ry = data.radiusY ?? data.width / 2;
      return Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    }
    case "ring": {
      const or2 = data.outerRadius ?? data.length;
      const ir = data.innerRadius ?? or2 * 0.4;
      return 2 * Math.PI * (or2 + ir);
    }
    case "triangle": {
      const a = data.sideA ?? data.length;
      const b = data.sideB ?? data.width;
      const c = data.sideC ?? Math.sqrt(a * a + b * b);
      return a + b + c;
    }
    case "hexagon": {
      const side = data.hexSide ?? data.length;
      return 6 * side;
    }
    case "l-shape":
    case "u-shape":
    case "t-shape":
    case "polygon":
    case "arc":
    case "rounded-rect":
    case "rect-semicircle":
      return polygonPerimeter(getShapePolygon(data));
    default:
      return 2 * (data.length + data.width);
  }
}

// Helper: get wall count
export function getWallCount(shape: RoomShape): number {
  switch (shape) {
    case "square": return 4;
    case "rectangle": return 4;
    case "corridor": return 4;
    case "circle": return 1;
    case "ellipse": return 1;
    case "ring": return 2; // inner + outer
    case "triangle": return 3;
    case "hexagon": return 6;
    case "l-shape": return 6;
    case "u-shape": return 8;
    case "t-shape": return 8;
    case "arc": return 0;
    case "rounded-rect": return 0;
    case "rect-semicircle": return 0;
    case "polygon": return 0; // dynamic
    default: return 4;
  }
}

// Get wall IDs for a shape
export function getWallIds(shape: RoomShape): WallId[] {
  switch (shape) {
    case "square":
    case "rectangle":
    case "corridor":
      return ["north", "south", "east", "west"];
    case "circle":
    case "ellipse":
      return ["wall-0"];
    case "ring":
      return ["wall-0", "wall-1"]; // outer, inner
    case "triangle":
      return ["wall-0", "wall-1", "wall-2"];
    case "hexagon":
      return ["wall-0", "wall-1", "wall-2", "wall-3", "wall-4", "wall-5"];
    case "l-shape":
      return ["wall-0", "wall-1", "wall-2", "wall-3", "wall-4", "wall-5"];
    case "u-shape":
    case "t-shape":
      return ["wall-0", "wall-1", "wall-2", "wall-3", "wall-4", "wall-5", "wall-6", "wall-7"];
    case "arc":
    case "rounded-rect":
    case "rect-semicircle":
    case "polygon":
      return Array.from({ length: 12 }, (_, i) => `wall-${i}` as WallId);
    default:
      return ["north", "south", "east", "west"];
  }
}

// Get wall label
export function getWallLabel(shape: RoomShape, wallId: WallId): string {
  if (shape === "rectangle" || shape === "square" || shape === "corridor") {
    const labels: Record<string, string> = { north: "Nord", south: "Sud", east: "Est", west: "Ouest" };
    return labels[wallId] ?? wallId;
  }
  if (shape === "circle" || shape === "ellipse") return "Mur circulaire";
  if (shape === "ring") return wallId === "wall-0" ? "Mur extérieur" : "Mur intérieur";
  const idx = parseInt(wallId.split("-")[1] ?? "0");
  return `Mur ${idx + 1}`;
}

// Get individual wall lengths
export function getWallLengths(data: RoomEditorData): Record<WallId, number> {
  const result: Record<string, number> = {};
  switch (data.shape) {
    case "square":
      result.north = data.length;
      result.south = data.length;
      result.east = data.length;
      result.west = data.length;
      break;
    case "rectangle":
    case "corridor":
      result.north = data.length;
      result.south = data.length;
      result.east = data.width;
      result.west = data.width;
      break;
    case "circle": {
      const r = data.radius ?? data.length / 2;
      result["wall-0"] = 2 * Math.PI * r;
      break;
    }
    case "triangle": {
      result["wall-0"] = data.sideA ?? data.length;
      result["wall-1"] = data.sideB ?? data.width;
      result["wall-2"] = data.sideC ?? Math.sqrt((data.sideA ?? data.length) ** 2 + (data.sideB ?? data.width) ** 2);
      break;
    }
    case "hexagon": {
      const side = data.hexSide ?? data.length;
      for (let i = 0; i < 6; i++) result[`wall-${i}`] = side;
      break;
    }
    case "ellipse": {
      const rx = data.radiusX ?? data.length / 2;
      const ry = data.radiusY ?? data.width / 2;
      result["wall-0"] = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
      break;
    }
    case "ring": {
      const or2 = data.outerRadius ?? data.length;
      const ir = data.innerRadius ?? or2 * 0.4;
      result["wall-0"] = 2 * Math.PI * or2;
      result["wall-1"] = 2 * Math.PI * ir;
      break;
    }
    case "l-shape":
    case "u-shape":
    case "t-shape":
    case "arc":
    case "rounded-rect":
    case "rect-semicircle":
    case "polygon": {
      const pts = getShapePolygon(data);
      for (let i = 0; i < pts.length; i++) {
        const j = (i + 1) % pts.length;
        result[`wall-${i}`] = Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y);
      }
      break;
    }
  }
  return result as Record<WallId, number>;
}

/** Get bounding box of a shape in meters */
export function getShapeBounds(data: RoomEditorData): { w: number; h: number } {
  if (data.shape === "circle") {
    const r = data.radius ?? data.length / 2;
    return { w: r * 2, h: r * 2 };
  }
  if (data.shape === "ellipse") {
    const rx = data.radiusX ?? data.length / 2;
    const ry = data.radiusY ?? data.width / 2;
    return { w: rx * 2, h: ry * 2 };
  }
  if (data.shape === "ring") {
    const or2 = data.outerRadius ?? data.length;
    return { w: or2 * 2, h: or2 * 2 };
  }
  const pts = getShapePolygon(data);
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}
