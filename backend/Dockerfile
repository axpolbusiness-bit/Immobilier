FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Dependances systeme necessaires pour compiler certains paquets (ex: jq, bcrypt)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential autoconf automake libtool \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# emergentintegrations est publie sur un index dedie
RUN pip install --upgrade pip \
    && pip install --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/ -r requirements.txt

COPY . .

EXPOSE 8001

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
