import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Line } from "@react-three/drei";
import { useMemo, useCallback, useState, useEffect } from "react";
import * as THREE from "three";
import type { RoomEditorData, RoomElement } from "./types";
import { getShapeBounds, getShapePolygon } from "./types";
import { Button } from "@/components/ui/button";
import { RotateCcw, Eye, Layers, Maximize, Mountain, Minus } from "lucide-react";

interface Props {
  data: RoomEditorData;
  measurements: Record<string, number>;
  showHeatmap: boolean;
}

/* ─── Color helpers ─── */
function getHeatmapColor(db: number): THREE.Color {
  const stops = [
    { db: 25, r: 0.05, g: 0.55, b: 0.35 },
    { db: 35, r: 0.15, g: 0.75, b: 0.30 },
    { db: 45, r: 0.40, g: 0.90, b: 0.20 },
    { db: 52, r: 0.75, g: 0.92, b: 0.12 },
    { db: 58, r: 0.95, g: 0.88, b: 0.10 },
    { db: 65, r: 1.00, g: 0.65, b: 0.08 },
    { db: 72, r: 1.00, g: 0.40, b: 0.08 },
    { db: 80, r: 0.95, g: 0.20, b: 0.08 },
    { db: 90, r: 0.80, g: 0.05, b: 0.05 },
  ];
  if (db <= stops[0].db) return new THREE.Color(stops[0].r, stops[0].g, stops[0].b);
  if (db >= stops[stops.length - 1].db) {
    const s = stops[stops.length - 1];
    return new THREE.Color(s.r, s.g, s.b);
  }
  for (let i = 0; i < stops.length - 1; i++) {
    if (db <= stops[i + 1].db) {
      const t = (db - stops[i].db) / (stops[i + 1].db - stops[i].db);
      // Smooth-step for softer transitions
      const st = t * t * (3 - 2 * t);
      return new THREE.Color(
        stops[i].r + st * (stops[i + 1].r - stops[i].r),
        stops[i].g + st * (stops[i + 1].g - stops[i].g),
        stops[i].b + st * (stops[i + 1].b - stops[i].b)
      );
    }
  }
  return new THREE.Color(0.5, 0.5, 0.5);
}

/* ─── IDW with higher power for smoother falloff ─── */
function interpolateDB(
  x: number,
  z: number,
  points: { x: number; z: number; db: number }[],
  power = 2.5
): number {
  if (points.length === 0) return 50;
  let numerator = 0;
  let denominator = 0;
  for (const p of points) {
    const dist = Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2);
    if (dist < 0.001) return p.db;
    const w = 1 / dist ** power;
    numerator += w * p.db;
    denominator += w;
  }
  return numerator / denominator;
}

function parseMeasurementPoints(measurements: Record<string, number>) {
  const points: { x: number; z: number; db: number }[] = [];
  for (const [key, db] of Object.entries(measurements)) {
    const parts = key.split(",");
    if (parts.length === 2) {
      points.push({ x: parseFloat(parts[0]) + 0.5, z: parseFloat(parts[1]) + 0.5, db });
    }
  }
  return points;
}

function getRoomDims(data: RoomEditorData) {
  const bounds = getShapeBounds(data);
  return { w: bounds.w, h: bounds.h };
}

/* ─── Gaussian blur pass on a 2D grid ─── */
function gaussianSmooth(grid: number[], cols: number, rows: number, passes = 2): number[] {
  let src = [...grid];
  let dst = new Array(grid.length);
  const kernel = [1, 4, 6, 4, 1];
  const kSum = 16;
  const kHalf = 2;
  for (let pass = 0; pass < passes; pass++) {
    // Horizontal
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let sum = 0;
        for (let k = -kHalf; k <= kHalf; k++) {
          const cc = Math.min(Math.max(c + k, 0), cols - 1);
          sum += src[r * cols + cc] * kernel[k + kHalf];
        }
        dst[r * cols + c] = sum / kSum;
      }
    }
    [src, dst] = [dst, src];
    // Vertical
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let sum = 0;
        for (let k = -kHalf; k <= kHalf; k++) {
          const rr = Math.min(Math.max(r + k, 0), rows - 1);
          sum += src[rr * cols + c] * kernel[k + kHalf];
        }
        dst[r * cols + c] = sum / kSum;
      }
    }
    [src, dst] = [dst, src];
  }
  return src;
}

