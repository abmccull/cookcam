// Note: AsyncStorage import kept for potential future use
// import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_CONFIG, API_ENDPOINTS, API_ERROR_CODES, SUCCESS_CODES, LOG_API_REQUESTS, LOG_API_RESPONSES, LOG_API_ERRORS } from "../config/api";
import logger from "../utils/logger";
import { secureStorage, SECURE_KEYS, STORAGE_KEYS } from "./secureStorage";
import { asAxiosLikeError } from "../types/navigation";

// Types
export type ApiPayload = Record<string, any>;

export interface ApiResponse<T = ApiPayload> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  status?: number | undefined;
}

export interface ApiError {
  message: string;
  status?: number | undefined;
  code?: string | undefined;
  details?: unknown;
}

// Storage keys (deprecated, kept for reference)
// const DEPRECATED_STORAGE_KEYS = {
//   ACCESS_TOKEN: "access_token",
//   REFRESH_TOKEN: "@cookcam_refresh_token",
//   USER_DATA: "user_data",
// };

class ApiService {
  private static instance: ApiService;
  private baseURL: string;
  private defaultHeaders: Record<string, string>;

  private constructor() {
    this.baseURL = API_CONFIG.baseURL;
    this.defaultHeaders = API_CONFIG.headers;
  }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  // Get stored authentication token
  private async getAuthToken(): Promise<string | null> {
    try {
      return await secureStorage.getSecureItem(SECURE_KEYS.ACCESS_TOKEN);
    } catch (error) {
      logger.error("Error getting auth token:", error);
      return null;
    }
  }

  // Set authentication token
  async setAuthToken(token: string, refreshToken?: string): Promise<void> {
    try {
      await secureStorage.setAuthTokens(token, refreshToken);
    } catch (error) {
      logger.error("Error setting auth token:", error);
    }
  }

  // Remove authentication token
  async removeAuthToken(): Promise<void> {
    try {
      await secureStorage.clearAllSecureData();
      await secureStorage.removeItem(STORAGE_KEYS.USER_PREFERENCES); // Example of removing non-sensitive data
    } catch (error) {
      logger.error("Error removing auth token:", error);
    }
  }

  // Build headers with authentication
  private async buildHeaders(
    customHeaders?: Record<string, string>,
  ): Promise<Record<string, string>> {
    const headers = { ...this.defaultHeaders, ...customHeaders };

    const token = await this.getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }

  // Log API requests (development only)
  private logRequest(method: string, url: string, data?: unknown) {
    if (LOG_API_REQUESTS) {
      logger.debug(
        `🔄 API ${method.toUpperCase()} ${url}`,
        data ? { data } : "",
      );
    }
  }

  // Log API responses (development only)
  private logResponse(method: string, url: string, response: unknown) {
    if (LOG_API_RESPONSES) {
      logger.debug(`✅ API ${method.toUpperCase()} ${url} Response:`, response);
    }
  }

  // Log API errors
  private logError(method: string, url: string, error: unknown) {
    if (LOG_API_ERRORS) {
      logger.error(`❌ API ${method.toUpperCase()} ${url} Error:`, error);
    }
  }

  // Handle API errors
  private handleApiError(error: unknown, url: string): ApiError {
    let apiError: ApiError;
    const err = asAxiosLikeError(error);

    if (err.response) {
      // Server responded with error status
      apiError = {
        message:
          err.response.data?.message ||
          err.response.data?.error ||
          "Server error",
        status: err.response.status,
        code: err.response.data?.code,
        details: err.response.data,
      };
    } else if (err.request) {
      // Network error
      apiError = {
        message: "Network error. Please check your connection.",
        code: API_ERROR_CODES.NETWORK_ERROR,
      };
    } else {
      // Other error
      apiError = {
        message: err.message || "An unexpected error occurred",
        code: "UNKNOWN_ERROR",
      };
    }

    this.logError("ERROR", url, apiError);
    return apiError;
  }

  // Retry logic for failed requests
  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    retries: number = API_CONFIG.retryAttempts,
  ): Promise<T> {
    try {
      return await requestFn();
    } catch (error) {
      if (retries > 0 && this.shouldRetry(error)) {
        await this.delay(API_CONFIG.retryDelay);
        return this.retryRequest(requestFn, retries - 1);
      }
      throw error;
    }
  }

  // Check if request should be retried
  private shouldRetry(error: unknown): boolean {
    // Retry on network errors or 5xx server errors
    const err = asAxiosLikeError(error);
    if (!err.response) {
      return true;
    } // Network error
    const status = err.response.status ?? 0;
    return status >= 500 && status < 600;
  }

  // Delay helper for retry logic
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Generic request method
  private async request<T = unknown>(
    method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
    endpoint: string,
    data?: unknown,
    customHeaders?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;

    try {
      this.logRequest(method, url, data);

      const headers = await this.buildHeaders(customHeaders);

      const response = await this.retryRequest(async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(),
          API_CONFIG.timeout,
        );

        try {
          const fetchResponse = await fetch(url, {
            method,
            headers,
            body: data ? JSON.stringify(data) : undefined,
            signal: controller.signal,
          });

          clearTimeout(timeoutId);
          return fetchResponse;
        } catch (error) {
          clearTimeout(timeoutId);
          throw error;
        }
      });

      const responseData = await response.json();

      this.logResponse(method, url, responseData);

      if (SUCCESS_CODES.includes(response.status)) {
        return {
          success: true,
          data: responseData,
          status: response.status,
        };
      } else {
        return {
          success: false,
          error: responseData.message || responseData.error || "Request failed",
          status: response.status,
        };
      }
    } catch (error: unknown) {
      const apiError = this.handleApiError(error, url);

      // Handle unauthorized errors by clearing tokens
      if (apiError.status === API_ERROR_CODES.UNAUTHORIZED) {
        await this.removeAuthToken();
      }

      return {
        success: false,
        error: apiError.message,
        status: apiError.status,
      };
    }
  }

  // GET request
  async get<T = ApiPayload>(
    endpoint: string,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("GET", endpoint, undefined, headers);
  }

  // POST request
  async post<T = ApiPayload>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("POST", endpoint, data, headers);
  }

  // PUT request
  async put<T = ApiPayload>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", endpoint, data, headers);
  }

  // DELETE request
  async delete<T = ApiPayload>(
    endpoint: string,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", endpoint, undefined, headers);
  }

  // PATCH request
  async patch<T = unknown>(
    endpoint: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", endpoint, data, headers);
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.get(API_ENDPOINTS.health);
      return response.success;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const apiService = ApiService.getInstance();
export default ApiService;
