import { useState, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useProjects, MATERIALS, ProjectType } from "@/contexts/ProjectContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, FileUp, PenTool, Upload, FileText, Square, RectangleHorizontal, Circle, Triangle, Hexagon, CornerDownRight, Columns3, ArrowUpDown, MoveHorizontal, Spline, Ellipsis, PieChart, RectangleEllipsis, CircleDot, Combine } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import type { RoomShape } from "@/components/RoomEditor/types";
import { Slider } from "@/components/ui/slider";

const SHAPE_OPTIONS: { id: RoomShape; label: string; icon: typeof Square; desc: string }[] = [
  { id: "square", label: "Carré", icon: Square, desc: "Longueur du côté" },
  { id: "rectangle", label: "Rectangle", icon: RectangleHorizontal, desc: "Longueur × Largeur" },
  { id: "circle", label: "Cercle", icon: Circle, desc: "Rayon ou diamètre" },
  { id: "ellipse", label: "Ellipse", icon: Ellipsis, desc: "Rayon X × Rayon Y" },
  { id: "arc", label: "Secteur / Arc", icon: PieChart, desc: "Rayon + angle" },
  { id: "rounded-rect", label: "Rect. arrondi", icon: RectangleEllipsis, desc: "Coins arrondis" },
  { id: "ring", label: "Anneau", icon: CircleDot, desc: "Rayon ext. + int." },
  { id: "rect-semicircle", label: "Rect. + demi-cercle", icon: Combine, desc: "Rectangle + arc" },
  { id: "triangle", label: "Triangle", icon: Triangle, desc: "3 côtés ou base + hauteur" },
  { id: "hexagon", label: "Hexagone", icon: Hexagon, desc: "Longueur du côté" },
  { id: "l-shape", label: "Forme en L", icon: CornerDownRight, desc: "Corps + aile" },
  { id: "u-shape", label: "Forme en U", icon: Columns3, desc: "Corps + 2 ailes" },
  { id: "t-shape", label: "Forme en T", icon: ArrowUpDown, desc: "Corps + traverse" },
  { id: "corridor", label: "Couloir", icon: MoveHorizontal, desc: "Long et étroit" },
  { id: "polygon", label: "Polygone libre", icon: Spline, desc: "Tracé personnalisé" },
];

