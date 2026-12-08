# SOLIVER — Alquiler y Venta de Trajes de Caporal

Aplicación web para la gestión de una tienda de **alquiler y venta de trajes de Caporal**: catálogo público para clientes, flujo de reserva y compra en línea y panel administrativo para controlar inventario, reservas, alquileres, devoluciones, pagos y reportes.

Proyecto de la materia **TAW-256**.

- **Repositorio:** https://github.com/favbri1/soliver-react-taw256
- **Estado actual:** Frontend (React) + **backend (NestJS + PostgreSQL)** con Docker y Kubernetes. El frontend funciona con datos de ejemplo si no se conecta al backend.
- **Documentación de la API (Swagger):** `/api/docs` cuando el backend está en marcha. Guía de despliegue: [`docs/DEPLOY.md`](docs/DEPLOY.md). Detalle del backend: [`backend/README.md`](backend/README.md).

---

## 1. Objetivo

Digitalizar el proceso de alquiler y venta de trajes de Caporal, permitiendo:

- Al **cliente**: explorar el catálogo, consultar disponibilidad por fechas, reservar uno o varios trajes (con una talla por unidad) y consultar su reserva.
- Al **administrador**: controlar el catálogo de trajes, el inventario por piezas, las reservas, los alquileres activos, las devoluciones (con multas por retraso o piezas faltantes), los clientes y los pagos, apoyándose en un dashboard con métricas y gráficos.

---

## 2. Tecnologías

| Capa | Tecnología |
|---|---|
| Framework | React 18 + TypeScript |
| Bundler | Vite 6 |
| Estilos | Tailwind CSS 3 (sistema de diseño propio: colores `ink`, `gold`, `wine`) |
| Enrutamiento | React Router 6 |
| Estado global | Zustand 5 |
| Íconos | lucide-react |
| Fechas | date-fns |
| Gráficos | Componentes SVG propios (`LineTrend`, `BarList`) |

| Backend | NestJS 10 + TypeORM + PostgreSQL 16 (carpeta `backend/`) |
| Seguridad | JWT, bcrypt, CAPTCHA en servidor, roles, bloqueo por intentos |
| API | Documentada con Swagger (`@nestjs/swagger`) |
| Contenedores | Docker, docker-compose y manifiestos de Kubernetes (`k8s/`) |

> **Modo dual:** si existe la variable `VITE_API_URL`, el frontend usa la API real; si no, usa los datos de ejemplo (`src/mocks/`) a través de los mismos servicios (`src/services/`). La versión publicada en Vercel funciona en modo de ejemplo hasta que se publique el backend.

---

## 3. Cómo ejecutar el proyecto

Requisitos: **Node.js 18+** y npm.

```bash
# 1. Clonar
git clone https://github.com/favbri1/soliver-react-taw256.git
cd soliver-react-taw256

# 2. Instalar dependencias
npm install

# 3. Modo desarrollo (http://localhost:5173)
npm run dev

# 4. Build de producción
npm run build

# 5. Previsualizar el build
npm run preview
```

### Con el backend (NestJS + PostgreSQL)

Hay tres formas; la guía completa (con comandos de Kubernetes, GitHub y hosting) está en [`docs/DEPLOY.md`](docs/DEPLOY.md).

**A) Todo con Docker (lo más simple)**

```bash
cp .env.example .env          # y define JWT_SECRET (openssl rand -hex 32) y DB_PASSWORD
docker compose up --build
# Aplicación: http://localhost:8080   ·   Swagger: http://localhost:8080/api/docs
```

**B) Desarrollo local** (PostgreSQL en Docker, API y frontend con recarga automática)

```bash
docker run -d --name soliver-db -p 5432:5432 -e POSTGRES_USER=soliver -e POSTGRES_PASSWORD=soliver -e POSTGRES_DB=soliver postgres:16-alpine

cd backend && cp .env.example .env && npm install && npm run start:dev      # API en http://localhost:3000/api

# en otra terminal, en la raíz del proyecto:
echo "VITE_API_URL=/api" > .env.local && npm run dev                        # el proxy de Vite reenvía /api al backend
```

**C) Kubernetes** (minikube o kind): `kubectl apply -k k8s/` (ver `docs/DEPLOY.md`).

Al arrancar por primera vez, la API crea las tablas, las cuentas iniciales y los datos de ejemplo (12 trajes con historial de 5 meses), de modo que los gráficos y reportes muestran información real.

