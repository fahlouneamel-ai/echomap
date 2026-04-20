import { useAuth } from "@/contexts/AuthContext";
import { useProjects } from "@/contexts/ProjectContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { Plus, FolderOpen, Trash2, Clock, Box, FileText, PenTool } from "lucide-react";
import { toast } from "sonner";
import AppLayout from "@/components/AppLayout";

const Dashboard = () => {
  const { user } = useAuth();
  const { projects, deleteProject } = useProjects();
  const navigate = useNavigate();

  const userProjects = projects.filter((p) => p.userId === user?.id);

  const handleDelete = (id: string, name: string) => {
    deleteProject(id);
    toast.success(`Projet "${name}" supprimé.`);
  };

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8"
        >
          <div>
            <h1 className="text-2xl font-display font-bold">Tableau de bord</h1>
            <p className="text-muted-foreground">
              Bienvenue, {user?.name}. Gérez vos projets acoustiques.
            </p>
          </div>
          <Button onClick={() => navigate("/projects/new")} className="gap-2 btn-glow rounded-full">
            <Plus className="w-4 h-4" />
            Nouveau projet
          </Button>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {[
            { label: "Projets", value: userProjects.length, icon: FolderOpen },
            { label: "Analyses", value: userProjects.length, icon: Box },
            { label: "Dernier projet", value: userProjects.length > 0 ? new Date(userProjects[userProjects.length - 1].createdAt).toLocaleDateString("fr-FR") : "—", icon: Clock },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="glass-card rounded-xl p-5"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <stat.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-xl font-semibold">{stat.value}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Project list */}
        {userProjects.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass-card rounded-xl p-12 text-center"
          >
            <FolderOpen className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Aucun projet</h3>
            <p className="text-muted-foreground mb-6">
              Créez votre premier projet pour commencer l'analyse acoustique.
            </p>
            <Button onClick={() => navigate("/projects/new")} className="gap-2 btn-glow rounded-full">
              <Plus className="w-4 h-4" />
              Créer un projet
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {userProjects.map((project, i) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="glass-card rounded-xl p-5 cursor-pointer hover:border-primary/30 hover:glow-primary transition-all duration-300 group"
                onClick={() => navigate(`/projects/${project.id}`)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 rounded-lg gradient-glow flex items-center justify-center">
                    <Box className="w-5 h-5 text-primary-foreground" />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(project.id, project.name);
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
                <h3 className="font-semibold mb-1">{project.name}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                  {project.description || "Pas de description"}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  {(project as any).projectType === "pdf" ? (
                    <span className="inline-flex items-center gap-1"><FileText className="w-3 h-3" /> PDF</span>
                  ) : (
                    <span className="inline-flex items-center gap-1"><PenTool className="w-3 h-3" /> Manuel</span>
                  )}
                  <span>•</span>
                  <span>{project.roomLength}×{project.roomWidth}×{project.roomHeight}m</span>
                  <span>•</span>
                  <span>{new Date(project.createdAt).toLocaleDateString("fr-FR")}</span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Dashboard;
