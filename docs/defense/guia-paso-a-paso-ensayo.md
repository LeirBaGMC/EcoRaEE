# EcoRAEE | Cómo repetir el ensayo desde cero

Vamos a registrar una laptop, pedir su recolección y seguirla hasta el cierre por reciclaje. Cambia de cuenta cuando lo indique cada paso. Usa datos ficticios, un número de serie nuevo y un PDF de prueba. Anota los códigos que genere EcoRAEE para encontrar el mismo registro al cambiar de usuario.

## Línea de tiempo del reciclaje

| Paso | Entra con | Qué hacer | Qué comprobar antes de seguir |
|---|---|---|---|
| 1. Registrar el equipo | `pf.generador` | En **Dispositivos → Registrar dispositivo**, elige **Individual**, categoría **LAPTOP** y completa los datos del equipo. Para el ejemplo puedes usar Apple MacBook Air y condición **No enciende**. Guarda. | La ficha queda **Registrado**. Copia el código `DSP-…`. |
| 2. Pedir la recolección | `pf.generador` | En **Lotes y solicitudes → Nueva solicitud**, busca el `DSP-…` y marca su casilla. Elige **Recolección**, busca y selecciona **La Ecuatoriana (Quito Sur)** y pulsa **Enviar solicitud**. | Aparece **Pendiente**. Anota los códigos `SOL-…` y `LOT-…`. El envío genera ambos registros. |
| 3. Programar y recoger | `pf.coordinador` | En **Lotes y solicitudes**, filtra por **Pendiente**, ubica el `SOL-…`, elige la fecha de recolección según el calendario de Ecuador y pulsa **Programar**. Cuando llegue esa fecha, filtra por **Programada** y pulsa **Marcar recolectado**. Para el ensayo puedes usar el día en curso en Ecuador. | La fila muestra **Recolectado** y **Pendiente de recepción en centro**. La etiqueta de estado puede seguir en **Programada** hasta que el centro registre la recepción. |
| 4. Recibir en Acopio Norte | `pf.operador` | En **Recepción en centro**, selecciona el `SOL-…` y **PRUEBA-FLUJO Centro de Acopio Norte (PF-REC)**. Ingresa el peso recibido y **1** unidad si registraste una sola laptop. Deja marcada la conformidad si todo llegó según lo esperado y pulsa **Registrar recepción**. | Aparece el número de recepción. La ficha del dispositivo muestra **Recibido**. |
| 5. Evaluar | `pf.tecnico` | En **Dispositivos**, filtra por **Recibido** y abre el `DSP-…`. En **Registrar evaluación técnica**, selecciona **Reciclable**, escribe el diagnóstico de prueba y pulsa **Guardar evaluación**. | La ficha muestra **Evaluado** y la última evaluación dice **Reciclable**. |
| 6. Programar y autorizar el traslado | `pf.coordinador` | En **Movimientos → Programar movimiento**, elige la conexión **Acopio Norte → Taller Sur**, selecciona el `DSP-…` y la fecha de despacho. Guarda el movimiento de transferencia. Abre su detalle y pulsa **Autorizar**. | El movimiento queda **Autorizado**. Copia el código `MOV-…` para usarlo en los tres pasos siguientes. |
| 7. Despachar | `pf.operador` | En **Movimientos**, abre ese `MOV-…` y pulsa **Despachar**. | El movimiento queda **En tránsito**. |
| 8. Adjuntar la guía | `pf.operador` | En el detalle del movimiento, baja a **Subir guía de traslado**. También puedes entrar por **Evidencias → Movimiento** y seleccionar el `MOV-…`. Elige **Guía traslado**, adjunta un PDF de prueba de hasta 10 MB y pulsa **Subir evidencia**. | EcoRAEE indica **Evidencia guardada**. Anota su número. |
| 9. Confirmar la llegada a Taller Sur | `pf.coordinador` | Abre el mismo movimiento. En **Evidencias del movimiento**, elige **Verificación de cierre** y pulsa **Consultar evidencias** para abrir la guía. En **Dispositivos**, marca **Conforme** si el equipo llegó conforme y pulsa **Cerrar movimiento** en **Acciones**. | El movimiento queda **Cerrado** y el equipo aparece en Taller Sur. El historial del ensayo mostró **En tránsito → Evaluado** al cerrar el traslado. |
| 10. Registrar el reciclaje | `pf.taller` | En **Tratamientos → Iniciar tratamiento**, elige el `DSP-…` y el tipo **Reciclaje**. Pulsa **Iniciar tratamiento**, abre el tratamiento que se generó y, para simular un reciclaje completado, pulsa **Finalizar con éxito**. | El tratamiento aparece **Exitoso**. Anota su número. |
| 11. Cerrar la trazabilidad del equipo | `pf.coordinador.taller` | En **Cierre de trazabilidad**, elige el `DSP-…`, destino **Tratamiento exitoso** y el número de tratamiento del paso anterior. Ingresa la fecha de confirmación en Ecuador, pulsa **Revisar requisitos** y luego **Cerrar trazabilidad**. | Aparece **Trazabilidad cerrada** y el número de cierre. |
| 12. Verificar como generador | `pf.generador` | Vuelve a **Dispositivos**, filtra por **Cerrado** y abre el `DSP-…`. | Muestra **Cerrado**, el último tratamiento **Exitoso**, el historial y el número de cierre. |

## Si quieres mostrar una entrega a la escuela

Repite los pasos 1 a 4 con otro equipo. En el paso 5, registra una evaluación que lo deje apto para asignación a beneficiarios. Continúa con este recorrido.

| Paso | Entra con | Qué hacer | Qué comprobar |
|---|---|---|---|
| 6. Crear asignación | `pf.coordinador` | En **Asignaciones**, elige el equipo apto, selecciona la organización de `pf.escuela`, escribe la finalidad y pulsa **Crear asignación**. | Anota el número de asignación. |
| 7. Confirmar entrega | `pf.escuela` | En **Asignaciones**, ubica ese registro y pulsa **Confirmar entrega recibida**. | Aparece **Entrega confirmada**. |
| 8. Cerrar la trazabilidad | `pf.coordinador` | En **Cierre de trazabilidad**, selecciona el equipo, destino **Entrega confirmada**, la asignación y la fecha. Pulsa **Revisar requisitos** y luego **Cerrar trazabilidad**. | Guarda el número de cierre. Puedes verificarlo en la ficha con `pf.generador`. |

## Registros para repasar la prueba anterior

- **MacBook reciclado** · `DSP-CED4AE06E5D7` · recepción #24 · movimiento #21 · guía #6 · tratamiento #4 · cierre #7.
- **Dell Latitude entregado a la escuela** · asignación #3 · cierre #6.
- **Movimiento #20** · guía #5 del Dell UltraSharp.

Consulta la [línea de tiempo del ensayo anterior](linea-de-tiempo-ensayo.md) para repasar lo que se comprobó en EcoRAEE y en la consola de AWS.
