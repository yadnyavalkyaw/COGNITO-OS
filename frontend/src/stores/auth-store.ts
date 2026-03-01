import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "@/lib/api";
import { analytics } from "@/lib/analytics";
import type { User } from "@/types";

interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  setAuth: (user: User, token: string) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const result = await api.login(email, password);
          api.setToken(result.access_token);
          // Identify user in analytics
          analytics.identify({
            id: result.user.id,
            email: result.user.email,
            name: result.user.name,
            created_at: result.user.created_at,
          });
          analytics.track("feature_used", { feature: "login" });
          set({
            user: result.user,
            token: result.access_token,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      register: async (email, password, name) => {
        set({ isLoading: true });
        try {
          const result = await api.register(email, password, name);
          api.setToken(result.access_token);
          // Identify user in analytics
          analytics.identify({
            id: result.user.id,
            email: result.user.email,
            name: result.user.name,
            created_at: result.user.created_at,
          });
          analytics.track("feature_used", { feature: "register" });
          set({
            user: result.user,
            token: result.access_token,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: () => {
        analytics.track("feature_used", { feature: "logout" });
        analytics.reset();
        api.setToken(null);
        set({ user: null, token: null, isAuthenticated: false });
      },

      setAuth: (user, token) => {
        api.setToken(token);
        // Identify user in analytics
        analytics.identify({
          id: user.id,
          email: user.email,
          name: user.name,
          created_at: user.created_at,
        });
        set({ user, token, isAuthenticated: true });
      },
    }),
    {
      name: "cognito-auth",
      onRehydrate: () => {
        return (state) => {
          if (state?.token) {
            api.setToken(state.token);
            // Re-identify user on rehydration
            if (state.user) {
              analytics.identify({
                id: state.user.id,
                email: state.user.email,
                name: state.user.name,
                created_at: state.user.created_at,
              });
            }
          }
        };
      },
    }
  )
);
