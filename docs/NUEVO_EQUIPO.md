# Trabajar en Outdaxius desde cualquier computadora

Cómo dejar el proyecto listo en un equipo nuevo, dónde vive cada cosa y qué hábitos evitan
perder trabajo. Unos 15 minutos en un equipo limpio.

---

## 1. Dónde vive cada cosa

| Qué | Dónde | Notas |
|---|---|---|
| Código | GitHub `Servinteg/outdaxius`, rama `main` | Única fuente de verdad. Clon local **fuera de OneDrive**, p. ej. `C:\dev\outdaxius`. |
| Secretos (`backend\.env`, `frontend\.env`, `scratchpad\vercel.env`) | **OneDrive → Almacén personal** (Personal Vault), carpeta `outdaxius-secretos` | Nunca en git ni por correo. `Setup.cmd` los copia al repo. |
| Especificación y documentos Word (`contex for prompts\`, `TDL MVP.docx`) | OneDrive, en una carpeta aparte del código | Están excluidos de git a propósito. |
| Sitio en línea | Vercel, proyecto `outdaxius` (equipo `jreyes2`) → https://outdaxius-chi.vercel.app | Se actualiza solo con cada `git push` a `main`. |
| Base de datos en línea | Neon, proyecto `outdaxius`, rama `production` | La del sitio demo. No la uses para desarrollar. |

**Por qué el código no va en OneDrive:** OneDrive sincronizaría `venv` y `node_modules` (miles de
archivos que solo funcionan en el equipo que los creó) y `.git`, que se corrompe si dos equipos
lo tocan antes de que termine de sincronizar. Git y GitHub ya resuelven versiones y conflictos.

**Por qué los secretos no van por Gmail:** un correo a uno mismo queda indexado y para siempre;
quien entre a la cuenta obtiene la base de datos. Gmail es la identidad con la que entras a todo:
activa la verificación en dos pasos en Gmail, GitHub, Vercel y Neon.

---

## 2. Guardar los secretos en el Almacén personal

**Ya hecho** el 2026-11-29: los tres archivos están en
`OneDrive\Almacén personal\outdaxius-secretos`. Repite este paso cada vez que cambies una clave
o la URL de la base, desde el equipo que tenga la versión buena.

1. **Desbloquear el Almacén personal.** Se bloquea solo tras unos 20 minutos sin uso. Desde el
   icono de OneDrive en la barra de tareas → engranaje → *Desbloquear Almacén personal*. (En
   algunos equipos el acceso directo `Almacén personal` del Explorador falla con "no hay una
   aplicación asociada"; el icono de la barra funciona siempre.)
2. Exportar:

   ```powershell
   .\Setup.cmd -ExportSecretsTo "$env:OneDrive\Almacén personal\outdaxius-secretos"
   ```

   Con Windows en inglés la carpeta se llama `Personal Vault` en lugar de `Almacén personal`.

---

## 3. Equipo nuevo

1. **Instalar herramientas** (PowerShell):

   ```powershell
   winget install Git.Git
   winget install Python.Python.3.13
   winget install OpenJS.NodeJS.LTS
   winget install GitHub.cli
   ```

   El proyecto usa Python 3.13 y Node 22. Cierra y abre la terminal después.

2. **Clonar** fuera de OneDrive:

   ```powershell
   gh auth login
   gh repo clone Servinteg/outdaxius C:\dev\outdaxius
   cd C:\dev\outdaxius
   ```

3. **Preparar todo** (desbloquea antes el Almacén personal, como en el paso 2):

   ```powershell
   .\Setup.cmd -SecretsFrom "$env:OneDrive\Almacén personal\outdaxius-secretos"
   ```

   Revisa las herramientas, copia los `.env`, crea el `venv` en la raíz del repo e instala las
   dependencias del backend y del frontend. Se puede volver a ejecutar cuando quieras: solo
   instala lo que falte o haya cambiado. Si un `.env` ya existe en el equipo, lo conserva.

4. **Arrancar**:

   ```powershell
   cd backend;  ..\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   cd frontend; npm run dev        # http://localhost:5173
   ```

   En Claude Code también sirven las configuraciones `backend` y `frontend` de
   `.claude\launch.json`.

### Base de datos para desarrollar

`backend\.env` apunta a la base que uses para desarrollar. Dos opciones:

- **PostgreSQL local** — instálalo y crea la base vacía con `backend/scripts/bootstrap_schema.py`
  (ver [DEMO_SETUP.md](./DEMO_SETUP.md)). Funciona sin internet.
- **Rama `dev` en Neon** (recomendada si cambias de equipo seguido) — en Neon crea una rama
  `dev` a partir de `production` y pon su URL en `backend\.env`. Nada que instalar, y todos tus
  equipos ven los mismos datos. **Nunca** apuntes el desarrollo a la rama `production`: es la
  que muestra el sitio demo.

---

## 4. Hábito diario

- **Al empezar:** `git pull`.
- **Al terminar:** `git add`, `git commit`, `git push` — aunque esté a medias. Si no está listo
  para el sitio en línea, trabaja en una rama (`git switch -c mi-cambio`) y súbela igual; solo
  `main` se despliega.
- Lo único que no viaja son los cambios sin commit: no cambies de equipo dejándolos atrás.
- Si cambias una migración de base de datos, recuerda que en Neon se aplica **a mano** (ver
  `CLAUDE.md`, sección 5).
- `CLAUDE.md` está en el repo: Claude lee las mismas instrucciones del proyecto en cualquier
  equipo. La memoria propia de Claude es local a cada equipo y no se sincroniza.

---

## 5. Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| `Setup.cmd` dice que el venv está roto | Borra la carpeta `venv` y vuelve a ejecutar `Setup.cmd`. |
| "Hay programas usando frontend\node_modules" (o `npm ci` con `EPERM`) | Hay un `npm run dev` / Vite corriendo (también los que lanza Claude desde `.claude\launch.json`). Detenlo con Ctrl+C o con `Stop-Process -Id` y los PID que muestra el mensaje, y repite. |
| No encuentra la carpeta de secretos | El Almacén personal se bloquea solo tras unos minutos: desbloquéalo desde el icono de OneDrive y repite. |
| "No hay una aplicación asociada" al abrir el Almacén personal | El acceso directo del Explorador está roto; desbloquéalo desde el icono de OneDrive en la barra de tareas. |
| Aviso "Could not find platform independent libraries" | La instalación de Python está incompleta: `winget install --force Python.Python.3.13`. |
| El login falla en el sitio | Usa https://outdaxius-chi.vercel.app (con `-chi`); `outdaxius.vercel.app` es el despliegue antiguo. |
| `git push` rechazado | Otro equipo subió cambios antes: `git pull` y vuelve a hacer `push`. |