const NewProject = () => {
  const { user } = useAuth();
  const { createProject } = useProjects();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [projectType, setProjectType] = useState<ProjectType | null>(null);
  const [roomShape, setRoomShape] = useState<RoomShape>("rectangle");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [roomLength, setRoomLength] = useState(5);
  const [roomWidth, setRoomWidth] = useState(4);
  const [roomHeight, setRoomHeight] = useState(2.5);
  const [radius, setRadius] = useState(3);
  const [sideA, setSideA] = useState(5);
  const [sideB, setSideB] = useState(4);
  const [sideC, setSideC] = useState(6);
  const [hexSide, setHexSide] = useState(3);
  // Composite shape dims
  const [mainLength, setMainLength] = useState(8);
  const [mainWidth, setMainWidth] = useState(4);
  const [wingLength, setWingLength] = useState(4);
  const [wingWidth, setWingWidth] = useState(3);
  const [wingDepth, setWingDepth] = useState(4);
  // New shape dims
  const [radiusX, setRadiusX] = useState(4);
  const [radiusY, setRadiusY] = useState(2.5);
  const [arcRadius, setArcRadius] = useState(4);
  const [arcAngle, setArcAngle] = useState(90);
  const [cornerRadius, setCornerRadius] = useState(1);
  const [outerRadius, setOuterRadius] = useState(4);
  const [innerRadius, setInnerRadius] = useState(1.5);
  const [semiCircleSide, setSemiCircleSide] = useState<"east" | "west" | "north" | "south">("east");

  const [wallMaterial, setWallMaterial] = useState("platre");
  const [floorMaterial, setFloorMaterial] = useState("parquet");
  const [ceilingMaterial, setCeilingMaterial] = useState("platre");
  const [pdfDataUrl, setPdfDataUrl] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string>("");

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("Veuillez sélectionner un fichier PDF.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Le fichier est trop volumineux (max 10 Mo).");
      return;
    }
    setPdfFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setPdfDataUrl(reader.result as string);
      toast.success("PDF importé avec succès !");
    };
    reader.readAsDataURL(file);
  };

  const getComputedDimensions = () => {
    switch (roomShape) {
      case "square":
        return { roomLength, roomWidth: roomLength };
      case "circle":
        return { roomLength: radius * 2, roomWidth: radius * 2 };
      case "ellipse":
        return { roomLength: radiusX * 2, roomWidth: radiusY * 2 };
      case "arc":
        return { roomLength: arcRadius * 2, roomWidth: arcRadius * 2 };
      case "rounded-rect":
        return { roomLength, roomWidth };
      case "ring":
        return { roomLength: outerRadius * 2, roomWidth: outerRadius * 2 };
      case "rect-semicircle": {
        const extra = semiCircleSide === "east" || semiCircleSide === "west" ? roomWidth / 2 : roomLength / 2;
        const l = semiCircleSide === "east" || semiCircleSide === "west" ? roomLength + extra : roomLength;
        const w = semiCircleSide === "north" || semiCircleSide === "south" ? roomWidth + extra : roomWidth;
        return { roomLength: l, roomWidth: w };
      }
      case "triangle": {
        const s = (sideA + sideB + sideC) / 2;
        const area = Math.sqrt(Math.max(0, s * (s - sideA) * (s - sideB) * (s - sideC)));
        const h = (2 * area) / sideA;
        return { roomLength: sideA, roomWidth: Math.round(h * 100) / 100 };
      }
      case "hexagon": {
        const w = hexSide * 2;
        const h = hexSide * Math.sqrt(3);
        return { roomLength: Math.round(w * 100) / 100, roomWidth: Math.round(h * 100) / 100 };
      }
      case "l-shape":
        return { roomLength: mainLength, roomWidth: mainWidth + wingWidth };
      case "u-shape":
        return { roomLength: mainLength, roomWidth: wingDepth + mainWidth };
      case "t-shape":
        return { roomLength: wingLength, roomWidth: mainWidth + wingWidth };
      case "corridor":
        return { roomLength, roomWidth };
      default:
        return { roomLength, roomWidth };
    }
  };

  const getFloorAreaPreview = () => {
    switch (roomShape) {
      case "square": return roomLength * roomLength;
      case "rectangle": return roomLength * roomWidth;
      case "circle": return Math.PI * radius * radius;
      case "ellipse": return Math.PI * radiusX * radiusY;
      case "arc": return (arcAngle / 360) * Math.PI * arcRadius * arcRadius;
      case "rounded-rect": {
        const cr = Math.min(cornerRadius, roomLength / 2, roomWidth / 2);
        return roomLength * roomWidth - (4 - Math.PI) * cr * cr;
      }
      case "ring": return Math.PI * (outerRadius * outerRadius - innerRadius * innerRadius);
      case "rect-semicircle": {
        const r = (semiCircleSide === "east" || semiCircleSide === "west") ? roomWidth / 2 : roomLength / 2;
        return roomLength * roomWidth + (Math.PI * r * r) / 2;
      }
      case "triangle": {
        const s = (sideA + sideB + sideC) / 2;
        return Math.sqrt(Math.max(0, s * (s - sideA) * (s - sideB) * (s - sideC)));
      }
      case "hexagon": return (3 * Math.sqrt(3) / 2) * hexSide * hexSide;
      case "l-shape": return mainLength * mainWidth + wingLength * wingWidth;
      case "u-shape": return mainLength * mainWidth + 2 * wingWidth * wingDepth;
      case "t-shape": return mainLength * mainWidth + wingLength * wingWidth;
      case "corridor": return roomLength * roomWidth;
      default: return roomLength * roomWidth;
    }
  };

  const handleCreate = () => {
    if (!user || !projectType) return;
    const dims = getComputedDimensions();
    const project = createProject({
      userId: user.id,
      name,
      description,
      projectType,
      roomShape,
      pdfDataUrl: projectType === "pdf" ? pdfDataUrl ?? undefined : undefined,
      roomLength: dims.roomLength,
      roomWidth: dims.roomWidth,
      roomHeight,
      radius: roomShape === "circle" ? radius : undefined,
      sideA: roomShape === "triangle" ? sideA : undefined,
      sideB: roomShape === "triangle" ? sideB : undefined,
      sideC: roomShape === "triangle" ? sideC : undefined,
      hexSide: roomShape === "hexagon" ? hexSide : undefined,
      mainLength: ["l-shape", "u-shape", "t-shape"].includes(roomShape) ? mainLength : undefined,
      mainWidth: ["l-shape", "u-shape", "t-shape"].includes(roomShape) ? mainWidth : undefined,
      wingLength: ["l-shape", "t-shape"].includes(roomShape) ? wingLength : undefined,
      wingWidth: ["l-shape", "u-shape", "t-shape"].includes(roomShape) ? wingWidth : undefined,
      wingDepth: roomShape === "u-shape" ? wingDepth : undefined,
      radiusX: roomShape === "ellipse" ? radiusX : undefined,
      radiusY: roomShape === "ellipse" ? radiusY : undefined,
      arcRadius: roomShape === "arc" ? arcRadius : undefined,
      arcAngle: roomShape === "arc" ? arcAngle : undefined,
      cornerRadius: roomShape === "rounded-rect" ? cornerRadius : undefined,
      outerRadius: roomShape === "ring" ? outerRadius : undefined,
      innerRadius: roomShape === "ring" ? innerRadius : undefined,
      semiCircleSide: roomShape === "rect-semicircle" ? semiCircleSide : undefined,
      wallMaterial,
      floorMaterial,
      ceilingMaterial,
    });
    toast.success("Projet créé avec succès !");
    navigate(`/projects/${project.id}/editor`);
  };

  const isPdf = projectType === "pdf";
  const materialOptions = Object.entries(MATERIALS);

  const getStepLabel = () => {
    if (step === 0) return "Choisissez comment créer votre projet.";
    if (step === 1) return "Informations du projet.";
    if (step === 1.5) return "Choisissez la forme de la pièce.";
    if (step === 2) return "Entrez les dimensions.";
    if (step === 3) return "Choisissez les matériaux.";
    return "";
  };

  const floorArea = getFloorAreaPreview();
  const volume = floorArea * roomHeight;

  const renderDimensionInputs = () => {
    switch (roomShape) {
      case "square":
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Côté</Label><Input type="number" min={0.5} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "rectangle":
        return (
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2"><Label>Longueur</Label><Input type="number" min={0.5} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Largeur</Label><Input type="number" min={0.5} step={0.1} value={roomWidth} onChange={(e) => setRoomWidth(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "circle":
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Rayon</Label><Input type="number" min={0.5} step={0.1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "ellipse":
        return (
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2"><Label>Rayon X</Label><Input type="number" min={0.5} step={0.1} value={radiusX} onChange={(e) => setRadiusX(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Rayon Y</Label><Input type="number" min={0.5} step={0.1} value={radiusY} onChange={(e) => setRadiusY(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "arc":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Rayon</Label><Input type="number" min={0.5} step={0.1} value={arcRadius} onChange={(e) => setArcRadius(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2">
              <Label>Angle du secteur : {arcAngle}°</Label>
              <Slider min={30} max={350} step={5} value={[arcAngle]} onValueChange={(v) => setArcAngle(v[0])} />
            </div>
          </div>
        );
      case "rounded-rect":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Longueur</Label><Input type="number" min={1} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Largeur</Label><Input type="number" min={1} step={0.1} value={roomWidth} onChange={(e) => setRoomWidth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2">
              <Label>Rayon des coins : {cornerRadius} m</Label>
              <Slider min={0.1} max={Math.min(roomLength / 2, roomWidth / 2)} step={0.1} value={[cornerRadius]} onValueChange={(v) => setCornerRadius(v[0])} />
            </div>
          </div>
        );
      case "ring":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Rayon ext.</Label><Input type="number" min={1} step={0.1} value={outerRadius} onChange={(e) => setOuterRadius(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Rayon int.</Label><Input type="number" min={0.2} step={0.1} value={innerRadius} onChange={(e) => setInnerRadius(Math.min(Number(e.target.value), outerRadius - 0.2))} /></div>
              <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
            </div>
          </div>
        );
      case "rect-semicircle":
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Rectangle avec un demi-cercle attaché</p>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Longueur</Label><Input type="number" min={1} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Largeur</Label><Input type="number" min={1} step={0.1} value={roomWidth} onChange={(e) => setRoomWidth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2">
              <Label>Côté du demi-cercle</Label>
              <Select value={semiCircleSide} onValueChange={(v: any) => setSemiCircleSide(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="east">Est (droite)</SelectItem>
                  <SelectItem value="west">Ouest (gauche)</SelectItem>
                  <SelectItem value="north">Nord (haut)</SelectItem>
                  <SelectItem value="south">Sud (bas)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      case "triangle":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Côté A</Label><Input type="number" min={0.5} step={0.1} value={sideA} onChange={(e) => setSideA(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Côté B</Label><Input type="number" min={0.5} step={0.1} value={sideB} onChange={(e) => setSideB(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Côté C</Label><Input type="number" min={0.5} step={0.1} value={sideC} onChange={(e) => setSideC(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2"><Label>Hauteur de la pièce</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "hexagon":
        return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Côté</Label><Input type="number" min={0.5} step={0.1} value={hexSide} onChange={(e) => setHexSide(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "l-shape":
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Corps principal + aile en L</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Corps - Longueur</Label><Input type="number" min={1} step={0.1} value={mainLength} onChange={(e) => setMainLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Corps - Largeur</Label><Input type="number" min={1} step={0.1} value={mainWidth} onChange={(e) => setMainWidth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Aile - Longueur</Label><Input type="number" min={1} step={0.1} value={wingLength} onChange={(e) => setWingLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Aile - Largeur</Label><Input type="number" min={1} step={0.1} value={wingWidth} onChange={(e) => setWingWidth(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "u-shape":
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Corps + 2 ailes latérales</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Largeur totale</Label><Input type="number" min={2} step={0.1} value={mainLength} onChange={(e) => setMainLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Prof. fond</Label><Input type="number" min={1} step={0.1} value={mainWidth} onChange={(e) => setMainWidth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Prof. ailes</Label><Input type="number" min={1} step={0.1} value={wingDepth} onChange={(e) => setWingDepth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Larg. ailes</Label><Input type="number" min={0.5} step={0.1} value={wingWidth} onChange={(e) => setWingWidth(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "t-shape":
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Corps vertical + traverse horizontale</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Corps - Largeur</Label><Input type="number" min={1} step={0.1} value={mainLength} onChange={(e) => setMainLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Corps - Profondeur</Label><Input type="number" min={1} step={0.1} value={mainWidth} onChange={(e) => setMainWidth(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Traverse - Longueur</Label><Input type="number" min={1} step={0.1} value={wingLength} onChange={(e) => setWingLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Traverse - Largeur</Label><Input type="number" min={0.5} step={0.1} value={wingWidth} onChange={(e) => setWingWidth(Number(e.target.value))} /></div>
            </div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      case "corridor":
        return (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Espace long et étroit</p>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2"><Label>Longueur</Label><Input type="number" min={2} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Largeur</Label><Input type="number" min={0.5} max={3} step={0.1} value={roomWidth} onChange={(e) => setRoomWidth(Math.min(3, Number(e.target.value)))} /></div>
              <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
            </div>
          </div>
        );
      case "polygon":
        return (
          <div className="space-y-3">
            <div className="bg-accent/5 border border-accent/20 rounded-lg p-3 text-sm text-muted-foreground">
              Le polygone sera éditable dans l'éditeur 2D. Vous pourrez cliquer pour placer les sommets.
            </div>
            <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-2xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/dashboard")} className="mb-6 gap-2">
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Button>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold mb-1">Nouveau projet</h1>
          <p className="text-muted-foreground mb-8">{getStepLabel()}</p>

          {/* Progress */}
          {step > 0 && (
            <div className="flex gap-2 mb-8">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    s <= (step === 1.5 ? 1 : step) ? "gradient-accent" : "bg-muted"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Step 0: Choose project type */}
          {step === 0 && (
            <motion.div key="step0" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold mb-4">Comment souhaitez-vous créer votre projet ?</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={() => { setProjectType("pdf"); setStep(1); }}
                  className="group text-left elevated-card rounded-xl p-6 border-2 border-transparent transition-all hover:border-accent/50"
                >
                  <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4 group-hover:bg-accent/20 transition-colors">
                    <FileUp className="w-6 h-6 text-accent" />
                  </div>
                  <h3 className="font-semibold mb-1">Importer un plan PDF</h3>
                  <p className="text-sm text-muted-foreground">Importez un plan existant et placez les éléments par-dessus.</p>
                </button>
                <button
                  onClick={() => { setProjectType("manual"); setStep(1); }}
                  className="group text-left elevated-card rounded-xl p-6 border-2 border-transparent transition-all hover:border-accent/50"
                >
                  <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4 group-hover:bg-accent/20 transition-colors">
                    <PenTool className="w-6 h-6 text-accent" />
                  </div>
                  <h3 className="font-semibold mb-1">Créer un plan manuellement</h3>
                  <p className="text-sm text-muted-foreground">Choisissez une forme et dessinez dans l'éditeur 2D.</p>
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 1: Project info */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold mb-4">Informations du projet</h2>
              <div className="space-y-2">
                <Label>Nom du projet</Label>
                <Input placeholder="Ex: Bureau principal" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Informations d’usage et environnement</Label>
                <Textarea 
  placeholder="Ex: Chambre pour couple avec enfant, environnement calme..." 
  value={description}
  onChange={(e) => setDescription(e.target.value)}
/>
              </div>

              {isPdf && (
                <div className="space-y-3 pt-2">
                  <Label>Plan PDF</Label>
                  <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
                  {!pdfDataUrl ? (
                    <button onClick={() => fileInputRef.current?.click()} className="w-full border-2 border-dashed border-muted-foreground/25 rounded-xl p-8 flex flex-col items-center gap-3 hover:border-accent/50 transition-colors">
                      <Upload className="w-8 h-8 text-muted-foreground/50" />
                      <span className="text-sm text-muted-foreground">Cliquez pour importer un PDF (max 10 Mo)</span>
                    </button>
                  ) : (
                    <div className="border border-border rounded-xl overflow-hidden">
                      <div className="flex items-center gap-3 px-4 py-3 bg-muted/50">
                        <FileText className="w-5 h-5 text-accent" />
                        <span className="text-sm font-medium flex-1 truncate">{pdfFileName}</span>
                        <Button variant="ghost" size="sm" onClick={() => { setPdfDataUrl(null); setPdfFileName(""); }}>Supprimer</Button>
                      </div>
                      <div className="h-64 bg-muted/30">
                        <iframe src={pdfDataUrl} className="w-full h-full" title="Aperçu du plan PDF" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(0)} className="gap-2">
                  <ArrowLeft className="w-4 h-4" /> Précédent
                </Button>
                <Button
                  onClick={() => {
createProject({
  name: name,
  description: description,
  userId: user.id
} as any);
  setStep(isPdf ? 2 : 1.5);
}}

 
                >
                  Suivant <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 1.5: Shape selection (manual only) */}
          {step === 1.5 && (
            <motion.div key="step1.5" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold mb-4">Forme de la pièce</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {SHAPE_OPTIONS.map((opt) => {
                  const IconComp = opt.icon;
                  const selected = roomShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => setRoomShape(opt.id)}
                      className={`group text-left elevated-card rounded-xl p-4 border-2 transition-all ${
                        selected ? "border-accent bg-accent/5" : "border-transparent hover:border-accent/30"
                      }`}
                    >
                      <IconComp className={`w-8 h-8 mb-2 ${selected ? "text-accent" : "text-muted-foreground group-hover:text-accent/70"} transition-colors`} />
                      <p className="font-medium text-sm">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-between pt-2">
                <Button variant="outline" onClick={() => setStep(1)} className="gap-2">
                  <ArrowLeft className="w-4 h-4" /> Précédent
                </Button>
                <Button onClick={() => setStep(2)} className="gap-2">
                  Suivant <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Dimensions */}
          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold mb-4">Dimensions de la pièce (en mètres)</h2>
              {isPdf && (
                <div className="bg-accent/5 border border-accent/20 rounded-lg p-3 text-sm text-muted-foreground">
                  Entrez les dimensions réelles de la pièce visible sur votre plan PDF.
                </div>
              )}

              {isPdf ? (
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2"><Label>Longueur</Label><Input type="number" min={0.5} step={0.1} value={roomLength} onChange={(e) => setRoomLength(Number(e.target.value))} /></div>
                  <div className="space-y-2"><Label>Largeur</Label><Input type="number" min={0.5} step={0.1} value={roomWidth} onChange={(e) => setRoomWidth(Number(e.target.value))} /></div>
                  <div className="space-y-2"><Label>Hauteur</Label><Input type="number" min={0.5} step={0.1} value={roomHeight} onChange={(e) => setRoomHeight(Number(e.target.value))} /></div>
                </div>
              ) : (
                renderDimensionInputs()
              )}

              <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground space-y-1">
                <div>Surface au sol : <span className="font-mono font-medium text-foreground">{floorArea.toFixed(1)} m²</span></div>
                <div>Volume : <span className="font-mono font-medium text-foreground">{volume.toFixed(1)} m³</span></div>
              </div>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(isPdf ? 1 : 1.5)} className="gap-2">
                  <ArrowLeft className="w-4 h-4" /> Précédent
                </Button>
                <Button onClick={() => setStep(3)} className="gap-2">
                  Suivant <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Materials */}
          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold mb-4">Matériaux des surfaces</h2>
              {[
                { label: "Murs", value: wallMaterial, onChange: setWallMaterial },
                { label: "Sol", value: floorMaterial, onChange: setFloorMaterial },
                { label: "Plafond", value: ceilingMaterial, onChange: setCeilingMaterial },
              ].map((field) => (
                <div key={field.label} className="space-y-2">
                  <Label>{field.label}</Label>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {materialOptions.map(([key, mat]) => (
                        <SelectItem key={key} value={key}>{mat.name} (α = {mat.absorptionCoeff})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
              <div className="flex justify-between pt-4">
                <Button variant="outline" onClick={() => setStep(2)} className="gap-2">
                  <ArrowLeft className="w-4 h-4" /> Précédent
                </Button>
                <Button onClick={handleCreate} className="gap-2">
                  Créer et ouvrir l'éditeur <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
};

export default NewProject;
