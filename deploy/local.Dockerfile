FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl python3-gdal gdal-bin postgis postgresql-client nodejs \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/*.py backend/
COPY data/3dep.json data/
COPY rim/dist/index.html rim/dist/
COPY work/check3.js work/
COPY deploy/local.sh .
ENV PYTHONDONTWRITEBYTECODE=1
CMD ["sh", "local.sh"]
