import type { ReactNode } from "react";
import { ShieldCheck, ArrowUpRight } from "lucide-react";
import "./desk.css";

export function Frame({
  peer = false,
  link,
  children,
  chat,
}: {
  peer?: boolean;
  link: string;
  children: ReactNode;
  chat: ReactNode;
}) {
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <div className="brand">
            <ShieldCheck size={29} />
            Traceguard <span>{peer ? "Review desk" : "Task desk"}</span>
          </div>
          <a href={link} target="_blank" rel="noreferrer">
            {peer ? "Task desk" : "Review desk"}
            <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main className="wrap">
        {children}
        <details className="panel agent">
          <summary>
            Agent chat <small>Optional · uses your model provider</small>
          </summary>
          {chat}
        </details>
        <footer>
          Controlled demo · Synthetic data only · Reset by reloading the page
        </footer>
      </main>
    </>
  );
}
