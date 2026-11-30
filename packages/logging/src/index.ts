type LoggerOptions = {
  level: string
  redactPaths?: string[]
}

export function isHealthRequest(request: {
  method: string
  routeOptions: { url: string | undefined }
}) {
  return (
    (request.method === "GET" || request.method === "HEAD") &&
    request.routeOptions.url === "/health"
  )
}

export function createLoggerOptions(options: LoggerOptions) {
  const { level, redactPaths = [] } = options

  return {
    level,
    formatters: {
      level(label: string) {
        return { level: label }
      },
    },
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "headers.authorization",
        "headers.cookie",
        ...redactPaths,
      ],
      censor: "[REDACTED]",
    },
  }
}
