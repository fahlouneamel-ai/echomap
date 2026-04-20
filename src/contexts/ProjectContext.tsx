import { useState, createContext, useContext, ReactNode, useEffect } from "react";
import type { RoomShape, FloorRoom } from "@/components/RoomEditor/types";

export interface RoomMaterial {
  name: string;
  absorptionCoeff: number;
}

export const MATERIALS: Record<string, RoomMaterial> = {
  beton: { name: "Béton brut", absorptionCoeff: 0.02 },
  brique: { name: "Brique", absorptionCoeff: 0.03 },
  platre: { name: "Plâtre", absorptionCoeff: 0.05 },
  bois: { name: "Bois (panneau)", absorptionCoeff: 0.10 },
  moquette: { name: "Moquette épaisse", absorptionCoeff: 0.55 },
  carrelage: { name: "Carrelage", absorptionCoeff: 0.02 },
  parquet: { name: "Parquet", absorptionCoeff: 0.07 },
  rideau: { name: "Rideau lourd", absorptionCoeff: 0.50 },
  acoustique: { name: "Panneau acoustique", absorptionCoeff: 0.85 },
  verre: { name: "Verre", absorptionCoeff: 0.04 },
  laine: { name: "Laine minérale", absorptionCoeff: 0.70 },
  liege: { name: "Liège", absorptionCoeff: 0.15 },
};

export type ProjectType = "manual" | "pdf";

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string;
  createdAt: string;
  projectType: ProjectType;
  roomShape: RoomShape;
  pdfDataUrl?: string;
  roomLength: number;
  roomWidth: number;
  roomHeight: number;
  radius?: number;
  sideA?: number;
  sideB?: number;
  sideC?: number;
  hexSide?: number;
  // Composite shape dimensions
  mainLength?: number;
  mainWidth?: number;
  wingLength?: number;
  wingWidth?: number;
  wingDepth?: number;
  // Advanced shapes
  radiusX?: number;
  radiusY?: number;
  arcRadius?: number;
  arcAngle?: number;
  cornerRadius?: number;
  outerRadius?: number;
  innerRadius?: number;
  semiCircleSide?: "east" | "west" | "north" | "south";
  wallMaterial: string;
  floorMaterial: string;
  ceilingMaterial: string;
  measurements?: Record<string, number>;
  rooms?: FloorRoom[];
}

interface ProjectContextType {
  projects: Project[];
  createProject: (project: Omit<Project, "id" | "createdAt">) => Project;
  updateProject: (project: Project) => void;
  deleteProject: (id: string) => void;
  getProject: (id: string) => Project | undefined;
}

const ProjectContext = createContext<ProjectContextType | null>(null);

export const useProjects = () => {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProjects must be used within ProjectProvider");
  return ctx;
};

export const ProjectProvider = ({ children }: { children: ReactNode }) => {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem("echomap_projects");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem("echomap_projects", JSON.stringify(projects));
  }, [projects]);

  const createProject = (data: Omit<Project, "id" | "createdAt">) => {
    const project: Project = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    setProjects((prev) => [...prev, project]);
    return project;
  };

  const updateProject = (project: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === project.id ? project : p)));
  };

  const deleteProject = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const getProject = (id: string) => projects.find((p) => p.id === id);

  return (
    <ProjectContext.Provider value={{ projects, createProject, updateProject, deleteProject, getProject }}>
      {children}
    </ProjectContext.Provider>
  );
};
