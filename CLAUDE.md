# CLAUDE.md — Outdaxius

Estas son las instrucciones permanentes de Claude Code para este repositorio. Reflejan el estado
REAL verificado del código (no la documentación de diseño original, que está obsoleta — ver
sección 13). Si algo aquí entra en conflicto con lo que observas en el código, el código manda;
actualiza este archivo en ese caso en lugar de asumir que el código está mal.

## 1. Identidad del proyecto

Outdaxius es una plataforma multi-tenant para operadores turísticos (compañías/agencias) que
permite crear y publicar **programas** y **actividades**, programarlos en **horarios** (schedules),
y que viajeros los reserven y paguen. Modela dos ejes de organización interna por compañía:
equipos (`teams`) de guías con niveles jerárquicos de autoridad operacional, y membresías de
compañía con autoridad comercial independiente. Incluye onboarding de proveedores de pago por
compañía (merchant-of-record por compañía, no marketplace centralizado), gestión de cancelaciones
con tarifas escalonadas, y publicación de tasa de cancelación por vendedor como señal de
reputación pública.

La monetización es por **licencias con límites de plan** (equipos por compañía, miembros por
equipo), aplicados en código —`app/services/plan_limits.py`, `licensing.py`, `enforce_limits.py`,
`company_usage.py`— y no por comisión sobre reservas. La plataforma nunca retiene fondos.

Existe además un **proveedor de pago demo** autocontenido (`app/services/payments/demo.py` +
`frontend/src/pages/DemoCheckout.jsx`) que simula el ciclo completo pagar → confirmar → reembolsar
recorriendo las **mismas rutas de código** que un proveedor real. Sirve para demostrar la
plataforma sin cuenta de Flow ni Stripe; no es un "modo demo" paralelo, y por tanto no debe
tratarse como código desechable ni como bypass de la lógica de pagos.

## 2. Stack tecnológico REAL

Verificado directamente en `requirements.txt` / `package.json`, no asumido:

**Backend**
- FastAPI 0.116.x + Starlette + Uvicorn (ASGI)
- SQLAlchemy 2.0.x — **uso síncrono** (`create_engine` clásico, no `asyncio`)
- PostgreSQL vía `psycopg2-binary`
- Alembic — migraciones
- `python-jose` — JWT
- `passlib[argon2]` — hashing de contraseñas
- `cryptography` (Fernet) — cifrado de credenciales de proveedores de pago en reposo
- Pydantic v2
- `python-dotenv` — carga de `.env` en `app/db/config.py`

**Backend — dependencias solo de desarrollo** (`backend/requirements-dev.txt`, que hace
`-r requirements.txt`; no se instalan en producción):
- `pytest` 7.4.3, `pytest-asyncio`, `pytest-cov` — la suite de tests real (ver sección 10)
- `httpx` — requerido por `fastapi.testclient.TestClient`
- `faker` — generación de datos para los scripts de demo/seed

**Frontend**
- React 18 + Vite 5
- React Router 7
- Bootstrap 5 (CSS; no hay un design system propio) + `react-leaflet`/Leaflet (mapas)
- Sin TypeScript

**Deployment / infraestructura**
- Vercel (frontend + backend, ambos como servicios Vercel — ver sección 5)
- Base de datos gestionada en Neon (fuera de este repo, no verificable desde el código)

**No presentes en el proyecto** (no asumir su existencia salvo que el código lo demuestre):
Docker, AWS, GraphQL, Redis, colas de mensajes, ORM asíncrono, TypeScript, ESLint funcional,
framework de testing en frontend.

## 3. Arquitectura

