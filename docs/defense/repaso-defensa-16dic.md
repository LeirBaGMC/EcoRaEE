# Repaso para las defensas del 16 de diciembre

El mismo día hay **dos defensas distintas**:

| Defensa | Qué evalúan | Formato |
|---|---|---|
| **Bases de Datos (IFT 200)**, Lab. 216 | 10 preguntas del guion (PDF "Defensa PI - Grupo 8 - Paralelo B") sobre los scripts SQL de la entrega `ecoraee_cloud_entrega` | Preguntas orales sobre modelado, integridad, SQL, normalización y transacciones |
| **Integrador Final de Nube** | Rúbrica de 8 criterios, 1 punto cada uno | Demo en vivo + explicación; no bastan capturas |

> **Ojo con los números de línea.** Los scripts `01` a `11` de la entrega de BD no están en este repositorio. Las respuestas de modelado se apoyan en `backend/ecoraee_cloud_sqlserver.sql`, que tiene las mismas tablas y restricciones con otra numeración. Antes de la defensa, abran sus scripts en las líneas que cita el docente y confirmen que dicen lo mismo.

---

## Parte A. Defensa de Bases de Datos: las 10 preguntas

Cada respuesta tiene: **la idea en una frase** (para empezar a hablar), la explicación y el **"cómo lo arreglaríamos"** que el docente suele pedir después.

### 1. Especialización de DISPOSITIVO: ¿disjunta o total?

**En una frase:** el diseño garantiza que sea **disjunta**, pero **no garantiza que sea total**.

- **Por qué es disjunta.** `dispositivo.tipo_registro` es el discriminador, con `CHECK IN ('INDIVIDUAL','GRANEL')`. La `UNIQUE (id_dispositivo, tipo_registro)` existe para que las subclases puedan apuntar con una **FK compuesta** a esa pareja. Cada subclase fija su tipo con un `CHECK` (`tipo_registro = 'INDIVIDUAL'` o `'GRANEL'`). Como un dispositivo tiene un solo valor de `tipo_registro`, solo puede tener fila en la subclase de ese tipo: nunca en las dos.
- **Cómo se marca en el EER.** Círculo con una **"d"** (disjunta) entre la superclase y las subclases. Si además fuera total, se dibuja **doble línea** de DISPOSITIVO al círculo.
- **Qué no garantiza la base.** La **totalidad**: puede existir un `dispositivo` con tipo `INDIVIDUAL` y **sin** fila en `dispositivo_individual`. Las FK van de la subclase a la superclase, no al revés. SQL Server no tiene restricciones diferidas, así que no se puede exigir "insertar la superclase obliga a insertar la subclase" en la misma sentencia.
- **Cómo se cubre.** Insertando las dos filas en la misma transacción dentro del procedimiento o del backend. Otra opción es un trigger o una consulta de control que liste dispositivos sin subclase.

### 2. ¿Por qué INVENTARIO es débil de DISPOSITIVO y no de CENTRO?

**En una frase:** cada estancia pertenece a la **vida del dispositivo**; el centro es solo dónde estuvo.

- **Identidad.** La PK es `(id_dispositivo, nro_estancia)`: la estancia 1, 2, 3… **de ese dispositivo**. `nro_estancia` solo tiene sentido dentro de un dispositivo; esa es la clave parcial.
- **El centro es una relación normal.** "Se aloja en" es una FK `id_centro`, 1:N: un centro aloja muchas estancias. El dispositivo **se mueve** entre centros. Si fuera débil de CENTRO, el historial de un dispositivo quedaría repartido entre centros. Además, borrar un centro arrastraría la trazabilidad del dispositivo.
- **Una sola estancia abierta.**
  - *En el EER:* la estancia abierta es la que tiene `fecha_salida` vacía; se anota como restricción ("a lo sumo una estancia sin fecha de salida por dispositivo").
  - *En la base:* con el **índice único filtrado** `uq_inventario_unica_abierta ON inventario (id_dispositivo) WHERE fecha_salida IS NULL`. El `CHECK (fecha_salida IS NULL OR fecha_salida >= fecha_ingreso)` completa la regla.

