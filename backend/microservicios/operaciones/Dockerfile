# Microservicio: operaciones — Dispositivos, lotes, recepciones, movimientos y ciclo; escribe eventos en el outbox
# Construir desde la carpeta backend/ (contexto compartido con el codigo comun):
#   docker build -f microservicios/operaciones/Dockerfile -t ecoraee-operaciones .
FROM python:3.12-slim-bookworm

LABEL org.opencontainers.image.title="ecoraee-operaciones"       org.opencontainers.image.description="Dispositivos, lotes, recepciones, movimientos y ciclo; escribe eventos en el outbox"

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=8000

# Controlador ODBC 18 de Microsoft: lo necesita pyodbc para hablar con SQL Server (RDS).
RUN apt-get update && apt-get install -y --no-install-recommends curl gnupg ca-certificates unixodbc  && curl -fsSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /usr/share/keyrings/microsoft.gpg  && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/microsoft.gpg] https://packages.microsoft.com/debian/12/prod bookworm main" > /etc/apt/sources.list.d/mssql.list  && apt-get update && ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18  && apt-get purge -y gnupg && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app

# Sin root dentro del contenedor.
RUN useradd --system --uid 10001 ecoraee
USER ecoraee

EXPOSE 8000
# /health/live no toca la BD: sirve para que ECS y el ALB sepan que el proceso esta vivo.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/health/live || exit 1

CMD ["sh", "-c", "exec uvicorn app.servicios.operaciones:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
