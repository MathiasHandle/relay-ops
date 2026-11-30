type LoggerOptions = {
  level: string
  redactPaths?: string[]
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
