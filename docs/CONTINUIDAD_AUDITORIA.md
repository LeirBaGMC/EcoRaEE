# EcoRAEE Cloud — contexto y continuidad de la auditoría

Actualizado el **9 de diciembre de 2026**. Este documento reúne el avance de la auditoría desde la aplicación web. Para el contexto general, consultar [CONTEXTO.md](../CONTEXTO.md). Para el enunciado y las fechas, consultar [Rúbrica y entregas](../mds/RUBRICA_Y_ENTREGAS.md).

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

- [ ] Abrir y fusionar el [PR de registro guiado](https://github.com/LeirBaGMC/EcoRaEE/compare/main...codex/registro-dispositivo-guiado?expand=1). Confirmar el resultado del workflow y la versión pública.
- [ ] Completar la auditoría del Generador y comprobar carga y consulta de evidencias desde la interfaz con los roles correctos. Ensayar el flujo de trazabilidad con el mismo dispositivo.
- [ ] Pasar el [diagrama editable](arquitectura/diagrama-final.mmd) a Lucidchart, con íconos AWS y el enlace de entrega.
- [ ] Capturar evidencia de los servicios activos, roles IAM, monitoreo y eventos. Ensayar con el [guion](defense/demo-script.md), grabar y subir el MP4.

### Antes de la defensa

- [ ] Confirmar qué observaciones del docente requieren catálogo persistente de marca y modelo o una columna `uuid_publico`. La implementación actual cubre el flujo de registro de la web con datos seleccionables y una serie generada.
- [ ] Revisar dos hallazgos de usabilidad aún abiertos: el selector de organizaciones muestra nombres repetidos y referencias internas, y Auditoría expone operaciones, números y huellas que dificultan identificar quién hizo qué.
- [ ] Completar la [rúbrica](rubric-traceability.md), [skills](skills-traceability.md), [costos](cost-analysis.md) y [recuperación](disaster-recovery.md) con evidencia real. Falta el gasto observado y medir recuperación de la base.
- [ ] Revisar el mensaje de prueba de DLQ y el correo de alarmas según [Pendientes](PENDIENTES.md). La suscripción de alertas quedó pospuesta.
- [ ] Ensayar y comprobar URL, login, flujo principal y servicios antes de exponer. Después de la defensa, acordar respaldos y la retirada de recursos con el equipo.

## Referencias de operación

- [Resultados de pruebas en AWS](pruebas/resultados-2026-12-09.md)
- [Matriz IAM](security/iam-matrix.md)
- [Terraform y workflow de publicación](../deploy/terraform/README.md)
- [Estado histórico del proyecto](../PROJECT_STATUS.md)
