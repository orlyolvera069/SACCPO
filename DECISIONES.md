Tecnologías que usé

Flask + SQLAlchemy
Decidí usar Flask en lugar de Django o FastAPI.

Por qué:
- Flask es más simple y no viene con tanta cosa que no necesito
- SQLAlchemy me ayuda a manejar las relaciones entre las tablas sin escribir SQL manual
- Es fácil de entender para cualquiera que lo vea después
- Funciona bien para APIs REST

SQLite
Elegí SQLite en lugar de PostgreSQL o MySQL.

Por qué:
- No necesito instalar un servidor de base de datos aparte
- El archivo .db es fácil de respaldar
- Para una financiera pequeña es más que suficiente
- Si después necesito cambiar a PostgreSQL, SQLAlchemy hace que sea fácil

Sistema de Amortización Francés

Cómo lo implementé
Decidí ajustar el último pago para que quede exactamente en cero.

Por qué:
- Evita que queden centavos flotando por errores de redondeo
- Es lo que hacen los bancos en la vida real
- Más preciso
- La diferencia en la última cuota es mínima (centavos)

Usar Decimal en vez de float
Usé Decimal para todo lo relacionado con dinero.

Por qué:
- float da problemas con decimales en cálculos financieros
- Decimal es exacto, que es lo que necesito para dinero
- Es el estándar para apps financieras

Validaciones

CURP
Validé el formato de CURP con regex.

Por qué:
- Me aseguro de que los datos sean correctos
- Evita errores más adelante

Email y teléfono
Hice validaciones básicas.

Por qué:
- Si las hago muy estrictas rechazo datos válidos
- Con básicas es suficiente para este proyecto
- Si después necesito mejorarlas, lo hago

Frontend

JavaScript puro
No usé React ni Vue.

Por qué:
- El proyecto no necesita tanta complejidad
- JS puro es más ligero
- Más fácil de mantener
- No necesito herramientas de build

CSS Grid y Flexbox
No usé Bootstrap ni nada así.

Por qué:
- No quiero agregar librerías pesadas
- Tengo control total
- Código más simple

Estructura del proyecto


SACCPO/
├── app.py              La aplicación Flask
├── models.py           Modelos de BD
├── templates/          HTML
└── static/             CSS y JS


Lo dejé simple. Si después se necesita agregar más cosas, es fácil.

Funcionalidades que agregué

Dashboard
Agregué un dashboard con estadísticas.

Por qué me parece útil:
- Ves rápido cómo está la cartera
- Ayuda a tomar decisiones
- Se ve bien

Simulador
Agregué un simulador de créditos.

Por qué:
- La gente puede ver cuánto pagaría sin crear el crédito
- Útil para cotizar
- Mejor experiencia

Calendario de pagos
Muestra próximos pagos con colores según urgencia.

Por qué:
- Ayuda a gestionar cobranza
- Ves rápido qué necesita atención
- Más organizado

Resumen del cliente
Vista con todo lo del cliente en un lugar.

Por qué:
- Todo en un solo lugar
- Más rápido para consultar

Cosas que podría mejorar después

1. Agregar usuarios y autenticación
2. Generar reportes en PDF
3. Enviar emails de recordatorio
4. Paginación en las tablas
5. Tests (no los hice pero sería bueno)
6. Si crece mucho, cambiar a PostgreSQL

Intenté mantenerlo simple pero funcional. Los cálculos financieros son exactos y la interfaz es fácil de usar. Si después necesito agregar cosas, el código está organizado para poder hacerlo sin reescribir todo.
