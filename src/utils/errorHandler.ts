/**
 * Global error handling and logging utility
 */

export interface ErrorLog {
  timestamp: string;
  message: string;
  error: unknown;
  context?: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
}

const errorLogs: ErrorLog[] = [];

/**
 * Log an error with context and severity
 */
export function logError(
  message: string,
  error: unknown,
  context?: string,
  severity: 'info' | 'warning' | 'error' | 'critical' = 'error'
): void {
  const errorLog: ErrorLog = {
    timestamp: new Date().toISOString(),
    message,
    error,
    context,
    severity,
  };

  errorLogs.push(errorLog);

  // Console output for development
  const consoleMethod = severity === 'critical' || severity === 'error' ? 'error' : 'warn';
  console[consoleMethod as 'error' | 'warn'](
    `[${severity.toUpperCase()}] ${message}`,
    error,
    context ? `Context: ${context}` : ''
  );
}

/**
 * Retrieve all logged errors
 */
export function getErrorLogs(): ErrorLog[] {
  return [...errorLogs];
}

/**
 * Clear error logs
 */
export function clearErrorLogs(): void {
  errorLogs.length = 0;
}

/**
 * Get last N errors
 */
export function getRecentErrors(count: number = 10): ErrorLog[] {
  return errorLogs.slice(-count);
}

/**
 * Global error handler for uncaught errors
 */
export function setupGlobalErrorHandlers(): void {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    logError(
      'Unhandled Promise Rejection',
      event.reason,
      'unhandledrejection',
      'critical'
    );
  });

  // Handle global errors
  window.addEventListener('error', (event) => {
    logError(
      'Global Error',
      event.error,
      `File: ${event.filename}, Line: ${event.lineno}, Column: ${event.colno}`,
      'critical'
    );
  });
}

/**
 * Safe async wrapper to catch errors
 */
export async function safeAsync<T>(
  fn: () => Promise<T>,
  errorMessage: string,
  context?: string
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    logError(errorMessage, error, context);
    return null;
  }
}

/**
 * Safe sync wrapper to catch errors
 */
export function safeSync<T>(
  fn: () => T,
  errorMessage: string,
  context?: string,
  defaultValue?: T
): T | null {
  try {
    return fn();
  } catch (error) {
    logError(errorMessage, error, context);
    return defaultValue ?? null;
  }
}
