"use client";

/*
 * Giriş ve kayıt. Ekranın tek işi hesaba girmek: solda form, sağda oyunun
 * kendi çizimi. Telefonda çizim düşer, form üstten hizalanır ki klavye
 * açılınca başlık ekrandan çıkmasın.
 */

import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { BrandLockup } from "@/components/brand/BlockMark";
import { GameCover } from "../game/GameCover";

export type AuthMode = "login" | "register";

interface Props {
  readonly mode: AuthMode;
  readonly onModeChange: (m: AuthMode) => void;
  readonly error: string;
  readonly busy: boolean;
  readonly dbOnline: boolean;
  readonly onLogin: (username: string, password: string) => void;
  readonly onRegister: (v: { username: string; password: string; displayName: string; clinicName: string }) => void;
  readonly onDemo: () => void;
  readonly onHome: () => void;
}

export function AuthScreen({ mode, onModeChange, error, busy, dbOnline, onLogin, onRegister, onDemo, onHome }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [reveal, setReveal] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const login = mode === "login";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const u = username.trim().toLocaleLowerCase("tr-TR");
    if (login) onLogin(u, password);
    else onRegister({ username: u, password, displayName: displayName.trim(), clinicName: clinicName.trim() });
  };

  return (
    <div className="auth">
      <main id="main-content" className="auth-side">
        <button type="button" className="auth-brand" onClick={onHome} aria-label="Mimio tanıtım sayfasına dön">
          <BrandLockup size={28} />
        </button>

        <div className="auth-form" key={mode}>
          <h1>{login ? "Tekrar Hoş Geldin" : "Hesabını Oluştur"}</h1>
          <p>
            {login ? "Hesabın yok mu? " : "Zaten hesabın var mı? "}
            <button type="button" onClick={() => onModeChange(login ? "register" : "login")}>{login ? "Hesap Oluştur" : "Giriş Yap"}</button>
          </p>

          <form onSubmit={submit}>
            {!login && (
              <>
                <label>
                  <span className="label">Ad Soyad</span>
                  <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required autoComplete="name" />
                </label>
                <label>
                  <span className="label">Klinik</span>
                  <input className="input" value={clinicName} onChange={(e) => setClinicName(e.target.value)} placeholder="Bağımsız çalışıyorsan boş bırak" autoComplete="organization" />
                </label>
              </>
            )}
            <label>
              <span className="label">Kullanıcı Adı</span>
              <input
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s/g, "").toLocaleLowerCase("tr-TR"))}
                required
                autoCapitalize="none"
                autoComplete="username"
              />
            </label>
            <div className="auth-pass">
              <label className="label" htmlFor="auth-password">Şifre</label>
              {login && (
                <button type="button" onClick={() => setForgotOpen((o) => !o)} aria-expanded={forgotOpen}>Şifremi Unuttum</button>
              )}
              <input
                id="auth-password"
                className="input"
                type={reveal ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={login ? "current-password" : "new-password"}
              />
              <button type="button" className="auth-eye" onClick={() => setReveal((r) => !r)} aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}>
                {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {login && forgotOpen && (
              <p role="status" className="auth-help">E-postayla şifre sıfırlama henüz yok. Yeni bir hesap açabilir ya da demoyla gezebilirsin.</p>
            )}
            {error && <p role="alert" className="auth-error">{error}</p>}
            <button type="submit" disabled={busy} className="btn btn-primary btn-lg">
              {busy ? "Bekleyin" : login ? "Giriş Yap" : "Hesabı Oluştur"}
            </button>
          </form>
          <button type="button" className="btn btn-quiet btn-lg" onClick={onDemo} disabled={busy}>Demo Hesapla Keşfet</button>
        </div>

        <p className="auth-foot">{dbOnline ? "Kayıtların hesabında saklanır." : "Kayıtların yalnız bu tarayıcıda saklanır."}</p>
      </main>
      <div className="auth-art" aria-hidden="true"><GameCover game="memory" /></div>
    </div>
  );
}
