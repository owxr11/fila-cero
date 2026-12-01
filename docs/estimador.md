# Documentación Técnica: Estimador de Tiempos de Espera (FilaCero)

**Autor:** Integrante 5 · Luis Rey  
**Rama:** `feature/estimador-final`  
**Entrega:** Revisión 3 (R3), versión final  
**Módulo:** `apps/api/src/modules/queue/queue.estimator.js` (función `estimateWaitRange`)  

---

## 1. La regla en palabras simples

Para saber cuánto va a esperar una persona, FilaCero hace esto:

1. Mira cuánto tardaron las **últimas atenciones** del mismo servicio (solo las de las últimas 2 horas, hasta 20).
2. **Ignora las atenciones raras**: las de menos de 30 segundos y las de más de 1 hora.
3. Saca el **promedio** y lo multiplica por las **personas que están delante**.
4. Lo divide entre los **módulos abiertos** que atienden ese servicio (un módulo en pausa no cuenta).
5. Como cada persona tarda distinto, no da un número exacto sino un **rango**: _"entre 10 y 15 minutos (aproximado)"_.

## 2. Fórmula

$$\text{Centro (min)} = \frac{\text{Promedio de duración de atenciones recientes válidas} \times \text{Personas delante}}{\text{Módulos abiertos}}$$

$$\text{Rango} = \left[\ \text{Centro} \times (1 - e)\ ,\ \text{Centro} \times (1 + e)\ \right] \quad \text{redondeado de 5 en 5 minutos}$$

donde `e` (el margen) depende de cuántas atenciones se usaron:

| Atenciones válidas usadas | Margen `e` | Por qué |
|---|---|---|
| 5 o más | ±25 % | Hay buena muestra del ritmo actual |
| De 1 a 4 | ±40 % | Muestra pequeña, el rango se abre |
| 0 (sin historial) | ±50 % | Solo se conoce el valor por defecto |

Si el extremo alto del rango queda en 5 minutos o menos, se muestra como _"menos de 5 minutos (aproximado)"_.

## 3. Las reglas de R3

Todas están en la constante `ESTIMATOR_RULES` de `queue.estimator.js`, así que se pueden ajustar en un solo lugar.

| Regla | Valor | Variable |
|---|---|---|
| Solo atenciones recientes: terminadas en las últimas | 120 minutos (2 horas) | `recentWindowMinutes` |
| …y como máximo las más recientes | 20 atenciones | `maxRecentTickets` |
| Descartar atenciones más cortas que | 0.5 minutos (30 s) | `minValidMinutes` |
| Descartar atenciones más largas que | 60 minutos | `maxValidMinutes` |
| Minutos por persona sin historial | 5 | `defaultMinutesPerPerson` |
| Atenciones para usar el margen angosto | 5 | `minSamplesForNarrowRange` |
| Redondeo de los extremos del rango | 5 minutos | `roundStepMinutes` |

### 3.1 Solo atenciones recientes
Se consultan los tickets `DONE` del servicio ordenados por `finishedAt` (más reciente primero), hasta 20. Después, en el estimador, se descartan los que terminaron hace más de 2 horas. Así el cálculo refleja el ritmo de ahora y no el de la mañana.
La duración de una atención es `finishedAt − startedAt`. No se usa la hora de creación del ticket, porque eso incluiría el tiempo que la persona estuvo en la fila.

### 3.2 Valores extremos
Una atención de 1 segundo suele ser un clic por error y una de 2 horas suele ser un operador que olvidó pulsar _Finalizar_. Si se promediaran, el estimado se movería mucho para todos. Por eso se descartan y se cuentan en `discardedExtreme`.

### 3.3 Solo módulos abiertos
Un módulo cuenta si está **activo** (`active`) y **no está en pausa** (`open !== false`). Un módulo en pausa no puede llamar tickets (`COUNTER_PAUSED`), así que no aporta capacidad. Si ningún módulo abierto atiende el servicio, no se inventa una espera: el estado es `NO_OPEN_COUNTERS` y la pantalla dice _"Sin módulos abiertos por ahora"_.

### 3.4 Rango en lugar de un número exacto
Dar "12 minutos" promete una precisión que no existe. Un rango como _"entre 10 y 15 minutos (aproximado)"_ es más honesto y evita la frustración si tarda un poco más.

## 4. Ejemplo resuelto

3 personas delante, 1 módulo abierto, 6 atenciones recientes de 6 minutos cada una (más una de 1 segundo y una de 2 horas, que se descartan):

- Promedio = 6 min → Centro = 6 × 3 / 1 = **18 min**
- Con 6 atenciones, margen ±25 % → 13.5 a 22.5 min
- Redondeo de 5 en 5 → **entre 15 y 25 minutos (aproximado)**

Si hubiera 2 módulos abiertos: Centro = 6 × 3 / 2 = 9 min → rango 6.75 a 11.25 → **entre 5 y 10 minutos (aproximado)**.

## 5. Caso por defecto (sin historial)

