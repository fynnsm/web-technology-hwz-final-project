import path from 'node:path'
import express from 'express'
import type { ErrorResponse } from './types.ts'
import type { NextFunction, Request, Response } from 'express'
import { sessionsRouter } from './routes/sessions.ts'

const app = express()

// Folder with the built frontend (created by pnpm build in the project root).
const distPath = path.join(import.meta.dirname, '../../dist')

// Parses JSON bodies and exposes them as req.body.
// No CORS needed: in development the Vite proxy forwards /api to this server,
// in production this server delivers the frontend itself (same origin).
app.use(express.json())

// Render calls this to check whether a new deploy is ready for traffic.
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' })
})

app.use('/api', sessionsRouter)

// Unknown API route -> JSON instead of HTML, so the frontend can read the response.
app.use('/api', (_req: Request, res: Response<ErrorResponse>) => {
  res.status(404).json({ error: 'Route not found.' })
})

// Serves the built files (JS, CSS, favicon, index.html for "/").
app.use(express.static(distPath))

// Every other path -> index.html. React Router then decides which page to show.
app.get('/{*path}', (_req: Request, res: Response) => {
  res.sendFile(path.join(distPath, 'index.html'))
})

// Error handler (needs 4 parameters, otherwise Express does not recognise it).
// Broken JSON in the body is a client error (400), anything else is a server bug (500).
app.use(
  (
    err: unknown,
    _req: Request,
    res: Response<ErrorResponse>,
    _next: NextFunction,
  ) => {
    const isObject = typeof err === 'object' && err !== null
    const hasType = isObject && 'type' in err
    const isBadJson = hasType && err.type === 'entity.parse.failed'
    if (isBadJson) {
      res
        .status(400)
        .json({ error: 'The request body must be a valid JSON object.' })
      return
    }
    console.error(err)
    res.status(500).json({ error: 'Internal server error.' })
  },
)

const rawPort = process.env.PORT ?? '3000'
const port = Number(rawPort)

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`)
})
