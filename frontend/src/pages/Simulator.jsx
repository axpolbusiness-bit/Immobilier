import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Results from "@/components/Results";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import api, { eur } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { House, Bank, Scales, ArrowLeft, ArrowRight, FloppyDisk, LinkSimple } from "@phosphor-icons/react";

const DEFAULTS = {
  titre: "",
  url_annonce: "",
  prix_bien: 150000,
  surface: 45,
  frais_notaire_pct: 8,
  travaux: 10000,
  apport: 20000,
  loyer_mensuel: 750,
  charges_copro_annuel: 600,
  taxe_fonciere: 900,
  assurance_pno: 150,
  gestion_pct: 7,
  vacance_pct: 5,
  taux_credit: 3.5,
  duree_credit: 20,
  assurance_credit_pct: 0.36,
  fiscalite: { active: false, regime: "nue", tmi: 30 },
};

const STRING_FIELDS = ["titre", "url_annonce"];

const STEPS = [
  { id: 1, label: "Le bien", icon: House },
  { id: 2, label: "Financement", icon: Bank },
  { id: 3, label: "Fiscalite", icon: Scales },
];

function NumField({ label, name, value, onChange, suffix, testid, step = "any" }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="relative">
        <Input
          id={name}
          type="number"
          step={step}
          data-testid={testid}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          className="font-tabular pr-12"
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function PeriodField({ label, name, value, period, onChange, onTogglePeriod, testid }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={name}>{label}</Label>
        <div className="flex overflow-hidden rounded border border-border text-xs font-medium">
          {["mois", "an"].map((per) => (
            <button
              key={per}
              type="button"
              data-testid={`${testid}-period-${per}`}
              onClick={() => onTogglePeriod(name, per)}
              className={`px-2 py-0.5 transition-colors duration-200 ${
                period === per
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-secondary"
              }`}
            >
              /{per}
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        <Input
          id={name}
          type="number"
          step="any"
          data-testid={testid}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          className="font-tabular pr-20"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          EUR/{period}
        </span>
      </div>
    </div>
  );
}

export default function Simulator() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState(DEFAULTS);
  const [periods, setPeriods] = useState({
    loyer_mensuel: "mois",
    charges_copro_annuel: "an",
    taxe_fonciere: "an",
    assurance_pno: "an",
  });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [simName, setSimName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (location.state?.inputs) {
      const incoming = { ...DEFAULTS, ...location.state.inputs };
      incoming.fiscalite = { ...DEFAULTS.fiscalite, ...(location.state.inputs.fiscalite || {}) };
      setForm(incoming);
      if (location.state.results) {
        setResults(location.state.results);
      } else {
        calculate(incoming);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = (name, value) =>
    setForm((f) => ({ ...f, [name]: value === "" ? "" : Number(value) }));

  const setText = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const togglePeriod = (name, newPeriod) => {
    if (periods[name] === newPeriod) return;
    setForm((f) => {
      const v = Number(f[name]) || 0;
      const converted =
        newPeriod === "mois" ? Math.round((v / 12) * 100) / 100 : Math.round(v * 12 * 100) / 100;
      return { ...f, [name]: converted };
    });
    setPeriods((p) => ({ ...p, [name]: newPeriod }));
  };

  const setFisc = (patch) =>
    setForm((f) => ({ ...f, fiscalite: { ...f.fiscalite, ...patch } }));

  const buildPayload = (data) => {
    const p = { ...data };
    Object.keys(p).forEach((k) => {
      if (k !== "fiscalite" && !STRING_FIELDS.includes(k) && (p[k] === "" || p[k] === null))
        p[k] = 0;
    });
    // Conversion vers les unites attendues par le backend
    if (periods.loyer_mensuel === "an") p.loyer_mensuel = (Number(p.loyer_mensuel) || 0) / 12;
    ["charges_copro_annuel", "taxe_fonciere", "assurance_pno"].forEach((k) => {
      if (periods[k] === "mois") p[k] = (Number(p[k]) || 0) * 12;
    });
    return p;
  };

  // Indicateurs utiles en direct (etape Le bien)
  const surface = Number(form.surface) || 0;
  const monthlyLoyer =
    periods.loyer_mensuel === "an" ? (Number(form.loyer_mensuel) || 0) / 12 : (Number(form.loyer_mensuel) || 0);
  const prixM2 = surface > 0 ? (Number(form.prix_bien) || 0) / surface : 0;
  const loyerM2 = surface > 0 ? monthlyLoyer / surface : 0;
  const coutTotalIndic =
    (Number(form.prix_bien) || 0) * (1 + (Number(form.frais_notaire_pct) || 0) / 100) +
    (Number(form.travaux) || 0);
  const rendementBrutIndic =
    coutTotalIndic > 0 ? ((monthlyLoyer * 12) / coutTotalIndic) * 100 : 0;

  const calculate = async (data = form) => {
    setLoading(true);
    try {
      const { data: res } = await api.post("/calculate", buildPayload(data));
      setResults(res);
      setTimeout(() => {
        document.getElementById("results-anchor")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (e) {
      toast.error("Erreur lors du calcul");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      navigate("/connexion", { state: { from: "/simulateur" } });
      return;
    }
    if (!simName.trim()) {
      toast.error("Donnez un nom a votre simulation");
      return;
    }
    setSaving(true);
    try {
      await api.post("/simulations", { nom: simName.trim(), inputs: buildPayload(form) });
      toast.success("Simulation sauvegardee");
      setSaveOpen(false);
      setSimName("");
    } catch (e) {
      toast.error("Erreur lors de la sauvegarde");
    } finally {
      setSaving(false);
    }
  };

  const fisc = form.fiscalite;

  return (
    <div className="min-h-screen bg-secondary/30">
      <Navbar />
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <h1 className="font-heading text-3xl font-bold tracking-tight">Simulateur de rentabilite</h1>
        <p className="mt-1 text-muted-foreground">
          Renseignez votre projet, obtenez un verdict immediat.
        </p>

        {/* Stepper */}
        <div className="mt-8 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex flex-1 items-center gap-2">
              <button
                data-testid={`step-${s.id}`}
                onClick={() => setStep(s.id)}
                className={`flex flex-1 items-center gap-2 rounded border px-3 py-2.5 text-left transition-all duration-200 ${
                  step === s.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40"
                }`}
              >
                <s.icon size={18} weight={step === s.id ? "fill" : "regular"} />
                <span className="text-sm font-medium">{s.label}</span>
              </button>
            </div>
          ))}
        </div>

        {/* Form card */}
        <div className="mt-6 rounded border border-border bg-background p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-5 animate-fade-up">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="titre">Titre du projet</Label>
                  <Input
                    id="titre"
                    data-testid="input-titre"
                    value={form.titre}
                    onChange={(e) => setText("titre", e.target.value)}
                    placeholder="Ex: Appartement T2 - Lyon 7e"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="url_annonce">Lien de l'annonce (optionnel)</Label>
                  <div className="relative">
                    <LinkSimple size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="url_annonce"
                      data-testid="input-url-annonce"
                      value={form.url_annonce}
                      onChange={(e) => setText("url_annonce", e.target.value)}
                      placeholder="https://www.leboncoin.fr/..."
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <NumField label="Prix du bien" name="prix_bien" value={form.prix_bien} onChange={setField} suffix="EUR" testid="input-prix" />
                <NumField label="Surface" name="surface" value={form.surface} onChange={setField} suffix="m2" testid="input-surface" />
                <NumField label="Frais de notaire" name="frais_notaire_pct" value={form.frais_notaire_pct} onChange={setField} suffix="%" testid="input-notaire" />
                <NumField label="Travaux" name="travaux" value={form.travaux} onChange={setField} suffix="EUR" testid="input-travaux" />
                <PeriodField label="Loyer (hors charges)" name="loyer_mensuel" value={form.loyer_mensuel} period={periods.loyer_mensuel} onChange={setField} onTogglePeriod={togglePeriod} testid="input-loyer" />
                <PeriodField label="Charges copro non recuperables" name="charges_copro_annuel" value={form.charges_copro_annuel} period={periods.charges_copro_annuel} onChange={setField} onTogglePeriod={togglePeriod} testid="input-copro" />
                <PeriodField label="Taxe fonciere" name="taxe_fonciere" value={form.taxe_fonciere} period={periods.taxe_fonciere} onChange={setField} onTogglePeriod={togglePeriod} testid="input-taxe" />
                <PeriodField label="Assurance PNO" name="assurance_pno" value={form.assurance_pno} period={periods.assurance_pno} onChange={setField} onTogglePeriod={togglePeriod} testid="input-pno" />
                <NumField label="Frais de gestion" name="gestion_pct" value={form.gestion_pct} onChange={setField} suffix="% loyer" testid="input-gestion" />
                <NumField label="Vacance locative" name="vacance_pct" value={form.vacance_pct} onChange={setField} suffix="%" testid="input-vacance" />
              </div>

              {/* Indicateurs utiles en direct */}
              <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-3">
                <div className="bg-secondary/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">Prix au m2</p>
                  <p data-testid="info-prix-m2" className="mt-1 font-tabular text-xl font-bold">
                    {surface > 0 ? eur(prixM2) : "—"}{surface > 0 ? "/m2" : ""}
                  </p>
                </div>
                <div className="bg-secondary/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">Loyer au m2</p>
                  <p data-testid="info-loyer-m2" className="mt-1 font-tabular text-xl font-bold">
                    {surface > 0 ? `${eur(loyerM2)}/m2` : "—"}
                  </p>
                </div>
                <div className="bg-secondary/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">Rendement brut indicatif</p>
                  <p data-testid="info-rendement-brut" className={`mt-1 font-tabular text-xl font-bold ${rendementBrutIndic >= 5 ? "text-success" : ""}`}>
                    {rendementBrutIndic.toFixed(2).replace(".", ",")} %
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 animate-fade-up">
              <NumField label="Apport personnel" name="apport" value={form.apport} onChange={setField} suffix="EUR" testid="input-apport" />
              <NumField label="Taux du credit" name="taux_credit" value={form.taux_credit} onChange={setField} suffix="%" testid="input-taux" />
              <NumField label="Duree du credit" name="duree_credit" value={form.duree_credit} onChange={setField} suffix="ans" testid="input-duree" />
              <NumField label="Assurance emprunteur" name="assurance_credit_pct" value={form.assurance_credit_pct} onChange={setField} suffix="% / an" testid="input-assurance-credit" />
              <div className="sm:col-span-2 rounded border border-border bg-secondary/40 p-4 text-sm text-muted-foreground">
                Montant emprunte estime :{" "}
                <span className="font-tabular font-semibold text-foreground">
                  {eur(
                    Math.max(
                      (Number(form.prix_bien) || 0) * (1 + (Number(form.frais_notaire_pct) || 0) / 100) +
                        (Number(form.travaux) || 0) -
                        (Number(form.apport) || 0),
                      0
                    )
                  )}
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6 animate-fade-up">
              <div className="flex items-center justify-between rounded border border-border bg-secondary/40 p-4">
                <div>
                  <p className="font-medium">Activer le calcul fiscal</p>
                  <p className="text-sm text-muted-foreground">
                    Optionnel. Comparez le cash-flow avec et sans impots.
                  </p>
                </div>
                <Switch
                  data-testid="toggle-fiscalite"
                  checked={fisc.active}
                  onCheckedChange={(v) => setFisc({ active: v })}
                />
              </div>

              {fisc.active && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 animate-fade-up">
                  <div className="space-y-1.5">
                    <Label>Regime fiscal</Label>
                    <Select value={fisc.regime} onValueChange={(v) => setFisc({ regime: v })}>
                      <SelectTrigger data-testid="select-regime">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nue">Location nue (micro-foncier)</SelectItem>
                        <SelectItem value="micro_bic">LMNP micro-BIC</SelectItem>
                        <SelectItem value="lmnp_reel">LMNP au reel</SelectItem>
                        <SelectItem value="sci_is">SCI a l'IS (impot sur les societes)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {fisc.regime === "sci_is" ? (
                    <div className="flex items-end">
                      <p className="rounded border border-border bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                        IS 2026 : 15 % jusqu'a 42 500 EUR de benefice, puis 25 %. Amortissement du
                        bien deductible, sans prelevements sociaux.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label>Tranche marginale d'imposition (TMI)</Label>
                      <Select value={String(fisc.tmi)} onValueChange={(v) => setFisc({ tmi: Number(v) })}>
                        <SelectTrigger data-testid="select-tmi">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 11, 30, 41, 45].map((t) => (
                            <SelectItem key={t} value={String(t)}>{t} %</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Nav buttons */}
          <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
            <Button
              variant="ghost"
              data-testid="prev-step"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="gap-1.5"
            >
              <ArrowLeft size={16} /> Precedent
            </Button>
            {step < 3 ? (
              <Button data-testid="next-step" onClick={() => setStep((s) => s + 1)} className="gap-1.5">
                Suivant <ArrowRight size={16} />
              </Button>
            ) : (
              <Button
                data-testid="calculate-button"
                onClick={() => calculate()}
                disabled={loading}
                className="gap-1.5"
              >
                {loading ? "Calcul..." : "Calculer la rentabilite"}
              </Button>
            )}
          </div>
        </div>

        {/* Results */}
        <div id="results-anchor" />
        {results && (
          <div className="mt-10">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-heading text-2xl font-semibold tracking-tight">Resultats</h2>
              <Button data-testid="open-save" onClick={() => { setSimName(form.titre || ""); setSaveOpen(true); }} variant="outline" className="gap-1.5">
                <FloppyDisk size={16} /> Sauvegarder
              </Button>
            </div>
            <Results results={results} />
          </div>
        )}
      </div>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sauvegarder la simulation</DialogTitle>
            <DialogDescription>
              {user ? "Donnez un nom a ce projet pour le retrouver dans votre tableau de bord." : "Connectez-vous pour sauvegarder vos simulations."}
            </DialogDescription>
          </DialogHeader>
          {user && (
            <div className="space-y-1.5">
              <Label htmlFor="sim-name">Nom du projet</Label>
              <Input
                id="sim-name"
                data-testid="sim-name-input"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                placeholder="Ex: Appartement T2 Lyon"
              />
            </div>
          )}
          <DialogFooter>
            <Button data-testid="save-sim-button" onClick={handleSave} disabled={saving}>
              {user ? (saving ? "Sauvegarde..." : "Sauvegarder") : "Se connecter"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
