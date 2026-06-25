import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import api, { eur, pct } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Plus, ArrowRight, TrashSimple, FolderOpen, House, LinkSimple } from "@phosphor-icons/react";

function VerdictBadge({ verdict }) {
  const map = {
    rentable: { label: "Rentable", cls: "bg-success/10 text-success border-success/30" },
    limite: { label: "Limite", cls: "bg-amber-50 text-amber-700 border-amber-300" },
    non_rentable: { label: "Non rentable", cls: "bg-danger/10 text-danger border-danger/30" },
  };
  const v = map[verdict] || map.limite;
  return (
    <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${v.cls}`}>{v.label}</span>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sims, setSims] = useState(null);

  const load = () => {
    api.get("/simulations").then((res) => setSims(res.data)).catch(() => setSims([]));
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id) => {
    try {
      await api.delete(`/simulations/${id}`);
      toast.success("Simulation supprimee");
      setSims((s) => s.filter((x) => x.id !== id));
    } catch {
      toast.error("Erreur lors de la suppression");
    }
  };

  const open = (sim) => {
    navigate("/simulateur", { state: { inputs: sim.inputs, results: sim.results } });
  };

  return (
    <div className="min-h-screen bg-secondary/30">
      <Navbar />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-bold tracking-tight">Tableau de bord</h1>
            <p className="mt-1 text-muted-foreground">
              Bonjour {user?.name} — retrouvez et comparez vos projets.
            </p>
          </div>
          <Button data-testid="new-sim-button" onClick={() => navigate("/simulateur")} className="gap-1.5">
            <Plus size={16} weight="bold" /> Nouvelle simulation
          </Button>
        </div>

        {sims === null ? (
          <p className="mt-12 text-center text-muted-foreground">Chargement...</p>
        ) : sims.length === 0 ? (
          <div className="mt-12 flex flex-col items-center justify-center rounded border border-dashed border-border bg-background py-20 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <FolderOpen size={28} />
            </span>
            <h3 className="mt-4 font-heading text-lg font-medium">Aucune simulation sauvegardee</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Lancez votre premiere simulation et sauvegardez-la pour la retrouver ici.
            </p>
            <Button data-testid="empty-cta" onClick={() => navigate("/simulateur")} className="mt-6 gap-1.5">
              Tester un projet <ArrowRight size={16} />
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {sims.map((sim) => {
              const r = sim.results || {};
              const cfGood = (r.cashflow_mensuel ?? 0) >= 0;
              return (
                <div
                  key={sim.id}
                  data-testid={`sim-card-${sim.id}`}
                  className="flex flex-col rounded border border-border bg-background p-6 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded bg-secondary text-foreground">
                        <House size={18} />
                      </span>
                      <h3 className="font-heading text-lg font-medium leading-tight">{sim.nom}</h3>
                    </div>
                    <VerdictBadge verdict={r.verdict} />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">Rdt net</p>
                      <p className="font-tabular text-lg font-semibold">{pct(r.rendement_net)}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">Cash-flow</p>
                      <p className={`font-tabular text-lg font-semibold ${cfGood ? "text-success" : "text-danger"}`}>
                        {eur(r.cashflow_mensuel)}
                      </p>
                    </div>
                  </div>

                  {sim.inputs?.url_annonce ? (
                    <a
                      href={sim.inputs.url_annonce}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`annonce-link-${sim.id}`}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                    >
                      <LinkSimple size={15} /> Voir l'annonce
                    </a>
                  ) : null}

                  <div className="mt-6 flex items-center gap-2 border-t border-border pt-4">
                    <Button
                      data-testid={`open-sim-${sim.id}`}
                      onClick={() => open(sim)}
                      variant="secondary"
                      size="sm"
                      className="flex-1 gap-1.5"
                    >
                      <FolderOpen size={15} /> Ouvrir
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button data-testid={`delete-sim-${sim.id}`} variant="ghost" size="sm" className="text-danger hover:text-danger">
                          <TrashSimple size={16} />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer cette simulation ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            "{sim.nom}" sera definitivement supprimee.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction data-testid={`confirm-delete-${sim.id}`} onClick={() => remove(sim.id)}>
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
