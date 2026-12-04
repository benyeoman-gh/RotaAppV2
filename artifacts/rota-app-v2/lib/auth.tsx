import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  getGetCurrentUserQueryKey,
  useGetCurrentUser,
  useLogin,
  useLogout,
  type CurrentUser,
} from "@workspace/api-client-react";

const AUTH_TOKEN_KEY = "rota_app_v2_session_token";

interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export async function getStoredAuthToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof localStorage === "undefined"
      ? null
      : localStorage.getItem(AUTH_TOKEN_KEY);
  }
  return SecureStore.getItemAsync(AUTH_TOKEN_KEY);
}

async function storeAuthToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
}

async function removeStoredAuthToken(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [tokenLoaded, setTokenLoaded] = useState(false);
  const currentUserQuery = useGetCurrentUser({
    query: {
      enabled: tokenLoaded && token !== null,
      retry: false,
    },
  });
  const loginMutation = useLogin();
  const logoutMutation = useLogout();

  useEffect(() => {
    let mounted = true;
    getStoredAuthToken()
      .then((storedToken) => {
        if (mounted) setToken(storedToken);
      })
      .catch(() => {
        if (mounted) setToken(null);
      })
      .finally(() => {
        if (mounted) setTokenLoaded(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const error = currentUserQuery.error as { status?: number } | null;
    if (!token || error?.status !== 401) return;
    void removeStoredAuthToken().catch(() => undefined);
    setToken(null);
    queryClient.removeQueries({ queryKey: getGetCurrentUserQueryKey() });
  }, [currentUserQuery.error, queryClient, token]);

  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      const result = await loginMutation.mutateAsync({
        data: { email, password },
      });
      await storeAuthToken(result.token);
      setToken(result.token);
      queryClient.setQueryData(getGetCurrentUserQueryKey(), result.user);
    },
    [loginMutation, queryClient],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (token) await logoutMutation.mutateAsync();
    } catch {
      // Local sign-out must still work when a session has already expired.
    } finally {
      try {
        await removeStoredAuthToken();
      } catch {
        // Keep the current app session cleared even if device storage fails.
      } finally {
        setToken(null);
        queryClient.removeQueries({ queryKey: getGetCurrentUserQueryKey() });
      }
    }
  }, [logoutMutation, queryClient, token]);

  const user = token ? (currentUserQuery.data ?? null) : null;
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading:
        !tokenLoaded || (token !== null && currentUserQuery.isLoading),
      isAuthenticated: token !== null && user !== null,
      login,
      logout,
    }),
    [
      currentUserQuery.isLoading,
      login,
      logout,
      token,
      tokenLoaded,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
