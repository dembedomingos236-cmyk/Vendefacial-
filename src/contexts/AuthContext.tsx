import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { DEFAULT_PLAN_CONFIGS } from '../lib/plans';
import {
  bootstrapSuperAdminRole,
  createInitialUserProfile,
  getAdminRoleForUser,
  getUserProfile,
  listPendingInvitationsForEmail,
  listPlanConfigs,
  listUserBusinesses,
  updateUserProfile,
} from '../services/firestoreService';
import type { AdminRole, Business, PlanConfig, PlanId, TeamInvitation, UserProfile } from '../types';

const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'dembedomingos236@gmail.com';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  adminRole: AdminRole | null;
  pendingInvitations: TeamInvitation[];
  businesses: Business[];
  activeBusiness: Business | null;
  planConfigs: Record<PlanId, PlanConfig>;
  refreshWorkspace: () => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [pendingInvitations, setPendingInvitations] = useState<TeamInvitation[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [planConfigs, setPlanConfigs] = useState<Record<PlanId, PlanConfig>>(DEFAULT_PLAN_CONFIGS);

  const loadPlanConfigs = useCallback(async () => {
    try {
      const remotePlans = await listPlanConfigs();
      if (remotePlans.length > 0) {
        const merged = { ...DEFAULT_PLAN_CONFIGS };
        for (const p of remotePlans) {
          if (p.id === 'FREE' || p.id === 'PRO' || p.id === 'BUSINESS') {
            merged[p.id] = p;
          }
        }
        setPlanConfigs(merged);
      }
    } catch {
      // Fallback to default plans silently if offline or unconfigured
    }
  }, []);

  const loadUserWorkspace = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setAdminRole(null);
      setPendingInvitations([]);
      setBusinesses([]);
      return;
    }

    if (!user.emailVerified) {
      setProfile(null);
      setAdminRole(null);
      setPendingInvitations([]);
      setBusinesses([]);
      return;
    }

    let userProf = await getUserProfile(user.uid);
    if (!userProf) {
      userProf = await createInitialUserProfile(
        user.uid,
        user.email || '',
        user.displayName || user.email?.split('@')[0] || 'Comerciante'
      );
    }
    setProfile(userProf);

    const bizList = await listUserBusinesses(user.uid);
    setBusinesses(bizList);

    // Load RBAC role or bootstrap SUPER_ADMIN for owner email
    let roleDoc = await getAdminRoleForUser(user.uid);
    if (!roleDoc && (user.email || '').toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      roleDoc = await bootstrapSuperAdminRole(
        user.uid,
        user.email || BOOTSTRAP_SUPER_ADMIN_EMAIL,
        userProf.name || user.displayName || 'Super Admin'
      );
    }
    setAdminRole(roleDoc);

    if (!roleDoc && user.email) {
      try {
        const invs = await listPendingInvitationsForEmail(user.email);
        setPendingInvitations(invs);
      } catch {
        setPendingInvitations([]);
      }
    } else {
      setPendingInvitations([]);
    }
  }, []);

  useEffect(() => {
    void loadPlanConfigs();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      try {
        await loadUserWorkspace(user);
      } catch (err) {
        console.error('Erro ao inicializar workspace:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadPlanConfigs, loadUserWorkspace]);

  const refreshWorkspace = useCallback(async () => {
    await Promise.all([loadPlanConfigs(), loadUserWorkspace(auth.currentUser)]);
  }, [loadPlanConfigs, loadUserWorkspace]);

  const switchBusiness = useCallback(
    async (businessId: string) => {
      if (!profile) return;
      await updateUserProfile(profile.uid, { activeBusinessId: businessId });
      setProfile((prev) => (prev ? { ...prev, activeBusinessId: businessId } : null));
    },
    [profile]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAdminRole(null);
    setBusinesses([]);
  }, []);

  const activeBusiness =
    businesses.find((b) => b.id === profile?.activeBusinessId) ?? businesses[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        adminRole,
        pendingInvitations,
        businesses,
        activeBusiness,
        planConfigs,
        refreshWorkspace,
        switchBusiness,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  return ctx;
}