/* ─── 3D elevated surface ─── */
function AcousticSurface3D({
  data,
  measurements,
}: {
  data: RoomEditorData;
  measurements: Record<string, number>;
}) {
  const { w, h } = getRoomDims(data);
  const points = useMemo(() => parseMeasurementPoints(measurements), [measurements]);
  const res = 80;

  const geometry = useMemo(() => {
  const geo = new THREE.PlaneGeometry(w, h, res - 1, res - 1);
const pos = geo.attributes.position;
    // Build dB grid
    const dbGrid: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
const pz = pos.getY(i);
      dbGrid.push(interpolateDB(px, pz, points));
    }

    // Smooth the grid
    const smoothed = gaussianSmooth(dbGrid, res, res, 3);

    let minDb = Infinity, maxDb = -Infinity;
    for (const v of smoothed) {
      if (v < minDb) minDb = v;
      if (v > maxDb) maxDb = v;
    }
    const dbRange = Math.max(maxDb - minDb, 1);
    const maxHeight = Math.min(data.height * 0.35, 2.0);

    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const db = smoothed[i];
      // Smooth-step elevation curve
      const t = (db - minDb) / dbRange;
      const elevation = t * t * (3 - 2 * t) * maxHeight;
      pos.setZ(i, elevation);

      const color = getHeatmapColor(db);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [w, h, points, data.height]);

  return (
    <mesh
      geometry={geometry}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[w / 2, 0.02, h / 2]}
      receiveShadow
      castShadow
    >
      <meshPhysicalMaterial
        vertexColors
        side={THREE.DoubleSide}
        metalness={0.05}
        roughness={0.55}
        clearcoat={0.3}
        clearcoatRoughness={0.4}
      />
    </mesh>
  );
}

