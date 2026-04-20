import { useState, useCallback, useRef, lazy, Suspense } from "react";
import RoomCanvas from "./RoomCanvas";
import EditorToolbar from "./EditorToolbar";
import PdfEditorToolbar from "./PdfEditorToolbar";
import PdfCanvas from "./PdfCanvas";
import EditorSidebar from "./EditorSidebar";
import AcousticPanel from "./AcousticPanel";
import NoiseRecommendations from "./NoiseRecommendations";
import RoomListPanel from "./RoomListPanel";
import type { RoomEditorData, RoomElement, WallId, ToolMode, FloorRoom, ViewMode, DrawingShape } from "./types";
import { getWallIds } from "./types";
import { toast } from "sonner";

const Room3DViewer = lazy(() => import("./Room3DViewer"));

interface Props {
  initialRooms: FloorRoom[];
  onSaveRooms: (rooms: FloorRoom[]) => void;
  pdfDataUrl?: string | null;
  /** @deprecated use initialRooms instead */
  initialData?: RoomEditorData;
  /** @deprecated */
  onSave?: (data: RoomEditorData) => void;
  /** @deprecated */
  initialMeasurements?: Record<string, number>;
  /** @deprecated */
  onMeasurementsChange?: (measurements: Record<string, number>) => void;
}

function createDefaultRoom(name: string, data?: RoomEditorData): FloorRoom {
  const defaultData: RoomEditorData = data ?? {
    shape: "rectangle",
    length: 5,
    width: 4,
    height: 2.5,
    wallMaterial: "platre",
    floorMaterial: "parquet",
    ceilingMaterial: "platre",
    wallMaterials: { north: "platre", south: "platre", east: "platre", west: "platre" } as any,
    elements: [],
  };
  return {
    id: crypto.randomUUID(),
    name,
    offsetX: 0,
    offsetY: 0,
    data: defaultData,
    measurements: {},
    drawingShapes: [],
  };
}

