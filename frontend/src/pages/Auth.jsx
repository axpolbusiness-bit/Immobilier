import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Buildings } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function Auth({ mode = "login" }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = isLogin
      ? await login(email, password)
      : await register(name, email, password);
    setLoading(false);
    if (res.ok) {
      toast.success(isLogin ? "Connexion reussie" : "Compte cree avec succes");
      navigate(redirectTo, { replace: true });
    } else {
      setError(res.error);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/40 px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-primary-foreground">
            <Buildings weight="fill" size={20} />
          </span>
          <span className="font-heading text-xl font-bold tracking-tight">Rentaplus</span>
        </Link>

        <div className="rounded border border-border bg-background p-8">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {isLogin ? "Connexion" : "Creer un compte"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isLogin
              ? "Accedez a vos simulations sauvegardees."
              : "Sauvegardez et comparez vos projets."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {!isLogin && (
              <div className="space-y-1.5">
                <Label htmlFor="name">Nom</Label>
                <Input
                  id="name"
                  data-testid="auth-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jean Dupont"
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                data-testid="auth-email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.fr"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                data-testid="auth-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 caracteres minimum"
                required
              />
            </div>

            {error && (
              <p data-testid="auth-error" className="text-sm text-danger">
                {error}
              </p>
            )}

            <Button
              type="submit"
              data-testid="auth-submit"
              disabled={loading}
              className="w-full"
            >
              {loading ? "Veuillez patienter..." : isLogin ? "Se connecter" : "Creer mon compte"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isLogin ? "Pas encore de compte ? " : "Deja inscrit ? "}
            <Link
              to={isLogin ? "/inscription" : "/connexion"}
              data-testid="auth-switch"
              className="font-medium text-brand hover:underline"
            >
              {isLogin ? "Inscrivez-vous" : "Connectez-vous"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
