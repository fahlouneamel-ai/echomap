import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center cosmic-bg">
      <div className="text-center">
        <h1 className="mb-4 text-6xl font-display font-bold text-gradient">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Page introuvable</p>
        <a href="/" className="text-primary underline hover:text-primary/80">
          Retour à l'accueil
        </a>
      </div>
    </div>
  );
};

export default NotFound;
