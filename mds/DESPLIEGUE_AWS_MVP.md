# EcoRAEE: despliegue manual del MVP

Preparación del código: 20 de noviembre de 2026. No se han creado recursos AWS.
Esta guía se ejecuta por etapas, comprobando cada pantalla antes de continuar.
Los archivos de `deploy/` son configuraciones que se copian manualmente; no hay
Terraform, CloudFormation, pipelines ni automatización de despliegues.

## Arquitectura y alcance

Navegador HTTPS → CloudFront → S3 privado (frontend).
El comportamiento `/api/*` de la misma distribución → VPC origin EC2 → Nginx
→ FastAPI en localhost:8000 → RDS SQL Server y S3 privado de evidencias.

CloudFront resuelve HTTPS con su dominio asignado y evita comprar dominio/certificado.
No se cachean respuestas de API. Las evidencias pasan por la autorización de FastAPI;
no hay enlaces públicos ni permisos S3 en el navegador. Se conserva el login JWT.

Necesario: dos buckets S3, una EC2 Ubuntu 24.04 x86_64, RDS SQL Server Express
Single-AZ, IAM, VPC/Security Groups y una distribución CloudFront.
Fuera del MVP: SNS/SQS (opcionales en la rúbrica), Cognito, ALB, Auto Scaling,
Multi-AZ, KMS propio, contenedores y CI/CD. Una sola instancia implica interrupción
si falla; es una limitación aceptada del MVP, no una arquitectura de alta disponibilidad.

## 1. Región, red e IAM

Usar inicialmente `us-east-1`, después de comprobar disponibilidad y estimación
en la cuenta. No asumir capa gratuita: revisar especialmente RDS e IPv4 pública.
Etiquetar recursos `Project=EcoRAEE`, `Environment=mvp`.

VPC: usar una VPC con Internet Gateway, subnet para EC2 con salida a internet
y dos subnets en AZ distintas para el DB subnet group de RDS. El grupo de subnets
no obliga a activar Multi-AZ. La EC2 puede conservar IPv4 pública para instalar
paquetes/salir a S3; la entrada de la API se hace por VPC origin, no por esa IP.
No crear NAT Gateway para este MVP.

Security Groups:

| Grupo | Entrada |
|---|---|
| ecoraee-api | TCP 22 solamente IP del administrador /32; TCP 80 inicialmente desde la managed prefix list `com.amazonaws.global.cloudfront.origin-facing` |
| ecoraee-db | TCP 1433 exclusivamente desde el SG ecoraee-api |

Una vez creado el VPC origin, sustituir la regla 80 por el SG administrado
`CloudFront-VPCOrigins-Service-SG` que aparece en esa VPC. No abrir 8000 ni 1433
a internet. Mantener salida de EC2 para HTTPS, DNS y RDS; RDS sin acceso público.
La lista CloudFront consume cuota de reglas: comprobar la cuota antes de agregarla.

IAM → Roles → Create role → AWS service → EC2 → crear `EcoRAEEMvpEC2Role`.
Crear Customer Managed Policy usando `deploy/iam-ec2-evidencias.json`, reemplazar
el bucket y adjuntarla al rol. Asociar el instance profile en EC2. No generar access
keys ni añadir `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` a `.env`.
El rol solo opera objetos `evidencias/*`; no administra buckets ni RDS.
SQL Server usa usuario SQL y SG: no necesita `rds:*` en el rol de ejecución.

IAM → User groups: separar `EcoRAEE-Lectores` y `EcoRAEE-Despliegue`.
Crear usuarios individuales con MFA, sin claves programáticas. Para lectores,
adjuntar AWS Managed Policy `ViewOnlyAccess` (metadatos de la cuenta, no datos).
Para despliegue usar Customer Managed Policies limitadas a los recursos creados
y a la responsabilidad de cada integrante; revisar los ARN cuando existan.
La creación inicial de IAM la realiza el administrador de la cuenta. No adjuntar
AdministratorAccess al grupo del equipo ni al rol EC2. Documentar usuarios,
grupos, políticas y rol en el video. Si se requiere limitar también la visibilidad
a EcoRAEE, sustituir ViewOnlyAccess por una política propia por servicio/recurso.

## 2. S3

Crear dos buckets con nombres únicos: `ecoraee-frontend-<sufijo>` y
`ecoraee-evidencias-<sufijo>`. Misma región; Block Public Access activado, Object
Ownership Bucket owner enforced y cifrado SSE-S3. No habilitar website hosting:
CloudFront usará el endpoint REST del bucket frontend con OAC.
El bucket de evidencias no lleva política pública ni CORS: lo consume el backend.

## 3. RDS y datos

