"""Moteur de calcul de rentabilite immobiliere (toutes les formules cote backend)."""
from typing import Optional

PS_RATE = 0.172  # Prelevements sociaux (CSG/CRDS)

# Impot sur les societes (IS) - baremes 2026
IS_RATE_REDUCED = 0.15   # taux reduit PME jusqu'au seuil
IS_RATE_NORMAL = 0.25    # taux normal au-dela
IS_THRESHOLD = 42500     # seuil du taux reduit (par exercice de 12 mois)

# Mois reels des paiements ponctuels (tresorerie mensuelle annee type)
MOIS_NOMS = ["Jan", "Fev", "Mar", "Avr", "Mai", "Juin",
             "Juil", "Aout", "Sep", "Oct", "Nov", "Dec"]
MOIS_TAXE_FONCIERE = 9   # septembre
MOIS_IMPOTS = 6          # juin


def annuity_payment(principal: float, annual_rate_pct: float, years: int) -> float:
    """Mensualite d'un pret a annuites constantes (hors assurance)."""
    n = years * 12
    if n <= 0:
        return 0.0
    r = annual_rate_pct / 100 / 12
    if r == 0:
        return principal / n
    return principal * r / (1 - (1 + r) ** (-n))


def amortization_by_year(principal: float, annual_rate_pct: float, years: int,
                         insurance_annual_pct: float):
    """Tableau d'amortissement agrege par annee."""
    n = years * 12
    r = annual_rate_pct / 100 / 12
    pmt = annuity_payment(principal, annual_rate_pct, years)
    insurance_monthly = principal * (insurance_annual_pct / 100) / 12
    remaining = principal
    rows = []
    first_year_interest = 0.0
    for y in range(1, years + 1):
        year_interest = 0.0
        year_principal = 0.0
        for _m in range(12):
            if remaining <= 0:
                break
            interest = remaining * r
            principal_paid = pmt - interest
            if principal_paid > remaining:
                principal_paid = remaining
            remaining -= principal_paid
            year_interest += interest
            year_principal += principal_paid
        if y == 1:
            first_year_interest = year_interest
        rows.append({
            "annee": y,
            "interets": round(year_interest, 2),
            "capital_rembourse": round(year_principal, 2),
            "assurance": round(insurance_monthly * 12, 2),
            "capital_restant": round(max(remaining, 0), 2),
        })
    return rows, round(pmt, 2), round(insurance_monthly, 2), round(first_year_interest, 2)


def _to_amount(value: float, base: float, is_percent: bool) -> float:
    return base * (value / 100) if is_percent else value


