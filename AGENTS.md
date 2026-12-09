# Guia para agentes de IA y para el equipo

Lee primero: `CONTEXTO.md` (contexto completo e indice de documentos), `PROJECT_STATUS.md`, `docs/PENDIENTES.md`, `MASTER_PLAN.md`, `mds/DECISIONES_ARQUITECTURA.md`, `mds/RUBRICA_Y_ENTREGAS.md` y `mds/PROMPT_MAESTRO_AWS.md`. El resto de `mds/` describe el trabajo previo (contrato de API, trazabilidad, guias).

## Proyecto
EcoRAEE Cloud: trazabilidad de residuos de aparatos electricos y electronicos. Frontend React + Vite (`frontend/`), backend FastAPI + SQL Server (`backend/`), despliegue AWS (`deploy/`).

## Reglas
- No reconstruir lo que ya funciona. No cambiar de framework ni de motor de datos sin justificacion.
- No inventar recursos, ARNs, URLs, costos ni resultados de pruebas. Distinguir: implementado, verificado, propuesto, pendiente.
- Nunca subir secretos (claves AWS, JWT, contrasenas). Usar variables de entorno o Secrets Manager. No usar las claves de demostracion en AWS.
- No crear recursos de AWS que cuesten dinero sin autorizacion del equipo. Todo lo que se cree debe poder destruirse (Terraform).
- Roles de EcoRAEE (base de datos) no son roles IAM de AWS.
- Cambios pequenos, con prueba. Mantener la app funcionando.

## Comandos
- Backend: `cd backend && pip install -r requirements.txt && python -m pytest tests -q` (186 pruebas)
- Frontend: `cd frontend && npm ci && npm test && npm run build`
- Servicio local (ejemplo): `uvicorn app.servicios.operaciones:app --port 8002`
- Imagenes (un Dockerfile por microservicio): `cd backend && docker build -f microservicios/identidad/Dockerfile -t ecoraee-identidad .`

## Servicios
`app.servicios.identidad`, `app.servicios.operaciones`, `app.servicios.evidencias`. El monolito `app.main:app` se conserva para pruebas.