RDS → Databases → Create database → Standard create → Microsoft SQL Server →
Express → versión compatible disponible → Single DB instance, sin Multi-AZ.
Elegir la clase más pequeña disponible adecuada para la demo, revisar el precio
antes de crear y usar almacenamiento cifrado. Nombre de instancia `ecoraee-mvp`.
Connectivity: VPC elegida, DB subnet group, Public access **No**, SG `ecoraee-db`.
Guardar la contraseña maestra fuera del repositorio. Configurar backups cortos
según la duración de la entrega. No confundir identificador RDS con base SQL.

Desde SSMS local conectar a través de un túnel SSH a EC2 (cuando esté lista):

```powershell
ssh -i RUTA_CLAVE.pem -N -L 11433:ENDPOINT_RDS:1433 ubuntu@IP_EC2
```

SSMS: servidor `tcp:localhost,11433`, SQL Authentication, cifrado obligatorio y
Host name in certificate = ENDPOINT_RDS. No desactivar validación del certificado.
Ejecutar `backend/ecoraee_cloud_sqlserver.sql` con el usuario maestro. Crea
`ecoraee_cloud`, tablas, vistas, triggers y catálogos. No ejecutar los DROP comentados.

Crear una identidad SQL exclusiva para la API, desde SSMS (cambiar la contraseña):

```sql
USE master;
CREATE LOGIN ecoraee_app WITH PASSWORD = 'REEMPLAZAR_CON_CLAVE_FUERTE';
GO
USE ecoraee_cloud;
CREATE USER ecoraee_app FOR LOGIN ecoraee_app;
CREATE ROLE ecoraee_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo TO ecoraee_runtime;
ALTER ROLE ecoraee_runtime ADD MEMBER ecoraee_app;
GO
```

La API no recibe db_owner ni permisos para modificar el esquema.
MVP nuevo: conservar los catálogos del SQL y crear administrador con el comando
interactivo de la sección siguiente; cargar organizaciones/centros/usuarios desde
la interfaz. No importar automáticamente cuentas demo ni contraseñas conocidas.

Si se necesitan los registros locales: antes de crear datos nuevos, generar desde
SSMS local Tasks → Generate Scripts → seleccionar tablas → Advanced → Types of
data to script = Data only. Revisar el archivo fuera de Git: contiene datos y hashes.
Importar en una base vacía cuyo esquema ya esté creado, preservando IDENTITY y
orden de FK. Excluir catálogos que ya sembró el esquema; resolver sus IDs antes
de importar. Los triggers de numeración requieren revisar el script de migración;
no ejecutar una importación masiva sin backup y validación previa. Comparar conteos,
FK e IDs al terminar. Esta migración de datos existentes se prepara con el conjunto
de datos elegido; no está ejecutada ni validada por la preparación del código.
Copiar además archivos de `backend/almacen_evidencias/evidencias/...` al prefijo
idéntico `evidencias/...` del bucket desde la consola S3: conservar las claves
almacenadas en `evidencia.uri_archivo`. Migrar solo la BD deja archivos inaccesibles.

## 4. EC2: instalación manual

EC2 → Launch instance: Ubuntu Server 24.04 LTS x86_64, inicialmente t3.small para
evitar memoria demasiado ajustada; revisar precio. Disco gp3 cifrado, IMDSv2
required, SG ecoraee-api, rol anterior y key pair propio. Conectar por SSH.
Los comandos siguientes se ejecutan uno por uno en la terminal de EC2:

```bash
sudo apt-get update
sudo apt-get install -y python3-venv python3-pip nginx git curl unixodbc-dev
curl -sSLO https://packages.microsoft.com/config/ubuntu/24.04/packages-microsoft-prod.deb
sudo dpkg -i packages-microsoft-prod.deb
sudo apt-get update
sudo ACCEPT_EULA=Y apt-get install -y msodbcsql18
sudo useradd --system --home /opt/ecoraee --shell /usr/sbin/nologin ecoraee
sudo mkdir -p /opt/ecoraee
sudo chown ubuntu:ubuntu /opt/ecoraee
```

Copiar manualmente la versión preparada a `/opt/ecoraee` mediante SCP/SFTP,
excluyendo `.git`, `.env`, entornos virtuales, node_modules, review y evidencias.
Alternativa: clonar GitHub en esa ruta **después** de publicar estos cambios;
un clone actual de main no incluye cambios locales sin commit/push.

```bash
cd /opt/ecoraee/backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.production.example .env
nano .env
```

Completar endpoint, bucket, usuario SQL y clave. Generar JWT con
`.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(48))'` y guardarlo
solo en `.env`. No usar el placeholder. Codificar caracteres reservados de la URL
SQL; no activar TrustServerCertificate. AWS_REGION debe coincidir con S3.