### 3. Cierre del dispositivo 5 con el tratamiento 4, que es del dispositivo 7

**En una frase:** **nada lo impide**. Las tres FK son independientes y el `CHECK` solo cuenta cuántos sustentos hay.

- `fk_cierre_trat` solo comprueba que el tratamiento 4 **exista**, no que sea del dispositivo 5. El `CHECK` exige "exactamente uno de los dos" sin mirar el dueño.
- **Solución sin trigger: FK compuestas.**
  1. En `tratamiento`, agregar `UNIQUE (id_tratamiento, id_dispositivo)`. Lo mismo en `asignacion_beneficiario`.
  2. En `cierre_trazabilidad`, cambiar las FK por `FOREIGN KEY (id_tratamiento, id_dispositivo) REFERENCES tratamiento (id_tratamiento, id_dispositivo)` y su equivalente para la asignación.
  3. Funciona con el patrón "uno u otro": si `id_tratamiento` es NULL, SQL Server **no valida** esa FK compuesta (basta un componente nulo). Solo se valida el sustento que sí está.
- Es la **misma técnica** que ya usan en la especialización (pregunta 1): una UNIQUE de apoyo más una FK compuesta.

### 4. Los 1 250 dispositivos EN_TRATAMIENTO que "siguen" en el centro 3 o 4

**En una frase:** se rompe la regla de que **la estancia abierta debe estar en el destino del último movimiento recibido**. La base lo aceptó porque es una regla **entre tablas** que ninguna restricción declara.

- `movimiento` y `inventario` no están ligados por ninguna FK ni CHECK. El tercer movimiento dice "del centro 3 al 6", pero nada obliga a cerrar la estancia en el 3 y abrir otra en el 6. Por eso la consulta 2 encuentra un solo dispositivo en el centro 6.
- Pasó porque la **carga masiva insertó directo en las tablas** y se saltó el procedimiento que mantiene las dos cosas a la vez (cerrar la estancia y abrir la nueva).
- **Qué harían:**
  - cargar usando los procedimientos;
  - o agregar un trigger o un procedimiento de recepción que cierre y abra la estancia;
  - y una consulta de verificación que cruce el último movimiento con la estancia abierta.

  Después, corregir los datos con un script.

### 5. INSERT directo en `evaluacion_tecnica` de un dispositivo CERRADO

**En una frase:** el trigger lee CERRADO, ve que EVALUADO es distinto y **escribe CERRADO → EVALUADO**: el dispositivo "revive" en el historial.

- El trigger solo evita repetir el mismo estado; no sabe que CERRADO es final. Además, la evaluación queda insertada. Confirmen en su script si otro trigger, como `trg_historial_cierre_destino`, lo bloquea. Si no, quedan las dos filas.
- **Dónde va la validación:** en la **base**, en el punto por donde pasan todos los caminos. Por ejemplo, un trigger sobre `evaluacion_tecnica`, o sobre `historial_estado`, que rechace evaluar o cambiar el estado de un dispositivo CERRADO. Una regla que solo está en `sp_registrar_evaluacion` protege únicamente a quien usa el procedimiento.
- **Complemento:** quitar el permiso de `INSERT` directo sobre la tabla y dar solo `EXECUTE` sobre el procedimiento.

### 6. ROLLBACK + THROW dentro de un trigger llamado desde un procedimiento

**En una frase:** el `ROLLBACK` del trigger deshace **toda la transacción**, incluido el fin del tratamiento que el procedimiento ya había registrado. En el CATCH, **`@@TRANCOUNT` vale 0**.

