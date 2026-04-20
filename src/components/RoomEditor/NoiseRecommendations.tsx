import { useState } from "react";
import { AlertTriangle, ShieldCheck, Hammer, Sofa, MapPin, ChevronDown, ChevronUp, Volume2 } from "lucide-react";

interface NoisyZone {
  key: string;
  col: number;
  row: number;
  db: number;
}

interface Props {
  measurements: Record<string, number>;
  showHeatmap: boolean;
  onHighlightZone?: (key: string | null) => void;
}

const NOISY_THRESHOLD = 65;

const BEFORE_CONSTRUCTION = [
  {
    id: "mineral-wool",
    label: "Utiliser de la laine minérale dans les cloisons",
    detail: "Insérez de la laine de roche ou de verre (épaisseur ≥ 50 mm) dans les cavités murales pour atténuer les transmissions sonores.",
    minDb: 65,
  },
  {
    id: "acoustic-panels-wall",
    label: "Installer des panneaux acoustiques muraux",
    detail: "Prévoyez des panneaux à coefficient d'absorption ≥ 0.80 sur les murs les plus exposés au bruit.",
    minDb: 70,
  },
  {
    id: "room-layout",
    label: "Optimiser la forme et l'agencement de la pièce",
    detail: "Évitez les surfaces parallèles qui créent des échos flottants. Privilégiez des formes asymétriques ou des angles non droits.",
    minDb: 65,
  },
  {
    id: "insulation",
    label: "Améliorer l'isolation des murs et du plafond",
    detail: "Doublez les cloisons avec un vide d'air et des matériaux absorbants. Utilisez des systèmes masse-ressort-masse.",
    minDb: 75,
  },
  {
    id: "double-glazing",
    label: "Installer du double vitrage acoustique",
    detail: "Remplacez les vitrages simples par du double vitrage asymétrique (ex: 6/16/4 mm) pour réduire les transmissions par les fenêtres.",
    minDb: 70,
  },
];

const AFTER_CONSTRUCTION = [
  {
    id: "add-panels",
    label: "Ajouter des panneaux acoustiques sur les murs",
    detail: "Placez des panneaux absorbants aux points de première réflexion et dans les zones bruyantes identifiées.",
    minDb: 65,
  },
  {
    id: "heavy-curtains",
    label: "Installer des rideaux lourds",
    detail: "Des rideaux épais (velours, 3 couches) devant les fenêtres et les grandes surfaces vitrées réduisent significativement les réflexions.",
    minDb: 65,
  },
  {
    id: "carpets",
    label: "Poser des tapis ou moquettes",
    detail: "Un tapis épais avec sous-couche acoustique réduit les réflexions au sol et les bruits d'impact.",
    minDb: 65,
  },
  {
    id: "furniture",
    label: "Ajouter du mobilier rembourré",
    detail: "Canapés, fauteuils et coussins augmentent l'absorption et brisent les ondes sonores dans la pièce.",
    minDb: 70,
  },
  {
    id: "ceiling-baffles",
    label: "Installer des baffles acoustiques au plafond",
    detail: "Les baffles suspendus sont très efficaces dans les grands volumes pour réduire le temps de réverbération.",
    minDb: 75,
  },
];

function getZoneSolutions(db: number) {
  const before = BEFORE_CONSTRUCTION.filter((r) => db >= r.minDb);
  const after = AFTER_CONSTRUCTION.filter((r) => db >= r.minDb);
  return { before, after };
}

function getSeverity(db: number): { label: string; color: string; bg: string } {
  if (db >= 85) return { label: "Critique", color: "text-destructive", bg: "bg-destructive/10" };
  if (db >= 75) return { label: "Élevé", color: "text-warning", bg: "bg-warning/10" };
  return { label: "Modéré", color: "text-accent", bg: "bg-accent/10" };
}