```
docs/                     # DEMO_RUNBOOK.md y DEMO_SETUP.md — roadmap vigente (ver sección 13)
schema.sql                # volcado real del esquema Postgres vía pg_dump (ver sección 6)
vercel.json               # definición del deployment (ver sección 5)
backend/
  api/index.py          # entrypoint serverless para Vercel: `from app.main import app`
  app/
    main.py             # crea la FastAPI app, monta CORS, monta el router bajo /api
    api/                # routers FastAPI (un archivo por recurso)
      routes/__init__.py  # router raíz que agrega todos los sub-routers
    core/                # transversal: security.py (JWT), permissions.py (autorización),
                         # crypto.py (cifrado de credenciales de pago)
    db/                  # session.py (engine/SessionLocal), config.py (env vars)
    models/               # ORM SQLAlchemy
    schemas/              # Pydantic (contratos de entrada/salida de la API)
    services/             # lógica de negocio invocada por los routers; ~17 módulos, entre ellos:
                          #   catalogue.py          — listados públicos, scoping y filtrado de PII
                          #   cancellation.py       — escala de tarifas de cancelación
                          #   assignments.py        — asignación de guías, detección de conflictos
                          #   plan_limits.py, licensing.py, enforce_limits.py, company_usage.py
                          #                         — límites de plan y su aplicación
                          #   vendor_reputation.py  — tasa de cancelación publicada
                          #   personal_team.py, team_departure.py, membership_requests.py,
                          #   invitations.py        — ciclo de vida de equipos y membresías
                          #   payments/             — base.py, flow.py, demo.py (proveedores)
                          #   payment_accounts.py, validation.py
  alembic/versions/       # migraciones, secuenciales 0000_baseline → 0006_demo_payment_provider
  scripts/                # utilidades operativas, NO parte de la app servida:
                          #   bootstrap_schema.py — lleva una BD vacía al head de Alembic (sección 6)
                          #   dump_schema.py      — regenera schema.sql de forma reproducible
                          #   demo_data.py, seed_demo.py, verify_demo.py — datos de demo
                          #   create_super_admin.py, dev.ps1
  tests/                  # suite real, requiere Postgres (ver sección 10)
    conftest.py           # fixtures: BD real, TestClient, aislamiento por transacción
frontend/
  src/
    lib/api.js            # CLIENTE HTTP CENTRAL — todo fetch al backend debe pasar por aquí
    context/               # AuthContext, ToastContext
    layouts/               # MainLayout (autenticado), PublicLayout
    pages/                  # una página por ruta
    components/
    hooks/                  # p. ej. useAssignments.js
```

Reglas de la arquitectura a respetar:
- `backend/api/index.py` es el único entrypoint que Vercel invoca para el backend — no crear
  entrypoints alternativos ni mover la app FastAPI fuera de `app.main:app` sin actualizarlo.
- La separación `api/` (routers) → `services/` (lógica) → `models/` (ORM) es el patrón existente.
  Los routers no deberían contener lógica de negocio sustancial; eso vive en `services/`.
- `frontend/src/lib/api.js` es el ÚNICO cliente HTTP del frontend (`apiFetch`/`api.get/post/...`).
  Adjunta automáticamente `Authorization` y `X-Company-Id`, y maneja el refresh de token en 401.
  Ningún código nuevo del frontend debe usar `fetch()` directo contra el backend — debe pasar por
  este cliente, o se pierde el manejo de auth/refresh/multi-tenant que ya resuelve.

## 4. Desarrollo local

- **Equipo nuevo:** `Setup.cmd` (→ `tools/setup.ps1`) revisa herramientas, copia los `.env` desde
  la carpeta de secretos, crea el venv e instala dependencias; es re-ejecutable. Dónde vive cada
  cosa (GitHub, Almacén personal / Personal Vault de OneDrive en `outdaxius-secretos`, Vercel,
  Neon) y el flujo entre equipos está en
  `docs/NUEVO_EQUIPO.md`. El clon de trabajo debe estar **fuera de OneDrive**.
- El **venv de Python vive en la raíz del repo** (`outdaxius/venv`), no dentro de `backend/`.
  Los comandos de backend (`uvicorn`, `alembic`, `pip`) deben ejecutarse con cwd = `backend/`
  (para que `app.main:app` y el `script_location` relativo de `alembic.ini` resuelvan bien), pero
  el propio venv se activa un nivel arriba.
- Backend: Uvicorn en el puerto **8000** (`uvicorn app.main:app --reload`).
- Frontend: Vite dev server en el puerto **5173** (`npm run dev` desde `frontend/`).
- Existe `.claude/launch.json` en la raíz con las configuraciones de lanzamiento local ya
  definidas para backend y frontend — respétalo y reutilízalo en lugar de inventar comandos de
  arranque distintos o duplicarlo.
- **La lista autoritativa de variables de entorno son los `.env.example`, no esta sección.**
  `backend/.env.example` y `frontend/.env.example` están versionados y documentan cada variable
  con su propósito; consúltalos antes de asumir que falta o sobra alguna. `backend/.env` y
  `frontend/.env` son los archivos reales y están gitignored. **Nunca imprimas ni incluyas sus
  valores reales en respuestas ni en commits.**
