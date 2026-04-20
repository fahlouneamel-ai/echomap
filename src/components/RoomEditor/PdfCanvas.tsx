import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import PdfDrawingLayer from "./PdfDrawingLayer";
import MeasurementGrid from "./MeasurementGrid";
import type { DrawingShape, ToolMode, RoomEditorData } from "./types";
import { getRoomBoundaryPolygon } from "./types";
import * as pdfjsLib from "pdfjs-dist";

// Set worker source
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

interface Props {
  pdfDataUrl: string;
  tool: ToolMode;
  shapes: DrawingShape[];
  onShapesChange: (shapes: DrawingShape[]) => void;
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  showGrid: boolean;
  gridSpacing: number;
  showHeatmap: boolean;
  measurements: Record<string, number>;
  onMeasurementsChange: (measurements: Record<string, number>) => void;
  projectName: string;
description: string;
recommendations: string[];
  highlightedZone?: string | null;
  canvasWidth: number;
  canvasHeight: number;
}

const CANVAS_W = 560;
const CANVAS_H = 400;
const PADDING = 40;

export default function PdfCanvas({
  pdfDataUrl,
  tool,
  shapes,
  onShapesChange,
  selectedShapeId,
  onSelectShape,
  showGrid,
  gridSpacing,
  showHeatmap,
  measurements,
  onMeasurementsChange,
  highlightedZone,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [panStartOffset, setPanStartOffset] = useState({ x: 0, y: 0 });
  const [pdfImageUrl, setPdfImageUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(true);

  // Render PDF page to an image using pdf.js
  useEffect(() => {
    let cancelled = false;

    async function renderPdf() {
      setPdfLoading(true);
      try {
        const loadingTask = pdfjsLib.getDocument(pdfDataUrl);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);

        const gridAreaW = CANVAS_W - PADDING * 2;
        const gridAreaH = CANVAS_H - PADDING * 2;
        const scale = 2; // render at 2x for sharpness

        const viewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(
          (gridAreaW * scale) / viewport.width,
          (gridAreaH * scale) / viewport.height
        );
        const scaledViewport = page.getViewport({ scale: fitScale });

        const canvas = document.createElement("canvas");
        canvas.width = scaledViewport.width;
        canvas.height = scaledViewport.height;
        const ctx = canvas.getContext("2d")!;

        await page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;

        if (!cancelled) {
          setPdfImageUrl(canvas.toDataURL("image/png"));
          setPdfLoading(false);
        }

        canvas.remove();
      } catch (err) {
        console.error("PDF render error:", err);
        if (!cancelled) setPdfLoading(false);
      }
    }

    renderPdf();
    return () => { cancelled = true; };
  }, [pdfDataUrl]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(prev => Math.max(0.3, Math.min(5, prev * delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      setPanStartOffset(pan);
    }
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: panStartOffset.x + (e.clientX - panStart.x) / zoom,
        y: panStartOffset.y + (e.clientY - panStart.y) / zoom,
      });
    }
  }, [isPanning, panStart, panStartOffset, zoom]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Compute room boundary polygon from drawn shapes
  const boundaryPolygon = useMemo(() => getRoomBoundaryPolygon(shapes), [shapes]);

  const gridAreaW = CANVAS_W - PADDING * 2;
  const gridAreaH = CANVAS_H - PADDING * 2;

  const gridCols = Math.max(1, Math.floor(gridAreaW / (gridSpacing * 40)));
  const gridRows = Math.max(1, Math.floor(gridAreaH / (gridSpacing * 40)));
  const virtualRoomData: RoomEditorData = {
    shape: "rectangle",
    length: gridCols * gridSpacing,
    width: gridRows * gridSpacing,
    height: 2.5,
    wallMaterial: "platre",
    floorMaterial: "parquet",
    ceilingMaterial: "platre",
    wallMaterials: {} as any,
    elements: [],
  };

  const viewBox = `${-pan.x} ${-pan.y} ${CANVAS_W / zoom} ${CANVAS_H / zoom}`;

  return (
    <div className="relative w-full h-full">
      {/* Zoom/pan controls */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
        <button
          onClick={() => setZoom(prev => Math.min(5, prev * 1.2))}
          className="w-7 h-7 rounded bg-background/80 border border-border text-xs font-bold hover:bg-muted flex items-center justify-center"
        >
          +
        </button>
        <span className="text-[10px] text-muted-foreground font-mono w-10 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom(prev => Math.max(0.3, prev * 0.8))}
          className="w-7 h-7 rounded bg-background/80 border border-border text-xs font-bold hover:bg-muted flex items-center justify-center"
        >
          −
        </button>
        <button
          onClick={resetView}
          className="ml-1 px-2 h-7 rounded bg-background/80 border border-border text-[10px] hover:bg-muted"
        >
          Reset
        </button>
      </div>

      {pdfLoading && (
        <div className="absolute inset-0 flex items-center justify-center z-5">
          <span className="text-sm text-muted-foreground animate-pulse">Chargement du PDF…</span>
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={viewBox}
        className="w-full h-full select-none"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={() => { if (tool === "select") onSelectShape(null); }}
      >
        {/* PDF rendered as image */}
        {pdfImageUrl && (
          <image
            href={pdfImageUrl}
            x={PADDING}
            y={PADDING}
            width={gridAreaW}
            height={gridAreaH}
            preserveAspectRatio="xMidYMid meet"
            opacity={0.5}
            className="pointer-events-none"
          />
        )}

        {/* Drawing border */}
        <rect
          x={PADDING}
          y={PADDING}
          width={gridAreaW}
          height={gridAreaH}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={1}
          strokeDasharray="6 3"
          className="pointer-events-none"
        />

        {/* Drawing layer */}
        <PdfDrawingLayer
          shapes={shapes}
          onShapesChange={onShapesChange}
          tool={tool}
          selectedShapeId={selectedShapeId}
          onSelectShape={onSelectShape}
          canvasW={CANVAS_W}
          canvasH={CANVAS_H}
          svgRef={svgRef as React.RefObject<SVGSVGElement>}
        />

        {/* Measurement grid overlay */}
        {(showGrid || showHeatmap) && (
          <MeasurementGrid
            data={virtualRoomData}
            showGrid={showGrid}
            showHeatmap={showHeatmap}
            measurements={measurements}
            onMeasurementsChange={onMeasurementsChange}
            highlightedZone={highlightedZone}
            clipPolygon={boundaryPolygon}
          />
        )}

        {/* Grid spacing label */}
        {showGrid && (
          <text
            x={PADDING + 4}
            y={PADDING - 6}
            className="text-[8px] fill-muted-foreground font-mono pointer-events-none"
          >
            Grille : {gridSpacing}m × {gridSpacing}m
          </text>
        )}
      </svg>
    </div>
  );
}
