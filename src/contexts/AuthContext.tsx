import { useState, createContext, useContext, ReactNode } from "react";

interface User {
  id: string;
  name: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => boolean;
  register: (name: string, email: string, password: string) => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("echomap_user");
    return saved ? JSON.parse(saved) : null;
  });

  const login = (email: string, _password: string) => {
    const users = JSON.parse(localStorage.getItem("echomap_users") || "[]");
    const found = users.find((u: any) => u.email === email);
    if (found) {
      setUser(found);
      localStorage.setItem("echomap_user", JSON.stringify(found));
      return true;
    }
    return false;
  };

  const register = (name: string, email: string, _password: string) => {
    const users = JSON.parse(localStorage.getItem("echomap_users") || "[]");
    if (users.find((u: any) => u.email === email)) return false;
    const newUser = { id: crypto.randomUUID(), name, email };
    users.push(newUser);
    localStorage.setItem("echomap_users", JSON.stringify(users));
    setUser(newUser);
    localStorage.setItem("echomap_user", JSON.stringify(newUser));
    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("echomap_user");
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
