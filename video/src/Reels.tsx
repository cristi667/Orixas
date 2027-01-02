/* Reels fără voce, tăiate pe ritm: o bătaie = 15 cadre. Textul stă în zona sigură: 230 px sus, 420 px jos, 120 px în dreapta. */
import { Audio } from "@remotion/media";
import type { CSSProperties, FC, ReactNode } from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { big, C, clamp, ease, Logo, pop, Strike } from "./sablon";

const BEAT = 15;
const num: CSSProperties = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

/** Titlu care intră pe cuvinte. `now` îl arată din primul cadru, pentru copertă. */
const Title: FC<{ children: string; size?: number; color?: string; now?: boolean; at?: number; top?: number }> = ({ children, size = 150, color = "#fff", now, at = 0, top = 240 }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ ...big, position: "absolute", left: 80, right: 110, top, fontSize: size, color, textWrap: "balance", lineHeight: 0.95 }}>
      {children.split(" ").map((word, i) => {
        const s = now ? -20 : at + i * 2;
        return <span key={i} style={{ display: "inline-block", marginRight: "0.22em", opacity: interpolate(frame, [s, s + 2], [0, 1], clamp), scale: interpolate(frame, [s, s + 9], [1.35, 1], pop) }}>{word}</span>;
      })}
    </div>
  );
};

const Slam: FC<{ at: number; children: ReactNode; style?: CSSProperties }> = ({ at, children, style }) => {
  const frame = useCurrentFrame();
  return <span style={{ display: "inline-block", ...style, opacity: frame >= at ? 1 : 0, scale: interpolate(frame, [at, at + 12], [1.9, 1], pop) }}>{children}</span>;
};

const Ring: FC<{ at: number; children: ReactNode }> = ({ at, children }) => {
  const frame = useCurrentFrame();
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      {children}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", left: "-11%", top: "-30%", width: "122%", height: "160%", overflow: "visible" }}>
        <path d="M62 6C30 0 3 22 3 52c0 30 26 44 52 43 26-1 43-18 42-46C96 20 74 6 40 10" fill="none" stroke={C.red} strokeWidth={10} strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} style={{ opacity: frame >= at ? 1 : 0, clipPath: `inset(-20% ${interpolate(frame, [at, at + 9], [100, -20], clamp)}% -20% -20%)` }} />
      </svg>
    </span>
  );
};

const Row: FC<{ label: string; children: ReactNode; sum?: boolean; at?: number }> = ({ label, children, sum, at = -20 }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 30, minHeight: 124, borderTop: `${sum ? 5 : 2}px solid ${sum ? C.ink : C.rule}`, fontSize: 52, fontWeight: sum ? 750 : 500, opacity: interpolate(frame, [at, at + 4], [0, 1], clamp), translate: interpolate(frame, [at, at + 8], ["-50px 0px", "0px 0px"], ease) }}>
      <span style={{ lineHeight: 1.1 }}>{label}</span>
      <span style={{ ...num, fontWeight: 750 }}>{children}</span>
    </div>
  );
};

const Bill: FC<{ name: string; note?: string; top: number; tilt?: number; now?: boolean; children: ReactNode }> = ({ name, note = "Factură fictivă, sume în lei", top, tilt = 0, now, children }) => {
  const frame = useCurrentFrame();
  const s = now ? -20 : 0;
  return (
    <div style={{ position: "absolute", left: 80, width: 890, top, background: "#fff", color: C.ink, padding: "44px 54px 30px", fontFamily: "Archivo", rotate: interpolate(frame, [s, s + 14], ["7deg", `${tilt}deg`], ease), translate: interpolate(frame, [s, s + 14], ["0px 900px", "0px 0px"], ease), scale: interpolate(frame, [0, 90], [1, 1.03], clamp) }}>
      <div style={{ ...big, fontSize: 70 }}>{name}</div>
      <div style={{ fontSize: 38, color: C.soft, margin: "10px 0 26px" }}>{note}</div>
      {children}
    </div>
  );
};

/** Suma veche tăiată, suma nouă lângă ea. */
const Fix: FC<{ old: string; now: string; at: number }> = ({ old, now, at }) => (
  <><Strike at={at}>{old}</Strike><Slam at={at + 8} style={{ ...big, color: C.red, fontSize: 82, marginLeft: 36 }}>{now}</Slam></>
);

