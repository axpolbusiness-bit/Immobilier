# Deploiement self-hosted (VPS Ubuntu + Docker Compose)

Rentaplus se deploie en 3 conteneurs : **frontend** (React build servi par nginx, qui
reverse-proxy `/api` vers le backend), **backend** (FastAPI/uvicorn) et **mongodb**
(donnees persistees dans un volume Docker).

## Prerequis sur le serveur
- Docker Engine + plugin Docker Compose (`docker compose`)
- Un reverse proxy HTTPS (Nginx, Caddy, Traefik...) devant l'application
- ~2 Go de RAM disponibles pour le build du frontend

## Etapes

```bash
# 1. Cloner le repo
git clone <votre-repo-github> rentaplus && cd rentaplus

# 2. Creer et renseigner le fichier .env (voir .env.example)
cp .env.example .env
nano .env          # remplir toutes les variables

# 3. Lancer / mettre a jour
docker compose up -d --build
```

## Reverse proxy HTTPS (exemple Nginx sur l'hote)

Le conteneur frontend ecoute sur le port hote `FRONTEND_PORT` (defaut `8080`).
Faites pointer votre domaine dessus :

```nginx
server {
    server_name mon-domaine.fr;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
(HTTPS via certbot / Caddy / Traefik selon votre stack.)

`REACT_APP_BACKEND_URL` doit valoir l'URL publique HTTPS (ex `https://mon-domaine.fr`).
Comme nginx du frontend proxifie `/api` vers le backend, tout est servi sur la meme origine
(pas de probleme CORS).

## Variables d'environnement (.env)

| Variable | Role |
|---|---|
| `MONGO_ROOT_USERNAME` / `MONGO_ROOT_PASSWORD` | Identifiants root du conteneur MongoDB |
| `MONGO_URL` | URI de connexion (ex `mongodb://user:pass@mongodb:27017/rentaplus?authSource=admin`) |
| `DB_NAME` | Nom de la base applicative |
| `CORS_ORIGINS` | Domaine(s) autorise(s), separes par des virgules |
| `JWT_SECRET` | Secret de signature JWT (`openssl rand -hex 32`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Compte admin cree au 1er demarrage |
| `REACT_APP_BACKEND_URL` | URL publique (embarquee au build du frontend) |
| `FRONTEND_PORT` | Port hote du frontend (defaut 8080) |

## Base de donnees managee / externe
Si vous utilisez une base externe (MongoDB Atlas, etc.) :
1. Mettez son URI complet dans `MONGO_URL`.
2. Supprimez (ou commentez) le service `mongodb` et le `depends_on: mongodb` dans
   `docker-compose.yml`. Aucune autre modification n'est necessaire.

## Commandes utiles
```bash
docker compose ps                 # etat + healthchecks
docker compose logs -f backend    # logs backend
docker compose down               # arret (conserve le volume mongo_data)
docker compose up -d --build      # rebuild + mise a jour apres un git pull
```

> Le volume `mongo_data` conserve vos donnees entre les redemarrages.
> Un `git pull` puis `docker compose up -d --build` suffit pour mettre a jour l'app.
