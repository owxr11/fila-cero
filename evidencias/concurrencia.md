# Prueba de concurrencia

- **Fecha:** 30/11/2026, 8:03:39 p.m. (hora de México)
- **API:** http://localhost:4050/api/v1
- **Servicio aislado:** X · Prueba de concurrencia
- **Módulos:** Concurrencia 1 y Concurrencia 2 (ambos atienden solo el servicio X)
- **Duración:** 46.3 s
- **Resultado:** ✅ TODO OK

## Qué se probó

1. 30 visitantes distintos sacan turno al mismo tiempo: ningún número se repite y quedan consecutivos.
2. Un mismo visitante (mismo `clientId`) pide 5 turnos al mismo tiempo: solo se crea uno.
3. Dos operadores, cada uno en su módulo, llaman, inician y terminan turnos al mismo tiempo hasta vaciar la fila: ningún ticket se entrega a dos módulos.
4. Queda un solo ticket y los dos operadores lo llaman en el mismo instante: solo uno se lo lleva.

## Resultados

### ✅ 30 turnos emitidos al mismo tiempo

- Creados: 30/30
- Números repetidos: ninguno
- Rango: 1 a 30 (consecutivos)

### ✅ El mismo visitante pide 5 turnos al mismo tiempo

- Creados: 1 (se esperaba 1)
- Rechazados con 409 ACTIVE_TICKET_EXISTS: 4 (se esperaban 4)

### ✅ Dos operadores atienden la fila al mismo tiempo

- Tickets en la fila: 31; llamados: 31
- Concurrencia 1: 16 tickets
- Concurrencia 2: 15 tickets
- Tickets entregados a dos módulos: ninguno
- Tickets que no terminaron en DONE: 0
- Eventos con problemas (cada ticket debe tener 1 CREATED, 1 CALLED, 1 STARTED y 1 FINISHED): 0

### ✅ Los dos operadores se pelean el último ticket

- Ticket en juego: X-032
- Se lo llevó: Concurrencia 1
- El otro módulo recibió 404 NO_WAITING_TICKETS: sí

## Cómo se garantiza

- **Número único:** el número se reparte dentro de una transacción de Firestore sobre `dailyStats/{serviceId}_{dayKey}`. Si dos solicitudes leen el mismo `lastNumber`, Firestore reintenta una de ellas con el valor nuevo.
- **Un ticket por módulo:** `call-next` lee el primer ticket en espera y lo marca como `CALLED` dentro de una transacción. Si otro operador lo tomó primero, la transacción se reintenta y ya no lo ve en espera.
- **Sin duplicados por visitante:** la misma transacción que reparte el número revisa si ese `clientId` ya tiene un turno activo en el servicio.

## Cómo repetirla

```bash
npm run test:concurrency
```

Al terminar, el script borra los tickets de prueba del día y desactiva el servicio y los módulos de prueba, para no alterar el historial ni los indicadores.
