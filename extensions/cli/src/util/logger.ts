// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { inspect } from "util";

import chalk from "chalk";
import winston from "winston";

import { env } from "../env.js";

import { formatError } from "./formatError.js";

const { combine, timestamp, printf, errors } = winston.format;

// Generate a unique session ID for this process
const SESSION_ID = crypto.randomBytes(4).toString("hex");

/** 外部入力の値について、従来の truthiness 判定をそのまま保つ */
function hasTruthyValue(value: unknown): boolean {
  return Boolean(value);
}

function formatMessage(message: unknown): string {
  if (typeof message === "string") {
    return message;
  }
  if (message instanceof Error) {
    return message.message;
  }
  return inspect(message);
}

// Get log directory
function getLogDir(): string {
  const logDir = path.join(env.continueHome, "logs");

  // Create directory if it doesn't exist
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  return logDir;
}

// Get current log file path
function getLogFilePath(): string {
  const logDir = getLogDir();
  return path.join(logDir, "cn.log");
}

// Simple replacer for JSON.stringify to handle common issues
function createReplacer() {
  const seen = new Set<object>();

  return (key: string, value: unknown): unknown => {
    // Handle circular references
    if (typeof value === "object" && value !== null) {
      if (seen.has(value)) {
        return "[Circular]";
      }
      seen.add(value);
    }

    // Handle Error objects explicitly - extract useful properties
    if (value instanceof Error) {
      const errorObj: Record<string, unknown> = {
        name: value.name,
        message: value.message,
        stack: value.stack,
      };
      if (hasTruthyValue(value.cause)) {
        errorObj.cause = value.cause;
      }
      return errorObj;
    }

    // Handle functions
    if (typeof value === "function") {
      return "[Function]";
    }

    // Handle undefined (which JSON.stringify skips by default)
    if (value === undefined) {
      return "[undefined]";
    }

    return value;
  };
}

// Custom format for log output
const logFormat = printf(
  ({ level, message, timestamp: logTimestamp, stack, ...metadata }) => {
    let msg = `${formatMessage(logTimestamp)} [${SESSION_ID}] [${level}]: ${formatMessage(message)}`;

    // Add metadata if present
    if (Object.keys(metadata).length > 0) {
      try {
        msg += ` ${JSON.stringify(metadata, createReplacer())}`;
      } catch (err) {
        // Fallback if stringify still fails somehow
        msg += ` [Failed to stringify metadata: ${formatError(err)}]`;
      }
    }

    // Add stack trace for errors
    if (hasTruthyValue(stack)) {
      msg += `\n${formatMessage(stack)}`;
    }

    return msg;
  },
);

// Track headless mode
let isHeadlessMode = false;
let isTTYlessEnvironment = false;

// Create the winstonLogger instance
const winstonLogger = winston.createLogger({
  level: "info", // Default level
  format: combine(
    errors({ stack: true }),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
    logFormat,
  ),
  transports: [
    // File transport for all logs
    new winston.transports.File({
      filename: getLogFilePath(),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
    }),
  ],
});

// Function to set log level
export function setLogLevel(level: string) {
  winstonLogger.level = level;
}

// Function to configure headless mode
export function configureHeadlessMode(headless: boolean) {
  isHeadlessMode = headless;

  // Detect TTY-less environment
  isTTYlessEnvironment =
    !process.stdin.isTTY && !process.stdout.isTTY && !process.stderr.isTTY;

  // In TTY-less environments with headless mode, ensure output is line-buffered
  if (headless && isTTYlessEnvironment) {
    // Set encoding for consistent output
    const stdoutSetEncoding: unknown = Reflect.get(
      process.stdout,
      "setDefaultEncoding",
    );
    if (typeof stdoutSetEncoding === "function") {
      process.stdout.setDefaultEncoding("utf8");
    }
    const stderrSetEncoding: unknown = Reflect.get(
      process.stderr,
      "setDefaultEncoding",
    );
    if (typeof stderrSetEncoding === "function") {
      process.stderr.setDefaultEncoding("utf8");
    }
  }
}

/** meta の spread 用ガード。配列 meta の添字展開も従来どおり保つ。 */
function isSpreadableMeta(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Export winstonLogger methods
export const logger = {
  debug: (message: string, meta?: unknown) =>
    winstonLogger.debug(message, meta),
  info: (message: string, meta?: unknown) => winstonLogger.info(message, meta),
  warn: (message: string, meta?: unknown) => {
    winstonLogger.warn(message, meta);
  },
  error: (message: string, error?: unknown, meta?: unknown) => {
    const metaRecord = isSpreadableMeta(meta) ? meta : {};
    if (error instanceof Error) {
      winstonLogger.error(message, {
        ...metaRecord,
        error: error.message,
        stack: error.stack,
      });
    } else if (hasTruthyValue(error)) {
      winstonLogger.error(message, { ...metaRecord, error });
    } else {
      winstonLogger.error(message, meta);
    }

    // In headless mode, also output to stderr
    if (isHeadlessMode) {
      if (error instanceof Error) {
        console.error(chalk.red(`${message}: ${error.message}`));
      } else if (hasTruthyValue(error)) {
        console.error(chalk.red(`${message}: ${String(error)}`));
      } else {
        console.error(chalk.red(message));
      }
    }
  },
  setLevel: setLogLevel,
  configureHeadlessMode,
  getLogPath: getLogFilePath,
  getSessionId: () => SESSION_ID,
};
