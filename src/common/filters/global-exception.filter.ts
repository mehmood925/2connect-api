import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { LoggerService } from 'src/common/logger/logger.service';

/**
 * GlobalExceptionFilter
 * ---------------------
 * Purpose:
 * - Catch ALL thrown errors (framework + user code) and return a consistent JSON error response.
 * - Log meaningful details (status, message, stack) using the app's LoggerService.
 *
 * Register once (e.g., in main.ts):
 *   const app = await NestFactory.create(AppModule, { bufferLogs: true });
 *   app.useGlobalFilters(app.get(GlobalExceptionFilter));
 *
 * Notes:
 * - @Catch() without arguments makes this a catch-all filter.
 * - We do NOT leak internal details to clients. Stack traces are logged, not returned.
 * - Response shape: { code, message, result } — keep this consistent across the app.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  /**
   * This method is invoked whenever an exception bubbles up to Nest's exception zone.
   * We:
   *  1) Normalize status + message (based on exception type).
   *  2) Log it (with stack if available).
   *  3) Return a safe, consistent JSON response to the client.
   */
  catch(exception: unknown, host: ArgumentsHost) {
    // Switch to HTTP context (we could also handle RPC/Ws contexts if needed)
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>(); // available if you later want to log path, method, correlationId, etc.

    // Default to 500/Internal Server Error
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';

    // Handle known HttpExceptions (thrown by Nest or by you)
    if (exception instanceof HttpException) {
      status = exception.getStatus();

      // getResponse() can return a string OR an object (often { statusCode, message, error })
      // ValidationPipe usually sets `message` as string[]; keep as-is if array.
      const res = exception.getResponse();
      if (typeof res === 'object' && res !== null) {
        // Prefer the "message" field if present (string or string[])
        message = (res as any).message ?? JSON.stringify(res);
      } else {
        // Plain string response
        message = res as string;
      }
    }
    // Handle generic JS Errors
    else if (exception instanceof Error) {
      message = exception.message || message;
    }

    // Log error with stack (only if it's an Error instance).
    // Context string helps trace log origin.
    this.logger.error(
      `HTTP ${status} - ${Array.isArray(message) ? message.join('; ') : message}`,
      exception instanceof Error ? exception.stack : undefined,
      'GlobalExceptionFilter',
    );

    // Send a safe JSON error to the client.
    // You may add fields like `timestamp` or `path: request.url` if desired.
    response.status(status).json({
      code: status,
      message: Array.isArray(message) ? message : message || 'Something went wrong',
      result: null,
      // timestamp: new Date().toISOString(),
      // path: request.url,
      // method: request.method,
      // requestId: request.headers['x-request-id'] || undefined,
    });
  }
}
