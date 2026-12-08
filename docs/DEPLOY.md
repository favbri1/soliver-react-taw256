# Guía de despliegue y de la presentación

Contenido: [1. Docker](#1-docker-compose) · [2. Kubernetes](#2-kubernetes-minikube-o-kind) · [3. GitHub](#3-subir-a-github) · [4. Publicar en internet](#4-publicar-en-internet) · [5. Mensaje de Telegram](#5-mensaje-para-telegram) · [6. Qué mostrar en la presentación](#6-qué-mostrar-en-la-presentación) · [7. Problemas frecuentes](#7-problemas-frecuentes)

```
Navegador ──► nginx (frontend React) ──/api──► NestJS ──► PostgreSQL
```

## 1. Docker Compose

Requisitos: Docker Desktop (o Docker + Compose).

```bash
cp .env.example .env
# Edita .env: define DB_PASSWORD y JWT_SECRET (genera uno con: openssl rand -hex 32)
docker compose up --build
```

- Aplicación: <http://localhost:8080>
- Swagger: <http://localhost:8080/api/docs>
- Cuentas iniciales: `admin / Morenada#2026` y `empleado / Tinku@2026!` (cámbialas en `.env` con `ADMIN_PASSWORD` y `EMPLOYEE_PASSWORD` antes de crear la base de datos).

| Comando | Para qué |
|---|---|
| `docker compose logs -f backend` | Ver el log de la API |
| `docker compose ps` | Estado de los contenedores |
| `docker compose down` | Detener (conserva la base de datos) |
| `docker compose down -v` | Detener **y borrar** la base de datos |

## 2. Kubernetes (minikube o kind)

Requisitos: `kubectl`, Docker y minikube **o** kind.

### Con minikube

```bash
minikube start
minikube addons enable ingress

# Construir las imágenes DENTRO de minikube
eval $(minikube docker-env)                        # PowerShell: & minikube docker-env --shell powershell | Invoke-Expression
docker build -t soliver-backend:1.0.0 ./backend
docker build -t soliver-frontend:1.0.0 .

# (Opcional pero recomendado) cambia los secretos de k8s/02-secret.yaml antes de aplicar
kubectl apply -k k8s/
kubectl -n soliver get pods -w                     # espera a que todo esté "Running" y "1/1"
```

Para abrirlo:

- **Opción simple (funciona en cualquier sistema):**
  ```bash
  kubectl -n soliver port-forward svc/frontend 8080:80
  ```
  y abre <http://localhost:8080> (nginx reenvía `/api` al backend).
- **Con el ingress:** agrega `soliver.local` al archivo *hosts* apuntando a `minikube ip` (en Windows/macOS con el driver Docker: `127.0.0.1` y ejecuta `minikube tunnel`). Luego abre <http://soliver.local>. En Windows el archivo es `C:\Windows\System32\drivers\etc\hosts`.

### Con kind

```bash
kind create cluster
docker build -t soliver-backend:1.0.0 ./backend
docker build -t soliver-frontend:1.0.0 .
kind load docker-image soliver-backend:1.0.0 soliver-frontend:1.0.0
kubectl apply -k k8s/
kubectl -n soliver port-forward svc/frontend 8080:80
```

(El ingress en kind necesita instalar un controlador aparte; con `port-forward` no hace falta.)

### Comandos útiles

```bash
kubectl -n soliver get all                          # todo lo creado
kubectl -n soliver logs deploy/backend              # log de la API
kubectl -n soliver describe pod -l app=backend      # si un pod no arranca
kubectl -n soliver scale deployment/backend --replicas=2   # escalar (después del primer arranque)
kubectl delete -k k8s/                              # borrar todo
```

> El backend empieza con **1 réplica** porque la primera vez carga los datos iniciales; después puedes escalarlo. La base de datos usa un volumen persistente (1 Gi).

**Qué mostrar en la defensa de Kubernetes:** `kubectl -n soliver get pods` (3 componentes), `kubectl -n soliver get svc,ingress`, matar un pod del frontend (`kubectl -n soliver delete pod <nombre>`) y ver que Kubernetes lo recrea, y `scale` del backend.

## 3. Subir a GitHub

El repositorio ya existe: <https://github.com/favbri1/soliver-react-taw256>. Para subir los cambios:

```bash
git add .
git commit -m "Backend NestJS, Docker, Kubernetes y conexión del frontend"
git push
```

Antes de subir, revisa que **no** vayan archivos secretos: `.env` está en `.gitignore` (solo se sube `.env.example`). No pongas contraseñas reales en el README ni en `k8s/02-secret.yaml`.

## 4. Publicar en internet

El frontend ya está en Vercel. Con los datos de ejemplo funciona solo. Para que use el backend real hay que publicar el backend y apuntar el frontend a él.

### 4.1 Backend y base de datos

Necesitas un servicio que ejecute contenedores o Node.js y una base de datos PostgreSQL (hay varios con plan gratuito; **revisa sus límites vigentes**, pueden cambiar y algunos "duermen" el servicio si no se usa).

1. Crea una base de datos PostgreSQL en el proveedor y copia su **URL de conexión** (la API acepta `DATABASE_URL`, con `?sslmode=require` si el proveedor lo pide).
2. Publica la carpeta `backend/` (hay un `Dockerfile` listo; si el servicio pide comandos: instalación `npm install`, compilación `npm run build`, inicio `npm run start:prod`).
3. Define estas variables de entorno en el servicio:

   | Variable | Valor |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | la URL de la base de datos |
   | `JWT_SECRET` | un valor aleatorio de 32+ caracteres |
   | `CORS_ORIGINS` | la dirección de tu frontend en Vercel (ej. `https://soliver.vercel.app`) |
   | `ADMIN_PASSWORD` y `EMPLOYEE_PASSWORD` | contraseñas **propias** (no las de ejemplo) |
   | `EXPOSE_RESET_CODE` | `true` solo si es una demostración sin correo |
   | `TRUST_PROXY_HOPS` | `1` (si el proveedor pone un proxy delante) |

4. Comprueba que responde: `https://TU-BACKEND/api/health` y `https://TU-BACKEND/api/docs`.

### 4.2 Frontend en Vercel

En el proyecto de Vercel agrega la variable **`VITE_API_URL`** = `https://TU-BACKEND/api` y vuelve a desplegar. El archivo `vercel.json` ya incluye la regla para que las rutas de React Router (como `/dashboard`) no den error 404 al recargar.

> Mientras `VITE_API_URL` no exista, el frontend funciona con los datos de ejemplo.

> ⚠️ **No publiques el backend con las contraseñas de ejemplo**: cualquiera que lea el README podría entrar como administrador.

## 5. Mensaje para Telegram

El docente pide enviar la dirección de GitHub y la del sitio publicado. Plantilla:

```
Proyecto SOLIVER — Alquiler y venta de trajes de Caporal (TAW-256)
Fabricio Raúl Álvarez López

GitHub: https://github.com/favbri1/soliver-react-taw256
Sitio publicado (frontend): https://TU-SITIO.vercel.app
API (Swagger): https://TU-BACKEND/api/docs
```

## 6. Qué mostrar en la presentación

| # | Requisito | Dónde se demuestra |
|---|---|---|
| 1 | Menú | Barra lateral del panel y menú móvil |
| 2 | CRUD con eliminación lógica | *Trajes* → crear, editar y eliminar; el traje desaparece del catálogo pero las reservas antiguas lo conservan |
| 3 | Frontend React | Toda la aplicación |
| 4 | Backend NestJS | `backend/`; Swagger en `/api/docs` |
| 5 | Validaciones | Login, registro, reserva y formulario de trajes; probar datos inválidos también desde Swagger |
| 6 | Reporte PDF | *Reportes → Exportar PDF* |
| 7 | Gráfico estadístico | *Dashboard* y *Reportes* |
| 8 | Contraseña débil/intermedia/fuerte + cifrada | */registro* (medidor) y la columna `passwordHash` en la base: `docker compose exec db psql -U soliver -c "select username, \"passwordHash\" from users;"` |
| 9 | Login, permisos y CAPTCHA | Ingresar como `admin` y como `empleado` (el empleado no ve Trajes, Reportes, Configuración ni Accesos) |
| 10 | Bloqueo a los 3 intentos | Fallar 3 veces: aparece la cuenta regresiva de 60 s |
| 11 | Recuperar contraseña | *¿Olvidaste tu contraseña?* |
| 12 | Log de accesos | *Accesos* (como administrador): ingreso, salida, intento fallido y bloqueo, con IP y navegador |
| 13 | Móvil | Abrir el sitio desde el celular |
| 14 | Swagger | `/api/docs` |
| 15, 16 | GitHub y sitio publicado | Enlaces del mensaje de Telegram |
| 17 | Docker | `docker compose up --build` |
| 18 | Kubernetes | Sección 2 de esta guía |
| 19 | Agente inteligente (opcional) | Botón **Asistente** del sitio público: probar «¿qué trajes puedo comprar?», «cuánto sale alquilar 7 trajes TR-001», «¿está libre el TR-003 del 10 al 12 de diciembre?» y consultar una reserva por su código |

## 7. Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `JWT_SECRET inseguro` al arrancar | Con `NODE_ENV=production` el secreto debe tener 32+ caracteres y no ser el de ejemplo |
| `docker compose` dice que falta `DB_PASSWORD` o `JWT_SECRET` | Crea el archivo `.env` (copia `.env.example`) |
| El frontend no llega a la API (error de red) | En desarrollo local crea `.env.local` con `VITE_API_URL=/api` y reinicia `npm run dev`; el proxy de Vite apunta a `localhost:3000` |
| Error de CORS en el navegador | Agrega la dirección del frontend a `CORS_ORIGINS` del backend |
| El login dice "demasiados intentos" | Espera la cuenta regresiva (60 s) o reinicia con `docker compose down -v` |
| La IP del log sale rara (`172.x`, `10.x`) | Es la del proxy: ajusta `TRUST_PROXY_HOPS` según cuántos proxys haya delante de la API |
| El pod `backend` reinicia al inicio en Kubernetes | Espera a que PostgreSQL esté listo (el backend reintenta); revisa `kubectl -n soliver logs deploy/backend` |
| `ErrImagePull` en Kubernetes | Las imágenes deben estar en el clúster: en minikube construye con `eval $(minikube docker-env)`; en kind usa `kind load docker-image` |
| Los cambios del esquema no se reflejan | `DB_SYNC=true` actualiza tablas; si cambiaste tipos de columnas con datos, borra el volumen (`down -v`) |
