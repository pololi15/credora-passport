# Seguridad y privacidad

Para comunicar una incidencia, usa el canal privado del mantenedor. Describe el comportamiento, el entorno y el identificador de la solicitud. Evita incluir direcciones personales, cuerpos de peticiones, firmas, cookies o enlaces de acceso.

Una firma SIWE autoriza una sesión de lectura durante dos horas. La demo crea otro propietario, aleatorio y temporal. Quien reciba un enlace vigente puede abrir el agregado y guardar una copia. El titular puede revocar el enlace o borrar el reporte. DynamoDB TTL realiza la limpieza física de forma eventual. La API comprueba el vencimiento al leer.

Para revisar los controles, consulta [amenazas y retención](docs/06-SEGURIDAD.md), [contratos](docs/03-API-DATOS.md) y [evidencia](docs/evidence/). El despliegue usa HTTPS, origen fijo y cookies HttpOnly. El operador puede desactivar el acceso al proveedor manteniendo la demo sintética disponible. Si una clave del proveedor se expone, revócala en Etherscan, reemplaza el parámetro SSM y considera la caché temporal de la función.

Antes de publicar, ejecuta `npm run check:secrets` con Gitleaks disponible. Revisa también las imágenes y documentos que se incorporarán a Git.