### Acceso al panel administrativo

El área del personal está detrás de **dos pasos**:

1. **Contraseña de acceso administrativo.** Desde el catálogo público, el botón *Acceso administrativo* lleva a `/acceso-administrativo`, que pide una contraseña previa esta es Soliver@2026. Mientras no se supere, `/login`, `/registro` y `/recuperar-contrasena` redirigen a esa pantalla (escribir la URL a mano no la evita). La autorización se guarda en `sessionStorage` (dura mientras la pestaña esté abierta) y **se borra al cerrar sesión**, que además devuelve al catálogo.
2. **Login del personal.** Con el backend, la autenticación es **real** (JWT, bcrypt, CAPTCHA, roles y bloqueo en el servidor). Sin backend se simula en el navegador con las mismas reglas.

El catálogo, el detalle de traje, la reserva y la consulta de reserva son públicos y **no piden ninguna contraseña ni cuenta**.

| Dato | Valor |
|---|---|
| Contraseña de acceso administrativo (inicial) | `Soliver@2026` |
| Dónde cambiarla | `src/config/adminAccess.ts` → constante `ADMIN_ACCESS_PASSWORD` (único lugar) |

> ⚠️ Esta contraseña previa **no es seguridad real**: vive dentro del código del frontend y cualquiera con conocimientos técnicos puede verla. Es solo una barrera de acceso visual; la seguridad real es la del backend (JWT, roles, bloqueo). **Si publicas el backend, cambia `ADMIN_PASSWORD` y `EMPLOYEE_PASSWORD`**: las cuentas de ejemplo de abajo no deben usarse en un sitio público.


| Rol | Usuario | Contraseña | Permisos |
|---|---|---|---|
| Administrador | `admin` | `Morenada#2026` | Todo el sistema |
| Empleado | `empleado` | `Tinku@2026!` | Todo excepto Trajes (CRUD), Reportes, Configuración y Registro de accesos |

> Las cuentas anteriores existen internamente (`src/services/auth.service.ts`) pero **ya no se muestran en la pantalla de login**. Las cuentas nuevas creadas en `/registro` tienen rol **Empleado**.
>
> Con el backend, usuarios, intentos de login y log de accesos viven en PostgreSQL (solo hashes bcrypt). Sin backend se guardan en `localStorage` del navegador; para restablecer esa demo, borra los datos del sitio.

---

## 4. Funcionalidades del frontend

### Sitio público

| Ruta | Descripción |
|---|---|
| `/` | Catálogo con filtros (categoría, talla, búsqueda, precio, solo disponibles) |
| `/trajes/:id` | Detalle del traje: galería, piezas del conjunto, **selector de talla por unidad** y total dinámico. En los trajes con venta aparece el selector **Alquilar / Comprar**: alquiler = (alquiler + depósito) × cantidad, con consulta de disponibilidad por fechas; compra = precio de venta × cantidad, sin fechas ni depósito |
| `/reservar/:id` | **Alquiler** (6 pasos): cantidad y tallas → fechas → disponibilidad → cliente → resumen → anticipo. **Compra** (4 pasos): cantidad y tallas → cliente → resumen → anticipo (50% del total) |
| `/reserva/:id` | Comprobante de reserva con código y QR |
| `/mi-reserva` | Consulta por código de reserva (`SOL-…`, alquiler) o de compra (`VTA-…`) |
| `/sobre-nosotros` | Información de la empresa |
| `/preguntas-frecuentes` | Preguntas frecuentes |
| `/acceso-administrativo` | Contraseña previa para entrar al área del personal |
| `/login` | Inicio de sesión con CAPTCHA, límite de 3 intentos y bloqueo temporal *(requiere la contraseña previa)* |
| `/registro` | Registro de personal (rol Empleado) con medidor de fortaleza de contraseña *(requiere la contraseña previa)* |
| `/recuperar-contrasena` | Recuperación de contraseña con código temporal de un solo uso *(requiere la contraseña previa)* |

### Panel administrativo (requiere sesión)