export default function NoiseRecommendations({ measurements, showHeatmap, onHighlightZone }: Props) {
  const [expandedZone, setExpandedZone] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<"before" | "after" | null>("before");

  const noisyZones: NoisyZone[] = Object.entries(measurements)
    .filter(([, val]) => val > NOISY_THRESHOLD)
    .map(([key, db]) => {
      const [col, row] = key.split(",").map(Number);
      return { key, col, row, db };
    })
    .sort((a, b) => b.db - a.db);

  if (!showHeatmap || Object.keys(measurements).length === 0) return null;

  const maxDb = noisyZones.length > 0 ? noisyZones[0].db : 0;
  const globalBefore = BEFORE_CONSTRUCTION.filter((r) => maxDb >= r.minDb);
  const globalAfter = AFTER_CONSTRUCTION.filter((r) => maxDb >= r.minDb);

  const handleZoneClick = (key: string) => {
    const next = expandedZone === key ? null : key;
    setExpandedZone(next);
    onHighlightZone?.(next);
  };

  return (
    <div className="space-y-3 text-sm">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Volume2 className="w-4 h-4 text-accent" />
        <h3 className="font-semibold">Recommandations acoustiques</h3>
      </div>

      {/* Noisy zones summary */}
      {noisyZones.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground font-medium">
            {noisyZones.length} zone{noisyZones.length > 1 ? "s" : ""} bruyante{noisyZones.length > 1 ? "s" : ""} détectée{noisyZones.length > 1 ? "s" : ""} ({">"}{NOISY_THRESHOLD} dB)
          </p>

          {/* Clickable noisy zones */}
          <div className="space-y-1">
            {noisyZones.map((zone) => {
              const severity = getSeverity(zone.db);
              const isExpanded = expandedZone === zone.key;
              const solutions = getZoneSolutions(zone.db);

              return (
                <div key={zone.key} className="rounded-lg border border-border overflow-hidden">
                  <button
                    onClick={() => handleZoneClick(zone.key)}
                    onMouseEnter={() => onHighlightZone?.(zone.key)}
                    onMouseLeave={() => { if (!isExpanded) onHighlightZone?.(null); }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:bg-muted/50 transition-colors ${severity.bg}`}
                  >
                    <MapPin className={`w-3.5 h-3.5 ${severity.color} shrink-0`} />
                    <span className="flex-1 text-xs">
                      Zone ({zone.col + 1}, {zone.row + 1})
                    </span>
                    <span className={`font-mono font-bold text-xs ${severity.color}`}>
                      {zone.db} dB
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${severity.bg} ${severity.color}`}>
                      {severity.label}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3 h-3 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-muted-foreground" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="px-2.5 py-2 border-t border-border bg-card space-y-2">
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                        Solutions pour cette zone
                      </p>
                      {solutions.before.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Hammer className="w-3 h-3" />
                            <span>Avant construction</span>
                          </div>
                          {solutions.before.map((r) => (
                            <p key={r.id} className="text-[11px] text-foreground pl-4">
                              • {r.label}
                            </p>
                          ))}
                        </div>
                      )}
                      {solutions.after.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Sofa className="w-3 h-3" />
                            <span>Après construction</span>
                          </div>
                          {solutions.after.map((r) => (
                            <p key={r.id} className="text-[11px] text-foreground pl-4">
                              • {r.label}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-success/10">
          <ShieldCheck className="w-4 h-4 text-success" />
          <span className="text-xs text-success font-medium">
            Aucune zone bruyante détectée. Niveaux sonores acceptables.
          </span>
        </div>
      )}

      {/* Global recommendations */}
      {noisyZones.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-border">
          {/* Before construction */}
          <button
            onClick={() => setExpandedSection(expandedSection === "before" ? null : "before")}
            className="w-full flex items-center gap-2 text-left py-1"
          >
            <Hammer className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-xs font-semibold flex-1">Avant construction</span>
            {expandedSection === "before" ? (
              <ChevronUp className="w-3 h-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-3 h-3 text-muted-foreground" />
            )}
          </button>
          {expandedSection === "before" && (
            <div className="space-y-1.5 pl-1">
              {globalBefore.length > 0 ? globalBefore.map((r) => (
                <div key={r.id} className="flex gap-2 p-2 rounded-md bg-muted/30">
                  <AlertTriangle className="w-3 h-3 text-warning shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-foreground">{r.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{r.detail}</p>
                  </div>
                </div>
              )) : (
                <p className="text-[10px] text-muted-foreground pl-5">Aucune recommandation spécifique.</p>
              )}
            </div>
          )}

          {/* After construction */}
          <button
            onClick={() => setExpandedSection(expandedSection === "after" ? null : "after")}
            className="w-full flex items-center gap-2 text-left py-1"
          >
            <Sofa className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="text-xs font-semibold flex-1">Après construction</span>
            {expandedSection === "after" ? (
              <ChevronUp className="w-3 h-3 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-3 h-3 text-muted-foreground" />
            )}
          </button>
          {expandedSection === "after" && (
            <div className="space-y-1.5 pl-1">
              {globalAfter.length > 0 ? globalAfter.map((r) => (
                <div key={r.id} className="flex gap-2 p-2 rounded-md bg-muted/30">
                  <ShieldCheck className="w-3 h-3 text-info shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-foreground">{r.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{r.detail}</p>
                  </div>
                </div>
              )) : (
                <p className="text-[10px] text-muted-foreground pl-5">Aucune recommandation spécifique.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
