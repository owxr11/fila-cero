# FilaCero->Administración de filas virtuales y turnos

## Problema
En los centros de atención, los usuarios enfrentan incertidumbre y pérdida de tiempo al no conocer el estado de su turno o el tiempo de espera. Esto genera aglomeraciones y una mala experiencia de usuario.

## Objetivo
Implementar una solución para reducir la incertidumbre mediante la emisión y seguimiento de turnos digitales. 

## Alcance del MVP
El sistema permitirá a los usuarios obtener un ticket y observar el avance de la fila virtual. Los operadores podrán atender solicitudes desde distintos módulos, evitando números duplicados, y el sistema calculará tiempos de espera aproximados basados en atenciones anteriores

## Roles
*   **Visitante:** Usuario que solicita un turno y consulta el tablero
*   **Operador:** Personal que llama, inicia y finaliza los turnos desde un módulo
*   **Administrador:** Encargado de configurar el establecimiento, los servicios y los módulos de atención

## Equipo y Roles
*   Alfredo-> Autentticacion y roles
*   Guillermo -> Catalogo de servicios
*   Omar-> Emision de tickets
*   Nicolas -> Consulta de turnos
*   Luis R-> Documentacion y entrega de R1


## Tecnologías
*   **Frontend:** Nuxt.js (Vue)
*   **Backend:** Node.js con Express (API REST)
*   **Base de Datos:** Firebase Cloud Firestore

## Cuentas de Prueba (Inventadas)
*   **Admin:** admin@filacero.test / password123
*   **Operador Módulo 1:** op1@filacero.test / password123

## Enlaces de Diseño
*   Las capturas de las 4 pantallas se encuentran en la carpeta `/evidencias`

## Pruebas

Todos los comandos se corren desde la raíz del repositorio.

### Pruebas automáticas

```bash
npm test
```

Corre con Vitest las pruebas de la API (más de 200). Simulan Firestore, así que no necesitan internet ni tocan la base real. Cubren validaciones, permisos por rol, estados de error, cambios de estado de los tickets, el estimador, el historial, los indicadores y la cancelación del turno por el visitante. GitHub Actions las corre en cada Pull Request junto con el lint y el typecheck.

### Preparar la base para la demostración

```bash
npm run seed:demo
```

Deja lista la base de Firestore: crea o completa el catálogo (Caja, Trámites, Información y 2 módulos), las cuentas de prueba (`admin@filacero.test`, `operador@filacero.test` y `operador2@filacero.test`) y tickets terminados de los últimos 5 días para que el estimador y los indicadores tengan datos. Se puede correr varias veces sin duplicar nada.

| Opción | Qué hace |
|---|---|
| `npm run seed:demo -- --reset-today` | Además borra los tickets, eventos y contadores de hoy para empezar la fila desde el número 1 |
| `npm run seed:demo -- --solo-reset` | Solo borra los tickets de hoy |
| `npm run seed:demo -- --dias=10` | Genera historial de 10 días en lugar de 5 |

### Prueba de concurrencia

Necesita la API corriendo (`npm run dev:api`) con `RATE_LIMIT_ENABLED=false` y haber corrido `npm run seed:demo`.

```bash
npm run test:concurrency
```

Usa un servicio y dos módulos aislados (`X · Prueba de concurrencia`, `Concurrencia 1` y `Concurrencia 2`) para no mezclarse con la fila real, y comprueba:

1. 30 visitantes sacan turno al mismo tiempo: los números no se repiten y son consecutivos.
2. Un mismo visitante pide 5 turnos a la vez: solo se crea uno.
3. Dos operadores atienden la fila al mismo tiempo: ningún ticket se entrega a dos módulos y cada uno tiene exactamente un evento CREATED, CALLED, STARTED y FINISHED.
4. Los dos operadores llaman al mismo tiempo el último ticket: solo uno se lo lleva.

El resultado se guarda en [`evidencias/concurrencia.md`](evidencias/concurrencia.md). Al terminar borra sus tickets y desactiva el servicio y los módulos de prueba; con `-- --keep` los conserva.

### Demostración multiusuario

```bash
npm run seed:demo -- --reset-today
npm run demo:multiusuario
```

Simula a 3 visitantes que sacan turno en Trámites y a 2 operadores (Módulo 1 y Módulo 2) que los llaman, inician y terminan al mismo tiempo. Mientras corre se puede ver en vivo en `/board` y en la página de cada ticket. Al final verifica que los números son consecutivos y no se repiten, que cada ticket terminó como `DONE` y que sus eventos quedaron registrados.

- `-- --servicio=A` usa otro servicio (por defecto `B`).
- `DEMO_DELAY_MS=3000` hace más lenta cada acción para que se vea mejor en la presentación (por defecto 1500 ms).

Si la fila del día no está vacía, el script se detiene y pide correr `npm run seed:demo -- --reset-today`.
