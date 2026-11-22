import { Check, Mail } from "lucide-react";

export type SendState = "idle" | "flying" | "sending" | "sent" | "error";

const CONFETTI = [
  { x: -46, y: -40, c: "bg-caramel" },
  { x: 40, y: -52, c: "bg-milk" },
  { x: 60, y: -10, c: "bg-caramel" },
  { x: -60, y: -6, c: "bg-milk" },
  { x: -34, y: 42, c: "bg-caramel" },
  { x: 38, y: 40, c: "bg-milk" },
  { x: 0, y: -62, c: "bg-caramel" },
  { x: 8, y: 54, c: "bg-milk" },
];

export function SendButton({
  state,
  disabled,
}: {
  state: SendState;
  disabled?: boolean;
}) {
  const label =
    state === "idle"
      ? "Send"
      : state === "flying"
        ? "Whoosh"
        : state === "sending"
          ? "Your email is being sent"
          : state === "sent"
            ? "Sent! We'll be in touch"
            : "Try again";

  const busy = state === "flying" || state === "sending";

  return (
    <button
      type="submit"
      disabled={disabled || busy || state === "sent"}
      aria-live="polite"
      data-state={state}
      className={[
        "group relative inline-flex items-center gap-3 font-bold text-base px-7 py-3.5 rounded-full ring-1 overflow-visible",
        "transition-[background-color,transform,box-shadow] duration-500",
        state === "sent"
          ? "bg-success text-milk ring-success/30 shadow-glow"
          : state === "error"
            ? "bg-destructive text-destructive-foreground ring-destructive/30 animate-shake"
            : "bg-terracotta text-milk ring-terracotta/30 hover:shadow-glow",
        state === "idle" ? "squish" : "",
        busy ? "cursor-wait" : "",
      ].join(" ")}
    >
      {/* Ripple burst on click */}
      {state === "flying" && (
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-milk/40 animate-ripple pointer-events-none"
        />
      )}

      {/* Confetti on sent */}
      {state === "sent" && (
        <span aria-hidden="true" className="absolute inset-0 pointer-events-none">
          {CONFETTI.map((p, i) => (
            <span
              key={i}
              className={`absolute left-1/2 top-1/2 size-2 rounded-full ${p.c} animate-confetti`}
              style={
                {
                  "--cx": `${p.x}px`,
                  "--cy": `${p.y}px`,
                  animationDelay: `${i * 30}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}

      <span
        key={label}
        className="relative z-10 animate-rise whitespace-nowrap"
        style={{ animationDuration: "0.4s" }}
      >
        {label}
      </span>

      {/* Icon stage */}
      <span className="relative z-10 grid size-6 place-items-center">
        {/* Speed lines while flying */}
        {state === "flying" && (
          <span
            aria-hidden="true"
            className="absolute right-full mr-1 flex flex-col gap-1 items-end"
          >
            <span className="h-0.5 w-5 rounded-full bg-milk/80 animate-speedline" />
            <span
              className="h-0.5 w-7 rounded-full bg-milk/80 animate-speedline"
              style={{ animationDelay: "0.1s" }}
            />
            <span
              className="h-0.5 w-4 rounded-full bg-milk/80 animate-speedline"
              style={{ animationDelay: "0.2s" }}
            />
          </span>
        )}

        {(state === "idle" || state === "flying" || state === "error") && (
          <Mail
            className={[
              "size-5 transition-transform duration-300",
              state === "idle"
                ? "group-hover:-rotate-12 group-hover:translate-x-1 group-hover:scale-110"
                : "",
              state === "flying" ? "animate-fly" : "",
            ].join(" ")}
          />
        )}

        {state === "sending" && (
          <span className="relative size-5" aria-hidden="true">
            <span className="absolute inset-0 rounded-full border-2 border-milk/30" />
            <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-milk animate-spin" />
            <span
              className="absolute inset-[5px] rounded-full bg-milk/80 animate-blink"
              style={{ animationDuration: "0.7s" }}
            />
          </span>
        )}

        {state === "sent" && (
          <span className="animate-pop grid place-items-center">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" className="stroke-milk/40" strokeWidth="2" />
              <path
                d="M7 12.5l3.2 3.2L17 9"
                className="stroke-milk animate-draw"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="20"
                strokeDashoffset="20"
              />
            </svg>
          </span>
        )}
      </span>

      {/* keep Check import meaningful for screen readers */}
      {state === "sent" && <Check className="sr-only" />}
    </button>
  );
}