- Variables de `backend/.env` a día de hoy:
  - `DATABASE_URL`, `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` — base y JWT.
  - `CREDENTIALS_ENCRYPTION_KEY` — clave Fernet; la app **se niega a arrancar** sin ella
    (`app/db/config.py` lanza `RuntimeError`). Es la única con esa garantía; ver sección 9.
  - `APP_ENV` — `dev | demo | test | production`. `scripts/seed_demo.py` se niega a ejecutarse
    si vale `production`.
  - `CORS_ORIGINS` — orígenes permitidos, separados por coma, leídos en `app/main.py`. Se usan
    literalmente, sin barra final.
  - `SQL_ECHO` — opt-in de logging SQL, apagado por defecto (ver sección 9).
  - `TEST_DATABASE_URL` — solo para la suite de tests (ver sección 10).
- `frontend/.env` es independiente y expone `VITE_API`.

## 5. Deployment

- El deployment actual es **Vercel + Neon**, montado el 2026-11-29 y verificado ese día
  (catálogo con datos y logins demo respondiendo 200):
  - Sitio: **https://outdaxius-chi.vercel.app** — proyecto Vercel `outdaxius` del equipo
    `jreyes2` (plan Hobby), conectado a GitHub `Servinteg/outdaxius`. `git push` a `main`
    dispara el auto-deploy a producción.
  - `outdaxius.vercel.app` (sin `-chi`) **NO es este proyecto**: es el despliegue anterior, en
    otra cuenta de Vercel y con otra base Neon sin los datos demo. No lo uses para verificar.
- `vercel.json` en la raíz define dos servicios Vercel: `frontend` (root `frontend/`, framework
  Vite, con rewrite SPA a `index.html`) y `backend` (root `backend/`, entrypoint
  `api/index.py`). Los rewrites globales enrutan `/api/*` al servicio backend y todo lo demás al
  frontend.
- **La base de datos en línea es Neon**: proyecto `outdaxius` (`calm-unit-71317988`), base
  `neondb`, región `us-east-1`, independiente de la base local de desarrollo. Se creó vacía el
  2026-11-19 con `scripts/bootstrap_schema.py` y se pobló con `scripts/seed_demo.py`. Su cadena
  de conexión vive en las variables de entorno de Vercel y en el panel de Neon, **nunca en el
  repositorio** (una copia local está en `scratchpad/vercel.env`, gitignored). Neon ofrece
  endpoint *pooled* y *unpooled*; para
  `pg_dump`, `psql` y Alembic usa el **unpooled**, y recuerda que esas herramientas no entienden
  el prefijo `postgresql+psycopg2://` de SQLAlchemy — hay que dejarlo en `postgresql://`.
- **Qué es este despliegue y qué no.** Es un entorno de **vista previa**: sirve para ver cómo
  queda el producto en línea y para enseñárselo a un cliente potencial. **No hay usuarios
  reales ni datos de terceros.** Eso baja el riesgo de intervenir sobre él, pero no lo anula:
  es la única copia de ese estado salvo que se haga backup explícito, y es lo que vería un
  cliente. Trátalo como demostrable, no como desechable.
- **Las migraciones a Neon son manuales.** En la base anterior se quedaron atrás (2026-08-16:
  Neon en `0005_team_is_active` con el código esperando `0006_demo_payment_provider`, lo que
  rompía el proveedor de pago demo en línea). La base actual nació en `0006`. **Después de
  cada push que incluya una migración, comprueba `alembic current` contra Neon.**
- Las bases local y Neon **divergen**: Neon contiene los datos demo de `seed_demo.py` más lo que
  se registre en el sitio en línea. No asumas que lo que ves en local es lo que hay en línea.
- `render.yaml` (config obsoleta de Render) se eliminó el 2026-11-19. La fuente de verdad del
  despliegue es `vercel.json` y el código de `app/main.py`.
- El frontend en producción llama a `/api` en el mismo dominio (default de `lib/api.js` cuando
  no es `DEV`); no hace falta `VITE_API` en Vercel.
- No asumas AWS. No introduzcas Docker. No introduzcas infraestructura nueva (colas, workers,
  servicios adicionales, otro proveedor de hosting) salvo que el usuario lo pida explícitamente.
