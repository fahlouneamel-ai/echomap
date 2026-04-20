import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { MATERIALS, type Project } from "@/contexts/ProjectContext";
import { analyzeAcoustics } from "@/lib/acoustics";
import type { FloorRoom } from "@/components/RoomEditor/types";

// Color palette matching EchoMap brand
const COLORS = {
  navy: [18, 44, 90] as [number, number, number],
  darkBlue: [30, 58, 109] as [number, number, number],
  cyan: [0, 210, 211] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  lightGray: [200, 210, 225] as [number, number, number],
  green: [34, 197, 94] as [number, number, number],
  yellow: [234, 179, 8] as [number, number, number],
  orange: [249, 115, 22] as [number, number, number],
  red: [239, 68, 68] as [number, number, number],
  muted: [140, 160, 185] as [number, number, number],
};

function getDbColor(db: number): [number, number, number] {
  if (db <= 40) return COLORS.green;
  if (db <= 55) return COLORS.yellow;
  if (db <= 70) return COLORS.orange;
  return COLORS.red;
}

function getRatingLabel(rating: string): string {
  const map: Record<string, string> = {
    excellent: "Excellent",
    bon: "Bon",
    moyen: "Moyen",
    mauvais: "Mauvais",
  };
  return map[rating] ?? rating;
}

function drawHeader(doc: jsPDF, projectName: string) {
  const w = doc.internal.pageSize.getWidth();
  // Header bar
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, w, 32, "F");
  doc.setFillColor(...COLORS.cyan);
  doc.rect(0, 32, w, 2, "F");

  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.text("EchoMap", 14, 16);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Rapport d'analyse acoustique", 14, 24);

  doc.setFontSize(10);
  doc.text(projectName, w - 14, 16, { align: "right" });
  doc.setFontSize(8);
  doc.text(new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), w - 14, 24, { align: "right" });
}

function drawFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, h - 14, w, 14, "F");
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(7);
  doc.text(`EchoMap - Rapport confidentiel`, 14, h - 5);
  doc.text(`Page ${pageNum} / ${totalPages}`, w - 14, h - 5, { align: "right" });
}

function sectionTitle(doc: jsPDF, y: number, title: string): number {
  doc.setFillColor(...COLORS.darkBlue);
  doc.roundedRect(14, y, doc.internal.pageSize.getWidth() - 28, 10, 2, 2, "F");
doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(title, 18, y + 7);
  doc.setFont("helvetica", "normal");
  return y + 16;
}

interface RecCategory {
  title: string;
  subtitle?: string;
  color: [number, number, number];
  items: string[];
}

