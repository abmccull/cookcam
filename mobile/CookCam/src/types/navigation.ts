/**
 * Loose navigation helpers for screens that still use untyped props.
 * `any` keeps these compatible with React Navigation overloads.
 */
export type AppNavigation = {
  navigate: (...args: any[]) => void;
  goBack: () => void;
  reset: (...args: any[]) => void;
  replace?: (...args: any[]) => void;
  setOptions?: (...args: any[]) => void;
  dispatch?: (...args: any[]) => void;
};

export type AppRoute<TParams extends object = Record<string, any>> = {
  params: TParams;
  key?: string;
  name?: string;
};

export type AxiosLikeError = {
  response?: {
    data?: {
      message?: string;
      error?: string;
      code?: string;
    };
    status?: number;
  };
  request?: unknown;
  message?: string;
  name?: string;
  code?: string;
  status?: number;
};

export function asAxiosLikeError(error: unknown): AxiosLikeError {
  if (error && typeof error === "object") {
    return error as AxiosLikeError;
  }
  return { message: String(error) };
}

export function getUnknownErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Unknown error");
  }
  return String(error);
}
