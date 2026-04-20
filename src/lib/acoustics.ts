import { MATERIALS, type Project } from "@/contexts/ProjectContext";

export interface AcousticAnalysis {
  volume: number;
  totalSurfaceArea: number;
  totalAbsorption: number;
  reverberationTime: number;
  rating: "excellent" | "bon" | "moyen" | "mauvais";
  recommendations: string[];
}

export function analyzeAcoustics(project: Project): AcousticAnalysis {
  const { roomLength: l, roomWidth: w, roomHeight: h } = project;
  const volume = l * w * h;

  const floorArea = l * w;
  const ceilingArea = l * w;
  const wallArea = 2 * (l * h) + 2 * (w * h);

  const totalSurfaceArea = floorArea + ceilingArea + wallArea;

  const wallCoeff = MATERIALS[project.wallMaterial]?.absorptionCoeff ?? 0.05;
  const floorCoeff = MATERIALS[project.floorMaterial]?.absorptionCoeff ?? 0.05;
  const ceilingCoeff = MATERIALS[project.ceilingMaterial]?.absorptionCoeff ?? 0.05;

  const totalAbsorption =
    wallArea * wallCoeff + floorArea * floorCoeff + ceilingArea * ceilingCoeff;

  // Sabine formula: RT60 = 0.161 * V / A
  const reverberationTime = totalAbsorption > 0 ? (0.161 * volume) / totalAbsorption : 99;

  let rating: AcousticAnalysis["rating"];
  if (reverberationTime <= 0.6) rating = "excellent";
  else if (reverberationTime <= 1.0) rating = "bon";
  else if (reverberationTime <= 1.8) rating = "moyen";
  else rating = "mauvais";

  const recommendations: string[] = [];

  if (reverberationTime > 1.0) {
    if (floorCoeff < 0.2) {
      recommendations.push("Ajoutez de la moquette ou un tapis épais pour réduire les réflexions au sol.");
    }
    if (wallCoeff < 0.15) {
      recommendations.push("Installez des panneaux acoustiques ou des rideaux lourds sur les murs.");
    }
    if (ceilingCoeff < 0.15) {
      recommendations.push("Envisagez un plafond suspendu avec des dalles acoustiques absorbantes.");
    }
    if (volume > 100) {
      recommendations.push("Pour les grands volumes, pensez à ajouter des baffles acoustiques suspendus.");
    }
  }

  if (reverberationTime > 1.5) {
    recommendations.push("Ajoutez du mobilier rembourré (canapés, fauteuils) pour augmenter l'absorption.");
    recommendations.push("Utilisez de la laine minérale derrière les parements pour un traitement en profondeur.");
  }

  if (reverberationTime <= 0.4 && volume > 30) {
    recommendations.push("La pièce pourrait sembler trop mate. Envisagez de réduire légèrement les matériaux absorbants.");
  }

  if (recommendations.length === 0) {
    recommendations.push("L'acoustique de cette pièce est excellente. Aucune modification majeure nécessaire.");
  }

  return {
    volume: Math.round(volume * 100) / 100,
    totalSurfaceArea: Math.round(totalSurfaceArea * 100) / 100,
    totalAbsorption: Math.round(totalAbsorption * 100) / 100,
    reverberationTime: Math.round(reverberationTime * 100) / 100,
    rating,
    recommendations,
  };
}