| Ruta | Descripción |
|---|---|
| `/dashboard` | Métricas, alertas de negocio, gráficos de ingresos, reservas por mes, trajes más alquilados y estado del inventario |
| `/admin/trajes` | **CRUD de trajes** (crear, editar, eliminación lógica con confirmación) con modal de formulario; imágenes por URL o archivo. Cada traje se marca como **Solo alquiler** o **Alquiler y venta** (con precio de venta, siempre mayor al de alquiler) *(solo Administrador)* |
| `/inventario` | Inventario por traje con detalle de piezas y su estado |
| `/reservas` | Reservas de alquiler y pedidos de compra, con columna *Tipo* |
| `/calendario` | Calendario de reservas |
| `/alquileres` | Alquileres activos |
| `/devoluciones` | Registro de devoluciones con multas por retraso o piezas faltantes |
| `/clientes` | Historial y estado de clientes |
| `/pagos` | Registro de pagos |
| `/reportes` | Reportes analíticos con gráficos y **exportación a PDF real** *(solo Administrador)* |
| `/configuracion` | Maqueta de ajustes (no persiste cambios) *(solo Administrador)* |
| `/admin/accesos` | **Registro de accesos**: usuario, IP, evento, navegador, fecha y hora *(solo Administrador)* |

Además, la barra **"Escenario"** del panel (escenarios de demostración) permite simular distintos días de operación (normal, alta demanda, día de entrada, devoluciones, incidencias) y ver cómo cambian el dashboard y las alertas.

### Alquiler y venta

Todos los trajes se alquilan; **algunos además se pueden comprar**. El administrador decide la modalidad al crear o editar cada traje: *Solo alquiler* o *Alquiler y venta*. Si elige venta, debe indicar un **precio de venta mayor al de alquiler** (el formulario no deja guardar un precio igual o menor).

| | Alquiler | Compra |
|---|---|---|
| Precio | Precio de alquiler | Precio de venta |
| Depósito | Sí (por unidad) | No |
| Fechas y disponibilidad | Sí | No |
| Anticipo | 50% del alquiler | 50% del total |
| Código | `SOL-2026-…` | `VTA-2026-…` |

- En el catálogo, los trajes con venta muestran la etiqueta "También en venta" y su precio de compra; hay un filtro *Disponibles para compra*.
- Las compras no bloquean la disponibilidad del traje ni aparecen en el calendario de alquileres; sí figuran en *Reservas* (columna *Tipo*).
- En los datos de ejemplo se venden 6 de los 12 trajes (TR-001, TR-003, TR-004, TR-005, TR-007 y TR-012). El campo está en `src/mocks/costumes.ts` (`saleAvailable` y `salePrice`) y las reglas de precios en `src/utils/pricing.ts`.

### Seguridad y control de acceso

Todo esto está implementado **en el servidor** (carpeta `backend/`) y el frontend lo consume; sin backend, el frontend lo simula con las mismas reglas.

| Función | Cómo funciona |
|---|---|
| **Fortaleza de contraseña** | *Débil / intermedia / fuerte* con lista de requisitos. Se rechaza la débil (mínimo 8 caracteres con 3 tipos de carácter; también claves comunes o que contengan el usuario). **Se exige en el servidor**, no solo en el formulario. |
| **Contraseña cifrada** | **bcrypt** (con sal). El texto plano nunca se guarda ni se devuelve. |
| **Login + JWT** | Token firmado (8 h). Toda ruta exige token salvo las públicas (catálogo, reserva, consulta por código). |
| **Roles y permisos** | Administrador / Empleado, aplicados en el servidor con guards (`@Roles`) y reflejados en el menú del frontend. |
| **CAPTCHA** | Generado y validado **en el servidor** (imagen SVG + token firmado de 5 min, un solo uso). |
| **Bloqueo por intentos** | 3 intentos fallidos bloquean la cuenta **60 s** (configurable: `LOGIN_LOCK_SECONDS`), con cuenta regresiva. Se cuenta por usuario real (usuario y correo suman juntos) y también para usuarios inexistentes, para no revelar cuáles existen. |
| **Recuperar contraseña** | Código de 6 dígitos de un solo uso, vence en 10 min, máx. 5 intentos, cifrado en base de datos. La respuesta es igual exista o no la cuenta. Con `SMTP_HOST` se envía por correo; sin SMTP (y con `EXPOSE_RESET_CODE=true`) la API lo devuelve para la demostración. |
| **Log de accesos** | *Ingreso, Salida, Intento fallido y Bloqueo* con usuario, **IP real**, navegador y fecha/hora. Solo lo ve el Administrador. |

> ⚠️ `EXPOSE_RESET_CODE=true` es solo para demostración (sin servidor de correo): en un sitio real debe ser `false` y configurar SMTP.
### Asistente virtual «Soli» (punto 19)