/* ─── Flat floor heatmap ─── */
function RoomFloor({ data, measurements, showHeatmap }: Props) {
  const { w, h } = getRoomDims(data);

  const texture = useMemo(() => {
    if (!showHeatmap || Object.keys(measurements).length === 0) return null;
    const resolution = 192;
    const canvas = document.createElement("canvas");
    canvas.width = resolution;
    canvas.height = resolution;
    const ctx = canvas.getContext("2d")!;
    const points = parseMeasurementPoints(measurements);

    if (points.length === 0) {
      ctx.fillStyle = "rgba(100,100,100,0.3)";
      ctx.fillRect(0, 0, resolution, resolution);
    } else {
      const imageData = ctx.createImageData(resolution, resolution);
      for (let py = 0; py < resolution; py++) {
        for (let px = 0; px < resolution; px++) {
          const rx = (px / resolution) * w;
          const rz = (py / resolution) * h;
          const db = interpolateDB(rx, rz, points);
          const color = getHeatmapColor(db);
          const idx = (py * resolution + px) * 4;
          imageData.data[idx] = Math.round(color.r * 255);
          imageData.data[idx + 1] = Math.round(color.g * 255);
          imageData.data[idx + 2] = Math.round(color.b * 255);
          imageData.data[idx + 3] = 200;
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [data, measurements, showHeatmap, w, h]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, 0, h / 2]} receiveShadow>
      <planeGeometry args={[w, h]} />
      {texture ? (
        <meshStandardMaterial map={texture} transparent opacity={0.92} />
      ) : (
        <meshStandardMaterial color="#1a3a5c" transparent opacity={0.7} />
      )}
    </mesh>
  );
}

function RoomCeiling({ data }: { data: RoomEditorData }) {
  const { w, h } = getRoomDims(data);
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[w / 2, data.height, h / 2]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color="#1e4a6e" transparent opacity={0.15} side={THREE.DoubleSide} />
    </mesh>
  );
}

function Wall({
  position,
  size,
  rotation,
  elements,
  wallHeight,
}: {
  position: [number, number, number];
  size: [number, number];
  rotation: [number, number, number];
  elements: RoomElement[];
  wallHeight: number;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[size[0] / 2, size[1] / 2, 0]}>
        <planeGeometry args={size} />
        <meshPhysicalMaterial
          color="#2a5a8a"
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
          roughness={0.7}
          transmission={0.2}
        />
      </mesh>
      {/* Subtle edge highlight */}
      <mesh position={[size[0] / 2, size[1] / 2, 0.005]}>
        <planeGeometry args={size} />
        <meshStandardMaterial color="#3ad8e0" transparent opacity={0.03} side={THREE.DoubleSide} />
      </mesh>
      {elements.map((el) => {
        const elX = el.position * size[0];
        const elW = el.width;
        const elH = el.height;
        const elY = el.type === "door" ? elH / 2 : wallHeight * 0.5;
        const color = el.type === "door" ? "#6B3A10" : "#7AC5E8";
        return (
          <mesh key={el.id} position={[elX, elY, 0.02]}>
            <planeGeometry args={[elW, elH]} />
            <meshStandardMaterial color={color} transparent opacity={0.75} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}

function RoomWalls({ data }: { data: RoomEditorData }) {
  const { w, h } = getRoomDims(data);
  const wallH = data.height;
  const getWallElements = (wallId: string) => data.elements.filter((el) => el.wall === wallId);

  return (
    <group>
      <Wall position={[0, 0, 0]} size={[w, wallH]} rotation={[0, 0, 0]} elements={getWallElements("north")} wallHeight={wallH} />
      <Wall position={[w, 0, h]} size={[w, wallH]} rotation={[0, Math.PI, 0]} elements={getWallElements("south")} wallHeight={wallH} />
      <Wall position={[w, 0, 0]} size={[h, wallH]} rotation={[0, Math.PI / 2, 0]} elements={getWallElements("east")} wallHeight={wallH} />
      <Wall position={[0, 0, h]} size={[h, wallH]} rotation={[0, -Math.PI / 2, 0]} elements={getWallElements("west")} wallHeight={wallH} />
    </group>
  );
}

function WireframeEdges({ data }: { data: RoomEditorData }) {
 const hh = data.height;
const poly = getShapePolygon(data);

const edges: [number, number, number][][] = [];

// contour du bas
for (let i = 0; i < poly.length; i++) {
  const a = poly[i];
  const b = poly[(i + 1) % poly.length];
  edges.push([[a.x, 0, a.y], [b.x, 0, b.y]]);
}

// contour du haut
for (let i = 0; i < poly.length; i++) {
  const a = poly[i];
  const b = poly[(i + 1) % poly.length];
  edges.push([[a.x, hh, a.y], [b.x, hh, b.y]]);
}

// lignes verticales
for (let i = 0; i < poly.length; i++) {
  const p = poly[i];
  edges.push([[p.x, 0, p.y], [p.x, hh, p.y]]);
}
return (
    <group>
      {edges.map((pts, i) => (
        <Line key={i} points={pts} color="#3ad8e0" lineWidth={1.5} transparent opacity={0.6} />
      ))}
    </group>
  );
}

function MeasurementMarkers({ measurements }: { measurements: Record<string, number> }) {
  return (
    <group>
      {Object.entries(measurements).map(([key, db]) => {
        const parts = key.split(",");
        if (parts.length !== 2) return null;
        const x = parseFloat(parts[0]) + 0.5;
        const z = parseFloat(parts[1]) + 0.5;
        const color = getHeatmapColor(db);
        return (
          <group key={key} position={[x, 0.06, z]}>
            <mesh castShadow>
              <sphereGeometry args={[0.07, 20, 20]} />
              <meshPhysicalMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.4}
                clearcoat={0.8}
                clearcoatRoughness={0.2}
                metalness={0.1}
                roughness={0.3}
              />
            </mesh>
            {/* Glow ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
              <ringGeometry args={[0.09, 0.14, 24]} />
              <meshBasicMaterial color={color} transparent opacity={0.25} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/* ─── Smooth animated camera ─── */
function SmoothCameraPreset({ preset, data }: { preset: string; data: RoomEditorData }) {
  const { camera } = useThree();
  const { w, h } = getRoomDims(data);
  const cx = w / 2, cz = h / 2;

  useEffect(() => {
    const base = preset.replace(/_$/, "");
    let target: THREE.Vector3;
    let lookAt: THREE.Vector3;
    switch (base) {
      case "top":
        target = new THREE.Vector3(cx, Math.max(w, h) * 1.8, cz);
        lookAt = new THREE.Vector3(cx, 0, cz);
        break;
      case "perspective":
        target = new THREE.Vector3(cx - w * 0.8, data.height * 1.5, cz - h * 0.8);
        lookAt = new THREE.Vector3(cx, data.height * 0.3, cz);
        break;
      case "section":
        target = new THREE.Vector3(cx, data.height * 0.6, cz - h * 1.2);
        lookAt = new THREE.Vector3(cx, data.height * 0.4, cz);
        break;
      default:
        target = new THREE.Vector3(cx - w * 0.6, data.height * 1.2, cz - h * 0.6);
        lookAt = new THREE.Vector3(cx, 0, cz);
        break;
    }

    // Animate over ~400ms
    const start = camera.position.clone();
    const startTime = performance.now();
    const duration = 400;

    function animate() {
      const elapsed = performance.now() - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = t * t * (3 - 2 * t); // smooth-step
      camera.position.lerpVectors(start, target, ease);
      camera.lookAt(lookAt);
      if (t < 1) requestAnimationFrame(animate);
    }
    animate();
  }, [preset, camera, cx, cz, data.height, w, h]);

  return null;
}

/* ─── Floor grid ─── */
function FloorGrid({ data }: { data: RoomEditorData }) {
  const { w, h } = getRoomDims(data);
  const size = Math.max(w, h) + 4;
  return (
    <gridHelper
      args={[size, size, "#1a3a5c", "#111d35"]}
      position={[w / 2, -0.01, h / 2]}
    />
  );
}

/* ─── Legend ─── */
function HeatmapLegend({ surfaceMode }: { surfaceMode: boolean }) {
  const items = [
    { color: "#cc0d0d", label: "> 80 dB" },
    { color: "#f25a14", label: "70–80" },
    { color: "#f2a60e", label: "60–70" },
    { color: "#c0e81e", label: "50–60" },
    { color: "#33b84d", label: "40–50" },
    { color: "#0e8c59", label: "< 40 dB" },
  ];

  return (
    <div className="absolute bottom-4 left-4 z-10 rounded-xl border border-border/20 bg-background/70 backdrop-blur-md p-3 flex flex-col gap-0.5 shadow-lg">
      <span className="text-[9px] uppercase tracking-wider font-semibold text-primary/80 mb-1.5">
        {surfaceMode ? "Élévation dB" : "Niveaux dB"}
      </span>
      <div className="w-full h-2 rounded-full mb-1.5 overflow-hidden"
        style={{
          background: "linear-gradient(to right, #0e8c59, #33b84d, #c0e81e, #f2a60e, #f25a14, #cc0d0d)",
        }}
      />
      <div className="flex justify-between">
        <span className="text-[8px] text-foreground/50">30</span>
        <span className="text-[8px] text-foreground/50">60</span>
        <span className="text-[8px] text-foreground/50">90+</span>
      </div>
      <div className="mt-1.5 flex flex-col gap-0.5">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: item.color }} />
            <span className="text-[9px] text-foreground/60">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Main component ─── */
export default function Room3DViewer({ data, measurements, showHeatmap }: Props) {
  const [cameraPreset, setCameraPreset] = useState("reset");
  const [surfaceMode, setSurfaceMode] = useState(false);

  const handlePreset = useCallback((preset: string) => {
    setCameraPreset(preset);
    setTimeout(() => setCameraPreset(preset + "_"), 0);
    setTimeout(() => setCameraPreset(preset), 10);
  }, []);

  const hasMeasurements = Object.keys(measurements).length > 0;

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-xl overflow-hidden border border-border/20 shadow-xl">
      {/* Camera controls */}
      <div className="absolute top-3 right-3 z-10 flex gap-1">
        {[
          { id: "top", icon: Eye, label: "Dessus" },
          { id: "perspective", icon: Layers, label: "Perspective" },
          { id: "section", icon: Maximize, label: "Section" },
          { id: "reset", icon: RotateCcw, label: "" },
        ].map(({ id, icon: Icon, label }) => (
          <Button
            key={id}
            variant="ghost"
            size="sm"
            onClick={() => handlePreset(id)}
            className="gap-1 text-[10px] bg-background/50 backdrop-blur-sm border border-border/20 h-7 px-2 hover:bg-primary/20 hover:border-primary/40 transition-all"
          >
            <Icon className="w-3 h-3" />
            {label}
          </Button>
        ))}
      </div>

      {/* Surface mode toggle */}
      {showHeatmap && hasMeasurements && (
        <div className="absolute top-3 left-3 z-10 flex gap-1">
          <Button
            variant={!surfaceMode ? "default" : "ghost"}
            size="sm"
            onClick={() => setSurfaceMode(false)}
            className={`gap-1 text-[10px] h-7 px-2.5 border border-border/20 transition-all ${
              !surfaceMode ? "btn-glow bg-primary/90" : "bg-background/50 backdrop-blur-sm hover:bg-primary/20"
            }`}
          >
            <Minus className="w-3 h-3" />
            2D
          </Button>
          <Button
            variant={surfaceMode ? "default" : "ghost"}
            size="sm"
            onClick={() => setSurfaceMode(true)}
            className={`gap-1 text-[10px] h-7 px-2.5 border border-border/20 transition-all ${
              surfaceMode ? "btn-glow bg-primary/90" : "bg-background/50 backdrop-blur-sm hover:bg-primary/20"
            }`}
          >
            <Mountain className="w-3 h-3" />
            3D
          </Button>
        </div>
      )}

      {/* Legend */}
      {showHeatmap && hasMeasurements && <HeatmapLegend surfaceMode={surfaceMode} />}

      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [-2, 4, -2], fov: 45 }}
        shadows
        dpr={[1, 1.5]}
        style={{ background: "linear-gradient(180deg, #0c1a33 0%, #132e5e 50%, #1a3a6a 100%)" }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.45} />
        <directionalLight
          position={[10, 15, 8]}
          intensity={0.7}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.001}
        />
        <directionalLight position={[-6, 10, -6]} intensity={0.25} color="#a8d0f0" />
        <pointLight position={[3, 4, 3]} intensity={0.25} color="#3ad8e0" distance={15} decay={2} />
        <hemisphereLight args={["#2a5a8a", "#0a1628", 0.35]} />

        {/* Camera */}
        <SmoothCameraPreset preset={cameraPreset} data={data} />
        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          minDistance={2}
          maxDistance={30}
          rotateSpeed={0.6}
          zoomSpeed={0.8}
          panSpeed={0.5}
          maxPolarAngle={Math.PI * 0.48}
        />

        {/* Room */}
        {(!showHeatmap || !surfaceMode) && (
          <RoomFloor data={data} measurements={measurements} showHeatmap={showHeatmap} />
        )}
        {showHeatmap && surfaceMode && hasMeasurements && (
          <AcousticSurface3D data={data} measurements={measurements} />
        )}
        <RoomCeiling data={data} />
        <RoomWalls data={data} />
        <WireframeEdges data={data} />

        {showHeatmap && !surfaceMode && <MeasurementMarkers measurements={measurements} />}

        <FloorGrid data={data} />

        {/* Subtle fog for depth */}
        <fog attach="fog" args={["#0c1a33", 15, 40]} />
      </Canvas>
    </div>
  );
}
