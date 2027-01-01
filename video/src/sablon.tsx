/* Piesele comune ale videourilor Orixas: culori, subtitrări, pixul roșu, sigla. */
import type { CSSProperties, FC, ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export const C = { ink: "#15173d", soft: "#50536f", red: "#db0f2c", copy: "#ffe3e3", desk: "#eceef5", rule: "#c9ccdb" };
export const big: CSSProperties = { fontFamily: "Archivo", fontStretch: "72%", fontWeight: 800, lineHeight: 0.98, letterSpacing: "-0.012em" };
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const pop = { ...clamp, easing: Easing.spring({ damping: 14, stiffness: 170, mass: 0.7 }) };
export const ease = { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) };

export type Cue = { text: string; from: number; to: number };

/** Textul vorbit, mare, cuvânt cu cuvânt. */
export const Captions: FC<{ cues: Cue[]; color: (i: number) => string; top?: number }> = ({ cues, color, top = 270 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const i = cues.findLastIndex((c) => t >= c.from - 0.05);
  if (i < 0) return null;
  const cue = cues[i];
  const words = cue.text.split(" ");
  const total = words.reduce((n, w) => n + w.length + 1, 0);
  let before = 0;
  return (
    <div style={{ ...big, position: "absolute", top, left: 80, right: 100, fontSize: cue.text.length > 30 ? 112 : 132, color: color(i), textWrap: "balance" }}>
      {words.map((word, k) => {
        /* Primul cuvânt apare din prima clipă, ca postarea să nu înceapă goală. */
        const at = cue.from + (before / total) * (cue.to - cue.from) * 0.92;
        before += word.length + 1;
        const start = i === 0 && k < 3 ? -10 : at * fps - 3;
        return (
          <span key={k} style={{ display: "inline-block", marginRight: "0.22em", opacity: interpolate(frame, [start, start + 3], [0, 1], clamp), translate: interpolate(frame, [start, start + 5], ["0px 26px", "0px 0px"], ease) }}>
            {word}
          </span>
        );
      })}
    </div>
  );
};

/** O linie de pix care se desenează peste conținut. */
export const Strike: FC<{ at: number; children: ReactNode }> = ({ at, children }) => {
  const frame = useCurrentFrame();
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      {children}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", left: "-8%", top: "5%", width: "116%", height: "90%", overflow: "visible", clipPath: `inset(-50% ${interpolate(frame, [at, at + 9], [110, -10], clamp)}% -50% -10%)` }}>
        <path d="M2 66C30 50 60 44 98 28" fill="none" stroke={C.red} strokeWidth={13} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
};

export const Logo: FC<{ color: string; text: string; size?: number }> = ({ color, text, size = 110 }) => (
  <div style={{ ...big, display: "flex", alignItems: "center", gap: size * 0.2, fontSize: size, color: text }}>
    <svg viewBox="0 0 48 40" width={size * 1.25}>
      <path d="M30 7C23 2 10 4 6 14c-4 11 4 21 14 20 11-1 17-11 13-20-3-7-11-10-18-7M15 19l7 7L45 3" fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    Orixas
  </div>
);
