import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Buildings, SignOut, Gauge, Calculator, Lightning } from "@phosphor-icons/react";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link to="/" data-testid="nav-logo" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-primary text-primary-foreground">
            <Buildings weight="fill" size={18} />
          </span>
          <span className="font-heading text-lg font-bold tracking-tight">Rentaplus</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link to="/calcul-rapide" data-testid="nav-calcul-rapide">
            <Button
              variant={pathname === "/calcul-rapide" ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5"
            >
              <Lightning size={16} /> <span className="hidden sm:inline">Calcul rapide</span>
            </Button>
          </Link>
          <Link to="/simulateur" data-testid="nav-simulateur">
            <Button
              variant={pathname === "/simulateur" ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5"
            >
              <Calculator size={16} /> <span className="hidden sm:inline">Simuler</span>
            </Button>
          </Link>
          {user && (
            <Link to="/dashboard" data-testid="nav-dashboard">
              <Button
                variant={pathname === "/dashboard" ? "secondary" : "ghost"}
                size="sm"
                className="gap-1.5"
              >
                <Gauge size={16} /> <span className="hidden sm:inline">Tableau de bord</span>
              </Button>
            </Link>
          )}
          {user ? (
            <Button
              data-testid="nav-logout"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-1.5"
            >
              <SignOut size={16} /> <span className="hidden sm:inline">Deconnexion</span>
            </Button>
          ) : (
            <Link to="/connexion" data-testid="nav-login">
              <Button size="sm">Connexion</Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
