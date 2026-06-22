# PRD — Rentaplus (Testeur de Rentabilité Immobilière)

## Problème / Vision
Web app (FR) pour simuler et tester la rentabilité d'un projet d'investissement immobilier :
saisie projet → calculs rentabilité → simulation de prêt → fiscalité optionnelle → verdict clair
(rentable ou non) + leviers d'action si non rentable. Sauvegarde et tableau de bord par utilisateur.
Toutes les formules de calcul sont 100% backend, exposées via API.

## Stack & Architecture
- Frontend : React (CRA + craco), TailwindCSS, shadcn/ui, recharts, @phosphor-icons/react.
- Backend : FastAPI, moteur de calcul pur dans `calc.py`, routes dans `server.py`.
- DB : MongoDB (users, simulations).
- Auth : JWT Bearer (token en localStorage côté front), bcrypt.

## Personas
- Particulier débutant qui évalue un bien avant achat.
- Investisseur aguerri qui compare plusieurs projets.

## Implémenté (2026-06-22)
- Landing FR avec hero + CTA "Tester un projet".
- Auth JWT : inscription (/inscription), connexion (/connexion), /api/auth (register/login/me). Compte démo : demo@rentaplus.fr / Demo1234!.
- Simulateur 3 étapes (Le bien / Financement / Fiscalité optionnelle via toggle, régimes nue/micro_bic/lmnp_reel + TMI).
- Moteur backend `/api/calculate` : rendement brut/net, cash-flow (avant/après impôt), tableau d'amortissement, répartition des charges, évolution cash-flow cumulé, verdict (rentable/limite/non_rentable), leviers (loyer/prix/apport) calculés par recherche dichotomique.
- `/api/formulas` : définitions des formules exposées au front.
- Sauvegarde + dashboard : CRUD `/api/simulations` (isolation par utilisateur), reprise d'une simulation.
- Résultats : cartes code couleur vert/rouge, graphiques (line + donut), tableau d'amortissement, bloc leviers.
- Testé e2e : 12/12 backend + tous les flux frontend OK (iteration_1.json).

## Backlog (prioritisé)
- P1 : Connexion Google (Emergent) — demandée "si possible", différée.
- P1 : Comparateur de projets côte à côte.
- P2 : Export PDF de la simulation.
- P2 : Projection 10/20 ans (revente, plus-value).
- P2 : Données de marché (prix au m² par ville).
- P3 : Affiner les modèles fiscaux (déficit foncier, plafonds micro réels, report amortissement LMNP).

## Notes techniques
- webpack-dev-server fixé en 4.15.2 (resolutions) — v5 incompatible avec react-scripts 5 (onAfterSetupMiddleware).
- Fiscalité simplifiée (estimations) : nue=micro-foncier 30%, micro-BIC 50%, LMNP réel (charges+intérêts+amortissement), PS 17,2% + TMI.
