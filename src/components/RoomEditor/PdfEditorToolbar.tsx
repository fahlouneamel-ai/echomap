import { Button } from "@/components/ui/button";
import { MousePointer2, Minus, Square, Circle, Triangle, Spline, Trash2, Grid3X3, BarChart3, Box, DoorOpen, PanelTop } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ToolMode } from "./types";

interface Props {
  tool: ToolMode;
  onToolChange: (tool: ToolMode) => void;
  onDeleteSelected: () => void;
  hasSelection: boolean;
  showGrid: boolean;
  onToggleGrid: () => void;
  gridSpacing: number;
  onGridSpacingChange: (spacing: number) => void;
  showHeatmap: boolean;
  onRunAnalysis: () => void;
  hasMeasurements: boolean;
  show3D: boolean;
  onToggle3D: () => void;
}

const drawTools: { mode: ToolMode; label: string; icon: typeof Square }[] = [
  { mode: "select", label: "Sélection", icon: MousePointer2 },
  { mode: "draw-line", label: "Ligne", icon: Minus },
  { mode: "draw-rect", label: "Rectangle", icon: Square },
  { mode: "draw-circle", label: "Cercle", icon: Circle },
  { mode: "draw-triangle", label: "Triangle", icon: Triangle },
  { mode: "draw-polygon", label: "Polygone", icon: Spline },
];

const elementTools: { mode: ToolMode; label: string; icon: typeof Square }[] = [
  { mode: "door", label: "Porte", icon: DoorOpen },
  { mode: "window", label: "Fenêtre", icon: PanelTop },
];

export default function PdfEditorToolbar({
  tool, onToolChange, onDeleteSelected, hasSelection,
  showGrid, onToggleGrid, gridSpacing, onGridSpacingChange,
  showHeatmap, onRunAnalysis, hasMeasurements,
  show3D, onToggle3D,
}: Props) {
  return (
    <div className="flex items-center gap-1 p-1.5 bg-secondary/50 backdrop-blur-sm rounded-xl border border-border/30 flex-wrap">
      {drawTools.map((t) => (
        <Button
          key={t.mode}
          variant={tool === t.mode ? "default" : "ghost"}
          size="sm"
          onClick={() => onToolChange(t.mode)}
          className={`gap-1 text-xs rounded-lg px-2 ${tool === t.mode ? "btn-glow" : ""}`}
        >
          <t.icon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.label}</span>
        </Button>
      ))}

      <div className="w-px h-6 bg-border/30 mx-1" />

      {elementTools.map((t) => (
        <Button
          key={t.mode}
          variant={tool === t.mode ? "default" : "ghost"}
          size="sm"
          onClick={() => onToolChange(t.mode)}
          className={`gap-1 text-xs rounded-lg px-2 ${tool === t.mode ? "btn-glow" : ""}`}
        >
          <t.icon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.label}</span>
        </Button>
      ))}

      <div className="w-px h-6 bg-border/30 mx-1" />

      <Button
        variant="ghost"
        size="sm"
        onClick={onDeleteSelected}
        disabled={!hasSelection}
        className="gap-1 text-xs text-destructive hover:text-destructive rounded-lg px-2"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Supprimer</span>
      </Button>

      <div className="w-px h-6 bg-border/30 mx-1" />

      <Button
        variant={showGrid ? "default" : "ghost"}
        size="sm"
        onClick={onToggleGrid}
        className={`gap-1 text-xs rounded-lg px-2 ${showGrid ? "btn-glow" : ""}`}
      >
        <Grid3X3 className="w-3.5 h-3.5" />
        Grille
      </Button>

      {showGrid && (
        <Select value={String(gridSpacing)} onValueChange={(v) => onGridSpacingChange(Number(v))}>
          <SelectTrigger className="h-8 w-16 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0.5" className="text-xs">0.5m</SelectItem>
            <SelectItem value="1" className="text-xs">1m</SelectItem>
            <SelectItem value="2" className="text-xs">2m</SelectItem>
            <SelectItem value="5" className="text-xs">5m</SelectItem>
          </SelectContent>
        </Select>
      )}

      <Button
        variant={showHeatmap ? "default" : "ghost"}
        size="sm"
        onClick={onRunAnalysis}
        disabled={!hasMeasurements}
        className={`gap-1 text-xs rounded-lg px-2 ${showHeatmap ? "btn-glow" : ""}`}
      >
        <BarChart3 className="w-3.5 h-3.5" />
        Analyse
      </Button>

      <div className="w-px h-6 bg-border/30 mx-1" />

      <Button
        variant={show3D ? "default" : "ghost"}
        size="sm"
        onClick={onToggle3D}
        className={`gap-1 text-xs rounded-lg px-2 ${show3D ? "btn-glow" : ""}`}
      >
        <Box className="w-3.5 h-3.5" />
        3D
      </Button>
    </div>
  );
}