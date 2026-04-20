import { MATERIALS } from "@/contexts/ProjectContext";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import type { RoomEditorData, RoomElement, WallId } from "./types";
import { getWallIds, getWallLabel, getWallLengths } from "./types";

interface Props {
  data: RoomEditorData;
  onChange: (data: RoomEditorData) => void;
  selectedWall: WallId | null;
  selectedElement: string | null;
  onUpdateElement: (id: string, updates: Partial<RoomElement>) => void;
}

const materialOptions = Object.entries(MATERIALS);

export default function EditorSidebar({ data, onChange, selectedWall, selectedElement, onUpdateElement }: Props) {
  const el = selectedElement ? data.elements.find((e) => e.id === selectedElement) : null;
  const wallIds = getWallIds(data.shape);

  const renderDimensionInputs = () => {
    switch (data.shape) {
      case "square":
        return (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Côté (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.length}
                onChange={(e) => onChange({ ...data, length: Number(e.target.value), width: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "rectangle":
      case "corridor":
        return (
          <div className="grid grid-cols-3 gap-2">
            {([ ["length", "Long."], ["width", "Larg."], ["height", "Haut."] ] as const).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs">{label} (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data[key]}
                  onChange={(e) => onChange({ ...data, [key]: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            ))}
          </div>
        );
      case "circle":
        return (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Rayon (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.radius ?? data.length / 2}
                onChange={(e) => onChange({ ...data, radius: Number(e.target.value), length: Number(e.target.value) * 2, width: Number(e.target.value) * 2 })}
                className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "triangle":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {([ ["sideA", "A"], ["sideB", "B"], ["sideC", "C"] ] as const).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">Côté {label} (m)</Label>
                  <Input type="number" min={0.5} step={0.1} value={data[key] ?? 3}
                    onChange={(e) => onChange({ ...data, [key]: Number(e.target.value) })}
                    className="h-8 text-xs" />
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "hexagon":
        return (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Côté (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.hexSide ?? data.length}
                onChange={(e) => onChange({ ...data, hexSide: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "l-shape":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Corps L (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.mainLength ?? 8}
                  onChange={(e) => onChange({ ...data, mainLength: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Corps l (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.mainWidth ?? 4}
                  onChange={(e) => onChange({ ...data, mainWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Aile L (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.wingLength ?? 4}
                  onChange={(e) => onChange({ ...data, wingLength: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Aile l (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.wingWidth ?? 3}
                  onChange={(e) => onChange({ ...data, wingWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "u-shape":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Larg. totale (m)</Label>
                <Input type="number" min={2} step={0.1} value={data.mainLength ?? 8}
                  onChange={(e) => onChange({ ...data, mainLength: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Prof. fond (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.mainWidth ?? 2}
                  onChange={(e) => onChange({ ...data, mainWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Prof. ailes (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.wingDepth ?? 4}
                  onChange={(e) => onChange({ ...data, wingDepth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Larg. ailes (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.wingWidth ?? 2}
                  onChange={(e) => onChange({ ...data, wingWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "t-shape":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Corps L (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.mainLength ?? 3}
                  onChange={(e) => onChange({ ...data, mainLength: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Corps P (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.mainWidth ?? 6}
                  onChange={(e) => onChange({ ...data, mainWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Traverse L (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.wingLength ?? 8}
                  onChange={(e) => onChange({ ...data, wingLength: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Traverse l (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.wingWidth ?? 2}
                  onChange={(e) => onChange({ ...data, wingWidth: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "polygon":
        return (
          <div className="space-y-2">
            <p className="text-[10px] text-muted-foreground">Polygone personnalisé — {data.polygonPoints?.length ?? 0} sommets</p>
            <div className="space-y-1">
              <Label className="text-xs">Haut. (m)</Label>
              <Input type="number" min={0.5} step={0.1} value={data.height}
                onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
        );
      case "ellipse":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Rayon X (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.radiusX ?? data.length / 2}
                  onChange={(e) => onChange({ ...data, radiusX: Number(e.target.value), length: Number(e.target.value) * 2 })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Rayon Y (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.radiusY ?? data.width / 2}
                  onChange={(e) => onChange({ ...data, radiusY: Number(e.target.value), width: Number(e.target.value) * 2 })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Haut. (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.height}
                  onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
          </div>
        );
      case "arc":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Rayon (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.arcRadius ?? data.length}
                  onChange={(e) => onChange({ ...data, arcRadius: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Haut. (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.height}
                  onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Angle : {data.arcAngle ?? 90}°</Label>
              <Slider min={30} max={350} step={5} value={[data.arcAngle ?? 90]}
                onValueChange={(v) => onChange({ ...data, arcAngle: v[0] })} />
            </div>
          </div>
        );
      case "rounded-rect":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {([ ["length", "Long."], ["width", "Larg."], ["height", "Haut."] ] as const).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{label} (m)</Label>
                  <Input type="number" min={0.5} step={0.1} value={data[key]}
                    onChange={(e) => onChange({ ...data, [key]: Number(e.target.value) })}
                    className="h-8 text-xs" />
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Rayon coins : {data.cornerRadius ?? 0.5} m</Label>
              <Slider min={0.1} max={Math.min(data.length / 2, data.width / 2)} step={0.1}
                value={[data.cornerRadius ?? 0.5]}
                onValueChange={(v) => onChange({ ...data, cornerRadius: v[0] })} />
            </div>
          </div>
        );
      case "ring":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">R. ext. (m)</Label>
                <Input type="number" min={1} step={0.1} value={data.outerRadius ?? data.length}
                  onChange={(e) => onChange({ ...data, outerRadius: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">R. int. (m)</Label>
                <Input type="number" min={0.2} step={0.1} value={data.innerRadius ?? (data.outerRadius ?? data.length) * 0.4}
                  onChange={(e) => onChange({ ...data, innerRadius: Math.min(Number(e.target.value), (data.outerRadius ?? data.length) - 0.2) })}
                  className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Haut. (m)</Label>
                <Input type="number" min={0.5} step={0.1} value={data.height}
                  onChange={(e) => onChange({ ...data, height: Number(e.target.value) })}
                  className="h-8 text-xs" />
              </div>
            </div>
          </div>
        );
      case "rect-semicircle":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {([ ["length", "Long."], ["width", "Larg."], ["height", "Haut."] ] as const).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{label} (m)</Label>
                  <Input type="number" min={0.5} step={0.1} value={data[key]}
                    onChange={(e) => onChange({ ...data, [key]: Number(e.target.value) })}
                    className="h-8 text-xs" />
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Côté demi-cercle</Label>
              <Select value={data.semiCircleSide ?? "east"} onValueChange={(v: any) => onChange({ ...data, semiCircleSide: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="east" className="text-xs">Est</SelectItem>
                  <SelectItem value="west" className="text-xs">Ouest</SelectItem>
                  <SelectItem value="north" className="text-xs">Nord</SelectItem>
                  <SelectItem value="south" className="text-xs">Sud</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 text-sm">
      {/* Shape indicator */}
      <div className="text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-1.5 text-center capitalize">
        Forme : {
          { square: "Carré", rectangle: "Rectangle", circle: "Cercle", triangle: "Triangle", hexagon: "Hexagone",
            "l-shape": "Forme en L", "u-shape": "Forme en U", "t-shape": "Forme en T", corridor: "Couloir", polygon: "Polygone",
            ellipse: "Ellipse", arc: "Secteur / Arc", "rounded-rect": "Rect. arrondi", ring: "Anneau", "rect-semicircle": "Rect. + demi-cercle"
          }[data.shape] ?? data.shape
        }
      </div>

      {/* Dimensions */}
      <div>
        <h3 className="font-semibold mb-3">Dimensions</h3>
        {renderDimensionInputs()}
      </div>

      {/* Selected wall material */}
      {selectedWall && (
        <div className="animate-in fade-in slide-in-from-top-2">
          <h3 className="font-semibold mb-3">{getWallLabel(data.shape, selectedWall)}</h3>
          <div className="space-y-1">
            <Label className="text-xs">Matériau</Label>
            <Select
              value={data.wallMaterials[selectedWall] ?? data.wallMaterial}
              onValueChange={(v) =>
                onChange({
                  ...data,
                  wallMaterials: { ...data.wallMaterials, [selectedWall]: v },
                })
              }
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {materialOptions.map(([key, mat]) => (
                  <SelectItem key={key} value={key} className="text-xs">
                    {mat.name} (α={mat.absorptionCoeff})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Selected element */}
      {el && (
        <div className="animate-in fade-in slide-in-from-top-2">
          <h3 className="font-semibold mb-3">{el.type === "door" ? "Porte" : "Fenêtre"}</h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Largeur (m)</Label>
              <Input type="number" min={0.3} step={0.1} value={el.width}
                onChange={(e) => onUpdateElement(el.id, { width: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hauteur (m)</Label>
              <Input type="number" min={0.3} step={0.1} value={el.height}
                onChange={(e) => onUpdateElement(el.id, { height: Number(e.target.value) })}
                className="h-8 text-xs" />
            </div>
          </div>
          {/* Position along wall */}
          {(() => {
            const wallLens = getWallLengths(data);
            const wallLen = wallLens[el.wall] ?? 1;
            const distFromCorner = el.position * wallLen;
            return (
              <div className="mt-2 space-y-1">
                <Label className="text-xs">Position depuis le coin (m)</Label>
                <Input
                  type="number"
                  min={0}
                  max={wallLen}
                  step={0.05}
                  value={Number(distFromCorner.toFixed(2))}
                  onChange={(e) => {
                    const dist = Math.max(0, Math.min(wallLen, Number(e.target.value)));
                    onUpdateElement(el.id, { position: dist / wallLen });
                  }}
                  className="h-8 text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                  Mur : {getWallLabel(data.shape, el.wall)} ({wallLen.toFixed(2)} m)
                </p>
              </div>
            );
          })()}
        </div>
      )}

      {/* Floor & Ceiling materials */}
      <div>
        <h3 className="font-semibold mb-3">Sol & Plafond</h3>
        <div className="space-y-3">
          {([ ["floorMaterial", "Sol"], ["ceilingMaterial", "Plafond"] ] as const).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label className="text-xs">{label}</Label>
              <Select value={data[key]} onValueChange={(v) => onChange({ ...data, [key]: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {materialOptions.map(([k, mat]) => (
                    <SelectItem key={k} value={k} className="text-xs">
                      {mat.name} (α={mat.absorptionCoeff})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