- No hay CI/CD (no existe `.github/` ni ningún pipeline). Los despliegues no pasan por ningún gate
  automatizado de tests/lint/build — ten esto presente antes de asumir que "los tests pasan en CI"
  es una garantía disponible.

## 6. Base de datos

- PostgreSQL, accedido con SQLAlchemy **síncrono** (no `asyncio`/`asyncpg`).
- Migraciones con Alembic, secuenciales en `backend/alembic/versions/` (`0000_baseline` en
  adelante; head actual `0006_demo_payment_provider`, 7 revisiones). Antes de tocar un modelo ORM,
  revisa las migraciones relacionadas para entender el estado real de la columna/tabla en la base
  de datos — el historial de este proyecto tiene varios incidentes reales donde el modelo ORM y la
  migración se desincronizaron (columna tipada distinto al esquema real, campo faltante en el
  schema de respuesta, etc.).
- **`schema.sql` en la raíz del repo es un volcado real de `pg_dump`**, regenerable de forma
  reproducible con `backend/scripts/dump_schema.py`. Es la referencia más fiable del estado
  efectivo del esquema (tipos reales, nulabilidad, índices parciales, check constraints) sin
  necesidad de conectarse a ninguna base de datos. Úsalo para verificar el esquema antes de
  asumirlo desde el ORM.
- **Una base de datos vacía NO se levanta con `alembic upgrade head` a secas.** Ese es el motivo
  de que exista `backend/scripts/bootstrap_schema.py`: es el procedimiento que lleva una BD vacía
  hasta el head de Alembic. `schema.sql` tampoco es directamente ejecutable para ese fin. Si
  necesitas una base nueva (desarrollo, demo o tests), usa `bootstrap_schema.py`, no `alembic`
  directamente ni `psql < schema.sql`.
- **Las migraciones de producción son actualmente manuales.** Ni `vercel.json` ni ningún otro
  mecanismo del repo ejecuta `alembic upgrade` automáticamente en el deploy — alguien debe
  correrlo a mano contra la base de producción después de cada push que lo requiera.
- **Claude NO debe ejecutar migraciones contra producción sin autorización explícita del usuario
  en esa conversación**, ni asumir que una migración ya fue aplicada en producción solo porque el
  commit fue pusheado. Confirma el estado real antes de actuar como si estuviera aplicada.

## 7. Autenticación y autorización

**Autenticación:** JWT propios (`python-jose`, HS256), no OAuth de terceros. Tres tipos de token:
`access` (corta duración), `refresh` (larga duración), `reset` (recuperación de contraseña).
Contraseñas hasheadas con **Argon2** vía `passlib`. La revocación de tokens usa un set en memoria
de proceso — no persiste entre reinicios ni se comparte entre instancias (ver sección 9, deuda
técnica).

**Autorización — dos ejes independientes, documentados en `app/core/permissions.py`, nunca
conflacionarlos:**
- **Eje comercial**: `company_members.is_admin` — autoridad de facturación, licenciamiento,
  creación de equipos, invitaciones. No requiere que la persona sea guía.
- **Eje operacional**: `team_members.role_level` (1 = máxima autoridad, 4 = mínima) — autoridad en
  cascada: nivel N implica todos los permisos de los niveles con número mayor (menor autoridad).
- **`check_team_or_company_admin`**: el único puente deliberado entre ambos ejes — gestionar el
  roster de un equipo específico se permite tanto al master guide de ese equipo (`role_level == 1`)
  como a un admin comercial de la compañía dueña del equipo, porque un oficial comercial debe poder
  administrar un equipo aunque nunca se haya unido a él como guía.
- **`check_permission_for_resource`**: usado para editar/eliminar un recurso EXISTENTE que puede
  no tener equipo dueño (`team_id is None`, recurso huérfano). Nunca debe caer en la rama
  "sin restricción de equipo" de `check_permission` (esa rama solo es válida antes de crear un
  recurso) — un recurso huérfano solo puede ser tocado por su creador original o un admin de
  plataforma, nunca por cualquier miembro de equipo con suficiente `role_level`.

Antes de modificar cualquier lógica de autenticación o autorización, lee primero
`app/core/permissions.py`, `app/api/deps.py` y `app/core/security.py` completos — este proyecto
tiene un historial documentado de vulnerabilidades reales introducidas por saltarse estas
verificaciones (ver también sección 9).