function generateSmartRecommendations(
  measurements: { room: string; x: number; y: number; db: number }[],
  analysis: ReturnType<typeof analyzeAcoustics>
): RecCategory[] {
  if (measurements.length === 0) return [];

  const noisy = measurements.filter((m) => m.db > 70);
  const acceptable = measurements.filter((m) => m.db >= 50 && m.db <= 70);
  const low = measurements.filter((m) => m.db < 40);
  const categories: RecCategory[] = [];

  if (noisy.length > 0) {
    const rooms = [...new Set(noisy.map((m) => m.room))];
    const maxDb = Math.max(...noisy.map((m) => m.db));
    const items: string[] = [
      `${noisy.length} point(s) de mesure depassent 70 dB (max : ${maxDb} dB) dans ${rooms.join(", ")}. Installer des panneaux acoustiques absorbants (coefficient > 0.80) sur les parois les plus proches de ces zones.`,
      "Ajouter des baffles acoustiques suspendus au plafond pour reduire les reflexions sonores dans les zones critiques.",
      "Remplacer les surfaces reflechissantes (verre, beton, carrelage) par des materiaux a haute absorption tels que la laine minerale ou le liege.",
    ];
    if (maxDb > 85) {
      items.push("Niveau sonore tres eleve detecte (> 85 dB). Envisager un cloisonnement acoustique ou une isolation structurelle pour proteger les occupants.");
    }
    if (noisy.length > 3) {
      items.push("Plusieurs zones bruyantes detectees. Envisager une reorganisation de l'espace ou un repositionnement des sources de bruit pour une meilleure repartition sonore.");
    }
    categories.push({
      title: `Zones bruyantes (> 70 dB) - ${noisy.length} point(s)`,
      subtitle: `Pieces concernees : ${rooms.join(", ")}`,
      color: COLORS.red,
      items,
    });
  }

  if (acceptable.length > 0) {
    const avgDb = Math.round(acceptable.reduce((s, m) => s + m.db, 0) / acceptable.length);
    const items: string[] = [
      `${acceptable.length} point(s) dans la plage 50-70 dB (moyenne : ${avgDb} dB). Le confort acoustique est acceptable mais peut etre ameliore.`,
      "Pour reduire davantage le niveau sonore, ajouter des rideaux lourds aux fenetres et du mobilier rembourre pour augmenter l'absorption.",
    ];
    if (avgDb > 60) {
      items.push("La moyenne etant superieure a 60 dB, envisager l'ajout de moquette epaisse au sol et de panneaux muraux absorbants pour atteindre un meilleur confort.");
    }
    categories.push({
      title: `Zones acceptables (50-70 dB) - ${acceptable.length} point(s)`,
      color: COLORS.yellow,
      items,
    });
  }

  if (low.length > 0) {
    const rooms = [...new Set(low.map((m) => m.room))];
    const items: string[] = [
      `${low.length} point(s) avec un niveau inferieur a 40 dB dans ${rooms.join(", ")}. La couverture sonore est faible dans ces zones.`,
      "Ameliorer la distribution sonore en repositionnant les sources audio ou en ajoutant des reflecteurs strategiques sur les murs.",
      "Envisager l'installation de surfaces reflechissantes (panneaux rigides, verre) pour rediriger le son vers les zones sous-couvertes.",
    ];
    categories.push({
      title: `Zones a faible couverture (< 40 dB) - ${low.length} point(s)`,
      subtitle: `Pieces concernees : ${rooms.join(", ")}`,
      color: COLORS.green,
      items,
    });
  }

  // Ensure at least 3 recommendations total
  const totalItems = categories.reduce((s, c) => s + c.items.length, 0);
  if (totalItems < 3 && measurements.length > 0) {
    const generalItems: string[] = [];
    if (totalItems < 1) generalItems.push("Effectuer des mesures supplementaires pour obtenir une cartographie acoustique plus precise.");
    if (totalItems < 2) generalItems.push("Verifier l'etancheite des ouvertures (portes, fenetres) pour limiter les fuites sonores entre les pieces.");
    if (totalItems < 3) generalItems.push("Considerer un audit acoustique professionnel pour valider les resultats et affiner les solutions.");
    categories.push({
      title: "Recommandations generales",
      color: COLORS.cyan,
      items: generalItems,
    });
  }

  return categories;
}


function ensureSpace(doc: jsPDF, y: number, needed: number, projectName: string): number {
  if (y + needed > doc.internal.pageSize.getHeight() - 20) {
    doc.addPage();
    drawHeader(doc, projectName);
    return 42;
  }
  return y;
}

export function generateAcousticReport(project: Project) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const rooms: FloorRoom[] = project.rooms ?? [];
  const analysis = analyzeAcoustics(project);

  // ── Page 1: General info ──
  drawHeader(doc, project.name);
  let y = 42;

  // Project info
  y = sectionTitle(doc, y, "1. Informations generales");