- SQL Server no tiene transacciones anidadas reales: `ROLLBACK` siempre vuelve al `BEGIN TRAN` más externo y deja `@@TRANCOUNT` en 0.
- **Cuidado en el CATCH:** no hacer `ROLLBACK` a ciegas, porque da el error 3903 (no hay transacción). El patrón correcto es:

  ```sql
  BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;   -- o revisar XACT_STATE()
    THROW;                                       -- relanzar el error original
  END CATCH
  ```

  No hay que intentar seguir trabajando como si la transacción existiera. Con `SET XACT_ABORT ON` el comportamiento es más predecible.

### 7. `estado_actual` no se guarda, pero `estado_anterior` sí: ¿viola la 3FN?

**En una frase:** **no viola la 3FN**. Es una redundancia entre filas, controlada y **sin anomalía de actualización**, porque el historial no se modifica.

- **`estado_actual` es derivado y cambia con cada evento.** Guardarlo obligaría a actualizar `dispositivo` en cada transición, y si un camino lo olvida queda inconsistente. Por eso se calcula desde el último `historial_estado` (vista).
- **`estado_anterior` es una foto del momento.** Se escribe una vez y no cambia (tabla de solo inserción). Permite leer la transición "de A a B" sin autounión ni `LAG()`, y documenta la transición tal como ocurrió.
- **3FN:** habla de dependencias funcionales **dentro de una fila**. `estado_anterior` depende de la clave `(id_dispositivo, nro_cambio)`, no de otro atributo no clave de la misma fila. Que coincida con el `estado_nuevo` de la fila anterior es una dependencia **entre filas**, que la 3FN no cubre. El riesgo existe (que no coincidan), y lo controla el trigger que la llena.

### 8. Índice filtrado `ix_inventario_centro_abierto`: ¿por qué sigue yendo a la tabla?

**En una frase:** porque el índice **no cubre** algo que pide la consulta. Lo típico es que **la columna del filtro (`fecha_salida`) no esté en el índice**.

- Un índice filtrado guarda solo las filas abiertas, pero si `fecha_salida` no está en la clave ni en `INCLUDE`, el optimizador a veces hace un *Key Lookup* para evaluar el predicado. Pasa lo mismo si la consulta pide otra columna que el índice no tiene, como `motivo_ingreso`.
- **También influye:** si la consulta usa variables o parámetros en vez de literales, el índice filtrado puede no usarse bien sin `OPTION (RECOMPILE)`.
- **Qué cambiarían:**
  - agregar `fecha_salida` al `INCLUDE`, que es la recomendación de Microsoft para índices filtrados;
  - agregar cualquier otra columna que la consulta devuelva.

  Luego confirmar en el plan de ejecución que el *Key Lookup* desaparece. Para defenderlo, abran el plan y lean la **lista de salida** del *Key Lookup*: dice qué columna faltaba.

### 9. Dos coordinadores transfieren el mismo dispositivo a la vez

**En una frase:** los dos leen la **misma estancia abierta** antes de la transacción. Los dos intentan cerrarla, abrir otra y crear el movimiento con el **mismo `MAX(id_movimiento) + 1`**.

- **Qué pasa:**
  - en el mejor caso, uno falla por la UNIQUE del código de movimiento o por el índice único de estancia abierta;
  - en el peor, se crean dos movimientos o se pierde una actualización.

  Con `READ COMMITTED`, el nivel por defecto, la lectura no deja bloqueos.
- **¿Basta con REPEATABLE READ?** No del todo. Los dos toman bloqueos compartidos y luego quieren escribir, así que es fácil caer en un **deadlock**. Además, la lectura ocurre **antes** del `BEGIN TRANSACTION`, así que el nivel de aislamiento no la protege.
- **Por qué en `sp_registrar_evaluacion` sí usaron `WITH (UPDLOCK, HOLDLOCK)`:** calculan `MAX(nro_evaluacion) + 1`.
  - `UPDLOCK` hace que el segundo **espere** desde la lectura, en vez de leer lo mismo, y evita el deadlock por conversión de bloqueo.
  - `HOLDLOCK`, equivalente a serializable, bloquea el **rango** para que nadie inserte un número "fantasma" mientras tanto.