En el sitio público hay un botón dorado **Asistente** (abajo a la derecha). Abre un chat que ayuda a los clientes sin necesidad de cuenta:

| Puede… | Ejemplos |
|---|---|
| Buscar trajes con filtros | «cholita talla M hasta 300 Bs», «trajes para mi hijo», «algo económico», «solo disponibles» |
| Decir precios (alquiler, depósito y compra) | «¿cuánto cuesta el TR-003?», «el cholita de gala» |
| Listar lo que se puede comprar | «¿qué trajes puedo comprar?» |
| Consultar **disponibilidad por fechas** y proponer alternativas libres | «¿está libre el TR-003 del 10 al 12 de diciembre?», «este fin de semana» |
| **Calcular totales** (alquiler y/o compra, con depósito y anticipo) | «¿cuánto sale alquilar 7 trajes TR-001?» |
| Consultar una **reserva por código** | «SOL-2026-00124», «VTA-2026-00130» |
| Responder dudas del negocio | depósito, pagos, multas, qué incluye un traje, horarios, ubicación, contacto, cómo reservar |

**Cómo funciona.** Es un *agente con herramientas*: entiende la frase (intención y datos como categoría, talla, precio, cantidad y fechas en español), **recuerda el contexto** («¿y cuánto cuesta?», «el segundo», «solo en venta»), pide lo que le falta («¿cuántos trajes?») y usa los mismos servicios de la aplicación para responder con **datos reales** (con el backend o con los datos de ejemplo). Todo se ejecuta en el navegador: no usa servicios externos ni claves de IA.

**Principios de diseño**

- **No inventa.** Lo que el negocio no tiene definido (cancelaciones, envíos, descuentos, facturas…) lo reconoce y deriva al equipo por WhatsApp. Las respuestas del negocio (anticipación, depósito, multas, horarios, contacto) salen de `src/config/business.ts`, la misma fuente que usan las páginas «Preguntas frecuentes» y «Sobre nosotros».
- **Se presenta como lo que es:** un asistente automático, no una persona, con enlace a atención humana.
- **Privacidad:** la consulta de reservas usa el endpoint público por código, que solo muestra el nombre abreviado del cliente.
- Los mensajes se muestran siempre como texto (nunca como HTML) y se limitan a 300 caracteres.

**Archivos:** `src/assistant/nlu.ts` (comprensión del español), `engine.ts` (intenciones, contexto y respuestas), `tools.ts` (conexión con los servicios) y `src/components/assistant/AssistantWidget.tsx` (interfaz, accesible y adaptada al celular).

**Pruebas:** `npm run test:assistant` ejecuta 61 pruebas con los 12 trajes reales del catálogo (búsqueda, precios, totales, fechas, conversación guiada, consulta de reservas, honestidad y errores).

**Límites conocidos:** entiende frases habituales, no conversación libre; no corrige faltas de ortografía fuertes; y no puede hacer reservas por el usuario (lo lleva al traje para que complete el flujo). Si más adelante se quiere un modelo de lenguaje, el motor ya separa la *comprensión*, las *herramientas* y las *respuestas*, de modo que se puede reemplazar solo la comprensión por una llamada a un LLM desde el backend (sin exponer la clave en el navegador).

### Reporte PDF

En **Reportes → Exportar PDF** se descarga un reporte de gestión de 2 páginas con indicadores clave, gráficos de barras (ingresos, reservas, trajes más alquilados), estado del inventario y alertas, El PDF se genera **sin librerías externas** (`src/utils/pdf.ts` y `src/utils/reportPdf.ts`). Con el backend lo genera el servidor con los datos reales (`GET /api/reports/pdf`, solo Administrador); sin backend, el navegador lo genera con el escenario de demostración activo.

---

## 5. Estructura del proyecto