const Lead: FC<{ children: ReactNode; top: number; at?: number; color?: string }> = ({ children, top, at = 12, color = "#fff" }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", left: 80, right: 130, top, fontFamily: "Archivo", fontSize: 58, fontWeight: 600, lineHeight: 1.25, color, opacity: interpolate(frame, [at, at + 6], [0, 1], clamp) }}>{children}</div>;
};

const End: FC<{ title: string; children: ReactNode }> = ({ title, children }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Title size={142}>{title}</Title>
      <div style={{ position: "absolute", left: 80, top: 960, scale: interpolate(frame, [14, 28], [0.7, 1], pop), opacity: interpolate(frame, [14, 17], [0, 1], clamp), transformOrigin: "left center" }}>
        <Logo color="#ff5a6e" text="#fff" size={150} />
      </div>
      <Lead top={1170} at={24}><span style={{ fontSize: 76, fontWeight: 750 }}>orixas.app</span><br /><span style={{ color: "#d4d6ea", fontWeight: 450, fontSize: 46 }}>{children}</span></Lead>
    </AbsoluteFill>
  );
};

type Scene = { bg: string; beats: number; el: ReactNode };
type Hit = [sound: "pix" | "bum", frame: number];

/** Scenele vin una după alta; fiecare împinge ecranul de jos în sus. Sunetele se dau în cadre de la începutul scenei. */
const Reel: FC<{ music: string; scenes: (Scene & { hits?: Hit[] })[] }> = ({ music, scenes }) => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {scenes.map((s, i) => {
        const start = from;
        from += s.beats * BEAT;
        return (
          <Sequence key={i} name={`Scena ${i + 1}`} from={start} durationInFrames={s.beats * BEAT + (i < scenes.length - 1 ? 8 : 0)}>
            <Push still={i === 0}><AbsoluteFill style={{ background: s.bg }}>{s.el}</AbsoluteFill></Push>
            {(s.hits ?? []).map(([sound, at], k) => <Sequence key={k} name={sound} from={at} durationInFrames={20}><Audio src={staticFile(`${sound}.wav`)} volume={sound === "pix" ? 0.55 : 0.8} /></Sequence>)}
          </Sequence>
        );
      })}
      <Audio name="Ritm" src={staticFile(`${music}.wav`)} volume={0.55} />
    </AbsoluteFill>
  );
};
const Push: FC<{ still: boolean; children: ReactNode }> = ({ still, children }) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ translate: still ? "0px 0px" : interpolate(frame, [0, 8], ["0px 1920px", "0px 0px"], ease) }}>{children}</AbsoluteFill>;
};

const Countdown: FC<{ from: number }> = ({ from }) => {
  const frame = useCurrentFrame();
  const k = Math.floor((frame - from) / 30);
  if (k < 0 || k > 2) return null;
  const f = (frame - from) % 30;
  return <div style={{ ...big, position: "absolute", left: 80, top: 1230, width: 890, textAlign: "center", fontSize: 280, color: C.red, scale: interpolate(f, [0, 10], [1.5, 1], pop) }}>{3 - k}</div>;
};

const Sum = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{ ...big, ...num, position: "absolute", left: 80, width: 890, top: 470, background: "#fff", color: C.ink, padding: "50px 70px", textAlign: "right", fontSize: 200 }}>
      <Slam at={8}>2.400</Slam><br /><Slam at={23}>+ 504</Slam>
      <div style={{ borderTop: `8px solid ${C.ink}`, margin: "24px 0", scale: `${interpolate(frame, [34, 42], [0, 1], ease)} 1` }} />
      <div style={{ fontSize: 150, opacity: frame >= 40 ? 1 : 0 }}><Strike at={50}>2.900</Strike></div>
      <Slam at={60} style={{ fontSize: 320, color: C.red, transformOrigin: "right center" }}>2.904</Slam>
    </div>
  );
};