```bash
.venv/bin/python -m scripts.crear_admin
sudo chown -R ecoraee:ecoraee /opt/ecoraee
sudo chmod 600 /opt/ecoraee/backend/.env
sudo cp /opt/ecoraee/deploy/ecoraee.service /etc/systemd/system/ecoraee.service
sudo cp /opt/ecoraee/deploy/nginx.conf /etc/nginx/sites-available/ecoraee
sudo unlink /etc/nginx/sites-enabled/default
sudo ln -s /etc/nginx/sites-available/ecoraee /etc/nginx/sites-enabled/ecoraee
sudo nginx -t
sudo systemctl daemon-reload
sudo systemctl enable --now ecoraee
sudo systemctl reload nginx
curl --fail http://127.0.0.1/api/health/ready
sudo journalctl -u ecoraee -n 50 --no-pager
```

El administrador inicial pertenece a una organización sintética de bootstrap;
completarla desde la aplicación. El servicio lee `.env` con python-dotenv desde
backend. No usar `--reload`. `/health/ready` comprueba SQL, no permisos de S3.

## 5. CloudFront y frontend

CloudFront → VPC origins → Create: seleccionar EC2, HTTP port 80, HTTP only
(tramo privado AWS). Esperar Deployed. Requiere Internet Gateway asociado a VPC
e IPv4 libre para ENI; comprobar soporte regional y NACL según documentación.

Crear distribución: origen bucket frontend REST, OAC recomendado, autorizar la
política que genera CloudFront únicamente para esa distribución. Default root
object `index.html`. Viewer protocol Redirect HTTP to HTTPS, certificado por
defecto `*.cloudfront.net`. Comportamiento default al bucket.
Agregar el VPC origin EC2 y comportamiento **`/api/*`** con prioridad antes de `*`:

- Métodos permitidos: los siete (incluyendo POST, PUT, PATCH y DELETE).
- Cache policy: **CachingDisabled**.
- Origin request policy: **AllViewerExceptHostHeader** (incluye Authorization,
  query strings y Content-Type). No omitir el token.
- Origin path vacío: Nginx retira `/api/` antes de enviar a FastAPI.
- Error caching minimum TTL = 0 para errores API admitidos por CloudFront;
  no configurar sustitución de errores por index.html.

El router usa hash, por lo que `/#/dispositivos` no necesita reescrituras SPA.
En Windows, dentro de frontend:

```powershell
Copy-Item .env.production.example .env.production
npm ci
npm run build
```

S3 → bucket frontend → Upload: subir **contenido** de `frontend/dist/`, incluyendo
assets, imagenes y modelos (no la carpeta dist contenedora). No subir `.env` ni src.
CloudFront → Invalidations → Create → `/*` después de actualizar archivos.
Abrir `https://DOMINIO.cloudfront.net` y `/api/health/ready`.
Navegador y API comparten origen; CORS vacío es intencional. Para frontend/API en
dominios separados se requieren HTTPS en ambos y CORS con el origen exacto.

## 6. Aceptación antes del video

1. Login real, roles y cierre de sesión desde HTTPS. Comprobar que no se llama localhost.
2. Crear, consultar, actualizar y eliminar un lote elegible; probar el flujo completo
   con las cuentas de los roles correspondientes, incluyendo recepción y cierre.
3. Subir PDF/JPG/PNG válido y abrirlo desde una cuenta autorizada. Ver objeto en S3
   y metadato en SQL; usuario fuera de alcance no debe descargarlo.
4. Reiniciar EC2: confirmar que systemd levanta la API y los registros persisten.
5. Comprobar que bucket privado/puertos 8000 y 1433 no son accesibles públicamente.
6. Revisar IAM, SG y lectura/escritura SQL con ecoraee_app. El maestro no va en .env.
7. No cachear datos entre usuarios: confirmar comportamiento API y respuestas nuevas.

Pruebas locales no sustituyen esta aceptación. No se ha verificado todavía RDS,
Linux/Nginx/systemd, HTTPS ni permisos reales de AWS.

Video (máximo 5 min): 0:00–0:30 arquitectura; 0:30–2:30 flujo funcional y evidencia;
2:30–3:30 EC2/RDS/S3; 3:30–4:30 IAM/seguridad; 4:30–5:00 aportes y conclusión.
Repartir las intervenciones entre todos los integrantes.
Al finalizar la entrega, revisar recursos activos, snapshots, buckets e IPs para
controlar costos. Antes de eliminar datos, conservar la copia necesaria.

## Referencias oficiales

- https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.SQLServer.html
- https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html
- https://learn.microsoft.com/en-us/sql/connect/odbc/linux-mac/installing-the-microsoft-odbc-driver-for-sql-server