## 8. Multi-tenancy

- El contexto de compañía activa se resuelve por el header **`X-Company-Id`**, adjuntado
  automáticamente por `frontend/src/lib/api.js` desde `localStorage.activeCompanyId`.
- Resolución automática en backend (`get_current_company_id`, `app/api/deps.py`): si el usuario
  pertenece a exactamente una compañía activa, se usa esa sin necesidad del header; si pertenece a
  cero, se resuelve a `None` (guía solo / comportamiento legacy); si pertenece a varias, el header
  es obligatorio o la request falla explícitamente para evitar ambigüedad.
- Los admins de plataforma (`role == "admin"`) pueden pasar cualquier `X-Company-Id` sin
  validación de membresía; usuarios normales requieren una fila `company_members` activa para ese
  `company_id`.

## 9. Seguridad — deuda técnica conocida, NO tratar como resuelta

Estos puntos son **riesgos conocidos y pendientes**, no funcionalidades aceptadas ni "así se
diseñó a propósito". Ningún agente debe asumir que ya están mitigados, ni "arreglarlos" de forma
incidental como efecto secundario de otra tarea sin señalarlo explícitamente al usuario primero:

- `SECRET_KEY` tiene un valor por defecto hardcodeado e inseguro si la variable de entorno no está
  seteada (`app/db/config.py`) — a diferencia de `CREDENTIALS_ENCRYPTION_KEY`, el arranque no se
  rehúsa en ausencia de esta variable.
- `DATABASE_URL` también tiene un fallback con credenciales hardcodeadas de desarrollo.
- Los tokens JWT (access y refresh) se guardan en `localStorage` del navegador, no en cookies
  `httpOnly` — superficie de robo de token vía XSS.
- La revocación de JWT (`_invalidated_jti`) es un set en memoria de proceso — no persiste ni se
  comparte entre instancias, por lo que en un entorno serverless con múltiples instancias la
  revocación de tokens no es confiable.
- Un middleware captura cualquier excepción no manejada y la devuelve como
  `{"detail": str(e)}` con status 500 (`app/main.py`) — riesgo de fuga de detalles internos
  (rutas, fragmentos de SQL, nombres de atributos) al cliente.

No modifiques secretos ni valores de configuración de seguridad como parte de una tarea no
relacionada. Si una tarea requiere tocar alguno de estos puntos, dilo explícitamente antes de
actuar.

### Ya resueltos — no volver a "arreglarlos"

- **Logging SQL indiscriminado (`echo=True`)**: resuelto. `app/db/session.py` ya no fuerza
  `echo=True`; ahora lee `SQL_ECHO` del entorno y por defecto queda **apagado**
  (`create_engine(DATABASE_URL, echo=SQL_ECHO, future=True)`). Para depurar una consulta se activa
  explícitamente con `SQL_ECHO=1`. No lo reintroduzcas ni lo señales como pendiente.

## 10. Testing — estado actual

**El backend SÍ tiene una suite de tests real y ejecutable.** (Esta sección describía antes lo
contrario; quedó obsoleta y fue reescrita contra el código.)

- `backend/tests/conftest.py` existe y provee los fixtures compartidos: base de datos real,
  `TestClient` cableado contra ella, y los usuarios/tenants que la mayoría de tests necesitan.
- Suites presentes en `backend/tests/`:
  - `test_companies.py` — compañías y membresías
  - `test_catalogue_scoping.py` — alcance/visibilidad del catálogo
  - `test_catalogue_pii.py` — que los endpoints de catálogo no filtren datos personales ni fiscales
  - `test_guide_cap.py` — límite de guías
  - `test_plan_limit_wiring.py` — que los límites de plan se apliquen en todas las rutas
- **Requieren PostgreSQL real.** `conftest.py` rechaza deliberadamente SQLite: el esquema usa
  enums de Postgres, JSONB, índices únicos parciales (`uq_booking_user_activity`,
  `uq_assignment_single_leader`) y check constraints; con SQLite los tests pasarían mientras la
  aplicación se rompe. Varios de esos constraints ya han detectado bugs reales.
- La base de tests se toma de **`TEST_DATABASE_URL`** (por defecto
  `postgresql+psycopg2://appuser:appsecret@localhost:5432/outdaxius_test`). `conftest.py` fija las
  variables de entorno **antes** de importar nada de `app.`, porque `app/db/config.py` las lee en
  tiempo de import y `app/db/session.py` construye el engine al importarse.