- **Corrección:**
  - mover la lectura dentro de la transacción con `UPDLOCK, HOLDLOCK`, igual que en evaluación;
  - generar el código con `IDENTITY` o `SEQUENCE` en vez de `MAX + 1`.

### 10. Restaurar toda la base con `WITH REPLACE`

**En una frase:** se **pierden las 30 evaluaciones**, porque la base vuelve completa al momento del respaldo.

- **Cómo recuperar solo las tres tablas:**
  1. Restaurar el respaldo **con otro nombre**, por ejemplo `ecoraee_restaurada`, usando `WITH MOVE`, sin tocar la base viva.
  2. Copiar solo `evidencia`, `alerta` y `auditoria_cambio` a la base viva con `INSERT … SELECT`. Usar `SET IDENTITY_INSERT ON` para conservar los ID y respetar el orden de las FK.
  3. Si hay respaldos de log, restaurar la copia **en un punto en el tiempo** (`STOPAT`) justo antes del `DELETE`.
- **En AWS es la misma idea:** RDS hace *point-in-time restore* a una **instancia nueva**; no sobrescribe la actual.
- **Sobre la auditoría:** si se puede vaciar con un `DELETE`, **no es confiable**. Debería ser de solo inserción:
  - `DENY DELETE, UPDATE` sobre `auditoria_cambio` al usuario de la aplicación;
  - o un trigger `INSTEAD OF DELETE` que lo rechace;
  - o usar *ledger tables* (SQL Server 2022) o SQL Server Audit, y guardar una copia fuera de la base.

---

## Parte B. Integrador Final de Nube: criterio por criterio

Para cada criterio: **qué mostrar en vivo**, qué decir y **la pregunta difícil probable**. Los datos salen de `deploy/terraform/` y de las pruebas en [resultados-2026-12-09.md](../pruebas/resultados-2026-12-09.md).

### 1. Arquitectura e infraestructura

- **Mostrar:**
  - el diagrama de Lucid, página "desplegada": <https://lucid.app/lucidchart/808ef32b-b18d-45e8-833f-5dc1471e38ce/edit>;
  - en la consola: VPC, subredes, grupos de seguridad.
- **Decir:**
  - VPC `10.20.0.0/16` en 2 zonas (us-east-1a y 1b). Subredes **públicas** para el ALB y las tareas ECS; subredes **privadas** para RDS, sin acceso a Internet.
  - Cadena de grupos de seguridad:
    - **ALB:** solo admite tráfico desde la lista de prefijos de CloudFront, en el puerto 80, y exige una cabecera secreta.
    - **Tareas:** solo admiten tráfico desde el ALB, en el puerto 8000.
    - **RDS:** solo admite tráfico desde las tareas, en el puerto 1433.
  - Pruebas S-07 (ALB directo: sin respuesta) y S-08 (RDS no público).
- **EC2, AMI y Launch Templates:** el enunciado los pide "cuando corresponda". **Elegimos la alternativa A con ECS Fargate**, así que no administramos instancias: Fargate pone el cómputo y la imagen es la de cada contenedor en ECR, que cumple el papel de la AMI. Si preguntan, explicar que con ECS sobre EC2 usaríamos una AMI optimizada para ECS, un Launch Template y un Auto Scaling Group como *capacity provider*.

### 2. Almacenamiento y bases de datos

- **Mostrar:**
  - RDS SQL Server Express (`db.t3.micro`, 20 GB, privado, cifrado);
  - el bucket de evidencias con **versionado** y **ciclo de vida**;
  - subir y descargar una evidencia desde la app (F-06, INT-03).
