import LehengaLogo from "./LehengaLogo";
import NavMenu from "./NavMenu";

export default function Header({ active, onChange, onLogout }) {
  return (
    // The outer bar extends under the iPhone notch / status bar (safe-area padding);
    // the inner row is the visible 64px header.
    <header className="header-safe sticky top-0 z-40 text-white app-header bg-gradient-to-r from-brand-dark via-brand to-brand-dark">
      <div className="relative h-16 px-4 flex items-center justify-center gap-3">
        <NavMenu active={active} onChange={onChange} />
        <LehengaLogo className="w-10 h-10 drop-shadow" />
        <h1 className="font-display text-[1.7rem] font-bold tracking-wide leading-none">
          Anokhi <span className="text-gold">Fabrics</span>
        </h1>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Logout"
          title="Logout"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-12 h-11 rounded-xl bg-white/10 border border-white/20 flex flex-col items-center justify-center gap-0.5 active:bg-white/20"
        >
          <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5" />
            <path d="M21 12H9" />
          </svg>
          <span className="text-[10px] font-bold leading-none">Logout</span>
        </button>
      </div>
    </header>
  );
}