export const Factura = () => (
  <Reel music="ritm-factura" scenes={[
    { bg: C.red, beats: 6, hits: [["pix", 20]], el: <><Title size={190} now>Factură respinsă pentru 4 lei</Title><Bill name="Atelier Demo SRL" top={880} tilt={-3} now><Row label="TVA 21%">504,00</Row><Row label="Total" sum><Ring at={20}>2.900,00</Ring></Row></Bill></> },
    { bg: C.desk, beats: 9, hits: [["bum", 45], ["bum", 75], ["bum", 105]], el: <><Title color={C.ink}>Găsești greșeala?</Title><Bill name="Atelier Demo SRL" top={620}><Row label="Fără TVA" at={8}>2.400,00</Row><Row label="TVA 21%" at={14}>504,00</Row><Row label="Total" at={20} sum>2.900,00</Row></Bill><Countdown from={45} /></> },
    { bg: C.red, beats: 8, hits: [["bum", 8], ["bum", 23], ["pix", 50], ["bum", 60]], el: <><Title size={190}>Adună</Title><Sum /></> },
    { bg: C.copy, beats: 6, hits: [["pix", 34]], el: <><Title color={C.ink} size={138}>Totalul trebuie să iasă la leu</Title><Bill name="Ce verifică sistemul" note="Eroarea se numește BR-CO-15" top={740}><Row label="Fără TVA + TVA" at={10}>2.904,00</Row><Row label="Total scris" at={18}><Ring at={34}>2.900,00</Ring></Row></Bill></> },
    { bg: C.ink, beats: 7, hits: [["bum", 14]], el: <End title="Orixas va prinde asta în locul tău">În pregătire. Rezervare gratuită.</End> },
  ]} />
);

const Half: FC<{ top: number; bg: string; color: string; at: number; label: string; rate: string }> = ({ top, bg, color, at, label, rate }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, height: 960, background: bg, color, padding: top ? "70px 80px" : "250px 80px 0" }}>
    <div style={{ fontFamily: "Archivo", fontSize: 62, fontWeight: 650, lineHeight: 1.15 }}>{label}</div>
    <Slam at={at} style={{ ...big, fontSize: 440, transformOrigin: "left center" }}>{rate}</Slam>
  </div>
);

export const Tva = () => (
  <Reel music="ritm-tva" scenes={[
    { bg: C.red, beats: 6, hits: [["pix", 20]], el: <><Title size={190} now>TVA 19% pe factură? Stai.</Title><Bill name="Furnizor Demo SRL" top={880} tilt={-3} now><Row label="Servicii">1.000,00</Row><Row label="TVA"><Ring at={20}>19%</Ring></Row></Bill></> },
    { bg: C.desk, beats: 8, hits: [["pix", 40], ["pix", 62]], el: <><Title color={C.ink} size={138}>Nu te uita la data facturii</Title><Bill name="Furnizor Demo SRL" top={720}><Row label="Data facturii" at={10}><Strike at={40}>5 aug. 2025</Strike></Row><Row label="Data livrării" at={18}><Ring at={62}>28 iul. 2025</Ring></Row></Bill><Lead top={1260} at={72} color={C.ink}>Contează data livrării. Aici, 19% e corect.</Lead></> },
    { bg: C.red, beats: 8, hits: [["bum", 10], ["bum", 45]], el: <><Half top={0} bg={C.desk} color={C.ink} at={10} label="Livrat până la 31 iulie 2025" rate="19%" /><Half top={960} bg={C.red} color="#fff" at={45} label="Livrat de la 1 august 2025, cota standard" rate="21%" /></> },
    { bg: C.copy, beats: 8, hits: [["pix", 40], ["bum", 48]], el: <><Title color={C.ink} size={138}>Serviciu din noiembrie 2026 cu 19%?</Title><Bill name="TVA la 1.000 de lei" note="Cere furnizorului să corecteze factura" top={800}><Row label="Scris, cu 19%" at={10}><Strike at={40}>190,00</Strike></Row><Row label="Corect, cu 21%" at={18}><Slam at={48} style={{ ...big, color: C.red, fontSize: 130 }}>210,00</Slam></Row></Bill></> },
    { bg: C.ink, beats: 8, hits: [["bum", 14]], el: <End title="Orixas va prinde asta în locul tău">În pregătire. Rezervare gratuită.<br />Există și cota redusă, de 11%.</End> },
  ]} />
);

