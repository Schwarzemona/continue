// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import winston from "winston";

class LoggerClass {
  private static instance: LoggerClass;
  private readonly winston: winston.Logger;

  private constructor() {
    this.winston = winston.createLogger({
      level: "info",
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp(),
        winston.format.printf(({ level, message, _timestamp, ...meta }) => {
          const metaStr = Object.keys(meta).length
            ? ` ${JSON.stringify(meta)}`
            : "";
          // winston の TransformableInfo.message は unknown。本文は String() の
          // 表現で文字列化する。
          return `[@continuedev] ${level}: ${String(message)}${metaStr}`;
        }),
      ),
      transports: [
        // Write all logs with importance level of `info` or higher to `info.log`
        ...(process.env.NODE_ENV === "test"
          ? [
              new winston.transports.File({
                filename: "e2e.log",
                level: "info",
              }),
            ]
          : []),
        // Use stderr to avoid corrupting IPC stdout stream in the binary
        new winston.transports.Console({
          stderrLevels: ["error", "warn", "info", "debug"],
        }),
      ],
    });
  }

  public static getInstance(): LoggerClass {
    if (!LoggerClass.instance) {
      LoggerClass.instance = new LoggerClass();
    }
    return LoggerClass.instance;
  }

  public log(message: string, meta?: Record<string, unknown>): void {
    this.winston.info(message, meta);
  }

  public debug(message: string, meta?: Record<string, unknown>): void {
    this.winston.debug(message, meta);
  }

  public info(message: string, meta?: Record<string, unknown>): void {
    this.winston.info(message, meta);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.winston.warn(message, meta);
  }

  public error(
    // 呼び出し側は catch の例外 (unknown) を素で渡す。`Error` / `string` かどうかは
    // 下の実行時判定で分岐するため、宣言は unknown のみで十分。
    error: unknown,
    context?: Record<string, unknown>,
  ): void {
    let errorMessage: string;

    if (error instanceof Error) {
      errorMessage = error.message;
    } else if (typeof error === "string") {
      errorMessage = error;
    } else {
      errorMessage = "An unknown error occurred";
    }

    this.winston.error(errorMessage, context);
  }
}

export const Logger = LoggerClass.getInstance();