export default function RoomEditor({ initialRooms, onSaveRooms, pdfDataUrl }: Props) {
  const isPdfMode = !!pdfDataUrl;

  const [rooms, setRooms] = useState<FloorRoom[]>(initialRooms.length > 0 ? initialRooms : [createDefaultRoom("Pièce 1")]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(rooms[0]?.id ?? null);
  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [tool, setTool] = useState<ToolMode>("select");
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [selectedWall, setSelectedWall] = useState<WallId | null>(null);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [gridSpacing, setGridSpacing] = useState(1);
  const [show3D, setShow3D] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [highlightedZone, setHighlightedZone] = useState<string | null>(null);
  const saveRef = useRef<ReturnType<typeof setTimeout>>();

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];
  const activeData = activeRoom?.data;

  const saveRooms = useCallback(
    (newRooms: FloorRoom[]) => {
      setRooms(newRooms);
      clearTimeout(saveRef.current);
      saveRef.current = setTimeout(() => {
        onSaveRooms(newRooms);
      }, 300);
    },
    [onSaveRooms]
  );

  const updateActiveRoom = useCallback(
    (updater: (room: FloorRoom) => FloorRoom) => {
      const newRooms = rooms.map((r) => (r.id === activeRoomId ? updater(r) : r));
      saveRooms(newRooms);
    },
    [rooms, activeRoomId, saveRooms]
  );

  // Room management
  const handleAddRoom = useCallback(() => {
    const idx = rooms.length + 1;
    const lastRoom = rooms[rooms.length - 1];
    const offsetX = lastRoom ? lastRoom.offsetX + lastRoom.data.length + 1 : 0;
    const newRoom = createDefaultRoom(`Pièce ${idx}`);
    newRoom.offsetX = offsetX;
    const newRooms = [...rooms, newRoom];
    saveRooms(newRooms);
    setActiveRoomId(newRoom.id);
    setViewMode("single");
    toast.success(`Pièce "${newRoom.name}" ajoutée`);
  }, [rooms, saveRooms]);

  const handleRenameRoom = useCallback(
    (id: string, name: string) => {
      saveRooms(rooms.map((r) => (r.id === id ? { ...r, name } : r)));
    },
    [rooms, saveRooms]
  );

  const handleDeleteRoom = useCallback(
    (id: string) => {
      if (rooms.length <= 1) return;
      const newRooms = rooms.filter((r) => r.id !== id);
      saveRooms(newRooms);
      if (activeRoomId === id) {
        setActiveRoomId(newRooms[0]?.id ?? null);
      }
      toast.success("Pièce supprimée");
    },
    [rooms, activeRoomId, saveRooms]
  );

  const handleChange = useCallback(
    (newData: RoomEditorData) => {
      updateActiveRoom((r) => ({ ...r, data: newData }));
    },
    [updateActiveRoom]
  );

  const handleMeasurementsUpdate = useCallback(
    (newMeasurements: Record<string, number>) => {
      updateActiveRoom((r) => ({ ...r, measurements: newMeasurements }));
      toast.success("Mesures sauvegardées automatiquement", { duration: 1500 });
    },
    [updateActiveRoom]
  );

  const handleDrawingShapesChange = useCallback(
    (newShapes: DrawingShape[]) => {
      updateActiveRoom((r) => ({ ...r, drawingShapes: newShapes }));
    },
    [updateActiveRoom]
  );

  const handleAddElement = useCallback(
    (element: Omit<RoomElement, "id">) => {
      const newEl: RoomElement = { ...element, id: crypto.randomUUID() };
      updateActiveRoom((r) => ({
        ...r,
        data: { ...r.data, elements: [...r.data.elements, newEl] },
      }));
      setSelectedElement(newEl.id);
      setTool("select");
    },
    [updateActiveRoom]
  );

  const handleUpdateElement = useCallback(
    (id: string, updates: Partial<RoomElement>) => {
      updateActiveRoom((r) => ({
        ...r,
        data: {
          ...r.data,
          elements: r.data.elements.map((el) => (el.id === id ? { ...el, ...updates } : el)),
        },
      }));
    },
    [updateActiveRoom]
  );

  const handleDeleteSelected = useCallback(() => {
    if (isPdfMode && selectedShapeId) {
      const newShapes = (activeRoom?.drawingShapes ?? []).filter(s => s.id !== selectedShapeId);
      handleDrawingShapesChange(newShapes);
      setSelectedShapeId(null);
      return;
    }
    if (selectedElement) {
      updateActiveRoom((r) => ({
        ...r,
        data: { ...r.data, elements: r.data.elements.filter((el) => el.id !== selectedElement) },
      }));
      setSelectedElement(null);
    }
  }, [selectedElement, selectedShapeId, isPdfMode, activeRoom, handleDrawingShapesChange, updateActiveRoom]);

  const allMeasurements = viewMode === "floor"
    ? rooms.reduce<Record<string, number>>((acc, room) => {
        for (const [key, val] of Object.entries(room.measurements)) {
          acc[`${room.id}:${key}`] = val;
        }
        return acc;
      }, {})
    : activeRoom?.measurements ?? {};

  const hasMeasurements = viewMode === "floor"
    ? rooms.some((r) => Object.keys(r.measurements).length > 0)
    : Object.keys(activeRoom?.measurements ?? {}).length > 0;

  if (!activeData && viewMode === "single" && !isPdfMode) return null;

  // PDF MODE
  if (isPdfMode) {
    return (
      <div className="flex flex-col lg:flex-row gap-4 h-full">
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <PdfEditorToolbar
            tool={tool}
            onToolChange={setTool}
            onDeleteSelected={handleDeleteSelected}
            hasSelection={!!selectedShapeId}
            showGrid={showGrid}
            onToggleGrid={() => setShowGrid((p) => !p)}
            gridSpacing={gridSpacing}
            onGridSpacingChange={setGridSpacing}
            showHeatmap={showHeatmap}
            onRunAnalysis={() => setShowHeatmap((p) => !p)}
            hasMeasurements={hasMeasurements}
            show3D={show3D}
            onToggle3D={() => setShow3D((p) => !p)}
          />
          <div className="glass-card rounded-xl p-4 flex-1 min-h-[300px] flex items-center justify-center">
            {show3D ? (
              <Suspense fallback={<div className="text-muted-foreground text-sm">Chargement de la vue 3D…</div>}>
                <Room3DViewer
                  data={activeData!}
                  measurements={activeRoom?.measurements ?? {}}
                  showHeatmap={showHeatmap}
                />
              </Suspense>
            ) : (
              <PdfCanvas
                pdfDataUrl={pdfDataUrl!}
                tool={tool}
                shapes={activeRoom?.drawingShapes ?? []}
                onShapesChange={handleDrawingShapesChange}
                selectedShapeId={selectedShapeId}
                onSelectShape={setSelectedShapeId}
                showGrid={showGrid}
                gridSpacing={gridSpacing}
                showHeatmap={showHeatmap}
                measurements={activeRoom?.measurements ?? {}}
                onMeasurementsChange={handleMeasurementsUpdate}
                highlightedZone={highlightedZone}
                canvasWidth={560}
                canvasHeight={400}
              />
            )}
          </div>
          <p className="text-xs text-muted-foreground text-center">
            {show3D
              ? "Utilisez la souris pour tourner, zoomer et déplacer la caméra."
              : showGrid
                ? "Cliquez sur une cellule de la grille pour entrer une mesure (dB). Alt+clic pour déplacer le plan."
                : tool === "select"
                  ? "Sélectionnez un élément dessiné. Alt+clic pour déplacer la vue. Molette pour zoomer."
                  : tool === "draw-polygon"
                    ? "Cliquez pour placer des sommets. Double-cliquez pour fermer le polygone."
                    : "Cliquez-glissez pour dessiner. Alt+clic pour déplacer la vue."}
          </p>
        </div>

        {/* Sidebar */}
        <div className="w-full lg:w-64 flex flex-col gap-4">
          <div className="glass-card rounded-xl p-4">
            <div className="space-y-3 text-sm">
              <h3 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Mode PDF</h3>
              <div className="text-[11px] text-muted-foreground space-y-1">
                <p>1. Dessinez sur le plan PDF</p>
                <p>2. Activez la grille de mesure</p>
                <p>3. Entrez les valeurs en dB</p>
                <p>4. Lancez l'analyse acoustique</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-2 text-[10px] text-muted-foreground">
                <p><strong>Formes dessinées :</strong> {activeRoom?.drawingShapes?.length ?? 0}</p>
                <p><strong>Points de mesure :</strong> {Object.keys(activeRoom?.measurements ?? {}).length}</p>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-xl p-4">
            {activeData ? <AcousticPanel data={activeData} /> : null}
          </div>

          <div className="glass-card rounded-xl p-4 max-h-[50vh] overflow-y-auto">
            <NoiseRecommendations
              measurements={activeRoom?.measurements ?? {}}
              showHeatmap={showHeatmap}
              onHighlightZone={setHighlightedZone}
            />
          </div>
        </div>
      </div>
    );
  }

  // MANUAL MODE (existing)
  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full">
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <EditorToolbar
          tool={tool}
          onToolChange={setTool}
          onDeleteSelected={handleDeleteSelected}
          hasSelection={!!selectedElement}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((p) => !p)}
          showHeatmap={showHeatmap}
          onRunAnalysis={() => setShowHeatmap((p) => !p)}
          hasMeasurements={hasMeasurements}
          show3D={show3D}
          onToggle3D={() => setShow3D((p) => !p)}
          viewMode={viewMode}
          roomCount={rooms.length}
        />
        <div className="glass-card rounded-xl p-4 flex-1 min-h-[300px] flex items-center justify-center">
          {show3D ? (
            <Suspense fallback={<div className="text-muted-foreground text-sm">Chargement de la vue 3D…</div>}>
              <Room3DViewer
                data={activeData!}
                measurements={activeRoom?.measurements ?? {}}
                showHeatmap={showHeatmap}
              />
            </Suspense>
          ) : viewMode === "floor" ? (
            <RoomCanvas
              data={activeData!}
              tool={tool}
              selectedElement={selectedElement}
              onSelectElement={setSelectedElement}
              onSelectWall={setSelectedWall}
              selectedWall={selectedWall}
              onAddElement={handleAddElement}
              onUpdateElement={handleUpdateElement}
              showGrid={showGrid}
              showHeatmap={showHeatmap}
              measurements={activeRoom?.measurements ?? {}}
              onMeasurementsChange={handleMeasurementsUpdate}
              highlightedZone={highlightedZone}
              allRooms={rooms}
              activeRoomId={activeRoomId}
              onSelectRoom={(id) => { setActiveRoomId(id); }}
              viewMode="floor"
            />
          ) : (
            <RoomCanvas
              data={activeData!}
              tool={tool}
              selectedElement={selectedElement}
              onSelectElement={setSelectedElement}
              onSelectWall={setSelectedWall}
              selectedWall={selectedWall}
              onAddElement={handleAddElement}
              onUpdateElement={handleUpdateElement}
              showGrid={showGrid}
              showHeatmap={showHeatmap}
              measurements={activeRoom?.measurements ?? {}}
              onMeasurementsChange={handleMeasurementsUpdate}
              highlightedZone={highlightedZone}
            />
          )}
        </div>
        <p className="text-xs text-muted-foreground text-center">
          {show3D
            ? "Utilisez la souris pour tourner, zoomer et déplacer la caméra."
            : viewMode === "floor"
              ? "Vue étage complet. Cliquez sur une pièce pour la sélectionner."
              : showGrid
                ? "Cliquez sur une cellule de la grille pour entrer une mesure acoustique (dB)."
                : "Cliquez sur un mur pour le sélectionner ou y placer un élément."}
        </p>
      </div>

      {/* Sidebar */}
      <div className="w-full lg:w-64 flex flex-col gap-4">
        <div className="glass-card rounded-xl p-4">
          <RoomListPanel
            rooms={rooms}
            activeRoomId={activeRoomId}
            viewMode={viewMode}
            onSelectRoom={setActiveRoomId}
            onSetViewMode={setViewMode}
            onAddRoom={handleAddRoom}
            onRenameRoom={handleRenameRoom}
            onDeleteRoom={handleDeleteRoom}
          />
        </div>

        {viewMode === "single" && activeData && (
          <div className="glass-card rounded-xl p-4">
            <EditorSidebar
              data={activeData}
              onChange={handleChange}
              selectedWall={selectedWall}
              selectedElement={selectedElement}
              onUpdateElement={handleUpdateElement}
            />
          </div>
        )}

        <div className="glass-card rounded-xl p-4">
          {viewMode === "floor" ? (
            <div className="space-y-3 text-sm">
              <h3 className="font-semibold flex items-center gap-2">
                <span className="text-accent">📊</span> Analyse globale
              </h3>
              {rooms.map((room) => (
                <div key={room.id} className="bg-muted/50 rounded-lg p-2.5">
                  <p className="text-[10px] text-muted-foreground">{room.name}</p>
                  <AcousticPanel data={room.data} compact />
                </div>
              ))}
            </div>
          ) : activeData ? (
            <AcousticPanel data={activeData} />
          ) : null}
        </div>

        <div className="glass-card rounded-xl p-4 max-h-[50vh] overflow-y-auto">
          <NoiseRecommendations
            measurements={activeRoom?.measurements ?? {}}
            showHeatmap={showHeatmap}
            onHighlightZone={setHighlightedZone}
          />
        </div>
      </div>
    </div>
  );
}