```
src/
├── assets/          Logo e imágenes de los trajes
├── components/
│   ├── admin/       CostumeFormModal (crear/editar traje)
│   ├── auth/        AuthShell, PasswordInput, PasswordStrengthMeter, CaptchaField, RequireAdminGate
│   ├── catalog/     CostumeCard
│   ├── common/      DataTable, PageHeader, EmptyState, StatusBadge, Skeleton, ToastHost, DateRangePicker
│   ├── costumes/    SizeSelector, QuantitySizePicker
│   ├── dashboard/   MetricCard, ChartCard, LineTrend, BarList
│   ├── layout/      AdminSidebar, AdminDrawer (móvil), AdminHeader, PublicHeader, PublicFooter, DemoScenarioBar
│   └── reservations/AvailabilityBadge, QRCodeCard
├── hooks/           useQuantitySizes (cantidad + talla por unidad), useLogout
├── config/          adminAccess (contraseña previa del área administrativa)
├── layouts/         PublicLayout, AdminLayout
├── mocks/           Datos simulados en memoria
├── router/          Títulos de página
├── services/        Capa de acceso a datos (hoy mock; mañana REST API), incl. auth.service
├── stores/          Estado global con Zustand
├── types/           Tipos de dominio (contrato con el futuro backend)
├── utils/           Formato, validators, password (fortaleza), sha256, captcha, permissions, browser,
│                    pdf + reportPdf (generador de PDF propio), costume (eliminación lógica)
└── views/           Una vista por ruta
```

### Arquitectura

Las vistas **no** conocen de dónde vienen los datos: hablan con `stores/` (Zustand) y estos con `services/`. Cada servicio decide, según `VITE_API_URL`, si consulta la API o usa los datos de ejemplo.

```
View  →  Store (Zustand)  →  Service  →  [con VITE_API_URL: API NestJS → PostgreSQL | sin ella: mocks en memoria]
```

### Archivos de backend e infraestructura

```
backend/            API NestJS (módulos, entidades, pruebas) — ver backend/README.md
k8s/                Manifiestos de Kubernetes (kubectl apply -k k8s/)
Dockerfile          Imagen del frontend (build de Vite + nginx)
nginx.conf          nginx: sirve el frontend y reenvía /api al backend
docker-compose.yml  Base de datos + backend + frontend
vercel.json         Reglas para publicar el frontend en Vercel (rutas de React Router)
docs/DEPLOY.md      Guía: Docker, Kubernetes, GitHub, Vercel y hosting del backend
src/lib/api.ts      Cliente HTTP de la API (token, errores, sesión vencida)
src/assistant/      Asistente virtual «Soli» (NLU, motor y herramientas)
src/config/         Datos del negocio compartidos (contacto, FAQ, tarifas) y contraseña previa
tests/              Pruebas del asistente (npm run test:assistant)
```

---

## 6. Estado respecto a los requisitos de la presentación

Leyenda: ✅ cumplido · 🟡 parcial · ❌ pendiente

| # | Requisito | Estado | Detalle |
|---|---|:---:|---|
| — | Objetivo bien definido | ✅ | Alquiler y venta de trajes de Caporal (ver sección 1) |
| 1 | Al menos un menú | ✅ | Sidebar contraíble (escritorio), drawer (móvil) y menú público |
| 2 | CRUD con eliminación lógica | ✅ | CRUD de trajes: al eliminar, el traje se marca con `deletedAt` y se oculta del catálogo, inventario, calendario y dashboard, pero el registro se conserva (las reservas antiguas siguen mostrando su nombre). Con backend será una columna `deleted_at` |
| 3 | Frontend en React | ✅ | React 18 + TypeScript + Vite |
| 4 | Backend en NestJS | ✅ | Carpeta `backend/`: 12 módulos, PostgreSQL, 84 pruebas automáticas de su lógica (ver `backend/README.md`) |
| 5 | Validaciones en campos de entrada | ✅ | En el formulario (mensajes por campo, `src/utils/validators.ts`) **y en el servidor** (DTOs con `class-validator` + reglas de dominio) |
| 6 | Reporte en PDF | ✅ | PDF real con indicadores y gráficos; con el backend lo genera el servidor (`GET /api/reports/pdf`) |
| 7 | Gráfico estadístico | ✅ | Gráficos de líneas y barras en Dashboard y Reportes |
| 8 | Contraseña débil/intermedia/fuerte + cifrada | ✅ | Medidor en el registro y política exigida en el servidor; guardada con **bcrypt** |
| 9 | Login, permisos y CAPTCHA | ✅ | JWT, roles (Administrador/Empleado) con guards y CAPTCHA validado en el servidor |
| 10 | Bloqueo tras 3 intentos fallidos | ✅ | Bloqueo de 60 s (configurable) aplicado en el servidor, con cuenta regresiva en pantalla |
| 11 | Recuperación de contraseña | ✅ | Código de 6 dígitos de un solo uso (10 min). Envío por correo si se configura SMTP; sin SMTP, la API lo devuelve solo para la demostración |
| 12 | Log de accesos (usuario, IP, evento, navegador, fecha/hora) | ✅ | Guardado en PostgreSQL con la IP real; pantalla `/admin/accesos` (solo Administrador) |
| 13 | Funciona en móvil | ✅ | Diseño responsive con Tailwind, drawer móvil, tablas que se convierten en tarjetas |
| 14 | API documentada (Swagger/Scalar) | ✅ | Swagger en `/api/docs`, con botón *Authorize* para el JWT |
| 15 | Código en GitHub | ✅ | https://github.com/favbri1/soliver-react-taw256 |
| 16 | Despliegue en sitio gratuito | ✅ | vercel |
| 17 | Docker | ✅ | `Dockerfile` (backend y frontend) y `docker-compose.yml` |
| 18 | Kubernetes | ✅ | Manifiestos en `k8s/` (PostgreSQL con volumen, backend, frontend, ingress) |
| 19 | Agente inteligente (opcional) | ✅ | Asistente virtual **Soli** (botón dorado en el sitio público): agente con herramientas que consulta datos reales. Ver sección «Asistente virtual» |