- **Decir:**
  - **Ciclo de vida en S3:** a los 30 días pasa a `STANDARD_IA` y a los 180 días a `GLACIER_IR`. Las versiones antiguas se borran a los 90 días y las cargas incompletas a los 7.
  - Cifrado AES256. Bucket privado: la URL pública da 403 (prueba S-05).
  - **Respaldos de RDS** automáticos por **7 días**, con restauración a un punto en el tiempo.
  - El backend llega a la base por la red privada; las credenciales están en Secrets Manager.
- **Pregunta difícil: replicación entre regiones.** No está implementada. El enunciado la pide "cuando sea pertinente". Para una demo de una semana con presupuesto de USD 30 no se justificó el costo extra (segundo bucket y transferencia). Se recuperaría con versionado y respaldos. Plan con más presupuesto: replicación S3 entre regiones y copia de snapshots de RDS a otra región. Ver [disaster-recovery.md](../disaster-recovery.md).

### 3. Seguridad, IAM y políticas (obligatorio)

- **Mostrar:**
  - IAM → grupos `EcoRAEE-administradores`, `EcoRAEE-desarrolladores` y `EcoRAEE-lectores`;
  - usuarios `gabriel.minda` (administradores), `katty.yautibug` (desarrolladores) y `katalina.jaramillo` (lectores);
  - roles de tarea;
  - el simulador de políticas, con un caso permitido y otro denegado.
- **Decir:**
  - **Políticas administradas por AWS:**
    - `PowerUserAccess` para administradores;
    - `ReadOnlyAccess` para lectores;
    - `CloudWatchReadOnlyAccess` para desarrolladores;
    - `AmazonECSTaskExecutionRolePolicy` para la ejecución de tareas.
  - **Políticas del cliente:**
    - la de desarrolladores, que solo permite subir imágenes a los repositorios de EcoRAEE y redesplegar sus servicios;
    - la de evidencias en S3, solo para el servicio de evidencias;
    - la de publicar y la de consumir eventos.
  - **Un rol por servicio:** solo `evidencias` toca el bucket, y solo el worker lee la cola.
  - **Sin claves en el código:** GitHub Actions entra con **OIDC** y un rol que solo despliega (prueba D-01). Los secretos están en Secrets Manager.
  - **CloudTrail:** el historial de eventos ya nos sirvió para depurar el error de OIDC.
- **Pregunta difícil: "¿PowerUserAccess no es demasiado?"** No permite administrar IAM (usuarios, roles, políticas). Es para quien opera toda la infraestructura. Se podría reducir con una política propia limitada a los servicios del proyecto y con *permission boundaries*. El mínimo privilegio estricto está en los roles de los servicios y en el grupo de desarrolladores.
- **Antes de la defensa:** activar el acceso a consola de los 3 usuarios (cada uno con su contraseña y MFA) para demostrar en vivo qué puede y qué no puede hacer cada uno.

### 4. Disponibilidad, elasticidad y monitorización

- **Mostrar:**
  - en ECS: servicios con **Auto Scaling por CPU al 60 %, de 1 a 2 tareas**;
  - en CloudWatch: dashboard, alarmas y logs;
  - el health check del ALB.
- **Decir:**
  - **Alarmas en Terraform:** errores 5xx del ALB, hosts no saludables, CPU de RDS y mensajes en la DLQ. En la consola el 9 de diciembre se veían 6, contando las que crea Auto Scaling.
  - **Recuperación:** si se cae una tarea, ECS crea otra y el ALB solo envía tráfico a las sanas (prueba R-01, unos 90 s). Los despliegues tienen reversión automática.
  - **Ante más demanda:** sube la CPU, Auto Scaling agrega una tarea y el ALB reparte la carga.
- **Puntos únicos de fallo (decirlos sin que pregunten):**
  - RDS **Single-AZ**: si cae su zona, hay que restaurar. Con más presupuesto, Multi-AZ, que para SQL Server requiere edición Standard o Enterprise.
  - Con 1 tarea por servicio, durante el reemplazo hay unos segundos sin servicio. La arquitectura futura usa mínimo 2 tareas.
  - Las alarmas **no avisan a nadie** mientras no se confirme el correo de alertas.

