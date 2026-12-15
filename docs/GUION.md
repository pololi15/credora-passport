# Guion sincronizado con la demo

[Video de Credora Passport](../entrega/credora-passport.mp4) · Duración medida: 3 minutos y 27,7 segundos. Para grabar con voz propia, silencia el video y desactiva los subtítulos.

| Tiempo | Pantalla | Locución sugerida |
|---|---|---|
| 0:00–0:21 | Inicio | Si una trabajadora independiente recibe pagos en su billetera digital, ¿cómo puede explicar su actividad sin mostrar cada movimiento? Credora Passport nace de esa pregunta. El titular elige qué información compartir, con quién y por cuánto tiempo. |
| 0:21–0:37 | Accesos | Quien conecta su billetera firma un mensaje para demostrar que controla su dirección de Ethereum. Para este recorrido elijo Probar demo. Los datos son sintéticos y cualquiera puede explorar el panel. |
| 0:37–0:57 | Panel | En estos noventa días entraron tres mil seiscientos diez USDC y salieron novecientos diez. La diferencia es dos mil setecientos. El gráfico distribuye esos movimientos por mes. Una entrada también puede venir de otra cuenta propia, por eso no permite deducir un salario. |
| 0:57–1:17 | Reporte | Al generar el reporte se guarda el periodo, la fuente y un resumen de los importes. La huella digital permite comprobar que lo que ve el receptor coincide con lo que se guardó. El detalle de las transferencias queda en la vista del titular. |
| 1:17–1:33 | Consentimiento | Aquí veo qué recibirá la otra persona. Elijo seis horas de acceso y marco la casilla de consentimiento. Ahora puedo crear el enlace. Lo ocultamos en la grabación porque quien lo tenga puede abrir el reporte mientras esté vigente. |
| 1:33–1:47 | Receptor | Abrimos el enlace en otra sesión. El receptor ve los totales, el origen sintético de los datos y la confirmación de integridad. Puede consultarlo sin conectar una billetera. |
| 1:47–1:57 | Revocación | Vuelvo a la vista del titular. Aunque concedí seis horas, puedo cambiar de opinión antes. Pulso Revocar. |
| 1:57–2:14 | Segundo intento | Regreso a la sesión del receptor y pruebo el mismo enlace. La consulta queda denegada. El titular controla las consultas futuras. Una copia que el receptor ya hubiera guardado sigue en sus manos. |
| 2:14–2:39 | Arquitectura | AWS SAM define la infraestructura. API Gateway dirige las solicitudes a una Lambda que sirve la web y la API. DynamoDB guarda los reportes y Parameter Store está previsto para la clave del proveedor. Este recorrido se ejecutó localmente. El despliegue público en AWS sigue pendiente. |
| 2:39–3:03 | Pruebas | Probamos el recorrido en escritorio y móvil, incluida la revocación que acabamos de ver. Dos instancias recuperaron el mismo reporte con DynamoDB Local. También verificamos una firma de Ethereum y consultamos Etherscan en vivo. El alcance son las transferencias de USDC en Ethereum durante el periodo observado. |
| 3:03–3:27 | Cierre | Credora Passport propone una forma voluntaria de explicar actividad financiera. El reporte no evalúa solvencia ni decide créditos. El siguiente paso es comprobar con titulares y receptores si entienden sus alcances y si les resulta útil. El código y las instrucciones para reproducir la demo están en el repositorio que ven en pantalla. Muchas gracias. |