---

## 7. Backend: módulos y pendientes

### Módulos de la API (`backend/src`)

| Módulo | Endpoints principales (prefijo `/api`) |
|---|---|
| `auth` | `GET /auth/captcha`, `POST /auth/login`, `POST /auth/register`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/logout`, `GET /auth/me` |
| `costumes` | `GET /costumes` (filtros), `GET /costumes/:id`, `POST/PATCH/DELETE /costumes` *(Administrador; borrado lógico)* |
| `inventory` | `GET /inventory/pieces…`, `GET /inventory/distribution`, `PATCH /inventory/pieces/:id` |
| `reservations` | `POST /reservations` (alquiler o compra, público), `GET /reservations/availability`, `GET /reservations/by-code/:code`, `GET /reservations` |
| `clients`, `rentals`, `returns`, `payments` | Listados; `POST /returns` (calcula multas) y `POST /payments` |
| `reports` | `GET /reports/dashboard`, `GET /reports/pdf` *(Administrador)* |
| `audit` | `GET /audit/access-log` *(Administrador)* |
| `health` | `GET /health` (readiness), `GET /health/live` (liveness) |

El servidor **recalcula todos los importes** de una reserva o compra con el precio vigente del traje (nunca confía en los montos que envía el navegador).

### Pendientes y limitaciones conocidas

- **Stock:** una compra **no descuenta unidades del inventario de alquiler** (el sistema no lleva existencias por unidad). Hay que definir si lo que se vende sale del stock de alquiler o se confecciona aparte.
- **Disponibilidad:** hoy se verifica el cruce de fechas por traje (no por cantidad de unidades libres).
- **Imágenes:** las que se suben desde el panel viajan en base64 (máx. 1,5 MB). Lo correcto en producción es un almacenamiento de archivos (S3 o similar).
- **Migraciones:** el esquema se crea con `synchronize` (`DB_SYNC=true`), cómodo para el proyecto; en producción real se usan migraciones de TypeORM.
- **Cierre de sesión:** el JWT es sin estado; al salir se registra el evento y el navegador descarta el token, pero el token sigue siendo válido hasta vencer (8 h).
- **Correo:** requiere configurar `SMTP_*`; sin él, el código de recuperación no se envía.
- **CAPTCHA:** el anti-repetición es por réplica; con varias réplicas conviene un servicio externo (reCAPTCHA, hCaptcha o Turnstile) o un almacén compartido.
- **Asistente virtual:** es un agente basado en reglas (no un modelo de lenguaje); entiende un conjunto amplio de frases en español, pero no conversa libremente. Ver sus límites en la sección «Asistente virtual».

---

## 8. Notas

- **Sin backend** (modo de ejemplo), los cambios del panel (crear/editar/eliminar trajes, nuevas reservas) se guardan solo en memoria y se pierden al recargar; usuarios, intentos de login y log se guardan en `localStorage`. **Con backend** todo se guarda en PostgreSQL.
- Si se recarga la página con la sesión iniciada, la sesión se cierra (no se persiste) y no se registra la *Salida*; solo se registra cuando se usa el botón "Salir".
- Las imágenes de algunos trajes y la del login provienen de `picsum.photos` (marcadores de posición).
- El proyecto no incluye `node_modules` ni `dist` (ver `.gitignore`).

## Autor

Fabricio Raúl Álvarez López — Materia TAW-256.