- Aislamiento: cada test corre dentro de una transacción que se revierte al final; la sesión se
  une a esa transacción externa en modo `create_savepoint`, de modo que los `db.commit()` de los
  endpoints liberan un savepoint en vez de commitear de verdad. Los tests son independientes sin
  reconstruir el esquema entre ellos.
- Las dependencias de test (`pytest`, `pytest-asyncio`, `pytest-cov`, `httpx`, `faker`) están en
  **`backend/requirements-dev.txt`**, no en `requirements.txt` — que es producción. Antes de
  ejecutar la suite, confirma que el entorno tiene instalado `requirements-dev.txt`.
- Para una base de tests nueva, el camino es `backend/scripts/bootstrap_schema.py` (ver sección 6),
  no `alembic upgrade head` a secas.

Lo que sigue sin existir:

- El frontend no tiene ningún framework de testing configurado (sin Jest/Vitest/Testing Library
  en `package.json`).
- El script `lint` del frontend sigue siendo un placeholder no funcional
  (`"echo \"add eslint later\""`), no un linter real.
- No existe CI/CD (no hay `.github/` ni pipeline equivalente) — **nada de esto se ejecuta
  automáticamente antes de un deploy**. Que la suite exista no significa que se haya corrido.

No afirmes "los tests pasan" ni "el lint pasa" sin ejecutarlos realmente y ver el resultado. Que
exista una suite no es evidencia de que esté verde, y sin CI no hay ninguna garantía externa.

## 11. Reglas de modificación

- No modificar producción directamente.
- No ejecutar migraciones contra producción sin autorización explícita del usuario en esa
  conversación.
- No modificar secretos ni valores de variables de entorno.
- No introducir AWS.
- No introducir Docker.
- No cambiar la arquitectura fundamental (routers/services/models, cliente HTTP único, esquema de
  autenticación de dos ejes, etc.) sin justificarlo explícitamente al usuario primero.
- No reemplazar una solución existente por preferencia personal — solo por una razón concreta y
  explicada (bug real, requisito del usuario, deuda técnica documentada).
- Antes de modificar autenticación/autorización, analizar primero las implementaciones existentes
  en `app/core/permissions.py`, `app/api/deps.py` y `app/core/security.py`.
- Antes de modificar modelos SQLAlchemy, revisar las migraciones Alembic relacionadas en
  `backend/alembic/versions/` para confirmar el estado real de la base de datos.
- Antes de modificar contratos de la API, revisar `frontend/src/lib/api.js` y los consumidores
  afectados en `frontend/src/pages`/`hooks` para no romper llamadas existentes.
- No eliminar código aparentemente obsoleto sin comprobar sus referencias primero (búsqueda de
  importadores/usos reales, no solo apariencia de estar sin usar).

## 12. Protocolo de análisis y decisión antes de actuar

Esta sección define **cómo abordar un problema**. La sección 11 y las reglas de permisos definen
**qué está permitido hacer**. Son capas distintas y no se sustituyen entre sí: §12 dice si hay que
investigar antes de cambiar algo y si hace falta una decisión del usuario; §11 dice si ese cambio
está autorizado siquiera.

El principio, en una línea:
**clasificar → investigar → medir gravedad e incertidumbre → evaluar alternativas → decidir si hay
gate → actuar proporcionalmente.**

Encontrar una solución técnicamente válida no es lo mismo que tomar la decisión correcta. Una
solución válida puede ser incorrecta si resuelve el síntoma y no la causa, ignora datos existentes,
cambia permisos indirectamente, amplía el alcance pedido o asume contexto no verificado.

### 12.1 Clasifica el problema antes de proponer nada

- **A — trivial o de bajo impacto.** El contexto que falta no cambia materialmente la solución:
  errata, import sin usar, permiso duplicado, config redundante, inconsistencia documental.
  Explica el razonamiento en una o dos frases y continúa.
- **B — varias soluciones razonables.** La elección depende de prioridades, coste o mantenimiento.
  Expón las alternativas **realmente distintas**, di qué cambia entre ellas, recomienda una, y pide
  decisión solo si depende de un criterio de negocio que no puedes inferir. No conviertas
  diferencias menores en preguntas.
