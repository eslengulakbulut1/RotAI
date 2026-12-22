import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, UserRole } from '../types';
import { api, getAuthToken, setAuthToken } from '../services/api';

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
  gender?: 'erkek' | 'kadin' | 'belirtilmedi';
  avatar?: string;
  title?: string;
  experienceLevel?: string;
  companyName?: string;
}

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  login: (role: UserRole, email?: string, password?: string) => Promise<User>;
  loginDemo: (role: UserRole) => Promise<User>;
  logout: () => void;
  register: (payload: RegisterPayload) => Promise<User>;
  updateUserProfile: (updatedFields: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const ACTIVE_USER_KEY = 'kariyerium_user';

const mapBackendUser = (u: any): User => ({
  id: u.id,
  name: `${u.profile?.firstName || ''} ${u.profile?.lastName || ''}`.trim() || u.email.split('@')[0],
  email: u.email,
  role: u.role === 'EMPLOYER' ? 'employer' : 'seeker',
  title: u.profile?.title || (u.role === 'EMPLOYER' ? 'İnsan Kaynakları Müdürü' : 'Yazılım Geliştirici'),
  phone: u.profile?.phone || undefined,
  location: u.profile?.location || undefined,
  bio: u.profile?.bio || undefined,
  avatar: u.profile?.profileImage || undefined,
  companyName: u.company?.name || undefined,
  companyLogo: u.company?.logo || undefined,
  companyWebsite: u.company?.website || undefined,
  companyAbout: u.company?.description || undefined,
  companyLocation: u.company?.location || undefined,
  companySector: u.company?.sector || undefined,
  skills: [], experience: [], education: [], projects: [],
  cvUrl: undefined, cvAnalysis: undefined
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    if (!token) {
      localStorage.removeItem(ACTIVE_USER_KEY);
      setIsAuthLoading(false);
      return;
    }
    api.auth.getMe()
      .then((backendUser) => {
        if (active) {
          const authenticatedUser = mapBackendUser(backendUser);
          setUser(authenticatedUser);
          localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(authenticatedUser));
        }
      })
      .catch(() => {
        if (active) {
          setAuthToken(null);
          localStorage.removeItem(ACTIVE_USER_KEY);
          setUser(null);
        }
      })
      .finally(() => { if (active) setIsAuthLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthToken(null);
      localStorage.removeItem(ACTIVE_USER_KEY);
      setUser(null);
    };
    window.addEventListener('kariyerium:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('kariyerium:unauthorized', handleUnauthorized);
  }, []);

  const commitUser = (nextUser: User) => {
    setUser(nextUser);
    localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(nextUser));
    return nextUser;
  };

  const login = async (targetRole: UserRole, email?: string, password?: string) => {
    const searchEmail = (email || '').trim().toLowerCase();
    if (!password) throw new Error('E-posta ve şifrenizi girin.');
    try {
      const authData = await api.auth.login(searchEmail, password);
      const authenticatedUser = mapBackendUser(authData.user);
      if (authenticatedUser.role !== targetRole) {
        setAuthToken(null);
        throw new Error(`Bu hesap ${authenticatedUser.role === 'employer' ? 'işveren' : 'iş arayan'} rolündedir. Lütfen doğru rolü seçin.`);
      }
      return commitUser(authenticatedUser);
    } catch (error) {
      setAuthToken(null);
      throw error;
    }
  };

  const loginDemo = async (targetRole: UserRole) => {
    try {
      const authData = await api.auth.demoLogin(targetRole);
      const authenticatedUser = mapBackendUser(authData.user);
      if (authenticatedUser.role !== targetRole) throw new Error('Demo hesabının rolü uyuşmuyor.');
      return commitUser(authenticatedUser);
    } catch (error) {
      setAuthToken(null);
      throw error;
    }
  };

  const logout = () => {
    setUser(null);
    setAuthToken(null);
    localStorage.removeItem(ACTIVE_USER_KEY);
  };

  const register = async (payload: RegisterPayload) => {
    const result = await api.auth.register({
      email: payload.email.trim().toLowerCase(), password: payload.password,
      role: payload.role === 'employer' ? 'EMPLOYER' : 'JOB_SEEKER',
      firstName: payload.firstName, lastName: payload.lastName, title: payload.title,
      experienceLevel: payload.experienceLevel, companyName: payload.companyName
    });
    return commitUser(mapBackendUser(result.user));
  };

  const updateUserProfile = (updatedFields: Partial<User>) => {
    setUser((prevUser) => {
      if (!prevUser) return prevUser;
      const nextUser = { ...prevUser, ...updatedFields };
      localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(nextUser));
      return nextUser;
    });
  };

  const role: UserRole = user?.role || 'seeker';
  return <AuthContext.Provider value={{ user, role, isAuthenticated: !!user, isAuthLoading, login, loginDemo, logout, register, updateUserProfile }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
