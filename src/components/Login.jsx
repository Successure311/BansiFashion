import { useState } from "react";
import LehengaLogo from "./LehengaLogo";

// Single fixed admin login (no registration). Checked in the browser only,
// so it keeps casual visitors out; it is not strong security.
const ADMIN_USER = "anokhi";
const ADMIN_PASS = "anokhi";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    if (username.trim().toLowerCase() === ADMIN_USER && password === ADMIN_PASS) {
      onLogin();
    } else {
      setError("Wrong username or password");
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-gradient-to-br from-brand-dark via-brand to-brand-dark">
      <div className="flex items-center gap-3 mb-6 text-white">
        <LehengaLogo className="w-12 h-12 drop-shadow" />
        <h1 className="font-display text-3xl font-bold tracking-wide leading-none">
          Anokhi <span className="text-gold">Fabrics</span>
        </h1>
      </div>

      <form onSubmit={submit} className="surface-card rounded-3xl p-6 w-full max-w-sm space-y-4">
        <h2 className="form-title text-center">Admin Login</h2>

        <div>
          <label className="lbl" htmlFor="login-user">Username</label>
          <input
            id="login-user"
            type="text"
            autoFocus
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => { setUsername(e.target.value); setError(""); }}
            placeholder="Username"
            className="w-full field rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand"
          />
        </div>

        <div>
          <label className="lbl" htmlFor="login-pass">Password</label>
          <div className="relative">
            <input
              id="login-pass"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              placeholder="Password"
              className="w-full field rounded-xl border border-gray-200 bg-white pl-3.5 pr-16 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand/40 focus:border-brand"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-brand"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {error && <p className="text-sm font-semibold text-red-600 text-center">{error}</p>}

        <button type="submit" className="w-full tab-active text-white font-bold rounded-xl py-3 text-base">
          Login
        </button>
      </form>
    </div>
  );
}