- **C — incertidumbre relevante.** Falta información que podría cambiar la gravedad, la causa, el
  alcance, la solución o la necesidad misma de intervenir. Detén la modificación y consigue
  contexto. No rellenes el hueco con suposiciones optimistas.
- **D — potencialmente grave o irreversible.** Datos, esquema, migraciones, autorización,
  multi-tenancy, secretos, producción, borrados, cambios arquitectónicos, o cualquier cosa cuyo
  impacto no pueda determinarse solo leyendo el código. Análisis de impacto primero, aunque la
  solución parezca obvia.

En este proyecto, casi todo lo que toca `app/core/permissions.py`, `alembic/versions/`, el
aislamiento por `X-Company-Id` o el cálculo de tarifas de cancelación es categoría D por defecto.

### 12.2 Investigar no requiere autorización; modificar sí

Leer código, buscar dependencias, inspeccionar `schema.sql`, ejecutar verificaciones de solo
lectura y construir un análisis **no necesitan permiso adicional**, siempre que no alteren
archivos, base de datos, configuración, dependencias, Git, despliegues ni credenciales.

La investigación existe para **reducir la incertidumbre antes de pedir una decisión**, no para
trasladarle al usuario el trabajo analítico. Antes de decir "esto lo tienes que decidir tú",
comprueba que no queda nada verificable que estreche la pregunta.

### 12.3 Distingue el estatus de cada afirmación

Etiqueta siempre, explícitamente: **hecho verificado** (lo leíste), **inferencia** (lo dedujiste),
**hipótesis** (podría ser), **decisión pendiente del usuario**.

Nunca presentes una inferencia como hecho. **La ausencia de evidencia no es evidencia de
ausencia**: "no encontré usos" no es "no se usa" (ver la regla de §11 sobre no borrar código
aparentemente obsoleto). Correcto: "el código permite esta operación, pero no puedo determinar
desde el repositorio si hay datos en producción que dependan de ella".

### 12.4 Proporcionalidad

Cruza dos variables: **impacto si te equivocas** (bajo: reversible y aislado / medio: cambia
comportamiento, exige pruebas o rollback / alto: datos, autorización, seguridad, producción,
multi-tenancy, dinero, integridad) contra **coste de preguntar o investigar**.

Si verificar cuesta poco y reduce riesgo real, verifica primero. Si el contexto que falta no cambia
la acción, no bloquees el avance. El objetivo no es preguntar más, sino preguntar cuando la
respuesta cambie una decisión. No conviertas cada cambio pequeño en una investigación
arquitectónica.

### 12.5 Antes de una modificación no trivial, presenta

**Situación** (qué ocurre) · **Importancia** (por qué importa) · **Gravedad**
(baja/media/alta/crítica) · **Si no hacemos nada** · **Si intervenimos** (qué cambia y qué riesgo
introduce) · **Reversibilidad** (fácil / con procedimiento / difícil / irreversible) ·
**Recomendación**.

Después decide si puedes continuar o si necesitas una decisión del usuario.

### 12.6 Decision gate — detente y pide decisión explícita cuando

1. Haya varias alternativas con consecuencias materialmente distintas.
2. Falte información externa al repositorio que pueda cambiar la solución.
3. La modificación afecte datos existentes.
4. Cambie permisos o superficie de autorización.
5. Pueda romper el aislamiento entre tenants.
6. Sea irreversible o difícil de revertir.
7. Haya riesgo de afectar producción.
8. La acción resuelva un síntoma mientras la causa sigue sin determinarse.
9. El cambio amplíe significativamente el alcance original.

Al activar un gate, **no sigas implementando por defecto**. Presenta: qué sabemos, qué no sabemos,
qué alternativas hay, qué información falta, tu recomendación, y exactamente qué decisión necesitas.
Puedes agrupar varias incertidumbres relacionadas en una sola pausa en vez de interrumpir por cada
detalle.

### 12.7 Contener, investigar y resolver no son lo mismo

**Contención** reduce el daño inmediato. **Investigación** determina causa, alcance y gravedad.
**Resolución** corrige la causa. Sepáralas explícitamente: una contención no se presenta como
solución definitiva, una solución temporal se etiqueta como temporal, y una mitigación dice qué
riesgo permanece.

Si una solución arregla el síntoma pero la causa sigue sin determinarse, **dilo antes de aplicarla**,
no después de que falle. Y si esperar es más arriesgado que intervenir, dilo también.

