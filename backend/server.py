from fastapi import FastAPI, APIRouter, Request, HTTPException, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Any
from datetime import datetime, timezone
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import calc
from auth import (hash_password, verify_password, create_access_token,
                  get_user_from_request)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Models ----------
class RegisterInput(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class Fiscalite(BaseModel):
    active: bool = False
    regime: str = "nue"  # nue | micro_bic | lmnp_reel
    tmi: float = 30


class ProjectInput(BaseModel):
    prix_bien: float = 0
    frais_notaire_pct: float = 8
    travaux: float = 0
    apport: float = 0
    loyer_mensuel: float = 0
    charges_copro_annuel: float = 0
    taxe_fonciere: float = 0
    assurance_pno: float = 0
    gestion_pct: float = 0
    vacance_pct: float = 0
    taux_credit: float = 0
    duree_credit: int = 0
    assurance_credit_pct: float = 0
    fiscalite: Optional[Fiscalite] = None


class SimulationInput(BaseModel):
    nom: str
    inputs: dict


async def current_user(request: Request) -> dict:
    return await get_user_from_request(request, db)


def serialize_user(u: dict) -> dict:
    return {"id": u["id"], "name": u.get("name"), "email": u.get("email"),
            "role": u.get("role", "user")}


# ---------- Auth routes ----------
@api_router.post("/auth/register")
async def register(data: RegisterInput):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Cet email est deja utilise")
    doc = {
        "name": data.name,
        "email": email,
        "password_hash": hash_password(data.password),
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.users.insert_one(doc)
    uid = str(res.inserted_id)
    token = create_access_token(uid, email)
    return {"token": token, "user": {"id": uid, "name": data.name, "email": email, "role": "user"}}


@api_router.post("/auth/login")
async def login(data: LoginInput):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    uid = str(user["_id"])
    token = create_access_token(uid, email)
    return {"token": token, "user": {"id": uid, "name": user.get("name"),
            "email": email, "role": user.get("role", "user")}}


@api_router.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return serialize_user(user)


# ---------- Calcul routes ----------
@api_router.post("/calculate")
async def calculate(project: ProjectInput):
    return calc.compute(project.model_dump())


@api_router.get("/formulas")
async def formulas():
    return {"formulas": calc.FORMULAS, "ps_rate": calc.PS_RATE}


# ---------- Simulations (CRUD) ----------
@api_router.post("/simulations")
async def create_simulation(data: SimulationInput, user: dict = Depends(current_user)):
    results = calc.compute(data.inputs)
    doc = {
        "user_id": user["id"],
        "nom": data.nom,
        "inputs": data.inputs,
        "results": results,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.simulations.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    return doc


@api_router.get("/simulations")
async def list_simulations(user: dict = Depends(current_user)):
    cursor = db.simulations.find({"user_id": user["id"]}).sort("created_at", -1)
    out = []
    async for d in cursor:
        d["id"] = str(d["_id"])
        d.pop("_id", None)
        out.append(d)
    return out


def parse_object_id(sim_id: str) -> ObjectId:
    try:
        return ObjectId(sim_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Simulation introuvable")


@api_router.get("/simulations/{sim_id}")
async def get_simulation(sim_id: str, user: dict = Depends(current_user)):
    d = await db.simulations.find_one({"_id": parse_object_id(sim_id), "user_id": user["id"]})
    if not d:
        raise HTTPException(status_code=404, detail="Simulation introuvable")
    d["id"] = str(d["_id"])
    d.pop("_id", None)
    return d


@api_router.delete("/simulations/{sim_id}")
async def delete_simulation(sim_id: str, user: dict = Depends(current_user)):
    res = await db.simulations.delete_one({"_id": parse_object_id(sim_id), "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Simulation introuvable")
    return {"ok": True}


@api_router.get("/")
async def root():
    return {"message": "Rentaplus API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    admin_email = os.environ.get("ADMIN_EMAIL", "demo@rentaplus.fr").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "Demo1234!")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "name": "Compte Demo",
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email},
                                  {"$set": {"password_hash": hash_password(admin_password)}})


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
