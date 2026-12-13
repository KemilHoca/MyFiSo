import { LEGAL_DOCUMENTS, type MeResponse } from '@myfiso/domain';
import * as Device from 'expo-device';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { api } from '@/api/client';
import i18n from '@/i18n';

type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'signedOut'; user: null }
  | { status: 'signedIn'; user: MeResponse };

/** `challenge` is set when the account has 2FA and the code step must follow. */
export interface LoginOutcome {
  challenge: string | null;
}

interface AuthContextValue {
  state: AuthState;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  completeMfa: (
    challengeToken: string,
    method: 'totp' | 'recovery_code',
    code: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  /** The server already ended this session (closing the account, ending it from the list). */
  signedOutByServer: () => void;
  reload: () => Promise<void>;
  acceptConsent: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function deviceName(): string | undefined {
  if (Platform.OS === 'web') return undefined;
  const name = Device.modelName ?? Device.deviceName;
  return name ? name.slice(0, 100) : undefined;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  const signedIn = useCallback((user: MeResponse) => {
    setState({ status: 'signedIn', user });
    // The account's language wins over the device default (PRD §17).
    if (i18n.language !== user.locale) void i18n.changeLanguage(user.locale);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .restoreSession()
      .then((session) => {
        if (cancelled) return;
        if (session) signedIn(session.user);
        else setState({ status: 'signedOut', user: null });
      })
      .catch(() => {
        // Offline or API unreachable: show the signed-out screens; nothing is stored locally yet.
        if (!cancelled) setState({ status: 'signedOut', user: null });
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginOutcome> => {
      const name = deviceName();
      const response = await api.login({ email, password, ...(name ? { deviceName: name } : {}) });
      if (response.status === 'mfa_required') return { challenge: response.challengeToken };
      signedIn(response.user);
      return { challenge: null };
    },
    [signedIn],
  );

  const completeMfa = useCallback(
    async (challengeToken: string, method: 'totp' | 'recovery_code', code: string) => {
      const response = await api.loginMfa({ challengeToken, method, code });
      if (response.status === 'authenticated') signedIn(response.user);
    },
    [signedIn],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setState({ status: 'signedOut', user: null });
    }
  }, []);

  const signedOutByServer = useCallback(() => {
    setState({ status: 'signedOut', user: null });
  }, []);

  const reload = useCallback(async () => {
    const session = await api.session();
    signedIn(session.user);
  }, [signedIn]);

  const acceptConsent = useCallback(async () => {
    await api.acceptConsent({
      acceptedDocuments: {
        terms: LEGAL_DOCUMENTS.terms.version,
        privacy: LEGAL_DOCUMENTS.privacy.version,
      },
    });
    await reload();
  }, [reload]);

  const value = useMemo(
    () => ({ state, login, completeMfa, logout, signedOutByServer, reload, acceptConsent }),
    [state, login, completeMfa, logout, signedOutByServer, reload, acceptConsent],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
