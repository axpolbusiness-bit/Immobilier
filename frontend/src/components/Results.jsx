import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { eur, pct } from "@/lib/api";
import {
  TrendUp,
  Coins,
  Wallet,
  CheckCircle,
  WarningCircle,
  XCircle,
  ArrowRight,
} from "@phosphor-icons/react";

const PIE_COLORS = ["#3B82F6", "#0F172A", "#10B981", "#F59E0B", "#8B5CF6", "#EF4444", "#64748B"];

function Metric({ label, value, sub, tone, icon: Icon, testid }) {
  const toneClass =
    tone === "good" ? "text-success" : tone === "bad" ? "text-danger" : "text-foreground";
  return (
    <div className="bg-background p-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          {label}
        </span>
        {Icon && <Icon size={18} className="text-muted-foreground" />}
      </div>
      <p data-testid={testid} className={`mt-3 font-tabular text-3xl font-bold tracking-tight ${toneClass}`}>
        {value}
      </p>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function Results({ results }) {
  if (!results) return null;
  const r = results;
  const cfTone = r.cashflow_mensuel >= 0 ? "good" : "bad";

  const verdictMap = {
    rentable: {
      label: "Projet rentable",
      icon: CheckCircle,
      cls: "border-success/40 bg-success/10 text-success",
      desc: "Le cash-flow est positif : ce bien s'autofinance et vous rapporte chaque mois.",
    },
    limite: {
      label: "Rentabilite limite",
      icon: WarningCircle,
      cls: "border-amber-400/50 bg-amber-50 text-amber-700",
      desc: "Le projet est a l'equilibre. Une marge de securite supplementaire serait prudente.",
    },
    non_rentable: {
      label: "Non rentable en l'etat",
      icon: XCircle,
      cls: "border-danger/40 bg-danger/10 text-danger",
      desc: "Le cash-flow est negatif : vous devez compenser chaque mois. Voir les leviers ci-dessous.",
    },
  };
  const v = verdictMap[r.verdict] || verdictMap.limite;

  return (
    <div className="space-y-8" data-testid="results-panel">
      {/* Verdict */}
      <div className={`flex flex-col gap-3 rounded border p-6 sm:flex-row sm:items-center ${v.cls}`}>
        <v.icon weight="fill" size={36} className="shrink-0" />
        <div>
          <h3 data-testid="verdict-label" className="font-heading text-xl font-semibold">
            {v.label}
          </h3>
          <p className="mt-0.5 text-sm opacity-90">{v.desc}</p>
        </div>
        <div className="sm:ml-auto sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] opacity-80">Cash-flow</p>
          <p className="font-tabular text-2xl font-bold">{eur(r.cashflow_mensuel)}/mois</p>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Rendement brut"
          value={pct(r.rendement_brut)}
          icon={TrendUp}
          testid="metric-rendement-brut"
        />
        <Metric
          label="Rendement net"
          value={pct(r.rendement_net)}
          tone={r.rendement_net >= 3 ? "good" : r.rendement_net < 0 ? "bad" : "neutral"}
          icon={Coins}
          testid="metric-rendement-net"
        />
        <Metric
          label="Cash-flow / mois"
          value={eur(r.cashflow_mensuel)}
          tone={cfTone}
          sub={`${eur(r.cashflow_annuel)} / an`}
          icon={Wallet}
          testid="metric-cashflow"
        />
        <Metric
          label="Mensualite credit"
          value={eur(r.cout_credit_mensuel)}
          sub={`Emprunt ${eur(r.montant_emprunte)}`}
          testid="metric-mensualite"
        />
      </div>

      {r.fiscalite_active && (
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-3">
          <Metric label="Cash-flow avant impot" value={eur(r.cashflow_avant_impot)} />
          <Metric label="Impot estime / an" value={eur(r.impot_annuel)} tone="bad" />
          <Metric label="Cash-flow apres impot" value={eur(r.cashflow_apres_impot)} tone={r.cashflow_apres_impot >= 0 ? "good" : "bad"} />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded border border-border bg-background p-6">
          <h4 className="font-heading text-lg font-medium">Cash-flow cumule</h4>
          <p className="text-sm text-muted-foreground">Evolution sur la duree du credit</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={r.evolution_cashflow} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="annee" tick={{ fontSize: 12 }} stroke="#475569" />
                <YAxis tick={{ fontSize: 12 }} stroke="#475569" width={60}
                  tickFormatter={(val) => `${Math.round(val / 1000)}k`} />
                <Tooltip formatter={(val) => eur(val)} labelFormatter={(l) => `Annee ${l}`} />
                <Line type="monotone" dataKey="cumul" stroke="#3B82F6" strokeWidth={2.5} dot={false} name="Cumul" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded border border-border bg-background p-6">
          <h4 className="font-heading text-lg font-medium">Repartition des charges</h4>
          <p className="text-sm text-muted-foreground">Depenses annuelles</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={r.repartition_charges}
                  dataKey="montant"
                  nameKey="poste"
                  innerRadius={50}
                  outerRadius={85}
                  paddingAngle={2}
                >
                  {r.repartition_charges.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => eur(val)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Leviers */}
      {r.leviers && r.leviers.length > 0 && (
        <div className="rounded border border-border bg-background p-6">
          <h4 className="font-heading text-lg font-medium">Comment rendre ce projet rentable ?</h4>
          <p className="text-sm text-muted-foreground">
            Agissez sur l'un de ces leviers pour atteindre un cash-flow a l'equilibre.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {r.leviers.map((l) => (
              <div key={l.type} data-testid={`levier-${l.type}`} className="rounded border border-border bg-secondary/40 p-5">
                <p className="font-heading text-base font-medium">{l.titre}</p>
                <div className="mt-3 flex items-center gap-2 font-tabular">
                  <span className="text-muted-foreground line-through">
                    {l.unite === "EUR/mois" || l.unite === "EUR" ? eur(l.valeur_actuelle) : l.valeur_actuelle}
                  </span>
                  <ArrowRight size={16} className="text-brand" />
                  <span className="text-lg font-bold text-success">
                    {l.unite === "EUR/mois" || l.unite === "EUR" ? eur(l.valeur_cible) : l.valeur_cible}
                    {l.unite === "EUR/mois" ? "/mois" : ""}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{l.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tresorerie mensuelle annee type */}
      {r.tresorerie_mensuelle && r.tresorerie_mensuelle.length > 0 && (
        <div className="rounded border border-border bg-background p-6" data-testid="tresorerie-section">
          <h4 className="font-heading text-lg font-medium">Tresorerie mensuelle (annee type)</h4>
          <p className="text-sm text-muted-foreground">
            Vue reelle des flux : la taxe fonciere est payee en une fois en{" "}
            <span className="font-medium text-foreground">{r.mois_taxe_fonciere}</span>
            {r.fiscalite_active && r.mois_impots ? (
              <>
                {" "}et l'impot en{" "}
                <span className="font-medium text-foreground">{r.mois_impots}</span>
              </>
            ) : null}
            , et non lisses sur 12 mois.
          </p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={r.tresorerie_mensuelle} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="mois_nom" tick={{ fontSize: 11 }} stroke="#475569" />
                <YAxis tick={{ fontSize: 12 }} stroke="#475569" width={55}
                  tickFormatter={(val) => `${Math.round(val)}`} />
                <Tooltip
                  formatter={(val, name) => [eur(val), name]}
                  labelFormatter={(l) => `Mois : ${l}`}
                />
                <Bar dataKey="cashflow" name="Cash-flow" radius={[3, 3, 0, 0]}>
                  {r.tresorerie_mensuelle.map((m, i) => (
                    <Cell key={i} fill={m.cashflow >= 0 ? "#10B981" : "#EF4444"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 max-h-80 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mois</TableHead>
                  <TableHead className="text-right">Loyer percu</TableHead>
                  <TableHead className="text-right">Charges + credit</TableHead>
                  <TableHead className="text-right">Taxe fonciere</TableHead>
                  {r.fiscalite_active && <TableHead className="text-right">Impots</TableHead>}
                  <TableHead className="text-right">Cash-flow du mois</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.tresorerie_mensuelle.map((m) => (
                  <TableRow key={m.mois} data-testid={`tresorerie-row-${m.mois}`}>
                    <TableCell className="font-medium">{m.mois_nom}</TableCell>
                    <TableCell className="text-right font-tabular">{eur(m.entrees)}</TableCell>
                    <TableCell className="text-right font-tabular text-muted-foreground">
                      -{eur(m.charges_courantes)}
                    </TableCell>
                    <TableCell className="text-right font-tabular">
                      {m.taxe_fonciere > 0 ? (
                        <span className="font-semibold text-danger">-{eur(m.taxe_fonciere)}</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    {r.fiscalite_active && (
                      <TableCell className="text-right font-tabular">
                        {m.impots > 0 ? (
                          <span className="font-semibold text-danger">-{eur(m.impots)}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    )}
                    <TableCell className={`text-right font-tabular font-semibold ${m.cashflow >= 0 ? "text-success" : "text-danger"}`}>
                      {eur(m.cashflow)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Amortization table */}
      {r.tableau_amortissement && r.tableau_amortissement.length > 0 && (
        <div className="rounded border border-border bg-background p-6">
          <h4 className="font-heading text-lg font-medium">Tableau d'amortissement du pret</h4>
          <div className="mt-4 max-h-96 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Annee</TableHead>
                  <TableHead className="text-right">Interets</TableHead>
                  <TableHead className="text-right">Capital rembourse</TableHead>
                  <TableHead className="text-right">Assurance</TableHead>
                  <TableHead className="text-right">Capital restant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.tableau_amortissement.map((row) => (
                  <TableRow key={row.annee}>
                    <TableCell className="font-medium">{row.annee}</TableCell>
                    <TableCell className="text-right font-tabular">{eur(row.interets)}</TableCell>
                    <TableCell className="text-right font-tabular">{eur(row.capital_rembourse)}</TableCell>
                    <TableCell className="text-right font-tabular">{eur(row.assurance)}</TableCell>
                    <TableCell className="text-right font-tabular">{eur(row.capital_restant)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