def compute(data: dict, with_levers: bool = True) -> dict:
    """Calcule l'ensemble des indicateurs de rentabilite a partir des entrees."""
    prix = float(data.get("prix_bien", 0) or 0)
    travaux = float(data.get("travaux", 0) or 0)
    notaire_pct = float(data.get("frais_notaire_pct", 8) or 0)
    frais_notaire = round(prix * notaire_pct / 100, 2)
    apport = float(data.get("apport", 0) or 0)

    loyer_mensuel = float(data.get("loyer_mensuel", 0) or 0)
    charges_copro_annuel = float(data.get("charges_copro_annuel", 0) or 0)  # non recuperables
    taxe_fonciere = float(data.get("taxe_fonciere", 0) or 0)
    assurance_pno = float(data.get("assurance_pno", 0) or 0)
    gestion_pct = float(data.get("gestion_pct", 0) or 0)
    vacance_pct = float(data.get("vacance_pct", 0) or 0)

    taux = float(data.get("taux_credit", 0) or 0)
    duree = int(data.get("duree_credit", 0) or 0)
    assurance_credit_pct = float(data.get("assurance_credit_pct", 0) or 0)

    cout_total = round(prix + frais_notaire + travaux, 2)
    montant_emprunte = max(round(cout_total - apport, 2), 0)

    loyer_annuel = loyer_mensuel * 12
    loyer_effectif_annuel = loyer_annuel * (1 - vacance_pct / 100)
    gestion_annuel = loyer_effectif_annuel * gestion_pct / 100

    charges_exploitation = taxe_fonciere + charges_copro_annuel + assurance_pno + gestion_annuel

    # Rendements
    rendement_brut = (loyer_annuel / cout_total * 100) if cout_total else 0
    rendement_net = ((loyer_effectif_annuel - charges_exploitation) / cout_total * 100) if cout_total else 0

    # Pret
    if montant_emprunte > 0 and duree > 0:
        schedule, mensualite, assurance_mensuelle, interets_an1 = amortization_by_year(
            montant_emprunte, taux, duree, assurance_credit_pct)
    else:
        schedule, mensualite, assurance_mensuelle, interets_an1 = [], 0.0, 0.0, 0.0

    cout_credit_mensuel = mensualite + assurance_mensuelle

    # Fiscalite (optionnelle)
    fiscalite = data.get("fiscalite") or {}
    fisc_active = bool(fiscalite.get("active"))
    regime = fiscalite.get("regime", "nue")
    tmi = float(fiscalite.get("tmi", 30) or 0)

    impot_annuel = 0.0
    base_imposable = 0.0
    amortissement_annuel = 0.0
    if fisc_active:
        charges_deductibles = charges_exploitation
        if regime == "micro_bic":
            base_imposable = loyer_annuel * 0.5
            impot_annuel = round(base_imposable * (tmi / 100 + PS_RATE), 2)
        elif regime == "lmnp_reel":
            amortissement_annuel = round(((prix * 0.85) + travaux) / 30, 2)
            base_imposable = max(0.0, loyer_effectif_annuel - charges_deductibles
                                 - interets_an1 - amortissement_annuel)
            impot_annuel = round(base_imposable * (tmi / 100 + PS_RATE), 2)
        elif regime == "sci_is":
            # Societe a l'IS : amortissement du bien deductible, pas de prelevements sociaux
            amortissement_annuel = round(((prix * 0.85) + travaux) / 30, 2)
            base_imposable = max(0.0, loyer_effectif_annuel - charges_deductibles
                                 - interets_an1 - amortissement_annuel)
            impot_annuel = round(IS_RATE_REDUCED * min(base_imposable, IS_THRESHOLD)
                                 + IS_RATE_NORMAL * max(0.0, base_imposable - IS_THRESHOLD), 2)
        else:  # location nue - micro foncier
            base_imposable = loyer_annuel * 0.7
            impot_annuel = round(base_imposable * (tmi / 100 + PS_RATE), 2)

    impot_mensuel = round(impot_annuel / 12, 2)

    # Cash-flow mensuel
    revenu_mensuel = loyer_mensuel * (1 - vacance_pct / 100)
    charges_mensuelles = charges_exploitation / 12
    cashflow_avant_impot = round(revenu_mensuel - charges_mensuelles - cout_credit_mensuel, 2)
    cashflow_apres_impot = round(cashflow_avant_impot - impot_mensuel, 2)
    cashflow_mensuel = cashflow_apres_impot if fisc_active else cashflow_avant_impot

    # Verdict
    rentable = cashflow_mensuel >= 0
    if cashflow_mensuel >= 50:
        verdict = "rentable"
    elif cashflow_mensuel >= 0:
        verdict = "limite"
    else:
        verdict = "non_rentable"

    # Leviers d'action (recommandations) pour atteindre un cash-flow >= 0
    leviers = []
    if with_levers and cashflow_mensuel < 0:
        leviers = _compute_levers(data, frais_notaire, cashflow_mensuel)

    # Repartition des charges (pour le graphique donut)
    repartition = [
        {"poste": "Mensualite credit", "montant": round(mensualite * 12, 2)},
        {"poste": "Assurance credit", "montant": round(assurance_mensuelle * 12, 2)},
        {"poste": "Taxe fonciere", "montant": round(taxe_fonciere, 2)},
        {"poste": "Charges copro", "montant": round(charges_copro_annuel, 2)},
        {"poste": "Assurance PNO", "montant": round(assurance_pno, 2)},
        {"poste": "Gestion", "montant": round(gestion_annuel, 2)},
    ]
    if fisc_active:
        repartition.append({"poste": "Impots", "montant": round(impot_annuel, 2)})
    repartition = [r for r in repartition if r["montant"] > 0]

    # Evolution du cash-flow cumule sur la duree du pret
    evolution = []
    cumul = 0.0
    horizon = duree if duree > 0 else 20
    for y in range(1, horizon + 1):
        annual_cf = cashflow_mensuel * 12
        cumul += annual_cf
        evolution.append({"annee": y, "cashflow_annuel": round(annual_cf, 2),
                          "cumul": round(cumul, 2)})

    # Tresorerie mensuelle (annee type) avec paiements ponctuels reels :
    # la taxe fonciere est prelevee une seule fois (septembre) et l'impot une
    # seule fois (juin), au lieu d'etre lisses sur 12 mois.
    charges_recurrentes_mensuelles = (charges_copro_annuel + assurance_pno + gestion_annuel) / 12
    tresorerie = []
    cumul_annee = 0.0
    for m in range(1, 13):
        taxe_du_mois = taxe_fonciere if m == MOIS_TAXE_FONCIERE else 0.0
        impot_du_mois = impot_annuel if (fisc_active and m == MOIS_IMPOTS) else 0.0
        sorties = charges_recurrentes_mensuelles + cout_credit_mensuel + taxe_du_mois + impot_du_mois
        cf_mois = revenu_mensuel - sorties
        cumul_annee += cf_mois
        tresorerie.append({
            "mois": m,
            "mois_nom": MOIS_NOMS[m - 1],
            "entrees": round(revenu_mensuel, 2),
            "charges_courantes": round(charges_recurrentes_mensuelles + cout_credit_mensuel, 2),
            "taxe_fonciere": round(taxe_du_mois, 2),
            "impots": round(impot_du_mois, 2),
            "cashflow": round(cf_mois, 2),
            "cumul": round(cumul_annee, 2),
        })

    return {
        "cout_total": cout_total,
        "frais_notaire": frais_notaire,
        "montant_emprunte": montant_emprunte,
        "rendement_brut": round(rendement_brut, 2),
        "rendement_net": round(rendement_net, 2),
        "mensualite_credit": mensualite,
        "assurance_credit_mensuelle": assurance_mensuelle,
        "cout_credit_mensuel": round(cout_credit_mensuel, 2),
        "cashflow_avant_impot": cashflow_avant_impot,
        "cashflow_apres_impot": cashflow_apres_impot,
        "cashflow_mensuel": cashflow_mensuel,
        "cashflow_annuel": round(cashflow_mensuel * 12, 2),
        "fiscalite_active": fisc_active,
        "regime": regime if fisc_active else None,
        "base_imposable": round(base_imposable, 2) if fisc_active else None,
        "amortissement_annuel": amortissement_annuel if fisc_active else None,
        "impot_annuel": round(impot_annuel, 2) if fisc_active else None,
        "impot_mensuel": impot_mensuel if fisc_active else None,
        "taxe_fonciere_annuelle": round(taxe_fonciere, 2),
        "mois_taxe_fonciere": MOIS_NOMS[MOIS_TAXE_FONCIERE - 1],
        "mois_impots": MOIS_NOMS[MOIS_IMPOTS - 1] if fisc_active else None,
        "rentable": rentable,
        "verdict": verdict,
        "leviers": leviers,
        "tableau_amortissement": schedule,
        "repartition_charges": repartition,
        "evolution_cashflow": evolution,
        "tresorerie_mensuelle": tresorerie,
    }


