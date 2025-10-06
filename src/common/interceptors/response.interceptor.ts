import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Standard API shape we want to send back from every route
export interface ApiResponse<T> {
  code: number;      // HTTP status code (e.g., 200, 201, 400)
  message: string;   // Short human message (e.g., 'success' or a custom message)
  result: T | null;  // Actual data payload (or null on empty responses)
}

@Injectable()
// Interceptor to wrap all successful responses into a single consistent format
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  /**
   * Runs after the route handler but before the response is sent.
   * - Reads current HTTP status code from the response object
   * - Wraps the handler's data into { code, message, result }
   * - If the handler already sent { message, result }, we respect those
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    // Switch to HTTP context to access Express response (for statusCode)
    const ctx = context.switchToHttp();
    const response = ctx.getResponse();

    // Pipe the original handler output and map it to our ApiResponse envelope
    return next.handle().pipe(
      map((data: any) => {
        return {
          code: response.statusCode,              // keep actual status set by controller
          message: data?.message ?? 'success',    // allow controller to override message
          // Prefer data.result if controller returns { result, message }
          // else fallback to raw data, else null
          result: data?.result ?? data ?? null,
        };
      }),
    );
  }
}
