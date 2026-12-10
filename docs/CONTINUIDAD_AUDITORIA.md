# EcoRAEE Cloud — contexto y continuidad de la auditoría

Actualizado el **10 de diciembre de 2026**. Este documento reúne el avance de la auditoría desde la aplicación web. Para el contexto general, consultar [CONTEXTO.md](../CONTEXTO.md). Para el enunciado y las fechas, consultar [Rúbrica y entregas](../mds/RUBRICA_Y_ENTREGAS.md).

## Contexto del proyecto

EcoRAEE registra y sigue dispositivos RAEE desde su ingreso hasta su destino final. El Integrador IV usa la alternativa de microservicios en **ECS Fargate**. CloudFront sirve React desde un bucket S3 privado y enruta `/api/*` al ALB. Detrás están las API de identidad, operaciones y evidencias. Los servicios comparten RDS SQL Server Express privado. Las evidencias se guardan en un segundo bucket S3. El worker procesa eventos del outbox mediante SNS y SQS, con DLQ para fallos persistentes.

La arquitectura anterior con EC2 y RDS Multi-AZ pertenece a otra propuesta. Para la entrega, usar [Arquitectura final](arquitectura/arquitectura-final.md) como referencia y distinguir las limitaciones actuales, incluido RDS Single-AZ.

- **Entorno:** AWS N. Virginia, `us-east-1`, infraestructura Terraform `ecoraee-demo`.
- **Aplicación:** <https://d24q24oydlbsfb.cloudfront.net>.
- **Video Integrador IV:** MP4 de máximo 10 minutos, con participación de los tres integrantes. Entrega documentada el 13 de diciembre a las 23:59, hora de Ecuador.
- **Defensa final:** 16 de diciembre, con la aplicación disponible para la demostración.

## Qué se hizo y qué se verificó

| Tema | Cambio | Evidencia y estado |
|---|---|---|
| Infraestructura | Se revisó la cuenta del proyecto y el estado de Terraform. | Los cuatro servicios ECS estaban activos y la API respondió `listo`. El plan inicial no tenía cambios. |
| Evidencias: acceso | Se revisó la pantalla con admin y la matriz de roles. | Administrador consulta globalmente. Técnico y coordinador pueden subir y consultar dentro de su alcance. Operador y reacondicionador pueden subir. Generador y beneficiario no acceden con esos roles solos. |
| Evidencias: selector | Se eliminó la necesidad de copiar IDs internos. Un buscador y una lista muestran información reconocible como el centro, la ruta o el dispositivo, la fecha cuando existe y el código secundario. | Commit `cab5f44`, PR #6, y mejora `713da94`, PR #8, fusionados. Consultas verificadas contra SQL Server local para recepciones, movimientos, evaluaciones y cierres. La mejora visual se publicó directamente en AWS y se comprobó el bundle servido y la salud de la API. |
| Publicación continua | El workflow compila y prueba React, sube archivos a S3 e invalida CloudFront. Si cambian las API en el mismo commit, espera al despliegue ECS antes de publicar. | Commit `4568674`, PR #7 fusionado. Política IAM aplicada con Terraform, limitada al bucket de frontend y su distribución. |
| Registro de equipos | Formulario guiado con categoría, condición, listas de marca y modelo, y confirmación de guardado. Para equipos individuales, el frontend genera un UUID y lo envía como número de serie. | Commit `e16315a` en `codex/registro-dispositivo-guiado`, rama subida a GitHub. Frontend publicado en S3 y verificado en CloudFront. Pasaron 46 pruebas de frontend y la compilación. Queda comprobar la fusión y el flujo con una cuenta operativa en AWS. |
| Defensa | Se prepararon el guion del video, el diagrama Mermaid, la matriz de rúbrica y borradores de skills, costos y recuperación. | Archivos locales al momento de esta actualización. Falta revisar y versionar el paquete final. |

**Alcance de marca, modelo y UUID.** El catálogo inicial vive en el frontend y permite continuar sin marca o modelo si el usuario no los conoce. No reemplaza el catálogo SQL propuesto en [Decisiones de arquitectura](../mds/DECISIONES_ARQUITECTURA.md). El UUID se guarda en el campo de serie de los nuevos registros individuales de esta pantalla. No se agregó una columna `uuid_publico`, no se reescribieron series existentes y no se detecta por serie física que dos formularios nuevos correspondan al mismo equipo. Los registros a granel siguen usando peso y cantidad.

## Auditoría de flujo completo (10 dic, en curso)

