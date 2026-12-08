# SOLIVER — Backend (NestJS)

API REST de **SOLIVER · Alquiler y Venta de Trajes de Caporal**. NestJS 10 + TypeORM + PostgreSQL.

- **Swagger:** `http://localhost:3000/api/docs` (botón *Authorize* para pegar el JWT).
- **Prefijo de la API:** `/api`.

## Cómo ejecutarlo

Requisitos: Node.js 20+ y PostgreSQL 16 (puedes usar Docker).

```bash
# 1. Base de datos
docker run -d --name soliver-db -p 5432:5432 \
  -e POSTGRES_USER=soliver -e POSTGRES_PASSWORD=soliver -e POSTGRES_DB=soliver postgres:16-alpine

# 2. API
cd backend
cp .env.example .env
npm install
npm run start:dev        # http://localhost:3000/api   ·   Swagger: /api/docs
```

La primera vez, la API crea las tablas, las cuentas `admin` y `empleado` y los datos de ejemplo (`SEED_DEMO_DATA=true`).

| Comando | Para qué |
|---|---|
| `npm run start:dev` | Desarrollo con recarga automática |
| `npm run build` y `npm run start:prod` | Compilar y ejecutar |
| `npm test` | Pruebas automáticas (87) |

## Variables de entorno

Todas están documentadas en `.env.example`. Las importantes:

| Variable | Descripción |
|---|---|
| `DATABASE_URL` **o** `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a PostgreSQL (la URL tiene prioridad) |
| `JWT_SECRET` | **Obligatorio en producción**: ≥ 32 caracteres aleatorios (`openssl rand -hex 32`). Con `NODE_ENV=production` la API se niega a arrancar con uno inseguro |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCK_SECONDS` | Intentos antes del bloqueo (3) y segundos de bloqueo (60 para la demostración; en producción, p. ej. 900) |
| `EXPOSE_RESET_CODE` | `true` = la API devuelve el código de recuperación (solo demostración). En producción: `false` y configurar `SMTP_*` |
| `ADMIN_PASSWORD`, `EMPLOYEE_PASSWORD` | Contraseñas iniciales de las cuentas de ejemplo. **Cámbialas** si publicas la API |
| `SEED_DEMO_DATA` | Carga los trajes y movimientos de ejemplo la primera vez |
| `CORS_ORIGINS` | Orígenes permitidos (separados por coma). No hace falta si usas el proxy de nginx/Vite |
| `TRUST_PROXY_HOPS` | Cuántos proxys hay delante de la API (0 local, 1 con nginx/ingress). Sirve para registrar la IP real sin que se pueda falsificar |
| `DB_SYNC` | `true` crea/actualiza las tablas solas. En producción real: migraciones |

## Estructura

```
src/
├── domain/         Reglas de negocio puras (contraseñas, bloqueo, precios, multas, panel, CAPTCHA…)
├── entities/       Tablas (TypeORM): users, costumes, reservations, access_logs…
├── common/         Guards (JWT y roles), decoradores (@Public, @Roles) e IP/navegador del cliente
├── auth/           Login, registro, recuperar contraseña, CAPTCHA
├── costumes/       Catálogo y CRUD con eliminación lógica
├── reservations/   Reservas de alquiler y compras
├── …               inventory, clients, rentals, returns, payments, reports, audit, mail, seed, health
└── pdf/            Generador de PDF propio (sin librerías) y reporte de gestión
test/               Pruebas (node:test) que ejecutan los servicios reales con repositorios en memoria
```

## Decisiones de diseño

- **Todo exige JWT salvo lo marcado con `@Public()`** (catálogo, reservas y consulta por código). Los roles se aplican con `@Roles('Administrador')`.
- **El servidor calcula los importes** de reservas y compras; ignora cualquier monto del navegador.
- **Eliminación lógica** de trajes con `@DeleteDateColumn`: el registro se conserva y las reservas antiguas siguen mostrando su traje.
- **Venta:** un traje se vende solo si `saleAvailable` y `salePrice > rentalPrice` (regla validada en el servidor). Las compras no ocupan fechas del traje.
- **Seguridad de acceso:** bcrypt, JWT de 8 h, CAPTCHA firmado de un solo uso, bloqueo por usuario real (usuario y correo suman juntos, también para usuarios inexistentes), códigos de recuperación cifrados con sal.
- **Consulta pública por código:** solo devuelve el nombre abreviado del cliente (los códigos son correlativos).

## Pruebas

`npm test` compila y ejecuta 87 pruebas con el ejecutor integrado de Node (`node:test`): bloqueo y desbloqueo, CAPTCHA, registro, recuperación, guards y roles, catálogo con venta y borrado lógico, disponibilidad, compras, devoluciones con multas, panel de control, PDF y configuración. Usan el código real de los servicios con repositorios en memoria; no necesitan base de datos.
