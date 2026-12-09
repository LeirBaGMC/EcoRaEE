# Decisiones de arquitectura (ADR resumido)

Estado de cada decision: **decidido**, **propuesto** (falta que el equipo confirme) o **pendiente**. Ultima actualizacion: 8 dic 2026.

## ADR-01. Microservicios en Amazon ECS con Fargate (decidido)
- **Contexto:** el backend era un monolito FastAPI. La Parte 6 pide microservicios (ECS/ECR) o serverless.
- **Decision:** partir el backend en 3 servicios reutilizando el codigo existente, uno por contexto:
  - `identidad`: `/auth`, `/usuarios`, `/organizaciones`, `/centros`, `/conexiones`, `/catalogos`, `/auditoria`, `/consultas`
  - `operaciones`: `/dispositivos`, `/lotes`, `/solicitudes`, `/recepciones`, `/movimientos`, `/tratamientos`, `/asignaciones`, `/cierres`
  - `evidencias`: `/evidencias`, `/escenarios`, `/indicadores`, `/alertas`
- **Por que 3 y no 8:** KISS/YAGNI y el tiempo. Pocos servicios bien desplegados valen mas que muchos a medias.
- **Implementado en el codigo:** `backend/app/fabrica.py`, `backend/app/servicios/*.py`, `backend/microservicios/<servicio>/Dockerfile` (uno por microservicio, mas el worker de eventos), prueba `tests/test_servicios.py`.
- **`app.main:app` se conserva** como monolito para pruebas y para el despliegue en EC2 anterior.
- **Limitacion que hay que decir en la defensa:** los 3 servicios comparten UNA base de datos SQL Server y el mismo codigo. Los separa el despliegue, no los datos. No es "Database per Service" estricto; se acepta por costos.

## ADR-02. Enrutamiento por ruta en el ALB (propuesto)
CloudFront (`/api/*`, quitando el prefijo) hacia un Application Load Balancer con reglas por ruta que apuntan a cada Target Group. Health check: `/health/live`. No se usa API Gateway: no aporta nada que el ALB no haga aqui.

## ADR-03. Automatizacion con Terraform (propuesto, falta confirmar region y cuenta)
Razones: reproducible, `terraform plan` antes de gastar, `terraform destroy` para apagar todo tras la evaluacion. No se usa CloudFormation ni Systems Manager (no son obligatorios). Credenciales: usuario IAM propio, nunca en el repo.

## ADR-04. Eventos con SNS y SQS (propuesto, no implementado)
Flujo minimo: registrar dispositivo -> evento `device.registered` -> SNS -> SQS (con DLQ) -> consumidor (worker) que anota en auditoria. Para decir "Transactional Outbox" hay que guardar el evento en una tabla outbox dentro de la MISMA transaccion y publicar con un proceso aparte. Publicar en SNS despues del commit NO es outbox y no debe presentarse como tal.

## ADR-05. Base de datos: se mantiene SQL Server (decidido)
El prompt sugiere PostgreSQL, pero el proyecto ya esta en SQL Server (triggers, esquema, 173 pruebas). Se migra a RDS for SQL Server. No se cambia de motor.

## ADR-06. Login: se mantiene JWT propio (decidido por ahora)
Cognito aparece en un documento anterior (AEI02) pero el codigo usa JWT + bcrypt. Si se cambia a Cognito, solo cambian `decode_token` y `get_current_actor` en `backend/app/security.py`. Los roles de EcoRAEE (BD) NO son roles IAM de AWS.

## Cambios de producto pedidos por el equipo (8 dic)
| Cambio | Estado | Notas |
|---|---|---|
| Auditoria: quitar el JSON crudo | HECHO | Ahora se muestra "campo: antes -> despues" en lenguaje normal (`frontend/src/pages/Admin.jsx`) |
| Evidencias: icono en vez del texto "Abrir" | HECHO | `frontend/src/pages/Evidencias.jsx` |
| Evidencias: no teclear el numero de registro, elegir de una lista | PENDIENTE | El backend YA bloquea numeros de otra organizacion (`evidencia_service._comprobar_alcance`); el cambio es de usabilidad. Requiere endpoints de listado |
| Dispositivo: numero de serie autogenerado (UUID) | PENDIENTE, DECISION | El numero de serie es el fisico del equipo; autogenerarlo lo vuelve inutil. Propuesta: columna `uuid_publico` automatica y mantener la serie como dato fisico. `codigo_trazabilidad` ya se autogenera |
| Marca y modelo como catalogo | PENDIENTE | Tablas `marca` y `modelo` (FK a marca), columna en `dispositivo`, script SQL, backend, pruebas |

## Pendientes de seguridad
- `auditor1` (7 roles, cuenta solo de pruebas locales; su documento se retiro del repositorio) NO debe existir en el despliegue de AWS. Usar un solo administrador real con la clave en Secrets Manager.
- La clave de demostracion de tests y README no debe usarse en AWS.
