import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import {
  ArrowRight,
  TrendUp,
  Coins,
  Scales,
  ChartLineUp,
  CheckCircle,
  Lightning,
} from "@phosphor-icons/react";

const features = [
  {
    icon: TrendUp,
    titre: "Rendement brut & net",
    desc: "Calcule en un instant la rentabilite reelle de votre bien, charges comprises.",
  },
  {
    icon: Coins,
    titre: "Cash-flow mensuel",
    desc: "Sachez exactement combien il vous reste (ou manque) chaque mois.",
  },
  {
    icon: Scales,
    titre: "Fiscalite optionnelle",
    desc: "Activez le calcul fiscal : location nue, micro-BIC ou LMNP au reel.",
  },
  {
    icon: ChartLineUp,
    titre: "Verdict & leviers",
    desc: "Rentable ou non ? On vous dit precisement comment le rendre rentable.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-10 py-16 lg:grid-cols-12 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-7 animate-fade-up">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Investissement immobilier
            </span>
            <h1 className="mt-4 font-heading text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Ce bien est-il <span className="text-brand">vraiment rentable</span> ?
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Testez la rentabilite de votre projet en quelques secondes. Rendement, cash-flow,
              simulation de pret et impact fiscal : un verdict clair, et les leviers pour ameliorer
              votre operation.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/simulateur" data-testid="hero-cta">
                <Button size="lg" className="h-12 gap-2 px-7 text-base">
                  Tester un projet <ArrowRight weight="bold" size={18} />
                </Button>
              </Link>
              <Link to="/calcul-rapide" data-testid="hero-quickcalc-link">
                <Button variant="outline" size="lg" className="h-12 gap-2 px-7 text-base">
                  <Lightning weight="fill" size={18} /> Calcul rapide
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Sans engagement", "Calculs fiables", "Sauvegarde de vos simulations"].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <CheckCircle weight="fill" size={16} className="text-success" /> {t}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded border border-border">
              <img
                src="https://images.pexels.com/photos/9458996/pexels-photo-9458996.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
                alt="Immeuble moderne"
                className="h-72 w-full object-cover sm:h-96 lg:h-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-border bg-secondary/40">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Tout pour decider en confiance
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.titre} className="bg-background p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded bg-primary text-primary-foreground">
                  <f.icon size={22} weight="duotone" />
                </span>
                <h3 className="mt-5 font-heading text-lg font-medium">{f.titre}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="rounded border border-border bg-primary p-10 text-center sm:p-16">
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-primary-foreground sm:text-3xl">
            Pret a evaluer votre prochain investissement ?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-primary-foreground/70">
            Renseignez votre projet, obtenez un verdict immediat et sauvegardez vos simulations.
          </p>
          <Link to="/simulateur" data-testid="cta-bottom">
            <Button size="lg" variant="secondary" className="mt-8 h-12 gap-2 px-7 text-base">
              Lancer une simulation <ArrowRight weight="bold" size={18} />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
