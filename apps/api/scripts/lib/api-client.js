export const API_URL = process.env.API_URL ?? 'http://localhost:4050/api/v1'

export const ACCOUNTS = Object.freeze({
    admin: {
        email: process.env.ADMIN_EMAIL ?? 'admin@filacero.test',
        password: process.env.ADMIN_PASSWORD ?? 'Admin12345'
    },
    operator1: {
        email: process.env.OPERATOR1_EMAIL ?? 'operador@filacero.test',
        password: process.env.OPERATOR1_PASSWORD ?? 'Operador12345'
    },
    operator2: {
        email: process.env.OPERATOR2_EMAIL ?? 'operador2@filacero.test',
        password: process.env.OPERATOR2_PASSWORD ?? 'Operador12345'
    }
})

export async function request(method, path, { token, body } = {}) {
    const headers = { Accept: 'application/json' }

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json'
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    })

    const payload = await response.json().catch(() => null)

    if (response.status === 429) {
        throw new Error('La API respondió 429 (límite de peticiones). Pon RATE_LIMIT_ENABLED=false en apps/api/.env y reinicia la API')
    }

    return { status: response.status, body: payload }
}

export async function ensureApiIsUp() {
    try {
        const { status } = await request('GET', '/health')
        if (status !== 200) {
            throw new Error(`status ${status}`)
        }
    } catch (error) {
        throw new Error(`No se pudo conectar con la API en ${API_URL} (${error.message}). Levántala con npm run dev:api`, { cause: error })
    }
}

export async function login({ email, password }) {
    const { status, body } = await request('POST', '/auth/login', { body: { email, password } })

    if (status !== 200) {
        return null
    }

    return { token: body.data.accessToken, user: body.data.user }
}

export async function loginOperators() {
    const first = await login(ACCOUNTS.operator1)

    if (!first) {
        throw new Error(`No se pudo iniciar sesión con ${ACCOUNTS.operator1.email}. Corre npm run seed:demo`)
    }

    const second = await login(ACCOUNTS.operator2)

    if (!second) {
        throw new Error(`No se pudo iniciar sesión con ${ACCOUNTS.operator2.email}. Corre npm run seed:demo para crear al segundo operador`)
    }

    return [first, second]
}

export function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

export function expectStatus(result, expected, action) {
    if (result.status !== expected) {
        const code = result.body?.error?.code ?? 'SIN_CODIGO'
        const message = result.body?.error?.message ?? ''
        throw new Error(`${action}: se esperaba ${expected} y la API respondió ${result.status} ${code} ${message}`.trim())
    }

    return result.body.data
}
