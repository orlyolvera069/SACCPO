SACCPO - Sistema de Administración de Cartera

Sistema para administrar clientes, créditos y pagos. Hecho con Flask y SQLite.

Qué hace

Módulos principales:

- Dashboard: Estadísticas generales y próximos pagos que esperan
- Clientes: CRUD completo para gestionar clientes
  - Puedes buscar por nombre, CURP o correo
  - Ver resumen con todas sus estadísticas
- Créditos: Crear créditos con tabla de amortización francesa
  - Simulador para ver cuánto pagarían sin crear el crédito
  - Ver historial de todos los pagos
  - Visualizar la tabla de amortización completa
- Pagos: Registrar pagos y liquidaciones anticipadas
  - Ver calendario de próximos pagos
  - Buscar créditos activos fácilmente

Otras funcionalidades:

- Dashboard con métricas importantes
- Historial completo de pagos por cada crédito
- Resumen del cliente con todo lo relacionado
- Simulador de créditos antes de crearlos
- Calendario de próximos pagos con días restantes
- Búsqueda en tiempo real mientras escribes
- Reportes generales de toda la cartera

Cómo usarlo

1. Instalar las dependencias:
pip install -r requirements.txt

2. Ejecutar la aplicación:
python app.py


3. Abrir en el navegador:

http://localhost:5000


Archivos del proyecto

- app.py: Toda la lógica de Flask con las rutas
- models.py: Modelos de base de datos (Cliente, Credito, Pago)
- templates/: Las plantillas HTML
- static/: Archivos CSS y JavaScript
