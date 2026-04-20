import { useParams, useNavigate } from "react-router-dom";
import { useProjects } from "@/contexts/ProjectContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, Download } from "lucide-react";
import { generateAcousticReport } from "@/lib/pdfReport";
import { motion } from "framer-motion";
import AppLayout from "@/components/AppLayout";
import RoomEditor from "@/components/RoomEditor/RoomEditor";
import type { RoomEditorData, FloorRoom } from "@/components/RoomEditor/types";
import { getWallIds } from "@/components/RoomEditor/types";
import { useCallback, useRef } from "react";

function buildRoomDataFromProject(project: any): RoomEditorData {
  const shape = project.roomShape ?? "rectangle";
  const wallIds = getWallIds(shape);
  const existingWallMaterials = project.wallMaterials ?? {};
  const wallMaterials: Record<string, string> = {};
  for (const wid of wallIds) {
    wallMaterials[wid] = existingWallMaterials[wid] ?? project.wallMaterial;
  }
  return {
    shape,
    length: project.roomLength,
    width: project.roomWidth,
    height: project.roomHeight,
    radius: project.radius,
    sideA: project.sideA,
    sideB: project.sideB,
    sideC: project.sideC,
    hexSide: project.hexSide,
    mainLength: project.mainLength,
    mainWidth: project.mainWidth,
    wingLength: project.wingLength,
    wingWidth: project.wingWidth,
    wingDepth: project.wingDepth,
    radiusX: project.radiusX,
    radiusY: project.radiusY,
    arcRadius: project.arcRadius,
    arcAngle: project.arcAngle,
    cornerRadius: project.cornerRadius,
    outerRadius: project.outerRadius,
    innerRadius: project.innerRadius,
    semiCircleSide: project.semiCircleSide,
    wallMaterial: project.wallMaterial,
    floorMaterial: project.floorMaterial,
    ceilingMaterial: project.ceilingMaterial,
    wallMaterials: wallMaterials as any,
    elements: project.elements ?? [],
  };
}

const RoomEditorPage = () => {
  const { id } = useParams();
  const { getProject, updateProject } = useProjects();
  const navigate = useNavigate();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const project = getProject(id!);

  // Build initial rooms from project data
  const buildInitialRooms = (): FloorRoom[] => {
    if (!project) return [];

    // If project already has rooms array, use it
    if (project.rooms && project.rooms.length > 0) {
      return project.rooms;
    }

    // Migrate legacy single-room project to multi-room format
    const data = buildRoomDataFromProject(project);
    return [
      {
        id: crypto.randomUUID(),
        name: "Pièce principale",
        offsetX: 0,
        offsetY: 0,
        data,
        measurements: (project as any).measurements ?? {},
        drawingShapes: (project as any).drawingShapes ?? [],
      },
    ];
  };

  const handleSaveRooms = useCallback(
    (rooms: FloorRoom[]) => {
      if (!project) return;
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        // Save rooms array and also sync first room's data to legacy fields for backward compat
        const firstRoom = rooms[0];
        updateProject({
          ...project,
          rooms,
          roomLength: firstRoom?.data.length ?? project.roomLength,
          roomWidth: firstRoom?.data.width ?? project.roomWidth,
          roomHeight: firstRoom?.data.height ?? project.roomHeight,
          radius: firstRoom?.data.radius,
          sideA: firstRoom?.data.sideA,
          sideB: firstRoom?.data.sideB,
          sideC: firstRoom?.data.sideC,
          hexSide: firstRoom?.data.hexSide,
          wallMaterial: firstRoom?.data.wallMaterial ?? project.wallMaterial,
          floorMaterial: firstRoom?.data.floorMaterial ?? project.floorMaterial,
          ceilingMaterial: firstRoom?.data.ceilingMaterial ?? project.ceilingMaterial,
          wallMaterials: firstRoom?.data.wallMaterials,
          elements: firstRoom?.data.elements,
          measurements: firstRoom?.measurements,
        } as any);
      }, 300);
    },
    [project, updateProject]
  );

  if (!project) {
    return (
      <AppLayout>
        <div className="p-8 text-center">
          <p className="text-muted-foreground">Projet introuvable.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard")} className="mt-4">Retour</Button>
        </div>
      </AppLayout>
    );
  }

  const initialRooms = buildInitialRooms();

  return (
    <AppLayout>
      <div className="p-4 lg:p-6 h-[calc(100vh-2rem)] flex flex-col">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 mb-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/projects/${id}`)} className="gap-1.5">
            <ArrowLeft className="w-4 h-4" />
            Retour
          </Button>
          <div className="flex-1 flex items-center gap-2">
            <h1 className="text-lg font-bold">{project.name} — Éditeur 2D</h1>
            <Button variant="outline" size="sm" onClick={() =>
 generateAcousticReport(project)
} className="gap-1.5 border-border/50 ml-auto">
              <Download className="w-4 h-4" />
              Export PDF
            </Button>
            {project.projectType === "pdf" && (
              <span className="inline-flex items-center gap-1 text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full">
                <FileText className="w-3 h-3" />
                PDF
              </span>
            )}
          </div>
        </motion.div>
        <div className="flex-1 min-h-0">
          <RoomEditor
            initialRooms={initialRooms}
            onSaveRooms={handleSaveRooms}
            pdfDataUrl={project.projectType === "pdf" ? project.pdfDataUrl : undefined}
          />
        </div>
      </div>
    </AppLayout>
  );
};

export default RoomEditorPage;