Al inicio de la jornada, o si todas las atenciones recientes fueron descartadas, se usan **5 minutos por persona** y el rango es el más amplio (±50 %).
La API lo avisa con `isDefault: true` y `ticketsSampled: 0`, y la pantalla dice _"Todavía no hay atenciones recientes: usamos 5 min por persona"_.

## 6. Supuestos del modelo

1. **Turnos en orden:** los tickets se llaman por número y la carga se reparte entre los módulos abiertos.
2. **El ritmo reciente se mantiene:** lo que tardaron las últimas atenciones es una buena guía de lo que tardarán las siguientes.
3. **Módulos parecidos:** todos los módulos abiertos atienden a un ritmo similar.
4. **Sin prioridades:** nadie entra por delante de quien espera (turnos preferenciales o transferidos).
5. **Los módulos abiertos siguen abiertos:** si uno entra en pausa o cierra, la estimación cambia en la siguiente actualización (cada 5 segundos).
6. **Sin personas delante, sin espera:** si `ahead = 0` el resultado es `NO_WAIT` (0 minutos).
7. **Función pura:** `estimateWaitRange` no consulta base de datos ni red; recibe la hora actual (`now`) como parámetro, lo que permite probarla de forma determinista.

## 7. ¿Por qué es solo una aproximación?

1. **Cada trámite es distinto:** dos personas del mismo servicio pueden tardar mucho distinto.
2. **Ausentes:** quien no se presenta es cancelado y la fila avanza más rápido de lo previsto.
3. **Pausas y cambios de turno:** un módulo puede pausarse o abrirse mientras alguien espera.
4. **Pocas atenciones:** con poca muestra el promedio es menos confiable (por eso el rango se abre).

La interfaz siempre muestra el resultado con la palabra **«(aproximado)»**.

## 8. API

### `GET /api/v1/queue/tickets/:id` y `GET /api/v1/queue?serviceId=...`
Ambas respuestas incluyen el objeto `estimate`:

```json
{
  "estimate": {
    "status": "OK",
    "estimatedMinutes": 12,
    "minMinutes": 10,
    "maxMinutes": 15,
    "rangeText": "entre 10 y 15 minutos (aproximado)",
    "isDefault": false,
    "ticketsSampled": 12,
    "discardedOld": 0,
    "discardedExtreme": 1,
    "averageDurationMinutes": 6.2,
    "openCounters": 2
  }
}
```

| `status` | Significado | `minMinutes` / `maxMinutes` |
|---|---|---|
| `OK` | Hay rango calculado | números |
| `NO_WAIT` | No hay nadie delante | 0 y 0 |
| `NO_OPEN_COUNTERS` | Ningún módulo abierto atiende el servicio | `null` |

`GET /queue` también agrega `calledAt` y `recalledAt` al turno actual (`current`), para que el tablero destaque el último llamado.

Los campos anteriores (`estimatedMinutes`, `isDefault`, `ticketsSampled`) se conservan por compatibilidad y siguen calculándose con la versión de R2 (`estimateWaitTime`); **las pantallas ya usan `estimate`**.

## 9. Pantallas

- **Ticket (`pages/ticket/[id].vue`):** muestra el rango, el botón **«¿Cómo se calcula?»** con la regla y los supuestos en lenguaje simple (con los datos del momento), y un aviso amarillo cuando faltan 2 personas (también con 1, por si entre dos actualizaciones se saltó el 2). En celulares que lo permiten, vibra una vez al aparecer el aviso.
- **Tablero (`pages/board.vue`):** botón **«Pantalla completa (modo TV)»**. En ese modo: letras grandes, el **último turno llamado** destacado, y cuando llaman a alguien el recuadro **parpadea 10 segundos y suena un aviso**. El sonido solo se activa después del clic en el botón (los navegadores bloquean el audio sin una acción del usuario) y se puede silenciar. También evita que la pantalla se apague (`wakeLock`) cuando el navegador lo permite.

## 10. Pruebas

| Archivo | Qué comprueba |
|---|---|
| `tests/estimator-final.test.js` | Rango (valores, orden, ancho según muestra, "menos de 5"), valores extremos (1 s, 2 h, límites exactos), solo recientes (2 h y máximo 20), módulos abiertos y en pausa, sin historial y entradas raras |
| `tests/queue-estimate.test.js` | Que `GET /queue/tickets/:id` y `GET /queue` devuelvan `estimate`, pidan 20 atenciones, y no inventen espera sin módulos abiertos |
| `tests/estimator.test.js` | Versión de R2 (`estimateWaitTime`), sin cambios |

## 11. Historial de versiones

| Versión | Regla |
|---|---|
| R2 | Promedio de los últimos 10 tickets terminados × personas delante ÷ módulos activos. Número exacto (`≈ 12 min`). |
| R3 (final) | Atenciones de las últimas 2 horas (máx. 20), sin valores extremos, solo módulos abiertos, y rango en lugar de número exacto. Explicación para el visitante. |