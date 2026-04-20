import { useParams, useNavigate } from "react-router-dom";
import { useProjects, MATERIALS } from "@/contexts/ProjectContext";
import { analyzeAcoustics } from "@/lib/acoustics";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowLeft, Volume2, Box, Ruler, CheckCircle2, AlertTriangle, XCircle, Sparkles, PenTool, Download } from "lucide-react";
import { generateAcousticReport } from "@/lib/pdfReport";
import AppLayout from "@/components/AppLayout";

const ratingConfig = {
  excellent: { label: "Excellent", color: "text-success", bg: "bg-success/10 border border-success/20", icon: CheckCircle2 },
  bon: { label: "Bon", color: "text-info", bg: "bg-info/10 border border-info/20", icon: CheckCircle2 },
  moyen: { label: "Moyen", color: "text-warning", bg: "bg-warning/10 border border-warning/20", icon: AlertTriangle },
  mauvais: { label: "Mauvais", color: "text-destructive", bg: "bg-destructive/10 border border-destructive/20", icon: XCircle },
};

const ProjectDetail = () => {
  const { id } = useParams();
  const { getProject } = useProjects();
  const navigate = useNavigate();

  const project = getProject(id!);
  if (!project) {
    return (
      <AppLayout>
        <div className="p-8 text-center">
          <p className="text-muted-foreground">Projet introuvable.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard")} className="mt-4">
            Retour au tableau de bord
          </Button>
        </div>
      </AppLayout>
    );
  }

  const analysis = analyzeAcoustics(project);
  const rc = ratingConfig[analysis.rating];
  const RatingIcon = rc.icon;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/dashboard")} className="mb-6 gap-2">
          <ArrowLeft className="w-4 h-4" />
          Tableau de bord
        </Button>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-start justify-between mb-8">
            <div>
              <h1 className="text-2xl font-display font-bold">{project.name}</h1>
              <p className="text-muted-foreground">{project.description || "Aucune description"}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => generateAcousticReport(project)} className="gap-1.5 border-border/50">
                <Download className="w-4 h-4" />
                Export PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigate(`/projects/${id}/editor`)} className="gap-1.5 border-border/50">
                <PenTool className="w-4 h-4" />
                Éditeur 2D
              </Button>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${rc.bg} ${rc.color}`}>
                <RatingIcon className="w-4 h-4" />
                {rc.label}
              </div>
            </div>
          </div>

          {/* Room info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                <Ruler className="w-4 h-4" />
                Dimensions
              </div>
              <p className="font-mono text-lg font-semibold">
                {project.roomLength} × {project.roomWidth} × {project.roomHeight} m
              </p>
            </div>
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                <Box className="w-4 h-4" />
                Volume
              </div>
              <p className="font-mono text-lg font-semibold">{analysis.volume} m³</p>
            </div>
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                <Volume2 className="w-4 h-4" />
                Temps de réverbération (RT60)
              </div>
              <p className="font-mono text-lg font-semibold">{analysis.reverberationTime} s</p>
            </div>
          </div>

          {/* Materials */}
          <div className="glass-card rounded-xl p-5 mb-8">
            <h2 className="font-semibold mb-4">Matériaux utilisés</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: "Murs", key: project.wallMaterial },
                { label: "Sol", key: project.floorMaterial },
                { label: "Plafond", key: project.ceilingMaterial },
              ].map((surface) => (
                <div key={surface.label} className="bg-secondary/50 rounded-lg p-3 border border-border/30">
                  <p className="text-xs text-muted-foreground mb-1">{surface.label}</p>
                  <p className="font-medium text-sm">{MATERIALS[surface.key]?.name ?? surface.key}</p>
                  <p className="text-xs font-mono text-muted-foreground">
                    α = {MATERIALS[surface.key]?.absorptionCoeff ?? "?"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Analysis */}
          <div className="glass-card rounded-xl p-5 mb-8">
            <h2 className="font-semibold mb-2">Résultats de l'analyse</h2>
            <p className="text-sm text-muted-foreground mb-4">Basé sur la formule de Sabine : RT60 = 0.161 × V / A</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-secondary/50 rounded-lg p-3 border border-border/30">
                <p className="text-xs text-muted-foreground">Surface totale</p>
                <p className="font-mono font-semibold">{analysis.totalSurfaceArea} m²</p>
              </div>
              <div className="bg-secondary/50 rounded-lg p-3 border border-border/30">
                <p className="text-xs text-muted-foreground">Absorption totale</p>
                <p className="font-mono font-semibold">{analysis.totalAbsorption} sabins</p>
              </div>
            </div>

            {/* RT60 bar */}
            <div className="mt-6">
              <p className="text-sm text-muted-foreground mb-2">Temps de réverbération</p>
              <div className="relative h-8 bg-secondary/50 rounded-full overflow-hidden border border-border/30">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min((analysis.reverberationTime / 3) * 100, 100)}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className={`h-full rounded-full ${
                    analysis.rating === "excellent"
                      ? "bg-success"
                      : analysis.rating === "bon"
                      ? "bg-info"
                      : analysis.rating === "moyen"
                      ? "bg-warning"
                      : "bg-destructive"
                  }`}
                />
                <div className="absolute inset-0 flex items-center px-4">
                  <span className="text-sm font-mono font-semibold text-foreground">
                    {analysis.reverberationTime} s
                  </span>
                </div>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>0 s</span>
                <span>Idéal: 0.4–1.0 s</span>
                <span>3 s</span>
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="font-semibold">Recommandations</h2>
            </div>
            <ul className="space-y-3">
              {analysis.recommendations.map((rec, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + i * 0.1 }}
                  className="flex items-start gap-3 text-sm"
                >
                  <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-semibold text-primary">{i + 1}</span>
                  </div>
                  <p>{rec}</p>
                </motion.li>
              ))}
            </ul>
          </div>
        </motion.div>
      </div>
    </AppLayout>
  );
};

export default ProjectDetail;
