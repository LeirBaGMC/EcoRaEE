# Correcciones de EcoRAEE que puedes aplicar a otros proyectos

Esta guía reúne criterios surgidos de las revisiones de EcoRAEE. Cada fila describe qué pedir y cómo comprobarlo. Incluye correcciones realizadas y mejoras detectadas durante la auditoría. El estado de cada hallazgo de EcoRAEE se documenta en los archivos enlazados al final.

## Interfaz y navegación

| Qué pedir | Cómo comprobarlo |
|---|---|
| Muestra confirmaciones claras al guardar, actualizar o completar una operación. | Al registrar un equipo, muestra su código y un enlace para abrirlo. Comprueba que el mismo registro aparece en el listado. |
| Permite consultar registros finalizados desde el lugar donde se encuentran. | En una lista de solicitudes atendidas, el código puede abrir el detalle en modo lectura. Comprueba que los permisos de consulta se respetan y que las acciones de edición dependen del estado. En EcoRAEE esta fue una mejora identificada durante la demo. |
| Elige registros por datos que la persona reconozca. | Para adjuntar evidencia, busca por nombre, centro, código o fecha. Si dos resultados tienen el mismo nombre, incluye un dato que los distinga. |
| Ajusta la búsqueda al tamaño de la lista. | Para un catálogo pequeño, ofrece un selector. Para una lista larga, permite escribir y filtrar. Si la búsqueda consulta al servidor, espera una pausa breve y comprueba que una respuesta antigua no sobrescriba la búsqueda nueva. |
| Ordena cada listado según su propósito. | Para elegir por nombre, usa un orden alfabético. Para revisar actividad, muestra la más reciente primero. Comprueba qué pasa al cambiar de página o aplicar un filtro. |
| Prueba la navegación y los controles en móvil. | Abre y cierra el menú, selecciona un registro y completa un formulario en pantalla estrecha. Revisa que el icono de búsqueda no tape lo que escribes y que los botones se puedan tocar. |
| Distingue los estados de carga, vacío y fallo. | Simula una lista sin registros y una consulta que falla. La primera debe decir qué falta. La segunda debe permitir reintentar cuando corresponda. |

## Errores, validación y permisos

| Qué pedir | Cómo comprobarlo |
|---|---|
| Usa mensajes públicos breves y conserva el diagnóstico técnico en registros con acceso controlado. | Simula errores con códigos HTTP y detalles internos. La interfaz puede mostrar «No se pudo completar. Intenta de nuevo». El cliente conserva el estado HTTP para decidir cómo continuar. |
| Da una indicación segura cuando la persona puede corregir el problema. | Marca el campo que necesita revisión y muestra una indicación comprensible. Si vence la sesión, envía al inicio de sesión y, si el flujo lo permite, conserva lo que se estaba escribiendo. |
| Valida en el formulario y en el servidor. | El formulario ayuda a corregir los datos. Envía también una petición directa con un valor fuera del catálogo y comprueba que el servidor la rechaza. Permite texto libre donde sea legítimo, como una referencia de dirección. |
| Comprueba permisos por rol y por pertenencia del registro. | Prueba con cuentas de un solo rol. Abre una ruta directa y consulta un registro de otra organización. Verifica la autorización en el servidor además de la visibilidad del menú. |
| Permite recuperar cuentas con una contraseña temporal y cambio obligatorio. | Prueba la secuencia administrador, usuario y cambio de contraseña. Confirma que la cuenta debe cambiarla antes de continuar y que las credenciales quedan fuera de los registros. |
| Haz que la auditoría sea legible y conserve los datos exactos. | Muestra actor, acción, registro y fecha en la zona horaria esperada. Conserva intactos los códigos y nombres de usuario. Comprueba que una persona pueda localizar el cambio desde la pantalla. |

## Reglas de negocio e integridad

| Qué pedir | Cómo comprobarlo |
|---|---|
| Nombra cada estado y ofrece solo las acciones válidas para ese momento. | Aclara qué significa que una solicitud esté atendida y qué significa que un equipo esté cerrado. Verifica desde la API que no se pueda saltar una etapa obligatoria. |
| Separa acciones que tienen requisitos distintos. | Programar, despachar, recibir y cerrar pueden requerir permisos o evidencias distintas. Prueba cada transición con el rol correspondiente y con los requisitos incompletos. |
| Explica qué paso falta y vincula al lugar donde se resuelve. | Si falta una evidencia, muestra un enlace al movimiento correspondiente cuando el usuario tenga acceso. Comprueba que el enlace apunta al registro correcto. |
| Haz seguros los reintentos de operaciones que no deben duplicarse. | Repite la misma solicitud tras simular una pérdida de conexión. Comprueba que se conserva el resultado original o se rechaza la repetición según el contrato de la API. |
| Protege las reglas críticas cuando dos personas actúan al mismo tiempo. | Intenta añadir el mismo equipo a dos lotes en paralelo. Usa restricciones o transacciones según la regla y comprueba que el resultado final mantiene la integridad. |
| Conserva el historial y prueba que se puede reconstruir. | Sigue un solo equipo desde su registro hasta el cierre. Comprueba quién hizo cada cambio, en qué orden y qué evidencia respalda el destino. |

## Pruebas, publicación y operación

| Qué pedir | Cómo comprobarlo |
|---|---|
| Prueba el recorrido completo con datos de prueba reconocibles. | Ejecuta un caso exitoso, un permiso denegado y un fallo recuperable. Anota rol, pasos, resultado esperado y resultado observado. |
| Comprueba por separado el cambio local, el PR y la versión publicada. | Las pruebas y la compilación comprueban el código. El PR permite revisar qué entra. En el entorno publicado confirma la versión y repite el flujo con el rol correspondiente. |
| Conserva el entorno de demostración cuando pidas una pausa. | Identifica qué necesitas recuperar, como cuentas, datos, archivos, configuración y URL. Guarda la configuración de ejecución, verifica qué quedó pausado y comprueba el funcionamiento tras reactivar. Diferencia los recursos detenidos de los que siguen generando cargos. |
| Explica la arquitectura con una operación real. | Registra un equipo, vuelve a consultarlo y abre una evidencia. Relaciona esas acciones con los servicios que atienden la consulta, guardan datos, recuperan archivos y registran eventos. Identifica las mejoras futuras cuando muestres el diagrama. |

## Plantilla para reportar una corrección

```markdown
### [Nombre de la corrección]

- Pantalla, flujo y rol
- Pasos para reproducir
- Qué ocurre hoy
- Resultado esperado
- Cómo comprobarlo, incluido un caso de error o de permisos cuando aplique
- Evidencia y entorno donde se verificó
- Estado actual
```

Ejemplo. En el listado de solicitudes, el generador ve una solicitud atendida y quiere consultar qué equipos incluía. El código debe abrir el detalle en modo lectura. La verificación consiste en abrir una solicitud propia y comprobar que los permisos impiden consultar una de otra organización.

## Referencias de EcoRAEE

- [Contexto y avance del proyecto](../CONTEXTO.md)
- [Hallazgos y recorrido de auditoría](CONTINUIDAD_AUDITORIA.md)
- [Correcciones implementadas y comprobaciones](../mds/CORRECCIONES_IMPLEMENTADAS.md)
- [Observaciones de interfaz y pruebas](../mds/CORRECCIONES_FRONT_Y_PRUEBAS.md)
- [Reglas de backend y reintentos](../mds/CAMBIOS_Y_CORRECCIONES.md)
