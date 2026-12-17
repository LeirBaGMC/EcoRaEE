# Línea de tiempo del ensayo de EcoRAEE

Ensayo del **15 de diciembre de 2026, hora de Ecuador**. El recorrido que completamos fue el de un **MacBook Air clasificado como reciclable**, desde el registro hasta el cierre por tratamiento.

## Recorrido del MacBook Air

| Paso | Cuenta y pantalla | Acción y resultado del ensayo |
|---|---|---|
| 1. Registro | `pf.generador` → Dispositivos | Se registró el MacBook Air **`DSP-CED4AE06E5D7`** como equipo individual. La condición declarada fue **No enciende**. |
| 2. Solicitud | `pf.generador` → Lotes y solicitudes | El equipo quedó en el lote **`LOT-C9468C0896D5`** y en la solicitud de recolección **`SOL-8D3BEF992FEB`**, sector **La Ecuatoriana (Quito Sur)**. |
| 3. Recolección | `pf.coordinador` → Lotes y solicitudes | La solicitud quedó **Programada** y luego se marcó como recolectada. La pantalla indicó **Pendiente de recepción en centro**. |
| 4. Recepción | `pf.operador` → Recepción en centro | Se registró la **recepción #24** en **Centro de Acopio Norte (PF-REC)**. EcoRAEE confirmó **un registro trazable recibido conforme**. |
| 5. Evaluación | `pf.tecnico` → Dispositivos → ficha del MacBook | Se registró la **evaluación #1** con clasificación **Reciclable**. El historial mostró **Recibido → Evaluado**. |
| 6. Traslado | `pf.coordinador` y `pf.operador` → Movimientos | El coordinador programó y autorizó el **movimiento #21**, código **`MOV-C487911D7B5DFFF1`**, de **Acopio Norte a Taller Sur**. El operador lo despachó y quedó **En tránsito**. |
| 7. Guía | `pf.operador` → Evidencias → Movimiento #21 | Se subió el PDF con el tipo **Guía traslado**. EcoRAEE confirmó la **evidencia #6**. El coordinador abrió su vista previa. |
| 8. Recepción del traslado | `pf.coordinador` → Movimiento #21 | Se confirmó la conformidad y se cerró el movimiento. El historial del MacBook registró **En tránsito → Evaluado** por el cierre del traslado. |
| 9. Reciclaje | `pf.taller` → Tratamientos | Se inició el **tratamiento #4**, tipo **Reciclaje**, y se finalizó como **Exitoso**. |
| 10. Cierre de trazabilidad | `pf.coordinador.taller` → Cierre de trazabilidad | Se eligió **Tratamiento exitoso → Reciclaje #4**. EcoRAEE confirmó el **cierre #7**, con fecha **15/12/2026** en Ecuador, y cerró el **lote #35**. |
| 11. Comprobación final | `pf.generador` → Dispositivos → Cerrado | Se abrió de nuevo el MacBook. La ficha mostró **Cerrado**, el **reciclaje #4 exitoso**, el historial completo y el **cierre #7**. |

## Registros que conviene distinguir al repasar

| Caso | Identificadores |
|---|---|
| **MacBook reciclado**, recorrido completado en este ensayo | `DSP-CED4AE06E5D7` · recepción #24 · movimiento #21 · guía #6 · reciclaje #4 · cierre #7 |
| **Primera laptop creada durante la práctica**, cuya recogida quedó programada para el 16 en las capturas | `DSP-78DC0D4F54AA` · `LOT-C25D007B6354` · `SOL-03FC775BB5CA` |
| **Dell Latitude entregado a una escuela**, prueba anterior útil para mostrar la perspectiva de `pf.escuela` | `DSP-2005054091F6` · asignación #3 confirmada · cierre #6 |
| **Monitor Dell UltraSharp**, prueba anterior de traslado | Movimiento #20 · guía #5 |

Durante el ensayo, el cambio de día en UTC bloqueó primero la programación y después el calendario de cierre. La corrección usó la fecha de Ecuador para validar esos pasos. Se comprobó en vivo que el cierre #7 aceptó el **15 de diciembre**. La ficha del dispositivo todavía mostraba horas UTC. El último evento de las **03:03 UTC del 16** corresponde a las **22:03 del 15 en Ecuador**.

## De EcoRAEE a la consola de AWS

| Pantalla revisada | Qué mostrar y cómo conectarlo con la prueba |
|---|---|
| **ECS → `ecoraee-demo-cluster` → Operaciones → Tasks** | La tarea **Running** en Fargate. Operaciones atiende las consultas del historial y las acciones del recorrido. |
| **EC2 → `ecoraee-demo-alb` → Listeners and rules → Target Groups** | La regla que dirige las consultas a Operaciones y su destino **Healthy**. |
| **RDS → `ecoraee-demo-sqlserver`** | SQL Server Express y acceso público deshabilitado. Aquí se guardan el historial, el tratamiento y el cierre del equipo. |
| **S3 → `ecoraee-g8-2026-evidencias`** | La guía #6 se recuperó desde EcoRAEE y se comprobó que coincide con el PDF de S3. Clave del objeto `evidencias/2026/12/e1085f5ac05240319f1c10d97206eff6.pdf`. |

Para completar el repaso de consola quedan **IAM y mínimo privilegio**, **CloudWatch y escalado**, **SNS y SQS**, y la explicación de **VPC, costos y arquitectura futura**.

## Frase para cerrar la demostración

> «Volví a entrar como generador para comprobar el destino del MacBook. En TOGAF definimos la trazabilidad como una capacidad de la organización. Aquí se ve esa capacidad en funcionamiento. Los distintos roles registraron cada etapa, SQL Server conservó el historial y S3 guardó la guía del traslado. Al final puedo ver que el equipo fue reciclado y que su recorrido quedó cerrado».
