import { useEffect, useState } from "react";
import { fmtDuration } from "./ui";

export function CallTimer({ since }: { since: number | null }) {
  const [, setT] = useState(0);
  useEffect(() => { const h = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(h); }, []);
  return <span className="tabular-nums">{since ? fmtDuration(Date.now() - since) : "0:00"}</span>;
}
