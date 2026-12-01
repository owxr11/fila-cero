import { env } from '../config/env.js'

// documentación swagger: http://localhost:4050/api-docs
export const openapi = {
    openapi: '3.0.3',
    info: {
        title: 'FilaCero API',
        version: '0.1.0',
        description: 'Administración de filas virtuales y turnos'
    },
    servers: [
        { url: `http://localhost:${env.PORT}${env.API_PREFIX}` }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT'
            }
        },
        schemas: {
            Service: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    orgId: { type: 'string', example: 'demo' },
                    name: { type: 'string', example: 'Caja' },
                    prefix: { type: 'string', example: 'A' },
                    active: { type: 'boolean' },
                    createdAt: { type: 'string', format: 'date-time', nullable: true },
                    updatedAt: { type: 'string', format: 'date-time', nullable: true }
                }
            },
            ServiceInput: {
                type: 'object',
                required: ['name', 'prefix'],
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 60, example: 'Caja' },
                    prefix: { type: 'string', pattern: '^[A-Z]$', example: 'A' },
                    active: { type: 'boolean', default: true }
                }
            },
            ServiceUpdate: {
                type: 'object',
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 60 },
                    prefix: { type: 'string', pattern: '^[A-Z]$' },
                    active: { type: 'boolean' }
                }
            },
            Counter: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    orgId: { type: 'string', example: 'demo' },
                    name: { type: 'string', example: 'Módulo 1' },
                    serviceIds: { type: 'array', items: { type: 'string' } },
                    active: { type: 'boolean' },
                    createdAt: { type: 'string', format: 'date-time', nullable: true },
                    updatedAt: { type: 'string', format: 'date-time', nullable: true }
                }
            },
            CounterInput: {
                type: 'object',
                required: ['name', 'serviceIds'],
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 60, example: 'Módulo 1' },
                    serviceIds: { type: 'array', minItems: 1, items: { type: 'string' } },
                    active: { type: 'boolean', default: true }
                }
            },
            CounterUpdate: {
                type: 'object',
                properties: {
                    name: { type: 'string', minLength: 2, maxLength: 60 },
                    serviceIds: { type: 'array', minItems: 1, items: { type: 'string' } },
                    active: { type: 'boolean' }
                }
            },
            WaitEstimate: {
                type: 'object',
                 description: 'Estimación final (R3): un rango aproximado en lugar de un número exacto',
                properties: {
                    status: { type: 'string', enum: ['OK', 'NO_WAIT', 'NO_OPEN_COUNTERS'], description: 'OK: hay rango. NO_WAIT: nadie delante. NO_OPEN_COUNTERS: ningún módulo abierto atiende el servicio' },
                    estimatedMinutes: { type: 'integer', nullable: true, example: 12, description: 'Centro del cálculo (null si no hay módulos abiertos)' },
                    minMinutes: { type: 'integer', nullable: true, example: 10, description: 'Extremo bajo del rango (de 5 en 5)' },
                    maxMinutes: { type: 'integer', nullable: true, example: 15, description: 'Extremo alto del rango (de 5 en 5)' },
                    rangeText: { type: 'string', example: 'entre 10 y 15 minutos (aproximado)' },
                    isDefault: { type: 'boolean', description: 'true si no hubo atenciones recientes válidas y se usaron 5 min por persona' },
                    ticketsSampled: { type: 'integer', example: 12, description: 'Atenciones recientes válidas usadas (máximo 20, últimas 2 horas)' },
                    discardedOld: { type: 'integer', example: 0, description: 'Atenciones descartadas por tener más de 2 horas' },
                    discardedExtreme: { type: 'integer', example: 1, description: 'Atenciones descartadas por durar menos de 30 segundos o más de 1 hora' },
                    averageDurationMinutes: { type: 'number', example: 6.2 },
                    openCounters: { type: 'integer', example: 2, description: 'Módulos abiertos (activos y no pausados) que atienden el servicio' }
                }
            },
            // TicketStatus
            TicketStatusView: {
                type: 'object',
                properties: {
                    estimate: { $ref: '#/components/schemas/WaitEstimate' },
                    id: { type: 'string' },
                    code: { type: 'string', example: 'A-007' },
                    serviceName: { type: 'string', example: 'Caja' },
                    status: { type: 'string', enum: ['WAITING', 'CALLED', 'IN_SERVICE', 'DONE', 'CANCELLED'] },
                    ahead: { type: 'integer', minimum: 0, example: 3, description: 'Personas delante (tickets WAITING del mismo servicio y día con número menor)' },
                    counterId: { type: 'string', nullable: true, example: 'cnt-1' },
                    counterName: { type: 'string', nullable: true, example: 'Módulo 2' },
                    estimatedMinutes: { type: 'integer', minimum: 0, example: 12, description: 'Tiempo estimado de espera en minutos' },
                    isDefault: { type: 'boolean', example: false, description: 'Indica si el cálculo proviene del valor por defecto (5 min/persona)' },
                    ticketsSampled: { type: 'integer', minimum: 0, example: 10, description: 'Cantidad de tickets terminados usados para el cálculo (hasta 10)' }
                }
            },
            // QueueView: {
            QueueView: {
                type: 'object',
                properties: {
                    estimate: { $ref: '#/components/schemas/WaitEstimate' },
                    serviceId: { type: 'string' },
                    dayKey: { type: 'string', example: '2026-11-19' },
                    current: {
                        type: 'object',
                        nullable: true,
                        properties: {
                            calledAt: { type: 'string', format: 'date-time', nullable: true, description: 'Hora en que se llamó al turno' },
                            recalledAt: { type: 'string', format: 'date-time', nullable: true, description: 'Hora de la última re-llamada' },
                            id: { type: 'string' },
                            code: { type: 'string', example: 'A-006' },
                            counterId: { type: 'string', nullable: true },
                            counterName: { type: 'string', nullable: true, example: 'Módulo 1' }
                        }
                    },
                    waiting: {
                        type: 'array',
                        description: 'Tickets en espera del día, ordenados por número',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                code: { type: 'string', example: 'A-007' },
                                number: { type: 'integer', example: 7 }
                            }
                        }
                    },
                    estimatedMinutes: { type: 'integer', minimum: 0, example: 15, description: 'Tiempo estimado de espera en minutos' },
                    isDefault: { type: 'boolean', example: false, description: 'Indica si el cálculo proviene del valor por defecto' },
                    ticketsSampled: { type: 'integer', minimum: 0, example: 10, description: 'Cantidad de tickets terminados usados para el cálculo' }
                }
            }
        }
    },
    paths: {
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Estado de la API',
                responses: {
                    200: { description: 'La API está funcionando' }
                }
            }
        },
        '/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Registrar una cuenta (rol VISITOR)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['name', 'email', 'password'],
                                properties: {
                                    name: { type: 'string', example: 'Ana López' },
                                    email: { type: 'string', example: 'ana@filacero.test' },
                                    password: { type: 'string', minLength: 8, example: 'Secreta123' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Usuario creado con su accessToken y refreshToken' },
                    400: { description: 'Datos inválidos' },
                    409: { description: 'El correo ya está registrado' }
                }
            }
        },
        '/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Iniciar sesión',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string', example: 'admin@filacero.test' },
                                    password: { type: 'string', example: 'Admin12345' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Sesión iniciada: { user, accessToken, refreshToken }' },
                    401: { description: 'Correo o contraseña incorrectos' }
                }
            }
        },
        '/auth/refresh': {
            post: {
                tags: ['Auth'],
                summary: 'Renovar tokens con el refreshToken',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['refreshToken'],
                                properties: { refreshToken: { type: 'string' } }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Nuevos accessToken y refreshToken' },
                    401: { description: 'Refresh token inválido o revocado' }
                }
            }
        },
        '/auth/logout': {
            post: {
                tags: ['Auth'],
                summary: 'Cerrar sesión (revoca el refreshToken)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['refreshToken'],
                                properties: { refreshToken: { type: 'string' } }
                            }
                        }
                    }
                },
                responses: {
                    204: { description: 'Sesión cerrada' }
                }
            }
        },
        '/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'Datos del usuario autenticado',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Usuario actual (sin passwordHash)' },
                    401: { description: 'Token ausente o inválido' }
                }
            }
        },
        '/users': {
            get: {
                tags: ['Usuarios'],
                summary: 'Listar usuarios (ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'role', in: 'query', required: false, schema: { type: 'string', enum: ['VISITOR', 'OPERATOR', 'ADMIN'] } }
                ],
                responses: {
                    200: { description: 'Lista de usuarios ordenada por nombre (sin passwordHash)' },
                    400: { description: 'Rol inválido' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso users:read' }
                }
            },
            post: {
                tags: ['Usuarios'],
                summary: 'Crear operador o administrador (ADMIN)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['name', 'email', 'password', 'role'],
                                properties: {
                                    name: { type: 'string', minLength: 2, maxLength: 120, example: 'Operador Dos' },
                                    email: { type: 'string', example: 'operador2@filacero.test' },
                                    password: { type: 'string', minLength: 8, maxLength: 100, example: 'Operador12345' },
                                    role: { type: 'string', enum: ['OPERATOR', 'ADMIN'] }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Usuario creado' },
                    400: { description: 'Datos inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso users:create' },
                    409: { description: 'El correo ya está registrado' }
                }
            }
        },
        '/users/{id}': {
            patch: {
                tags: ['Usuarios'],
                summary: 'Cambiar nombre, rol o estado de un usuario (ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    name: { type: 'string', minLength: 2, maxLength: 120 },
                                    role: { type: 'string', enum: ['VISITOR', 'OPERATOR', 'ADMIN'] },
                                    active: { type: 'boolean' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Usuario actualizado' },
                    400: { description: 'Datos inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso users:update' },
                    404: { description: 'Usuario no encontrado' },
                    409: { description: 'El administrador intentó quitarse su rol o desactivarse' }
                }
            }
        },
        '/services': {
            get: {
                tags: ['Servicios'],
                summary: 'Listar servicios',
                parameters: [
                    { name: 'active', in: 'query', required: false, schema: { type: 'string', enum: ['true', 'false'] } }
                ],
                responses: {
                    200: { description: 'Lista de servicios ordenada por prefijo' }
                }
            },
            post: {
                tags: ['Servicios'],
                summary: 'Crear servicio',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/ServiceInput' } } }
                },
                responses: {
                    201: { description: 'Servicio creado' },
                    400: { description: 'Datos inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso services:create' },
                    409: { description: 'El prefijo ya está en uso' }
                }
            }
        },
        '/services/{id}': {
            get: {
                tags: ['Servicios'],
                summary: 'Obtener un servicio',
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: { description: 'Servicio encontrado' },
                    404: { description: 'Servicio no encontrado' }
                }
            },
            patch: {
                tags: ['Servicios'],
                summary: 'Actualizar servicio',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/ServiceUpdate' } } }
                },
                responses: {
                    200: { description: 'Servicio actualizado' },
                    400: { description: 'Datos inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso services:update' },
                    404: { description: 'Servicio no encontrado' },
                    409: { description: 'El prefijo ya está en uso' }
                }
            }
        },
        '/counters': {
            get: {
                tags: ['Módulos'],
                summary: 'Listar módulos de atención',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'active', in: 'query', required: false, schema: { type: 'string', enum: ['true', 'false'] } }
                ],
                responses: {
                    200: { description: 'Lista de módulos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso counters:read' }
                }
            },
            post: {
                tags: ['Módulos'],
                summary: 'Crear módulo',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/CounterInput' } } }
                },
                responses: {
                    201: { description: 'Módulo creado' },
                    400: { description: 'Datos inválidos o servicios inexistentes' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso counters:create' }
                }
            }
        },
        '/counters/{id}': {
            patch: {
                tags: ['Módulos'],
                summary: 'Actualizar módulo',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: true,
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/CounterUpdate' } } }
                },
                responses: {
                    200: { description: 'Módulo actualizado' },
                    400: { description: 'Datos inválidos o servicios inexistentes' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso counters:update' },
                    404: { description: 'Módulo no encontrado' }
                }
            }
        },
        '/tickets': {
            post: {
                tags: ['Tickets'],
                summary: 'Emitir un turno (público). Un clientId no puede tener dos turnos activos en el mismo servicio y día',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['serviceId', 'clientId'],
                                properties: {
                                    serviceId: { type: 'string' },
                                    clientId: {
                                        type: 'string',
                                        minLength: 8,
                                        maxLength: 100,
                                        example: 'b3c1f6e2-8a41-4d0e-9c55-1f2a7e0d4b11',
                                        description: 'Identificador generado por el navegador (localStorage)'
                                    }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: {
                        description: 'Ticket creado',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        success: { type: 'boolean', example: true },
                                        data: {
                                            type: 'object',
                                            properties: {
                                                id: { type: 'string' },
                                                orgId: { type: 'string', example: 'demo' },
                                                serviceId: { type: 'string' },
                                                serviceName: { type: 'string', example: 'Caja' },
                                                number: { type: 'integer', example: 7 },
                                                code: { type: 'string', example: 'A-007' },
                                                dayKey: { type: 'string', example: '2026-11-26' },
                                                status: { type: 'string', example: 'WAITING' },
                                                counterId: { type: 'string', nullable: true },
                                                calledAt: { type: 'string', nullable: true },
                                                startedAt: { type: 'string', nullable: true },
                                                finishedAt: { type: 'string', nullable: true }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    400: { description: 'Datos inválidos (VALIDATION_ERROR)' },
                    404: { description: 'Servicio no encontrado (SERVICE_NOT_FOUND)' },
                    409: {
                        description: 'SERVICE_INACTIVE, o ACTIVE_TICKET_EXISTS (con error.details = { ticketId, code })'
                    }
                }
            }
        },
        // queue
        '/tickets/{id}/cancel': {
            post: {
                tags: ['Tickets'],
                summary: 'El visitante cancela su propio turno (solo si está en espera)',
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['clientId'],
                                properties: {
                                    clientId: { type: 'string', minLength: 8, maxLength: 100, example: 'cliente-12345' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Turno cancelado' },
                    400: { description: 'Datos inválidos' },
                    403: { description: 'El turno no se sacó con ese clientId (TICKET_NOT_OWNED)' },
                    404: { description: 'Ticket no encontrado' },
                    409: { description: 'El turno ya no está en espera (TICKET_NOT_CANCELLABLE)' }
                }
            }
        },
        '/queue/tickets/{id}': {
            get: {
                tags: ['Cola'],
                summary: 'Consultar un turno: código, servicio, estado, personas delante y tiempo estimado de espera (público)',
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: {
                        description: 'Estado del turno',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        success: { type: 'boolean', example: true },
                                        data: { $ref: '#/components/schemas/TicketStatusView' }
                                    }
                                }
                            }
                        }
                    },
                    400: { description: 'Id inválido' },
                    404: { description: 'Ticket no encontrado' }
                }
            }
        },

        '/queue': {
            get: {
                tags: ['Cola'],
                summary: 'Turno actual, lista de espera del día y tiempo estimado de espera de un servicio (público)',
                parameters: [
                    { name: 'serviceId', in: 'query', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: {
                        description: 'Cola del servicio',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        success: { type: 'boolean', example: true },
                                        data: { $ref: '#/components/schemas/QueueView' }
                                    }
                                }
                            }
                        }
                    },
                    400: { description: 'serviceId faltante o inválido' },
                    404: { description: 'Servicio no encontrado' }
                }
            }
        },

        '/attention/call-next': {
            post: {
                tags: ['Atención'],
                summary: 'Llamar al siguiente ticket en espera de los servicios del módulo (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['counterId'],
                                properties: { counterId: { type: 'string' } }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Ticket llamado (status CALLED, counterId y calledAt)' },
                    400: { description: 'counterId faltante o inválido' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Módulo no encontrado o sin tickets en espera (NO_WAITING_TICKETS)' },
                    409: { description: 'El módulo ya tiene un ticket activo (COUNTER_BUSY) o está desactivado (COUNTER_INACTIVE) o esta pausado (COUNTER_PAUSED)' }
                }
            }
        },
        '/attention/{ticketId}/start': {
            post: {
                tags: ['Atención'],
                summary: 'Pasar un ticket de CALLED a IN_SERVICE (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'ticketId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { type: 'object', properties: { counterId: { type: 'string' } } }
                        }
                    }
                },
                responses: {
                    200: { description: 'Ticket en atención (startedAt)' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Ticket o módulo no encontrado' },
                    409: { description: 'Cambio de estado no permitido (INVALID_TRANSITION)' }
                }
            }
        },
        '/attention/{ticketId}/finish': {
            post: {
                tags: ['Atención'],
                summary: 'Pasar un ticket de IN_SERVICE a DONE (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'ticketId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { type: 'object', properties: { counterId: { type: 'string' } } }
                        }
                    }
                },
                responses: {
                    200: { description: 'Ticket terminado (finishedAt)' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Ticket o módulo no encontrado' },
                    409: { description: 'Cambio de estado no permitido (INVALID_TRANSITION)' }
                }
            }
        },
        '/attention/{ticketId}/cancel': {
            post: {
                tags: ['Atención'],
                summary: 'Cancelar un ticket en WAITING o CALLED, por ejemplo si la persona no se presentó (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'ticketId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    counterId: { type: 'string' },
                                    reason: { type: 'string', enum: ['NO_SHOW'], description: 'NO_SHOW: la persona no se presentó (solo con el ticket en CALLED)' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Ticket cancelado (cancelledAt)' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Ticket o módulo no encontrado' },
                    409: { description: 'Cambio de estado no permitido (INVALID_TRANSITION)' }
                }
            }
        },
        '/attention/counter/{counterId}': {
            get: {
                tags: ['Atención'],
                summary: 'Ticket que está atendiendo el módulo (llamado o en atención); data es null si está libre (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'counterId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: { description: 'Ticket activo del módulo o null' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:read' },
                    404: { description: 'Módulo no encontrado' }
                }
            },
            patch: {
                tags: ['Atención'],
                summary: 'Abrir o pausar un módulo. Un módulo en pausa no puede llamar tickets (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'counterId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['open'],
                                properties: { open: { type: 'boolean' } }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Módulo con su nuevo estado (open)' },
                    400: { description: 'open faltante o no booleano' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Módulo no encontrado' },
                    409: { description: 'El módulo tiene un ticket activo y no se puede pausar (COUNTER_BUSY)' }
                }
            }
        },
        '/attention/{ticketId}/recall': {
            post: {
                tags: ['Atención'],
                summary: 'Repetir el llamado de un ticket en CALLED; registra el evento RECALLED (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'ticketId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                requestBody: {
                    required: false,
                    content: {
                        'application/json': {
                            schema: { type: 'object', properties: { counterId: { type: 'string' } } }
                        }
                    }
                },
                responses: {
                    200: { description: 'Ticket con recalledAt y recallCount' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:update' },
                    404: { description: 'Ticket o módulo no encontrado' },
                    409: { description: 'El ticket no está en CALLED (TICKET_NOT_CALLED)' }
                }
            }
        },
        '/attention/{ticketId}/events': {
            get: {
                tags: ['Atención'],
                summary: 'Bitácora del ticket: línea de tiempo de sus eventos (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'ticketId', in: 'path', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: { description: '{ ticketId, code, status, events: [{ type, from, to, reason, counterName, operatorName, at }] }' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:read' },
                    404: { description: 'Ticket no encontrado' }
                }
            }
        },
        '/attention/mine': {
            get: {
                tags: ['Atención'],
                summary: 'Tickets que el operador autenticado terminó hoy, con su tiempo promedio de atención (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: '{ dayKey, attended, averageAttentionMinutes, tickets }' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso tickets:read' }
                }
            }
        },
        '/organizations/{id}': {
            get: {
                tags: ['Establecimiento'],
                summary: 'Datos públicos del establecimiento (nombre, dirección, horario y mensaje)',
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'demo' } }
                ],
                responses: {
                    200: { description: 'Establecimiento' },
                    404: { description: 'Establecimiento no encontrado' }
                }
            },
            patch: {
                tags: ['Establecimiento'],
                summary: 'Editar los datos del establecimiento (solo ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'demo' } }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    name: { type: 'string', minLength: 2, maxLength: 80, example: 'FilaCero Demo' },
                                    address: { type: 'string', maxLength: 160, example: 'Av. Siempre Viva 123, CDMX' },
                                    schedule: { type: 'string', maxLength: 120, example: 'Lunes a viernes de 9:00 a 17:00' },
                                    message: { type: 'string', maxLength: 280, example: 'Toma tu turno y espera a que te llamen.' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Establecimiento actualizado' },
                    400: { description: 'Datos inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso organizations:update' },
                    404: { description: 'Establecimiento no encontrado' }
                }
            }
        },
        '/history': {
            get: {
                tags: ['Historial'],
                summary: 'Tickets del día con tiempos de espera y de atención (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'date', in: 'query', required: false, schema: { type: 'string', example: '2026-11-25' }, description: 'AAAA-MM-DD; por defecto hoy (hora de México)' },
                    { name: 'serviceId', in: 'query', required: false, schema: { type: 'string' } },
                    { name: 'counterId', in: 'query', required: false, schema: { type: 'string' } },
                    { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['WAITING', 'CALLED', 'IN_SERVICE', 'DONE', 'CANCELLED'] } }
                ],
                responses: {
                    200: { description: 'Lista de tickets con waitMinutes y attentionMinutes' },
                    400: { description: 'Filtros inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso history:read' }
                }
            }
        },
        '/history/summary': {
            get: {
                tags: ['Historial'],
                summary: 'Resumen por módulo: atendidos, cancelados y tiempo promedio de atención (OPERATOR y ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'date', in: 'query', required: false, schema: { type: 'string', example: '2026-11-25' } },
                    { name: 'serviceId', in: 'query', required: false, schema: { type: 'string' } },
                    { name: 'counterId', in: 'query', required: false, schema: { type: 'string' } },
                    { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['WAITING', 'CALLED', 'IN_SERVICE', 'DONE', 'CANCELLED'] } }
                ],
                responses: {
                    200: { description: 'Resumen por módulo y totales' },
                    400: { description: 'Filtros inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso history:read' }
                }
            }
        },
        '/stats/today': {
            get: {
                tags: ['Indicadores'],
                summary: 'Indicadores de atención del día: totales, espera y atención promedio, por módulo, por operador y por hora (solo ADMIN)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'serviceId', in: 'query', required: false, schema: { type: 'string' }, description: 'Filtrar indicadores por servicio' }
                ],
                responses: {
                    200: { description: 'Indicadores de atención del día' },
                    400: { description: 'Filtros inválidos' },
                    401: { description: 'Autenticación requerida' },
                    403: { description: 'Sin permiso stats:read' },
                    404: { description: 'Servicio no encontrado' }
                }
            }
        },
    }
}