Se simula el uso real con datos marcados como **PRUEBA-FLUJO**. Claude crea los usuarios y da soporte; la persona del equipo recorre el flujo con cada rol. Las contraseñas las escribe el equipo y no se guardan en ningún archivo.

**Datos creados en producción (todos responden 201):**

| Tipo | Registros |
|---|---|
| Organizaciones | #8 Fundación ReCircuito (operador y coordinador), #9 Empresa Generadora, #10 Taller Reacondicionador (reacondicionador y reciclador), #11 Escuela Beneficiaria |
| Centros | 15 PF-REC Centro de Acopio Norte (recolección), 16 PF-REA Taller Sur (reacondicionamiento), 17 PF-SED Sede Escuela (sede beneficiaria) |
| Conexiones | #14 PF-REC → PF-REA (20 UND), #15 PF-REA → PF-SED (10 UND) |
| Usuarios (`@prueba.local`) | `pf.generador` (org 9), `pf.coordinador`, `pf.operador` y `pf.tecnico` (org 8), `pf.taller` (org 10), `pf.escuela` (org 11) |

Para borrarlos después de la defensa existe `backend/scripts/eliminar_demo_front.py`; revisar antes qué borra.

**Avance del recorrido:**

| Paso | Rol | Resultado |
|---|---|---|
| Registrar 3 dispositivos | Generador | Pasa. Mensaje "Dispositivo registrado" con código DSP-… y botones para ver o registrar otro. El código es para trazabilidad: no hay que pasárselo a nadie. |
| Crear lote y solicitud | Generador | Bloqueado por el hallazgo 8. Se corrigió en código y falta desplegar para continuar. |
| Programar y recolectar, recibir, evaluar, mover, tratar o entregar, cerrar | Coordinador, operador, técnico, taller, escuela | Pendiente |

**Hallazgos:**

| # | Hallazgo | Estado |
|---|---|---|
| 1 | La lupa tapaba el texto de los buscadores (`.campo input` pisaba el padding) | Corregido en `ee20ff8`, PR #11 fusionado |
| 2 | Crear organización, centro o conexión no muestra mensaje de confirmación | Pendiente |
| 3 | Al crear un usuario, una casilla de rol se desmarcó sola | Pendiente, no reproducido aún |
| 4 | La sesión vence a los 60 min (`TOKEN_MINUTOS`) sin aviso, se pierde lo escrito y la pantalla sigue mostrando al usuario como conectado | Pendiente |
| 5 | Auditoría muestra la hora 5 h adelantada: se guarda `datetime.now()` en UTC sin zona y el navegador la lee como hora de Ecuador | Pendiente |
| 6 | Auditoría deforma valores (`pf.tecnico` → "Pf.técnico", `PF-SED` → "Pf-sed"), muestra el usuario como "#1" y los roles como "(varios datos)" | Pendiente |
| 7 | Comentario desactualizado en `deploy/terraform/sns_sqs.tf` (decía que no había outbox ni worker) | Corregido |
| 8 | La zona referencial aceptaba texto sin sentido como `asdddddddd`, y en general ningún campo de texto validaba contenido | Corregido: ver abajo |

**Cambios por el hallazgo 8 (implementado y probado; falta desplegar y verificar en AWS):**
- Validación estricta de texto con las mismas reglas en `frontend/src/lib/validar.js` y `backend/app/domain/texto.py`. Rechaza letras repetidas 3 veces, patrones repetidos, palabras sin vocales o con 5 consonantes seguidas y símbolos no permitidos. Formatos propios para código de centro, usuario, correo, ciudad y número de serie. Se aplica en centros, organizaciones, usuarios, diagnóstico, finalidad, escenario y descripción de evidencias. Solo afecta datos nuevos.
- Zona referencial con buscador de las 65 parroquias del DMQ (`backend/app/domain/zonas.py`, servido en `GET /catalogos` como `zonas`), más una referencia opcional. El backend rechaza zonas fuera del catálogo. **Backend y frontend deben desplegarse juntos.**
- Debounce (`useDebounce` y `debounce` en `frontend/src/lib/hooks.js`) en todos los buscadores; en Evidencias la búsqueda a la API se hace sola 400 ms después de escribir.
- Pruebas: backend 195 (9 nuevas en `test_validacion_texto.py`), frontend 50 (`validar.test.js` nuevo). Compilación correcta.
- Propuesto y no hecho: mapa de Quito (necesita una librería de mapas y un servicio de mosaicos externo; decisión del equipo).

## Auditoría guiada por usuario