def _cashflow_only(data: dict) -> float:
    return compute(data, with_levers=False)["cashflow_mensuel"]


def _binary_search(make_data, low, high, target=0.0, increasing=True, iters=40):
    """Recherche la valeur donnant cashflow=target. increasing: cashflow augmente avec x."""
    for _ in range(iters):
        mid = (low + high) / 2
        cf = _cashflow_only(make_data(mid))
        if increasing:
            if cf < target:
                low = mid
            else:
                high = mid
        else:
            if cf < target:
                high = mid
            else:
                low = mid
    return (low + high) / 2


def _compute_levers(data: dict, frais_notaire: float, current_cf: float):
    leviers = []
    loyer = float(data.get("loyer_mensuel", 0) or 0)
    prix = float(data.get("prix_bien", 0) or 0)
    apport = float(data.get("apport", 0) or 0)
    cout_total = prix + frais_notaire + float(data.get("travaux", 0) or 0)

    # Loyer cible (cashflow augmente avec le loyer)
    try:
        target_loyer = _binary_search(
            lambda x: {**data, "loyer_mensuel": x}, loyer, loyer * 4, increasing=True)
        if target_loyer > loyer:
            leviers.append({
                "type": "loyer",
                "titre": "Augmenter le loyer",
                "valeur_actuelle": round(loyer, 0),
                "valeur_cible": round(target_loyer, 0),
                "unite": "EUR/mois",
                "description": f"Vise un loyer de {round(target_loyer)} EUR/mois pour equilibrer le cash-flow.",
            })
    except Exception:
        pass

    # Prix d'achat cible (cashflow augmente quand le prix baisse)
    try:
        target_prix = _binary_search(
            lambda x: {**data, "prix_bien": x}, 0, prix, increasing=False)
        if target_prix < prix:
            ecart = round((1 - target_prix / prix) * 100) if prix else 0
            leviers.append({
                "type": "prix",
                "titre": "Negocier le prix d'achat",
                "valeur_actuelle": round(prix, 0),
                "valeur_cible": round(target_prix, 0),
                "unite": "EUR",
                "description": f"Un prix de {round(target_prix)} EUR (-{ecart}%) rend le projet rentable.",
            })
    except Exception:
        pass

    # Apport cible (cashflow augmente avec l'apport)
    try:
        target_apport = _binary_search(
            lambda x: {**data, "apport": x}, apport, cout_total, increasing=True)
        if target_apport > apport and target_apport <= cout_total:
            leviers.append({
                "type": "apport",
                "titre": "Augmenter l'apport",
                "valeur_actuelle": round(apport, 0),
                "valeur_cible": round(target_apport, 0),
                "unite": "EUR",
                "description": f"Un apport de {round(target_apport)} EUR reduit la mensualite et equilibre le cash-flow.",
            })
    except Exception:
        pass

    return leviers


