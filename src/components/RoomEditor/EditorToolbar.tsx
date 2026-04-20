import { Button } from "@/components/ui/button";
import { MousePointer2, DoorOpen, Square, Trash2, Grid3X3, BarChart3, Box } from "lucide-react";
import type { ToolMode, ViewMode } from "./types";

interface Props {
  tool: ToolMode;
  onToolChange: (tool: ToolMode) => void;
  onDeleteSelected: () => void;
  hasSelection: boolean;
  showGrid: boolean;
  onToggleGrid: () => void;
  showHeatmap: boolean;
  onRunAnalysis: () => void;
  hasMeasurements: boolean;
  show3D: boolean;
  onToggle3D: () => void;
  viewMode?: ViewMode;
  roomCount?: number;
}

const tools: { mode: ToolMode; label: string; icon: typeof MousePointer2 }[] = [
  { mode: "select", label: "Sélection", icon: MousePointer2 },
  { mode: "door", label: "Porte", icon: DoorOpen },
  { mode: "window", label: "Fenêtre", icon: Square },
];

export default function EditorToolbar({
  tool, onToolChange, onDeleteSelected, hasSelection,
  showGrid, onToggleGrid, showHeatmap, onRunAnalysis, hasMeasurements,
  show3D, onToggle3D, viewMode, roomCount,
}: Props) {
  return (
    <div className="flex items-center gap-1 p-1.5 bg-secondary/50 backdrop-blur-sm rounded-xl border border-border/30 flex-wrap">
      {tools.map((t) => (
        <Button
          key={t.mode}
          variant={tool === t.mode ? "default" : "ghost"}
          size="sm"
          onClick={() => onToolChange(t.mode)}
          className={`gap-1.5 text-xs rounded-lg ${tool === t.mode ? "btn-glow" : ""}`}
        >
          <t.icon className="w-3.5 h-3.5" />
          {t.label}
        </Button>
      ))}
      <div className="w-px h-6 bg-border/30 mx-1" />
      <Button
        variant="ghost"
        size="sm"
        onClick={onDeleteSelected}
        disabled={!hasSelection}
        className="gap-1.5 text-xs text-destructive hover:text-destructive rounded-lg"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Supprimer
      </Button>
      <div className="w-px h-6 bg-border/30 mx-1" />
      <Button
        variant={showGrid ? "default" : "ghost"}
        size="sm"
        onClick={onToggleGrid}
        className={`gap-1.5 text-xs rounded-lg ${showGrid ? "btn-glow" : ""}`}
      >
        <Grid3X3 className="w-3.5 h-3.5" />
        Grille de mesure
      </Button>
      <Button
        variant={showHeatmap ? "default" : "ghost"}
        size="sm"
        onClick={onRunAnalysis}
        disabled={!hasMeasurements}
        className={`gap-1.5 text-xs rounded-lg ${showHeatmap ? "btn-glow" : ""}`}
      >
        <BarChart3 className="w-3.5 h-3.5" />
        Analyse acoustique
      </Button>
      <div className="w-px h-6 bg-border/30 mx-1" />
      <Button
        variant={show3D ? "default" : "ghost"}
        size="sm"
        onClick={onToggle3D}
        className={`gap-1.5 text-xs rounded-lg ${show3D ? "btn-glow" : ""}`}
      >
        <Box className="w-3.5 h-3.5" />
        Vue 3D
      </Button>
      {roomCount !== undefined && roomCount > 1 && (
        <span className="text-[10px] text-muted-foreground ml-1">
          {roomCount} pièces
        </span>
      )}
    </div>
  );
}