const Drop = () => {
  const frame = useCurrentFrame();
  /* Prima clipă arată suma întreagă, apoi cade. */
  const v = interpolate(frame, [22, 46], [136.5, 73.5], ease);
  return <div style={{ ...big, ...num, position: "absolute", left: 80, width: 890, top: 1010, background: "#fff", color: frame > 22 ? C.red : C.ink, fontSize: 260, padding: "50px 54px", scale: interpolate(frame, [46, 50, 60], [1, 1.07, 1], clamp) }}>{v.toFixed(2).replace(".", ",")}<div style={{ fontFamily: "Archivo", fontSize: 46, fontWeight: 550, fontStretch: "100%", letterSpacing: 0, color: C.soft, marginTop: 18 }}>lei TVA, exemplu fictiv</div></div>;
};

const Tap = () => {
  const frame = useCurrentFrame();
  const on = frame >= 45;
  const btn: CSSProperties = { flex: 1, textAlign: "center", padding: "50px 0", fontFamily: "Archivo", fontWeight: 750, fontSize: 66 };
  return (
    <>
      <div style={{ position: "absolute", left: 80, width: 890, top: 1180, display: "flex", gap: 36 }}>
        <div style={{ ...btn, background: on ? C.ink : "#fff", color: on ? "#fff" : C.ink, scale: interpolate(frame, [41, 45, 53], [1, 0.9, 1], clamp) }}>{on ? "Aprobat" : "Aprob"}</div>
        <div style={{ ...btn, boxShadow: "inset 0 0 0 5px #fff", color: "#fff", opacity: on ? 0.45 : 1 }}>Resping</div>
      </div>
      <div style={{ position: "absolute", left: 250, top: 1270, width: 90, height: 90, borderRadius: "50%", background: "rgba(219,15,44,.55)", border: "6px solid #fff", opacity: interpolate(frame, [26, 30, 52, 58], [0, 1, 1, 0], clamp), translate: interpolate(frame, [26, 42], ["420px 300px", "0px 0px"], ease) }} />
    </>
  );
};

const mark = (at: number, text: string) => <Slam at={at} style={{ color: C.red }}>{text}</Slam>;

export const Orixas = () => (
  <Reel music="ritm-orixas" scenes={[
    { bg: C.red, beats: 6, hits: [["pix", 22], ["bum", 46]], el: <><Title size={178} now>Ai plătit 136 de lei TVA. Recuperezi doar 73.</Title><Drop /></> },
    { bg: C.desk, beats: 9, hits: [["pix", 30], ["pix", 60], ["bum", 90]], el: <><Title color={C.ink} size={138}>Pe factură nu scrie nicăieri</Title><Bill name="Benzinăria Demo SRL" top={620}><Row label="Motorină, și personal" at={8}><Fix old="84,00" now="42,00" at={30} /></Row><Row label="Vin, protocol" at={14}><Fix old="21,00" now="0,00" at={60} /></Row><Row label="Hârtie A4" at={20}>31,50</Row><Row label="TVA dedus" at={26} sum><Fix old="136,50" now="73,50" at={84} /></Row></Bill></> },
    { bg: C.copy, beats: 8, hits: [["pix", 30], ["pix", 45], ["pix", 60]], el: <><Title color={C.ink} size={138}>Orixas va lua singur facturile din SPV</Title><Bill name="Facturi primite" note="Exemplu fictiv" top={800}><Row label="Benzinăria Demo" at={8}>{mark(30, "42 lei TVA")}</Row><Row label="Furnizor Demo" at={14}>{mark(45, "TVA 19%")}</Row><Row label="Papetăria Demo" at={20}><Slam at={60}>În regulă</Slam></Row></Bill></> },
    { bg: C.red, beats: 7, hits: [["bum", 45]], el: <><Title size={190}>Greșeala, suma și legea</Title><Lead top={850}>Art. 298, Codul fiscal: la mașina folosită și personal deduci 50%.</Lead><Tap /></> },
    { bg: C.ink, beats: 10, hits: [["bum", 14]], el: <End title="Rezervi gratuit, înainte de lansare">Produs în pregătire. Fără card.<br />Plătești abia după lansare,<br />doar dacă activezi abonamentul.</End> },
  ]} />
);

