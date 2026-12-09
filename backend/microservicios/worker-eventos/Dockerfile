# Microservicio: worker-eventos — Publica el outbox en SNS y consume SQS de forma idempotente
# Construir desde la carpeta backend/ (contexto compartido con el codigo comun):
#   docker build -f microservicios/worker-eventos/Dockerfile -t ecoraee-worker-eventos .
FROM python:3.12-slim-bookworm

LABEL org.opencontainers.image.title="ecoraee-worker-eventos"       org.opencontainers.image.description="Publica el outbox en SNS y consume SQS de forma idempotente"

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

# Proceso en segundo plano, sin puerto: si termina, ECS levanta otra tarea.
CMD ["python", "-m", "app.worker"]
