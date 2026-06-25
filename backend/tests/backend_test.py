"""Backend API tests for Rentaplus (FR real estate profitability tester).

Covers: /api/calculate, /api/formulas, auth (register/login/me),
simulations CRUD, and user isolation. Uses REACT_APP_BACKEND_URL.
"""
import os
import time
import uuid
import requests
import pytest
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = "demo@rentaplus.fr"
DEMO_PASSWORD = "Demo1234!"


# ----------------- Fixtures -----------------
@pytest.fixture(scope="session")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def demo_token(http):
    r = http.post(f"{API}/auth/login",
                  json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200, f"Demo login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def demo_auth(demo_token):
    return {"Authorization": f"Bearer {demo_token}"}


# Default inputs from frontend that yield NEGATIVE cashflow -> non_rentable
NEGATIVE_INPUTS = {
    "prix_bien": 150000,
    "frais_notaire_pct": 8,
    "travaux": 10000,
    "apport": 20000,
    "loyer_mensuel": 750,
    "charges_copro_annuel": 600,
    "taxe_fonciere": 900,
    "assurance_pno": 150,
    "gestion_pct": 7,
    "vacance_pct": 5,
    "taux_credit": 3.5,
    "duree_credit": 20,
    "assurance_credit_pct": 0.36,
    "fiscalite": {"active": False, "regime": "nue", "tmi": 30},
}


# ----------------- Health/Formulas -----------------
class TestFormulas:
    def test_formulas_list(self, http):
        r = http.get(f"{API}/formulas")
        assert r.status_code == 200
        body = r.json()
        assert "formulas" in body and isinstance(body["formulas"], list)
        assert len(body["formulas"]) >= 5
        keys = {f["cle"] for f in body["formulas"]}
        assert {"rendement_brut", "rendement_net", "cashflow_mensuel"}.issubset(keys)


# ----------------- Calculate -----------------
class TestCalculate:
    def test_calculate_returns_full_payload_and_leviers(self, http):
        r = http.post(f"{API}/calculate", json=NEGATIVE_INPUTS)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ("rendement_brut", "rendement_net", "cashflow_mensuel",
                  "verdict", "tableau_amortissement", "repartition_charges",
                  "evolution_cashflow", "leviers"):
            assert k in d, f"missing key {k}"
        assert d["cashflow_mensuel"] < 0
        assert d["verdict"] == "non_rentable"
        assert isinstance(d["tableau_amortissement"], list)
        assert len(d["tableau_amortissement"]) == 20
        # First year row
        row = d["tableau_amortissement"][0]
        for k in ("annee", "interets", "capital_rembourse", "assurance", "capital_restant"):
            assert k in row
        # Leviers present and contain expected types
        types = {lev["type"] for lev in d["leviers"]}
        assert types.intersection({"loyer", "prix", "apport"}), types
        # No tax keys when fiscalite inactive
        assert d.get("impot_annuel") in (None, 0, 0.0)

    def test_calculate_with_fiscalite_active(self, http):
        payload = {**NEGATIVE_INPUTS,
                   "fiscalite": {"active": True, "regime": "lmnp_reel", "tmi": 30}}
        r = http.post(f"{API}/calculate", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["fiscalite_active"] is True
        assert d["regime"] == "lmnp_reel"
        assert d["impot_annuel"] is not None
        assert d["cashflow_apres_impot"] is not None
        # cashflow_mensuel uses after-tax when active
        assert d["cashflow_mensuel"] == d["cashflow_apres_impot"]

    # --- SCI IS regime (new) ---
    def test_calculate_sci_is_reduced_rate(self, http):
        """Base < 42500 EUR -> 15% IS, no PS."""
        payload = {
            "prix_bien": 150000, "frais_notaire_pct": 8, "travaux": 10000, "apport": 50000,
            "loyer_mensuel": 1500, "taxe_fonciere": 900,
            "taux_credit": 3.5, "duree_credit": 20, "assurance_credit_pct": 0.36,
            "fiscalite": {"active": True, "regime": "sci_is", "tmi": 30},
        }
        r = http.post(f"{API}/calculate", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["fiscalite_active"] is True
        assert d["regime"] == "sci_is"
        # Base imposable expected ~8315 EUR
        assert 8000 < d["base_imposable"] < 8700, f"base_imposable={d['base_imposable']}"
        # 15% reduced rate -> ~1247 EUR ; verify EXACTLY 15% (no PS)
        expected_impot = round(0.15 * d["base_imposable"], 2)
        assert abs(d["impot_annuel"] - expected_impot) < 0.5, \
            f"impot_annuel={d['impot_annuel']} expected~{expected_impot}"
        assert 1150 < d["impot_annuel"] < 1320, f"impot_annuel={d['impot_annuel']}"
        # Amortissement: (150000*0.85 + 10000)/30 = 4583.33
        assert abs(d["amortissement_annuel"] - 4583.33) < 1.0

    def test_calculate_sci_is_high_base_uses_25pct_bracket(self, http):
        """Base > 42500 EUR -> 15% on first 42500 + 25% on excess (no PS)."""
        payload = {
            "prix_bien": 150000, "frais_notaire_pct": 8, "travaux": 10000, "apport": 50000,
            "loyer_mensuel": 8000,  # very high rent forces base > 42500
            "taxe_fonciere": 900,
            "taux_credit": 3.5, "duree_credit": 20, "assurance_credit_pct": 0.36,
            "fiscalite": {"active": True, "regime": "sci_is", "tmi": 30},
        }
        r = http.post(f"{API}/calculate", json=payload)
        assert r.status_code == 200
        d = r.json()
        base = d["base_imposable"]
        assert base > 42500, f"Expected base > 42500, got {base}"
        # Expected: 0.15*42500 + 0.25*(base-42500)
        expected = round(0.15 * 42500 + 0.25 * (base - 42500), 2)
        assert abs(d["impot_annuel"] - expected) < 1.0, \
            f"impot_annuel={d['impot_annuel']} expected~{expected} (base={base})"
        # Make sure it's NOT computed as TMI+PS (which would be base*0.472)
        wrong_tmi_ps = base * (0.30 + 0.172)
        assert abs(d["impot_annuel"] - wrong_tmi_ps) > 100, "SCI IS must not use TMI+PS"

    def test_calculate_regression_other_regimes_still_use_tmi_ps(self, http):
        """Regression: nue, micro_bic, lmnp_reel still apply TMI + 17.2% PS."""
        base_payload = {**NEGATIVE_INPUTS, "loyer_mensuel": 1500, "apport": 50000}
        # micro_bic: base = loyer_annuel * 0.5 ; impot = base * (tmi/100 + PS)
        for regime in ("nue", "micro_bic", "lmnp_reel"):
            p = {**base_payload, "fiscalite": {"active": True, "regime": regime, "tmi": 30}}
            r = http.post(f"{API}/calculate", json=p)
            assert r.status_code == 200, r.text
            d = r.json()
            assert d["regime"] == regime
            if d["base_imposable"] > 0:
                expected_with_ps = round(d["base_imposable"] * (0.30 + 0.172), 2)
                # Allow tiny rounding diff
                assert abs(d["impot_annuel"] - expected_with_ps) < 1.0, \
                    f"{regime}: impot={d['impot_annuel']} expected~{expected_with_ps}"

    # --- Tresorerie mensuelle (annee type) - NEW ---
    def test_tresorerie_mensuelle_structure_and_lumpy_payments(self, http):
        """The /api/calculate response must include tresorerie_mensuelle (12 rows)
        with taxe_fonciere only in September and impots only in June (when fiscalite)."""
        payload = {**NEGATIVE_INPUTS,
                   "fiscalite": {"active": True, "regime": "micro_bic", "tmi": 30}}
        r = http.post(f"{API}/calculate", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        # Top-level keys
        assert "tresorerie_mensuelle" in d
        assert d.get("mois_taxe_fonciere") == "Sep"
        assert d.get("mois_impots") == "Juin"
        assert d.get("taxe_fonciere_annuelle") == NEGATIVE_INPUTS["taxe_fonciere"]
        tres = d["tresorerie_mensuelle"]
        assert isinstance(tres, list) and len(tres) == 12
        # Each row has the required fields
        required = {"mois", "mois_nom", "entrees", "charges_courantes",
                    "taxe_fonciere", "impots", "cashflow", "cumul"}
        for row in tres:
            assert required.issubset(row.keys()), f"missing in row {row}"
        # Taxe fonciere only in Sep (mois=9)
        for row in tres:
            if row["mois"] == 9:
                assert row["taxe_fonciere"] > 0, "Sep must carry taxe fonciere"
                assert abs(row["taxe_fonciere"] - NEGATIVE_INPUTS["taxe_fonciere"]) < 0.5
            else:
                assert row["taxe_fonciere"] == 0, f"taxe_fonciere should be 0 in {row['mois_nom']}"
        # Impots only in June (mois=6) when fiscalite active and impot_annuel>0
        assert d["impot_annuel"] > 0, "micro_bic + TMI 30 must yield positive impot"
        for row in tres:
            if row["mois"] == 6:
                assert row["impots"] > 0, "June must carry impot"
                assert abs(row["impots"] - d["impot_annuel"]) < 0.5
            else:
                assert row["impots"] == 0, f"impots should be 0 in {row['mois_nom']}"
        # Sum of monthly cashflows ~ cashflow_annuel
        total = round(sum(row["cashflow"] for row in tres), 2)
        assert abs(total - d["cashflow_annuel"]) < 1.0, \
            f"sum monthly={total} vs annual={d['cashflow_annuel']}"
        # Cumul on December equals total
        assert abs(tres[-1]["cumul"] - total) < 0.5

    def test_tresorerie_mensuelle_no_fiscalite(self, http):
        """When fiscalite inactive, impots=0 every month, mois_impots is None."""
        r = http.post(f"{API}/calculate", json=NEGATIVE_INPUTS)
        assert r.status_code == 200
        d = r.json()
        assert d.get("mois_impots") is None
        assert d.get("mois_taxe_fonciere") == "Sep"
        tres = d["tresorerie_mensuelle"]
        assert len(tres) == 12
        for row in tres:
            assert row["impots"] == 0
        # Sep still has taxe_fonciere
        sep = next(r for r in tres if r["mois"] == 9)
        assert sep["taxe_fonciere"] == NEGATIVE_INPUTS["taxe_fonciere"]

    def test_calculate_profitable_no_leviers(self, http):
        # Very strong rent -> cashflow should be positive
        payload = {**NEGATIVE_INPUTS, "loyer_mensuel": 3000, "apport": 50000}
        r = http.post(f"{API}/calculate", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["cashflow_mensuel"] > 0
        assert d["verdict"] in ("rentable", "limite")
        assert d["leviers"] == []


# ----------------- Auth -----------------
class TestAuth:
    def test_demo_login(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
        assert r.status_code == 200
        body = r.json()
        assert "token" in body and "user" in body
        assert body["user"]["email"] == DEMO_EMAIL

    def test_login_invalid(self, http):
        r = http.post(f"{API}/auth/login",
                      json={"email": DEMO_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_requires_token(self, http):
        r = http.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self, http, demo_auth):
        r = http.get(f"{API}/auth/me", headers=demo_auth)
        assert r.status_code == 200
        assert r.json()["email"] == DEMO_EMAIL

    def test_register_and_duplicate(self, http):
        email = f"test_user_{uuid.uuid4().hex[:8]}@example.com"
        r = http.post(f"{API}/auth/register",
                      json={"name": "Test User", "email": email, "password": "secret123"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["email"] == email
        assert body["token"]

        # duplicate
        r2 = http.post(f"{API}/auth/register",
                       json={"name": "Test User", "email": email, "password": "secret123"})
        assert r2.status_code == 400


# ----------------- Simulations CRUD + isolation -----------------
class TestSimulations:
    created_ids = []

    def test_requires_auth(self, http):
        r = http.get(f"{API}/simulations")
        assert r.status_code == 401

    def test_create_list_get_delete(self, http, demo_auth):
        # Create
        body = {"nom": "TEST_sim_" + uuid.uuid4().hex[:6], "inputs": NEGATIVE_INPUTS}
        r = http.post(f"{API}/simulations", json=body, headers=demo_auth)
        assert r.status_code == 200, r.text
        created = r.json()
        assert "id" in created and "results" in created
        assert created["results"]["verdict"] == "non_rentable"
        sid = created["id"]
        TestSimulations.created_ids.append(sid)

        # List
        r = http.get(f"{API}/simulations", headers=demo_auth)
        assert r.status_code == 200
        ids = [s["id"] for s in r.json()]
        assert sid in ids

        # GET single
        r = http.get(f"{API}/simulations/{sid}", headers=demo_auth)
        assert r.status_code == 200
        assert r.json()["nom"] == body["nom"]

        # Delete
        r = http.delete(f"{API}/simulations/{sid}", headers=demo_auth)
        assert r.status_code == 200
        # Verify removal
        r = http.get(f"{API}/simulations/{sid}", headers=demo_auth)
        assert r.status_code == 404

    def test_user_isolation(self, http, demo_auth):
        # Create with demo
        body = {"nom": "TEST_iso_" + uuid.uuid4().hex[:6], "inputs": NEGATIVE_INPUTS}
        r = http.post(f"{API}/simulations", json=body, headers=demo_auth)
        sid = r.json()["id"]

        # Create another user
        email = f"iso_{uuid.uuid4().hex[:8]}@example.com"
        rr = http.post(f"{API}/auth/register",
                       json={"name": "Iso", "email": email, "password": "secret123"})
        token = rr.json()["token"]
        other_auth = {"Authorization": f"Bearer {token}"}

        # Other user cannot see demo sim
        r = http.get(f"{API}/simulations/{sid}", headers=other_auth)
        assert r.status_code == 404
        r = http.delete(f"{API}/simulations/{sid}", headers=other_auth)
        assert r.status_code == 404
        # other user's list should not contain sid
        r = http.get(f"{API}/simulations", headers=other_auth)
        assert sid not in [s["id"] for s in r.json()]

        # cleanup
        http.delete(f"{API}/simulations/{sid}", headers=demo_auth)
