import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";

const TIPS = [
  "Use the STAR method for behavioural questions: Situation, Task, Action, Result.",
  "Define the term, explain how it works, then give a real example. That structure scores well.",
  "It is fine to say what you don't know, then explain how you would find out.",
  "State your assumptions before solving a problem. Interviewers love that.",
  "Clarity beats length. A focused answer is stronger than a rambling one.",
  "Mention trade-offs. Saying when NOT to use something shows real understanding.",
];

export function LoadingScreen({ title, subtitle }: { title: string; subtitle?: string }) {
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => {
    const id = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 4500);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
      <div className="bg-brand-gradient float grid h-20 w-20 place-items-center rounded-3xl text-white shadow-lg" aria-hidden>
        <span className="flex gap-1.5"><span className="dot !bg-white" /><span className="dot !bg-white" /><span className="dot !bg-white" /></span>
      </div>
      <h2 className="mt-6 text-2xl font-bold">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      <div className="shimmer mt-6 h-1.5 w-56 rounded-full" aria-hidden />
      <div className="card-shadow mt-8 flex items-start gap-3 rounded-card border border-line bg-surface p-4 text-left text-sm">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
        <p><span className="font-semibold">Interview tip: </span>{TIPS[tip]}</p>
      </div>
    </div>
  );
}