export const Contract = () => (
  <Reel music="ritm-orixas" scenes={[
    { bg: C.red, beats: 6, hits: [["pix", 22]], el: <><Title size={178} now>Contractul spune 50. Factura spune 60.</Title><Bill name="Curățenie Demo SRL" note="Factură fictivă, lei pe oră" top={990} tilt={-3} now><Row label="Preț pe factură"><Ring at={22}>60,00</Ring></Row><Row label="Preț în contract">50,00</Row></Bill></> },
    { bg: C.desk, beats: 9, hits: [["bum", 60], ["pix", 68]], el: <><Title color={C.ink} size={138}>La 36 de ore, atât plătești în plus</Title><Bill name="Curățenie Demo SRL" note="Exemplu fictiv, lei cu TVA 21%" top={740}><Row label="Facturat" at={10}>2.613,60</Row><Row label="După contract" at={24}>2.178,00</Row><Row label="În plus" at={40} sum><Slam at={60} style={{ ...big, color: C.red, fontSize: 130 }}>435,60</Slam></Row></Bill></> },
    { bg: C.copy, beats: 8, hits: [["pix", 30], ["pix", 45], ["pix", 60]], el: <><Title color={C.ink} size={138}>Orixas va compara factura cu contractul tău</Title><Bill name="Facturi primite" note="Exemplu fictiv" top={800}><Row label="Curățenie Demo" at={8}>{mark(30, "+435,60 lei")}</Row><Row label="Lemn Demo" at={14}>{mark(45, "Peste contract")}</Row><Row label="Papetăria Demo" at={20}><Slam at={60}>În regulă</Slam></Row></Bill></> },
    { bg: C.red, beats: 7, hits: [["bum", 45]], el: <><Title size={170}>Mesajul către furnizor va fi deja scris</Title><Lead top={930}>Tu îl aprobi. Factura rămâne pe listă până vine cea corectă.</Lead><Tap /></> },
    { bg: C.ink, beats: 10, hits: [["bum", 14]], el: <End title="Rezervi gratuit, înainte de lansare">Produs în pregătire. Fără card.<br />Plătești abia după lansare,<br />doar dacă activezi abonamentul.</End> },
  ]} />
);

export const Urmarire = () => (
  <Reel music="ritm-factura" scenes={[
    { bg: C.red, beats: 6, hits: [["pix", 22]], el: <><Title size={172} now>Ai găsit greșeala. Cine o urmărește?</Title><Bill name="Curățenie Demo SRL" note="Exemplu fictiv" top={990} tilt={-3} now><Row label="Mesaj trimis">5 ianuarie</Row><Row label="Răspuns"><Ring at={22}>niciunul</Ring></Row></Bill></> },
    { bg: C.desk, beats: 9, hits: [["bum", 15], ["bum", 45], ["bum", 75]], el: <><Title color={C.ink} size={138}>Scrii. Aștepți. Uiți.</Title><Bill name="Curățenie Demo SRL" note="Factură cu 435,60 lei în plus" top={620}><Row label="5 ianuarie" at={15}>Ai scris</Row><Row label="12 ianuarie" at={45}>Fără răspuns</Row><Row label="30 ianuarie" at={75} sum><Slam at={75} style={{ color: C.red }}>Ai plătit-o</Slam></Row></Bill></> },
    { bg: C.copy, beats: 8, hits: [["pix", 30], ["pix", 45], ["pix", 60]], el: <><Title color={C.ink} size={138}>Orixas o va ține pe listă până se rezolvă</Title><Bill name="De urmărit" note="Exemplu fictiv" top={800}><Row label="Curățenie Demo" at={8}>{mark(30, "Fără răspuns")}</Row><Row label="Lemn Demo" at={14}>{mark(45, "De aprobat")}</Row><Row label="Furnizor Demo" at={20}><Slam at={60}>Corectată</Slam></Row></Bill></> },
    { bg: C.red, beats: 6, hits: [["bum", 45]], el: <><Title size={170}>Mesajul va fi deja scris</Title><Lead top={800}>Nimic nu pleacă fără tine.</Lead><Tap /></> },
    { bg: C.ink, beats: 7, hits: [["bum", 14]], el: <End title="Încearcă demo-ul, pe facturi fictive">Produs în pregătire.<br />Demo gratuit, fără cont.</End> },
  ]} />
);

export const REELS = [
  { id: "Urmarire", component: Urmarire, beats: 36 },
  { id: "Contract", component: Contract, beats: 40 },
  { id: "Factura", component: Factura, beats: 36 },
  { id: "Tva", component: Tva, beats: 38 },
  { id: "Orixas", component: Orixas, beats: 40 },
].map((r) => ({ ...r, durationInFrames: r.beats * BEAT }));