FORMULAS = [
    {
        "cle": "cout_total",
        "nom": "Cout total de l'operation",
        "formule": "Prix du bien + Frais de notaire + Travaux",
        "explication": "Le montant total reellement investi dans le projet.",
    },
    {
        "cle": "rendement_brut",
        "nom": "Rendement brut",
        "formule": "(Loyer annuel / Cout total) x 100",
        "explication": "Premier indicateur rapide, sans tenir compte des charges ni des impots.",
    },
    {
        "cle": "rendement_net",
        "nom": "Rendement net de charges",
        "formule": "((Loyer effectif - Charges d'exploitation) / Cout total) x 100",
        "explication": "Charges = taxe fonciere + charges copro + assurance PNO + frais de gestion. Le loyer effectif tient compte de la vacance locative.",
    },
    {
        "cle": "mensualite_credit",
        "nom": "Mensualite du credit",
        "formule": "C x t / (1 - (1 + t)^-n)",
        "explication": "C = capital emprunte, t = taux mensuel, n = nombre de mensualites. L'assurance est ajoutee a part.",
    },
    {
        "cle": "cashflow_mensuel",
        "nom": "Cash-flow mensuel",
        "formule": "Loyer effectif - Charges - Mensualite credit - Assurance (- Impots)",
        "explication": "Ce qui reste (ou manque) chaque mois une fois tout paye. Vert si positif, rouge si negatif.",
    },
    {
        "cle": "fiscalite",
        "nom": "Impot (selon regime)",
        "formule": "Base imposable x (TMI + 17,2% PS)  |  IS : 15% jusqu'a 42 500 EUR puis 25%",
        "explication": "Location nue: abattement 30% (micro-foncier). Micro-BIC: abattement 50%. LMNP reel: charges + interets + amortissement deduits (TMI + PS). SCI a l'IS: charges + interets + amortissement deduits, imposes a 15% jusqu'a 42 500 EUR de benefice puis 25% (baremes 2026, sans prelevements sociaux).",
    },
]
