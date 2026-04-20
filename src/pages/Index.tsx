import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowRight, Volume2, BarChart3, Lightbulb, Box } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen cosmic-bg">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg gradient-glow flex items-center justify-center glow-primary">
            <Box className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-display font-bold text-foreground">EchoMap</span>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate("/login")}>
            Connexion
          </Button>
          <Button onClick={() => navigate("/register")} className="btn-glow rounded-full">
            Commencer
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-20 lg:py-32 text-center">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6">
            <Volume2 className="w-4 h-4" />
            Analyse acoustique professionnelle
          </div>
          <h1 className="text-4xl lg:text-6xl font-display font-bold tracking-tight mb-6 max-w-3xl mx-auto leading-tight">
            Maîtrisez l'acoustique de vos{" "}
            <span className="text-gradient">espaces</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-10">
            Simulez le comportement sonore de n'importe quelle pièce. Obtenez des recommandations précises pour améliorer le confort acoustique.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" onClick={() => navigate("/register")} className="gap-2 px-6 btn-glow rounded-full">
              Créer un compte gratuit
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate("/login")} className="rounded-full border-border/50">
              Se connecter
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Volume2,
              title: "Calcul RT60",
              desc: "Estimation du temps de réverbération basée sur la formule de Sabine avec des coefficients d'absorption réels.",
            },
            {
              icon: BarChart3,
              title: "Analyse détaillée",
              desc: "Visualisez les performances acoustiques de votre pièce avec des métriques claires et compréhensibles.",
            },
            {
              icon: Lightbulb,
              title: "Recommandations",
              desc: "Recevez des conseils personnalisés pour améliorer l'acoustique : matériaux, traitements, aménagements.",
            },
          ].map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="glass-card rounded-xl p-6 hover:glow-primary transition-all duration-300"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
                <feature.icon className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/30 py-8 text-center text-sm text-muted-foreground">
        <p>© 2026 EchoMap. Tous droits réservés.</p>
      </footer>
    </div>
  );
};

export default Index;