Probar con cuentas de un solo rol y seguir un mismo dispositivo sintético. Mantener la sesión de administrador en una ventana separada. Guardar solo identificadores de prueba y resultados, sin credenciales.

| Orden | Rol | Prueba y resultado esperado |
|---|---|---|
| 1 | Generador | Encontrar **Registrar dispositivo**, elegir categoría, condición, marca y modelo, guardar y volver a encontrarlo en el listado. Verificar UUID y código de trazabilidad en el detalle. Comprobar que no aparecen Evidencias, Usuarios ni Auditoría. |
| 2 | Generador y coordinador logístico | Agrupar el dispositivo en un lote, solicitar recolección y programarla según corresponda. Guardar el código de lote y de solicitud. |
| 3 | Operador de centro | Recibir la solicitud y, con un registro permitido, subir una evidencia sintética de recepción. Comprobar que la selección se entiende usando el centro y la fecha. |
| 4 | Técnico evaluador | Evaluar el dispositivo, adjuntar un informe a la evaluación y consultarlo con un propósito admitido. Probar el acceso desde una organización fuera de alcance. |
| 5 | Coordinador, reacondicionador y beneficiario según el destino | Continuar con movimiento, tratamiento o entrega y cierre según las reglas del caso. Verificar que el historial refleja los cambios. |
| 6 | Administrador | Consultar la evidencia y localizar los cambios en Auditoría. Revisar si usuario, acción y registro se pueden reconocer sin copiar IDs ni interpretar huellas técnicas. |

Registrar cada caso como **pasa**, **falla** o **pendiente**. Anotar rol, pasos, resultado esperado, resultado observado y evidencia. Las verificaciones de infraestructura y SQL no equivalen a completar estos recorridos con sesión iniciada.

## Qué falta

### Antes del video

- [x] Registro guiado fusionado (PR #9) y corrección de la lupa fusionada (PR #11).
- [ ] Fusionar y desplegar las validaciones, la zona de Quito y el debounce. Verificar en CloudFront que la solicitud acepta solo sectores de la lista.
- [ ] Continuar el flujo PRUEBA-FLUJO desde "crear lote y solicitud" con los roles siguientes y anotar resultados.
- [ ] Completar la auditoría del Generador y comprobar carga y consulta de evidencias desde la interfaz con los roles correctos. Ensayar el flujo de trazabilidad con el mismo dispositivo.
- [x] Diagrama en Lucidchart con íconos AWS, dos páginas (desplegada y futura): <https://lucid.app/lucidchart/808ef32b-b18d-45e8-833f-5dc1471e38ce/edit>. Las versiones anteriores están en la carpeta "Descartados EcoRAEE". Falta la revisión del equipo.
  - En la vista desplegada, la etiqueta de escalado aplica a Identidad, Operaciones y Evidencias: 1–2 tareas por servicio, con objetivo de CPU del 60 %. El worker tiene una tarea.
  - Se verificó en AWS que el Gateway Endpoint de S3 está disponible en `us-east-1` y asociado a dos tablas de rutas. El diagrama lo identifica en la conexión entre Evidencias y su bucket.
- [ ] Capturar evidencia de los servicios activos, roles IAM, monitoreo y eventos. Ensayar con el [guion](defense/demo-script.md), grabar y subir el MP4.

### Antes de la defensa

- [ ] Confirmar qué observaciones del docente requieren catálogo persistente de marca y modelo o una columna `uuid_publico`. La implementación actual cubre el flujo de registro de la web con datos seleccionables y una serie generada.
- [ ] Revisar los hallazgos abiertos: selector de organizaciones con nombres repetidos, Auditoría poco legible (hallazgos 5 y 6), sesión que vence sin aviso (4) y falta de confirmaciones en administración (2).
- [ ] Completar la [rúbrica](rubric-traceability.md), [skills](skills-traceability.md), [costos](cost-analysis.md) y [recuperación](disaster-recovery.md) con evidencia real. Falta el gasto observado y medir recuperación de la base.
- [ ] Revisar el mensaje de prueba de DLQ y el correo de alarmas según [Pendientes](PENDIENTES.md). La suscripción de alertas quedó pospuesta.
- [ ] Ensayar y comprobar URL, login, flujo principal y servicios antes de exponer. Después de la defensa, acordar respaldos y la retirada de recursos con el equipo.

## Referencias de operación

- [Resultados de pruebas en AWS](pruebas/resultados-2026-12-09.md)
- [Matriz IAM](security/iam-matrix.md)
- [Terraform y workflow de publicación](../deploy/terraform/README.md)
- [Estado histórico del proyecto](../PROJECT_STATUS.md)
