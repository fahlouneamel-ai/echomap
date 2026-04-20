import { MATERIALS } from "@/contexts/ProjectContext";
import { CheckCircle2, AlertTriangle, XCircle, Volume2 } from "lucide-react";
import type { RoomEditorData } from "./types";
import { getFloorArea, getWallIds, getWallLengths } from "./types";

interface Props {
  data: RoomEditorData;
  compact?: boolean;
}

function computeFromEditor(data: RoomEditorData) {
  const floorArea = getFloorArea(data);
  const ceilingArea = floorArea;
  const volume = floorArea * data.height;

  const wallLengths = getWallLengths(data);
  const wallIds = getWallIds(data.shape);

  // Per-wall areas
  const wallAreas: Record<string, number> = {};
  for (const wid of wallIds) {
    wallAreas[wid] = (wallLengths[wid] ?? 0) * data.height;
  }

  // Subtract door/window areas from walls, add their own absorption
  let doorWindowAbsorption = 0;
  const adjustedWallAreas = { ...wallAreas };

  for (const el of data.elements) {
    const elArea = el.width * el.height;
    if (adjustedWallAreas[el.wall] !== undefined) {
      adjustedWallAreas[el.wall] = Math.max(0, adjustedWallAreas[el.wall] - elArea);
    }
    const coeff = el.type === "door" ? 0.10 : 0.04;
    doorWindowAbsorption += elArea * coeff;
  }

  let wallAbsorption = 0;
  for (const [wallId, area] of Object.entries(adjustedWallAreas)) {
    const mat = data.wallMaterials[wallId as keyof typeof data.wallMaterials] ?? data.wallMaterial;
    const coeff = MATERIALS[mat]?.absorptionCoeff ?? 0.05;
    wallAbsorption += area * coeff;
  }

  const floorCoeff = MATERIALS[data.floorMaterial]?.absorptionCoeff ?? 0.05;
  const ceilingCoeff = MATERIALS[data.ceilingMaterial]?.absorptionCoeff ?? 0.05;

  const totalAbsorption =
    wallAbsorption + floorArea * floorCoeff + ceilingArea * ceilingCoeff + doorWindowAbsorption;

  const rt60 = totalAbsorption > 0 ? (0.161 * volume) / totalAbsorption : 99;

  let rating: "excellent" | "bon" | "moyen" | "mauvais";
  if (rt60 <= 0.6) rating = "excellent";
  else if (rt60 <= 1.0) rating = "bon";
  else if (rt60 <= 1.8) rating = "moyen";
  else rating = "mauvais";

  return {
    volume: Math.round(volume * 100) / 100,
    totalAbsorption: Math.round(totalAbsorption * 100) / 100,
    rt60: Math.round(rt60 * 100) / 100,
    rating,
  };
}

const ratingCfg = {
  excellent: { label: "Excellent", color: "text-success", bg: "bg-success/10", icon: CheckCircle2 },
  bon: { label: "Bon", color: "text-info", bg: "bg-info/10", icon: CheckCircle2 },
  moyen: { label: "Moyen", color: "text-warning", bg: "bg-warning/10", icon: AlertTriangle },
  mauvais: { label: "Mauvais", color: "text-destructive", bg: "bg-destructive/10", icon: XCircle },
};

export default function AcousticPanel({ data, compact }: Props) {
  const result = computeFromEditor(data);
  const cfg = ratingCfg[result.rating];
  const Icon = cfg.icon;

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
        <span className="font-mono text-xs font-semibold">{result.rt60}s</span>
        <span className={`text-[10px] ${cfg.color}`}>{cfg.label}</span>
        <span className="text-[10px] text-muted-foreground ml-auto">{result.volume}m³</span>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-2">
        <Volume2 className="w-4 h-4 text-accent" />
        <h3 className="font-semibold">Analyse acoustique</h3>
      </div>

      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${cfg.bg}`}>
        <Icon className={`w-4 h-4 ${cfg.color}`} />
        <span className={`font-medium ${cfg.color}`}>{cfg.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-muted/50 rounded-lg p-2.5">
          <p className="text-[10px] text-muted-foreground">Volume</p>
          <p className="font-mono font-semibold text-xs">{result.volume} m³</p>
        </div>
        <div className="bg-muted/50 rounded-lg p-2.5">
          <p className="text-[10px] text-muted-foreground">Absorption</p>
          <p className="font-mono font-semibold text-xs">{result.totalAbsorption} sabins</p>
        </div>
      </div>

      <div className="bg-muted/50 rounded-lg p-2.5">
        <p className="text-[10px] text-muted-foreground mb-1">RT60 (Sabine)</p>
        <p className="font-mono font-bold text-lg">{result.rt60} s</p>
        <div className="relative h-2 bg-muted rounded-full overflow-hidden mt-1.5">
          <div
            className={`h-full rounded-full transition-all ${
              result.rating === "excellent"
                ? "bg-success"
                : result.rating === "bon"
                ? "bg-info"
                : result.rating === "moyen"
                ? "bg-warning"
                : "bg-destructive"
            }`}
            style={{ width: `${Math.min((result.rt60 / 3) * 100, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
          <span>0s</span>
          <span>Idéal: 0.4–1.0s</span>
          <span>3s</span>
        </div>
      </div>

      <p className="text-[10px] text-muted-foreground">
        RT60 = 0.161 × V / A
      </p>
    </div>
  );
}
