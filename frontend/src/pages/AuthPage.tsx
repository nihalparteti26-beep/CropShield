import React, { useState } from "react";
import {
  ShieldCheck,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Sprout,
  Stethoscope,
  ShieldAlert,
} from "lucide-react";
import { AuthUser, Language } from "../types";
import { apiFetch, setToken } from "../utils/api";
import { useI18n } from "../i18n/I18nContext";

interface AuthPageProps {
  onAuthSuccess: (user: AuthUser) => void;
  onDemoLogin: (role: "farmer" | "expert" | "admin") => Promise<void> | void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthSuccess, onDemoLogin }) => {
  const { setLang } = useI18n();
  const demoAccessEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_ACCESS === "true";
  const [mode, setMode] = useState<"login" | "register" | "recover">("login");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // Login
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Register (all 11 required fields)
  const [reg, setReg] = useState({
    full_name: "",
    mobile_number: "",
    email: "",
    role: "farmer",
    state: "Madhya Pradesh",
    district: "Indore",
    village: "",
    preferred_language: "en" as Language,
    total_land_area: "4.5",
    soil_type: "Black Cotton Soil (Vertisol)",
    password: "",
    confirm_password: "",
  });

  // Password Recovery
  const [recIdent, setRecIdent] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [demoTokenHint, setDemoTokenHint] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const data = await apiFetch<{ access_token: string; user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      setToken(data.access_token);
      setLang(data.user.preferred_language || "en");
      onAuthSuccess(data.user);
    } catch (err: any) {
      setError(err.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    if (reg.password !== reg.confirm_password) {
      setError("Password and Confirm Password must match.");
      return;
    }
    if (reg.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ access_token: string; user: AuthUser }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...reg,
          email: reg.email.trim() || null,
          total_land_area: parseFloat(reg.total_land_area) || 2.0,
        }),
      });
      setToken(data.access_token);
      setLang(data.user.preferred_language || "en");
      onAuthSuccess(data.user);
    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demo_reset_token?: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier: recIdent }),
      });
      setInfo(res.message);
      if (res.demo_reset_token) setDemoTokenHint(res.demo_reset_token);
    } catch (err: any) {
      setError(err.message || "Could not generate recovery token.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          identifier: recIdent,
          reset_token: resetToken,
          new_password: newPassword,
        }),
      });
      setInfo(res.message);
      setDemoTokenHint("");
      setMode("login");
    } catch (err: any) {
      setError(err.message || "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-70px)] bg-[#F7FAF7] py-8 px-4 flex items-center justify-center">
      <div className="max-w-4xl w-full grid md:grid-cols-5 bg-white rounded-3xl shadow-lg border border-[#dce8de] overflow-hidden">
        {/* Left Brand Panel */}
        <div className="md:col-span-2 bg-gradient-to-b from-[#174F35] to-[#287A4B] text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-white text-[#174F35] flex items-center justify-center mb-4 shadow-sm">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight">CropShield Portal</h2>
            <p className="text-xs text-[#DCEEE0] mt-2 leading-relaxed">
              Sign in as a Farmer, Agricultural Expert, or Administrator to access CropSense AI, AgriBalance LP Optimiser, and your farm records.
            </p>
          </div>

          {demoAccessEnabled && <div className="mt-8 space-y-2.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#E99A36]">
              Quick Hackathon Demo Access
            </p>
            <button
              type="button"
              onClick={() => Promise.resolve(onDemoLogin("farmer")).catch(() => {})}
              className="w-full flex items-center gap-2 bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left"
            >
              <Sprout className="w-4 h-4 text-[#E99A36]" />
              <span>Demo Farmer (Ramesh Patidar)</span>
            </button>
            <button
              type="button"
              onClick={() => Promise.resolve(onDemoLogin("expert")).catch(() => {})}
              className="w-full flex items-center gap-2 bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left"
            >
              <Stethoscope className="w-4 h-4 text-sky-300" />
              <span>Demo Expert (Dr. Arvind Chouhan)</span>
            </button>
            <button
              type="button"
              onClick={() => Promise.resolve(onDemoLogin("admin")).catch(() => {})}
              className="w-full flex items-center gap-2 bg-[#123D29] hover:bg-[#0D2E1E] border border-[#3FA36A] px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left"
            >
              <ShieldAlert className="w-4 h-4 text-amber-300" />
              <span>Demo Admin (Priya Sharma)</span>
            </button>
          </div>}
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-3 p-6 sm:p-8">
          <div className="flex gap-2 bg-[#F2F7F3] p-1 rounded-2xl mb-6 border border-[#dce8de]">
            <button
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                mode === "login" ? "bg-[#174F35] text-white shadow-xs" : "text-[#355A43]"
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              onClick={() => {
                setMode("register");
                setError("");
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                mode === "register" ? "bg-[#174F35] text-white shadow-xs" : "text-[#355A43]"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </button>
            <button
              onClick={() => {
                setMode("recover");
                setError("");
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                mode === "recover" ? "bg-[#174F35] text-white shadow-xs" : "text-[#355A43]"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Recover</span>
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="mb-4 p-3 rounded-xl bg-[#E8F3EA] border border-[#b4d6bc] text-[#174F35] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#174F35] mb-1">
                  Mobile Number or Email
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 9826100001 or email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#cfe0d2] text-sm focus:outline-none focus:border-[#287A4B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#174F35] mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPwd ? "text" : "password"}
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[#cfe0d2] text-sm focus:outline-none focus:border-[#287A4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-3 top-2.5 text-[#55715E] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#174F35] hover:bg-[#287A4B] disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition-colors cursor-pointer"
              >
                {loading ? "Signing in..." : "Sign In to CropShield"}
              </button>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={reg.full_name}
                    onChange={(e) => setReg({ ...reg, full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    minLength={10}
                    value={reg.mobile_number}
                    onChange={(e) => setReg({ ...reg, mobile_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={reg.email}
                    onChange={(e) => setReg({ ...reg, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={reg.state}
                    onChange={(e) => setReg({ ...reg, state: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">District *</label>
                  <input
                    type="text"
                    required
                    value={reg.district}
                    onChange={(e) => setReg({ ...reg, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Village *</label>
                  <input
                    type="text"
                    required
                    value={reg.village}
                    onChange={(e) => setReg({ ...reg, village: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Preferred Language</label>
                  <select
                    value={reg.preferred_language}
                    onChange={(e) => setReg({ ...reg, preferred_language: e.target.value as Language })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs bg-white"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="malwi">Malwi (मालवी)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Total Land (Acres) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={reg.total_land_area}
                    onChange={(e) => setReg({ ...reg, total_land_area: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Soil Type *</label>
                  <select
                    value={reg.soil_type}
                    onChange={(e) => setReg({ ...reg, soil_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs bg-white"
                  >
                    <option value="Black Cotton Soil (Vertisol)">Black Cotton Soil</option>
                    <option value="Alluvial Loam">Alluvial Loam</option>
                    <option value="Red Laterite">Red Laterite</option>
                    <option value="Sandy Loam">Sandy Loam</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Password *</label>
                  <div className="relative">
                    <input
                      type={showPwd ? "text" : "password"}
                      required
                      minLength={6}
                      value={reg.password}
                      onChange={(e) => setReg({ ...reg, password: e.target.value })}
                      className="w-full px-3 py-2 pr-8 rounded-xl border border-[#cfe0d2] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-2.5 top-2 text-[#55715E] cursor-pointer"
                    >
                      {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#174F35] mb-1">Confirm Password *</label>
                  <input
                    type={showPwd ? "text" : "password"}
                    required
                    minLength={8}
                    value={reg.confirm_password}
                    onChange={(e) => setReg({ ...reg, confirm_password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#174F35] hover:bg-[#287A4B] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
              >
                {loading ? "Creating Account..." : "Register & Open Smart Farm"}
              </button>
            </form>
          )}

          {mode === "recover" && (
            <div className="space-y-4">
              <form onSubmit={handleRequestReset} className="space-y-3">
                <label className="block text-xs font-bold text-[#174F35]">
                  Step 1: Enter registered Mobile Number or Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={recIdent}
                    onChange={(e) => setRecIdent(e.target.value)}
                    placeholder="Mobile or Email"
                    className="flex-1 px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-[#287A4B] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    Get Token
                  </button>
                </div>
              </form>

              {demoTokenHint && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Demo Recovery Token: <strong className="font-mono">{demoTokenHint}</strong>
                </div>
              )}

              <form onSubmit={handleConfirmReset} className="space-y-3 pt-2 border-t border-[#e5efe7]">
                <label className="block text-xs font-bold text-[#174F35]">Step 2: Reset Password</label>
                <input
                  type="text"
                  required
                  placeholder="Enter Recovery Token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  placeholder="New Password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] text-xs"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#174F35] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