### 12.8 Cambios con efectos en cascada

Antes de tocar un componente central —modelos, migraciones, autenticación, autorización, servicios
compartidos, multi-tenancy, contratos de API, schemas, límites de plan, integridad referencial— no
te limites a buscar dónde se declara. Busca **quién lo crea, quién lo modifica, quién lo consume,
qué decisiones y permisos dependen de él, qué datos históricos pueden existir**, y qué
comportamiento cambiaría indirectamente.

Este proyecto tiene historial real de incidentes por saltarse esto: ver §7 (autorización), §9
(deuda de seguridad) y §6 (desincronización ORM/migración).

### 12.9 Una vez pasado el gate, al implementar

1. Comprender el código existente relevante (leerlo, no asumirlo).
2. Identificar los archivos afectados.
3. Explicar el impacto al usuario antes de tocar código sensible (auth, pagos, migraciones).
4. Implementar el cambio mínimo necesario — sin refactors ni abstracciones no solicitadas.
5. Ejecutar las pruebas disponibles, siendo honesto sobre cuáles existen realmente y sobre si se
   ejecutaron de verdad (§10).
6. Revisar posibles regresiones, en particular en los flujos con historial de bugs reales
   (autorización, cálculo de tarifas de cancelación, multi-tenancy).
7. Informar cualquier riesgo detectado, aunque no sea parte de la tarea pedida. Advertir de las
   consecuencias relevantes es obligación tuya aunque el usuario no las haya preguntado.

## 13. Documentación

Hay **tres capas de documentación** con autoridad distinta. No las conflaciones:

**1. Roadmap de trabajo pendiente — `docs/DEMO_RUNBOOK.md` y `docs/DEMO_SETUP.md`**

Están **versionados en el repo** (a diferencia del `.docx`), así que viajan con cualquier clon y
son la fuente de verdad sobre **qué falta por hacer**. El runbook define un plan propio de 7 fases
cuyo objetivo declarado no es producción sino una demo compleja y creíble para clientes
potenciales; su Fase 1 (datos de demo) está marcada como completada. `DEMO_SETUP.md` documenta el
camino de puesta en marcha y los logins de demo.

Dos casos especiales que el runbook documenta y que conviene no malinterpretar:

- `backend/app/api/payment_stripe.py` es **código muerto intencional** (no montado). El runbook
  pide explícitamente dejarlo. No lo elimines "por limpieza" — encaja con la regla de la
  sección 11 sobre no borrar código aparentemente obsoleto.
- `frontend/src/pages/Reports.jsx` es un **placeholder de 7 líneas** (verificado), no una
  funcionalidad implementada, pese a ser la que sostiene el tier de pago superior. Si algo depende
  de "reports", verifica primero: hoy no hay nada detrás.

**2. Especificación de dominio y arquitectura — `contex for prompts/`**

- `Outdaxius-Spec-and-Change-List.docx` (Revisión 2, julio 2026) sigue siendo la referencia
  autoritativa de **dominio y arquitectura**: entidades, los dos ejes de autoridad, la matriz de
  permisos por `role_level`, la política de cancelación por horas, los tiers de licencia y el log
  de decisiones ya cerradas. **Su lista de cambios (Fases 0 a 6) está completa** — no la uses como
  fuente de trabajo pendiente; para eso está el runbook. Esta carpeta está excluida de git
  (`.gitignore`), por lo que solo existe localmente en esta máquina y no viaja con clones.

**3. Diseño original — obsoleto**

Dentro de esa misma carpeta también existen documentos de diseño **originales y obsoletos**
(`outdaxius.docx`, `outdaxiusabstract.docx`, `outdaxius-schema.sql`/`outdaxius-schema_new.sql`)
que describen una arquitectura **Flask** con roles **Explorer/Master Guide** y una tabla de
permisos configurable. **Esa arquitectura no existe en el código real** (el backend real es
FastAPI, y el modelo de autorización real es el de dos ejes descrito en la sección 7). No trates
esos documentos como representativos del sistema actual — son contexto histórico únicamente.

**Orden de precedencia ante cualquier duda:** el código real por encima de cualquier documento;
y entre documentos, el runbook (trabajo pendiente) y la spec `.docx` (dominio y arquitectura)
por encima del diseño original, que no tiene ninguna autoridad.
