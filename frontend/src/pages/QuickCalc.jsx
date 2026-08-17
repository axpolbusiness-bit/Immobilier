import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { eur } from "@/lib/api";
import {
  Lightning,
  TrendUp,
  ArrowRight,
  CaretDown,
  Gear,
  CheckCircle,
  XCircle,
} from "@phosphor-icons/react";

export default function QuickCalc() {
  const navigate = useNavigate();
  const [data, setData] = useState({ prix: "", taux: "", loyer: "", mode: "mois", duree: 20 });
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [mult, setMult] = useState(() => ({
    is: parseFloat(localStorage.getItem("quickcalc_mult_is")) || 1.4,
    ir: parseFloat(localStorage.getItem("quickcalc_mult_ir")) || 1.8,
  }));
  const [result, setResult] = useState(null);

  const set = (field, value) => setData((d) => ({ ...d, [field]: value }));

  const setMultiplier = (field, value) => {
    const v = parseFloat(value) || 0;
    setMult((m) => ({ ...m, [field]: v }));
    localStorage.setItem(`quickcalc_mult_${field}`, v);
  };

  useEffect(() => {
    const price = parseFloat(data.prix) || 0;
    const rate = parseFloat(data.taux) || 0;
    const rawRent = parseFloat(data.loyer) || 0;
    const rent = data.mode === "an" ? rawRent / 12 : rawRent;
    const months = (parseInt(data.duree) || 20) * 12;

    if (rate === 0) {
      setResult(null);
      return;
    }
    const mr = rate / 100 / 12;
    const payment =
      price > 0 ? (price * mr * Math.pow(1 + mr, months)) / (Math.pow(1 + mr, months) - 1) : 0;
    const requiredIS = payment * mult.is;
    const requiredIR = payment * mult.ir;
    const maxPriceIS = rent > 0 ? (rent / mult.is / mr) * (1 - Math.pow(1 + mr, -months)) : 0;
    const maxPriceIR = rent > 0 ? (rent / mult.ir / mr) * (1 - Math.pow(1 + mr, -months)) : 0;

    if (price > 0 && !rent) {
      setResult({ type: "rent", payment, requiredIS, requiredIR });
    } else if (rent > 0 && !price) {
      setResult({ type: "price", maxPriceIS, maxPriceIR });
    } else if (price > 0 && rent > 0) {
      setResult({
        type: "viability",
        payment,
        rent,
        diffIS: rent - requiredIS,
        diffIR: rent - requiredIR,
        requiredIS,
        requiredIR,
      });
    } else {
      setResult(null);
    }
  }, [data, mult]);

  const handleContinue = () => {
    const rawRent = parseFloat(data.loyer) || 0;
    navigate("/simulateur", {
      state: {
        inputs: {
          prix_bien: parseFloat(data.prix) || 0,
          taux_credit: parseFloat(data.taux) || 0,
          loyer_mensuel: data.mode === "an" ? rawRent / 12 : rawRent,
          duree_credit: parseInt(data.duree) || 20,
        },
      },
    });
  };

  return (
    <div className="min-h-screen bg-secondary/30">
      <Navbar />
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-primary-foreground">
            <Lightning weight="fill" size={20} />
          </span>
          <h1 className="font-heading text-3xl font-bold tracking-tight">Calcul rapide</h1>
        </div>
        <p className="mt-2 text-muted-foreground">
          En 3 chiffres, sachez si un bien vaut le coup. Renseignez 2 valeurs sur 3 : on calcule la
          troisieme.
        </p>

        {/* Form */}
        <div className="mt-8 rounded border border-border bg-background p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="qc-prix">Prix d'achat</Label>
              <div className="relative">
                <Input
                  id="qc-prix"
                  type="number"
                  data-testid="qc-prix"
                  value={data.prix}
                  onChange={(e) => set("prix", e.target.value)}
                  placeholder="150000"
                  className="font-tabular pr-12"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  EUR
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qc-taux">Taux du credit</Label>
              <div className="relative">
                <Input
                  id="qc-taux"
                  type="number"
                  step="any"
                  data-testid="qc-taux"
                  value={data.taux}
                  onChange={(e) => set("taux", e.target.value)}
                  placeholder="3.5"
                  className="font-tabular pr-10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  %
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qc-duree">Duree du credit</Label>
              <div className="relative">
                <Input
                  id="qc-duree"
                  type="number"
                  data-testid="qc-duree"
                  value={data.duree}
                  onChange={(e) => set("duree", e.target.value)}
                  placeholder="20"
                  className="font-tabular pr-10"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  ans
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="qc-loyer">Loyer</Label>
                <div className="flex overflow-hidden rounded border border-border text-xs font-medium">
                  {["mois", "an"].map((per) => (
                    <button
                      key={per}
                      type="button"
                      data-testid={`qc-loyer-${per}`}
                      onClick={() => set("mode", per)}
                      className={`px-2 py-0.5 transition-colors duration-200 ${
                        data.mode === per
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
                  id="qc-loyer"
                  type="number"
                  data-testid="qc-loyer"
                  value={data.loyer}
                  onChange={(e) => set("loyer", e.target.value)}
                  placeholder={data.mode === "an" ? "9000" : "750"}
                  className="font-tabular pr-16"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  EUR/{data.mode}
                </span>
              </div>
            </div>
          </div>

          {/* Reglages avances */}
          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="mt-6">
            <CollapsibleTrigger asChild>
              <button
                data-testid="qc-advanced-toggle"
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Gear size={16} /> Reglages avances (multiplicateurs)
                <CaretDown
                  size={14}
                  className={`transition-transform duration-200 ${advancedOpen ? "rotate-180" : ""}`}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4">
              <div className="grid grid-cols-1 gap-5 rounded border border-border bg-secondary/40 p-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="qc-mult-is">Multiplicateur SCI a l'IS</Label>
                  <Input
                    id="qc-mult-is"
                    type="number"
                    step="0.1"
                    data-testid="qc-mult-is"
                    value={mult.is}
                    onChange={(e) => setMultiplier("is", e.target.value)}
                    className="font-tabular"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qc-mult-ir">Multiplicateur Location nue (IR)</Label>
                  <Input
                    id="qc-mult-ir"
                    type="number"
                    step="0.1"
                    data-testid="qc-mult-ir"
                    value={mult.ir}
                    onChange={(e) => setMultiplier("ir", e.target.value)}
                    className="font-tabular"
                  />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
                  Methode rapide : le loyer doit couvrir la mensualite de credit multipliee par ce
                  coefficient pour absorber charges et fiscalite. Plus le regime est taxe, plus le
                  coefficient est eleve.
                </p>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* Resultat */}
        {result && (
          <div className="mt-8 animate-fade-up" data-testid="qc-result">
            {result.type === "viability" && (
              <div className="space-y-4">
                <div className="rounded border border-border bg-background p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-muted-foreground">Mensualite de credit estimee (20 ans)</span>
                    <span className="font-tabular text-xl font-bold">{eur(result.payment)}/mois</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[
                    { key: "is", label: "SCI a l'IS", diff: result.diffIS, required: result.requiredIS },
                    { key: "ir", label: "Location nue (IR)", diff: result.diffIR, required: result.requiredIR },
                  ].map((r) => {
                    const viable = r.diff >= 0;
                    return (
                      <div
                        key={r.key}
                        data-testid={`qc-verdict-${r.key}`}
                        className={`rounded border p-5 ${
                          viable
                            ? "border-success/40 bg-success/10"
                            : "border-danger/40 bg-danger/10"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <p className="font-heading text-base font-semibold">{r.label}</p>
                          {viable ? (
                            <CheckCircle weight="fill" size={22} className="text-success" />
                          ) : (
                            <XCircle weight="fill" size={22} className="text-danger" />
                          )}
                        </div>
                        <p className={`mt-3 font-tabular text-2xl font-bold ${viable ? "text-success" : "text-danger"}`}>
                          {viable ? "Rentable" : "A negocier"}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          Loyer requis : <span className="font-medium text-foreground">{eur(r.required)}/mois</span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Marge : {" "}
                          <span className={`font-medium ${viable ? "text-success" : "text-danger"}`}>
                            {r.diff >= 0 ? "+" : ""}{eur(r.diff)}/mois
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {result.type === "rent" && (
              <div className="rounded border border-border bg-background p-6">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <TrendUp size={18} /> <span className="text-sm">Loyer minimum pour que le bien soit rentable</span>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded border border-border bg-secondary/40 p-5">
                    <p className="text-sm text-muted-foreground">SCI a l'IS</p>
                    <p className="mt-1 font-tabular text-2xl font-bold text-success">{eur(result.requiredIS)}/mois</p>
                  </div>
                  <div className="rounded border border-border bg-secondary/40 p-5">
                    <p className="text-sm text-muted-foreground">Location nue (IR)</p>
                    <p className="mt-1 font-tabular text-2xl font-bold text-success">{eur(result.requiredIR)}/mois</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  Mensualite de credit : <span className="font-medium text-foreground">{eur(result.payment)}/mois</span>
                </p>
              </div>
            )}

            {result.type === "price" && (
              <div className="rounded border border-border bg-background p-6">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <TrendUp size={18} /> <span className="text-sm">Prix d'achat maximum pour rester rentable</span>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded border border-border bg-secondary/40 p-5">
                    <p className="text-sm text-muted-foreground">SCI a l'IS</p>
                    <p className="mt-1 font-tabular text-2xl font-bold text-success">{eur(result.maxPriceIS)}</p>
                  </div>
                  <div className="rounded border border-border bg-secondary/40 p-5">
                    <p className="text-sm text-muted-foreground">Location nue (IR)</p>
                    <p className="mt-1 font-tabular text-2xl font-bold text-success">{eur(result.maxPriceIR)}</p>
                  </div>
                </div>
              </div>
            )}

            <Button
              data-testid="qc-continue"
              onClick={handleContinue}
              size="lg"
              className="mt-6 h-12 w-full gap-2 text-base sm:w-auto"
            >
              Continuer vers l'etude complete <ArrowRight weight="bold" size={18} />
            </Button>
          </div>
        )}

        {!result && (
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Saisissez au moins le taux + (le prix ou le loyer) pour voir le resultat.
          </p>
        )}
      </div>
    </div>
  );
}