### 5. Optimización de rendimiento y costos

- **Decir:**
  - Tareas Fargate pequeñas (0,25 vCPU y 512 MB). La CPU promedio medida es de 1–2 %, con picos solo en los despliegues, así que el tamaño es suficiente.
  - RDS `db.t3.micro` con SQL Server **Express**, sin licencia, que es la edición de menor costo.
  - **CloudFront** con `PriceClass_100`: guarda en caché el frontend estático y **no guarda en caché `/api`**, porque son datos que cambian.
  - Ciclo de vida de S3 para las evidencias antiguas.
  - **Sin NAT Gateway** (unos USD 32 al mes cada uno): las tareas salen a Internet por el Internet Gateway, protegidas por los grupos de seguridad.
  - **AWS Budgets** con un tope de USD 30 al mes.
  - Todo está en Terraform, así que `terraform destroy` lo apaga todo después de la defensa.
- **Pendiente:** el costo real observado en Billing. Estimación documentada: USD 20–25 para la semana. Verificarlo y llevar la captura. Ver [cost-analysis.md](../cost-analysis.md).

### 6. Microservicios (alternativa A)

- **Mostrar:**
  - ECR con 4 repositorios;
  - ECS con 4 servicios: `identidad`, `operaciones`, `evidencias` y `worker-eventos`;
  - las reglas por ruta del ALB;
  - un despliegue independiente (prueba D-01: solo se actualizó `evidencias`).
- **Decir:** cada servicio tiene su propio Dockerfile, su imagen, su rol IAM y su despliegue. Comparten la base de datos (ADR-02): está justificado por costo y por las transacciones del flujo. Con más presupuesto, el siguiente paso sería un esquema y un usuario de base por servicio.

### 7. Integración y validación

- **Demo del flujo** con las cuentas PRUEBA-FLUJO (ver [CONTINUIDAD_AUDITORIA.md](../CONTINUIDAD_AUDITORIA.md)):
  1. registrar un dispositivo;
  2. armar el lote y la solicitud;
  3. recibir;
  4. evaluar;
  5. subir una evidencia;
  6. consultar el seguimiento.
- **SNS y SQS:** al registrar un dispositivo se guarda un evento en el *outbox*. El worker lo publica en SNS, SNS lo entrega a SQS y el worker lo procesa (pruebas EV-01 a EV-03, unos 5 s). Los duplicados se ignoran (EV-04). Un mensaje inválido termina en la DLQ tras 5 intentos (EV-06). Mostrar los logs con el mismo `correlationId`.
- **Limitaciones que conviene decir:** RDS Single-AZ, HTTP entre CloudFront y el ALB (protegido con cabecera secreta y lista de prefijos), sin WAF y sin replicación entre regiones.

### 8. Defensa técnica

Cada integrante explica **su** aporte. Tomen como guía el grupo IAM de cada uno, pero repártanlo como lo hayan trabajado de verdad. Practiquen con las "preguntas difíciles" de cada criterio.

---

## Lista para el 15 de diciembre

- [ ] App encendida: <https://d24q24oydlbsfb.cloudfront.net>, `/api/health/ready` responde `listo`.
- [ ] Desplegar el último PR (validaciones y zona de Quito) y repasar el flujo completo con las cuentas PRUEBA-FLUJO.
- [ ] Confirmar el correo de alertas o explicar por qué no.
- [ ] Vaciar la DLQ después de mostrarla, para que la alarma vuelva a OK.
- [ ] Acceso a consola de los 3 usuarios IAM.
- [ ] Captura del costo real en Billing.
- [ ] Abrir los scripts SQL de la entrega en las líneas del guion y repasar las 10 respuestas.
- [ ] Ensayo con tiempo: demo, arquitectura, IAM, monitoreo, costos, microservicios y SNS/SQS.
- [ ] **Después de la defensa:** `terraform destroy` y revisar Billing.