doc.setTextColor(0, 0, 0);;
  doc.setFontSize(9);
  const infoRows = [
  ["Projet", project.name || "Nom non défini"],
["Description", project.description || "Aucune description"],
    ["Date de creation", new Date(project.createdAt).toLocaleDateString("fr-FR")],
    ["Type", project.projectType === "pdf" ? "Import PDF" : "Creation manuelle"],
    ["Forme", project.roomShape ?? "rectangle"],
    ["Dimensions", `${project.roomLength} x ${project.roomWidth} x ${project.roomHeight} m`],
    ["Volume", `${analysis.volume} m3`],
    ["Nombre de pieces", `${Math.max(rooms.length, 1)}`],
  ];

  autoTable(doc, {
    startY: y,
    head: [],
    body: infoRows,
    theme: "plain",
    styles: { fontSize: 9, textColor:[0, 0, 0], cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 45, textColor: COLORS.cyan },
      1: { cellWidth: "auto" },
    },
    didDrawPage: () => {},
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Materials
  y = ensureSpace(doc, y, 30, project.name);
  y = sectionTitle(doc, y, "2. Materiaux");

  const matRows = [
    ["Murs", MATERIALS[project.wallMaterial]?.name ?? project.wallMaterial, String(MATERIALS[project.wallMaterial]?.absorptionCoeff ?? "?")],
    ["Sol", MATERIALS[project.floorMaterial]?.name ?? project.floorMaterial, String(MATERIALS[project.floorMaterial]?.absorptionCoeff ?? "?")],
    ["Plafond", MATERIALS[project.ceilingMaterial]?.name ?? project.ceilingMaterial, String(MATERIALS[project.ceilingMaterial]?.absorptionCoeff ?? "?")],
  ];

  autoTable(doc, {
    startY: y,
    head: [["Surface", "Materiau", "Coeff. absorption"]],
    body: matRows,
    theme: "grid",
    headStyles: { fillColor: COLORS.darkBlue, textColor: COLORS.cyan, fontSize: 9 },
    styles: { fontSize: 9, textColor:[0, 0, 0], cellPadding: 3 },
    alternateRowStyles: { fillColor: [22, 50, 95] },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // Acoustic analysis
  y = ensureSpace(doc, y, 40, project.name);
  y = sectionTitle(doc, y, "3. Analyse acoustique (Sabine)");

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.text("Formule : RT60 = 0.161 x V / A", 18, y);
  y += 6;
doc.setFontSize(10);
doc.setTextColor(0, 0, 0);

doc.text(
  `Le temps de réverbération est de ${analysis.reverberationTime} s, ce qui indique une qualité acoustique ${analysis.rating === "mauvais" ? "mauvaise" : analysis.rating}.`,
  18,
  y
);

y += 8;
  const analysisRows = [
    ["Surface totale", `${analysis.totalSurfaceArea} m2`],
    ["Absorption totale", `${analysis.totalAbsorption} sabins`],
    ["RT60", `${analysis.reverberationTime} s`],
    ["Evaluation", getRatingLabel(analysis.rating)],
  ];

  autoTable(doc, {
    startY: y,
    head: [],
    body: analysisRows,
    theme: "plain",
    styles: { fontSize: 10, textColor: [0, 0, 0], cellPadding: 2.5 },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 45, textColor: COLORS.muted },
    },
    didDrawCell: (data) => {
      if (data.column.index === 1 && data.row.index === 3) {
        const color = analysis.rating === "excellent" ? COLORS.green
          : analysis.rating === "bon" ? COLORS.cyan
          : analysis.rating === "moyen" ? COLORS.yellow
          : COLORS.red;
        doc.setTextColor(...color);
      }
    },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // RT60 bar
  y = ensureSpace(doc, y, 16, project.name);
  doc.setFillColor(30, 50, 85);
  doc.roundedRect(18, y, w - 36, 8, 2, 2, "F");
  const barWidth = Math.min((analysis.reverberationTime / 3) * (w - 36), w - 36);
  const barColor = analysis.rating === "excellent" ? COLORS.green
    : analysis.rating === "bon" ? COLORS.cyan
    : analysis.rating === "moyen" ? COLORS.yellow
    : COLORS.red;
  doc.setFillColor(...barColor);
  doc.roundedRect(18, y, Math.max(barWidth, 4), 8, 2, 2, "F");
 doc.setTextColor(0, 0, 0);
  doc.setFontSize(8);
  doc.text(`${analysis.reverberationTime} s`, 22, y + 5.5);
  doc.setTextColor(...COLORS.muted);
  doc.setFontSize(7);
  doc.text("0 s", 18, y + 14);
  doc.text("Ideal: 0.4-1.0 s", w / 2, y + 14, { align: "center" });
  doc.text("3 s", w - 18, y + 14, { align: "right" });
  y += 22;

  // ── Measurements section ──
  // Collect all measurements from all rooms
  const allMeasurements: { room: string; x: number; y: number; db: number }[] = [];

  if (rooms.length > 0) {
    rooms.forEach((room) => {
      Object.entries(room.measurements).forEach(([key, db]) => {
        const [xStr, yStr] = key.split(",");
        allMeasurements.push({ room: room.name, x: parseFloat(xStr), y: parseFloat(yStr), db });
      });
    });
  } else if (project.measurements) {
    Object.entries(project.measurements).forEach(([key, db]) => {
      const [xStr, yStr] = key.split(",");
      allMeasurements.push({ room: "Principal", x: parseFloat(xStr), y: parseFloat(yStr), db });
    });
  }

  if (allMeasurements.length > 0) {
    doc.addPage();
    drawHeader(doc, project.name);
    y = 42;

    y = sectionTitle(doc, y, "4. Points de mesure");

    const measBody = allMeasurements.map((m) => [
      m.room,
      `(${m.x}, ${m.y})`,
      `${m.db} dB`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Piece", "Position (x, y)", "Niveau (dB)"]],
      body: measBody,
      theme: "grid",
      headStyles: { fillColor: COLORS.darkBlue, textColor: COLORS.cyan, fontSize: 9 },
      styles: { fontSize: 8, textColor: [0, 0, 0], cellPadding: 2.5 },
      alternateRowStyles: { fillColor: [22, 50, 95] },
      didDrawCell: (data) => {
        if (data.column.index === 2 && data.section === "body") {
          const val = allMeasurements[data.row.index]?.db;
          if (val !== undefined) {
            const c = getDbColor(val);
            doc.setTextColor(...c);
          }
        }
      },
    });

    y = (doc as any).lastAutoTable.finalY + 8;

    // dB distribution chart (simple bar chart)
    y = ensureSpace(doc, y, 60, project.name);
    y = sectionTitle(doc, y, "5. Distribution des niveaux sonores");

    const ranges = [
      { label: "< 40 dB", min: 0, max: 40, color: COLORS.green },
      { label: "40-55 dB", min: 40, max: 55, color: COLORS.yellow },
      { label: "55-70 dB", min: 55, max: 70, color: COLORS.orange },
      { label: "> 70 dB", min: 70, max: 999, color: COLORS.red },
    ];

    const counts = ranges.map((r) =>
      allMeasurements.filter((m) => m.db >= r.min && m.db < r.max).length
    );
    const maxCount = Math.max(...counts, 1);
    const chartW = w - 60;
    const barH = 8;

    ranges.forEach((r, i) => {
      const barY = y + i * (barH + 5);
      doc.setTextColor(...COLORS.muted);
      doc.setFontSize(8);
      doc.text(r.label, 18, barY + 5.5);
      doc.setFillColor(30, 50, 85);
      doc.roundedRect(48, barY, chartW, barH, 1.5, 1.5, "F");
      const bw = (counts[i] / maxCount) * chartW;
      if (bw > 0) {
        doc.setFillColor(...r.color);
        doc.roundedRect(48, barY, Math.max(bw, 3), barH, 1.5, 1.5, "F");
      }
     doc.setTextColor(0, 0, 0);
      doc.text(`${counts[i]}`, 48 + Math.max(bw, 3) + 3, barY + 5.5);
    });

    y += ranges.length * (barH + 5) + 10;

    // Noise zone analysis
    const highNoise = allMeasurements.filter((m) => m.db > 70);
    const lowNoise = allMeasurements.filter((m) => m.db < 40);

    y = ensureSpace(doc, y, 30, project.name);
    y = sectionTitle(doc, y, "6. Analyse automatique des zones");

    if (highNoise.length > 0) {
      doc.setTextColor(...COLORS.red);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text(`Zones critiques (> 70 dB) : ${highNoise.length} point(s)`, 18, y);
      doc.setFont("helvetica", "normal");
      y += 5;
      highNoise.forEach((m) => {
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(8);
        doc.text(`  - ${m.room} a (${m.x}, ${m.y}) : ${m.db} dB`, 22, y);
        y += 4.5;
      });
      y += 3;
    }

    if (lowNoise.length > 0) {
      doc.setTextColor(...COLORS.green);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text(`Zones calmes (< 40 dB) : ${lowNoise.length} point(s)`, 18, y);
      doc.setFont("helvetica", "normal");
      y += 5;
      lowNoise.forEach((m) => {
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(8);
        doc.text(`  - ${m.room} a (${m.x}, ${m.y}) : ${m.db} dB`, 22, y);
        y += 4.5;
      });
      y += 3;
    }

    if (highNoise.length === 0 && lowNoise.length === 0) {
      doc.setTextColor(...COLORS.muted);
      doc.setFontSize(9);
      doc.text("Aucune zone critique ou exceptionnellement calme detectee.", 18, y);
      y += 8;
    }
  }

  // ── Smart Recommendations ──
  doc.addPage();
  drawHeader(doc, project.name);
  y = 42;

  const recSection = allMeasurements.length > 0 ? "7" : "4";
  y = sectionTitle(doc, y, `${recSection}. Recommandations`);

  // Build measurement-aware recommendations
  const smartRecs = generateSmartRecommendations(allMeasurements, analysis);

  let recIdx = 0;

  // Sabine-based recommendations first
  if (analysis.recommendations.length > 0) {
    y = ensureSpace(doc, y, 14, project.name);
    doc.setTextColor(...COLORS.cyan);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Analyse de reverberation (RT60)", 18, y);
    doc.setFont("helvetica", "normal");
    y += 7;

    analysis.recommendations.forEach((rec) => {
      recIdx++;
      y = ensureSpace(doc, y, 12, project.name);
      doc.setFillColor(...COLORS.darkBlue);
      doc.circle(24, y + 2, 3.5, "F");
      doc.setTextColor(...COLORS.cyan);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(String(recIdx), 24, y + 3.5, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(rec, w - 50);
      doc.text(lines, 32, y + 3);
      y += lines.length * 5 + 4;
    });
  }
analysis.recommendations.forEach((rec) => {
  recIdx++;
  y = ensureSpace(doc, y, 12, project.name);

  doc.setFillColor(...COLORS.darkBlue);
  doc.circle(24, y + 2, 3.5, "F");

  doc.setTextColor(...COLORS.cyan);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text(String(recIdx), 24, y + 3.5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);

  const lines = doc.splitTextToSize(rec, w - 50);
  doc.text(lines, 32, y + 3);

  y += lines.length * 5 + 4;
});
y += 6;

doc.setFontSize(11);
doc.setTextColor(0, 0, 0);

doc.text(
  `Conclusion : ce projet présente une qualité acoustique ${
    analysis.rating === "mauvais" ? "mauvaise" : analysis.rating
  }. Des améliorations sont recommandées pour optimiser le confort sonore de l’espace.`,
  18,
  y
);

y += 10;



  // Measurement-based recommendations by category
  for (const category of smartRecs) {
    y += 4;
    y = ensureSpace(doc, y, 20, project.name);
    doc.setTextColor(...category.color);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(category.title, 18, y);
    doc.setFont("helvetica", "normal");
    y += 3;
    if (category.subtitle) {
      doc.setTextColor(...COLORS.muted);
      doc.setFontSize(7);
      doc.text(category.subtitle, 18, y + 2);
      y += 5;
    }
    y += 3;

    category.items.forEach((item) => {
      recIdx++;
      y = ensureSpace(doc, y, 14, project.name);
      doc.setFillColor(...category.color);
      doc.circle(24, y + 2, 3.5, "F");
     doc.setTextColor(0, 0, 0);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(String(recIdx), 24, y + 3.5, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      const lines = doc.splitTextToSize(item, w - 50);
      doc.text(lines, 32, y + 3);
      y += lines.length * 5 + 4;
    });
  }

  if (smartRecs.length === 0 && analysis.recommendations.length === 0) {
    doc.setTextColor(...COLORS.muted);
    doc.setFontSize(9);
    doc.text("Aucune recommandation specifique. L'acoustique semble satisfaisante.", 18, y);
    y += 8;
  }

  // Add page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, i, totalPages);
  }

  // Download
  doc.save(`EchoMap_${project.name.replace(/\s+/g, "_")}_rapport.pdf`);
}
