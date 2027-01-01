import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import cues from "./motorina.json";
import { big, C, Captions, clamp, ease, Logo, pop, Strike } from "./sablon";

const Row = ({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "26px 0", borderTop: `${strong ? 5 : 2}px solid ${strong ? C.ink : C.rule}`, fontSize: 50, fontWeight: strong ? 750 : 450 }}>
    <span>{label}</span>
    <span style={{ fontVariantNumeric: "tabular-nums" }}>{children}</span>
  </div>
);

const Receipt = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (i: number) => Math.round(cues[i].from * fps);
  const strike = at(4) + 34;
  const answer = at(5) + 8;
  /* Zoom pe rândul cu TVA cât timp vorbim despre el, apoi înapoi la toată factura. */
  const zoom = [at(1), at(1) + 10, at(6), at(6) + 12];
  return (
    <div
      style={{
        position: "absolute", left: 90, top: 770, width: 900, background: "#fff", color: C.ink, padding: "44px 56px 50px", fontFamily: "Archivo",
        transformOrigin: "85% 62%",
        translate: interpolate(frame, [0, 14], ["0px 260px", "0px 0px"], ease),
        rotate: interpolate(frame, [0, 14, zoom[0], zoom[1], zoom[2], zoom[3]], ["5deg", "-2deg", "-2deg", "0deg", "0deg", "-2deg"], ease),
        scale: interpolate(frame, zoom, [1, 1.13, 1.13, 0.96], ease),
      }}
    >
      <div style={{ ...big, fontSize: 68 }}>Benzinăria Demo SRL</div>
      <div style={{ fontSize: 38, color: C.soft, margin: "10px 0 30px" }}>Factură fictivă, sume în lei</div>
      <Row label="Motorină, 62,5 l">400,00</Row>
      <div style={{ background: C.copy, backgroundSize: `${interpolate(frame, [at(1) + 4, at(1) + 16], [0, 100], ease)}% 100%`, backgroundImage: `linear-gradient(${C.copy}, ${C.copy})`, backgroundColor: "#fff", backgroundRepeat: "no-repeat", margin: "0 -24px", padding: "0 24px" }}>
        <Row label="TVA 21%">
          <span style={{ fontSize: 76, fontWeight: 800 }}>
            <Strike at={strike}>84,00</Strike>
          </span>
        </Row>
      </div>
      <div style={{ height: interpolate(frame, [answer - 4, answer + 4], [0, 190], ease), overflow: "visible", display: "flex", justifyContent: "flex-end", alignItems: "center" }}>
        <span style={{ ...big, color: C.red, fontSize: 168, opacity: frame >= answer ? 1 : 0, scale: interpolate(frame, [answer, answer + 14], [1.8, 1], pop), transformOrigin: "right center" }}>42,00</span>
      </div>
      <Row label="Total" strong>484,00</Row>
    </div>
  );
};

const Weekend = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 800, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 12, background: "#fff", padding: 30, scale: interpolate(frame, [0, 12], [0.8, 1], pop) }}>
      {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => {
        const free = i > 4;
        const on = interpolate(frame, [26 + i * 2, 32 + i * 2], [0, 1], clamp);
        return (
          <div key={i} style={{ ...big, height: 300, display: "grid", placeItems: "center", fontSize: 110, color: free && on > 0.5 ? "#fff" : C.ink, background: free && on > 0.5 ? C.red : C.desk, scale: free ? 1 + Math.sin(on * Math.PI) * 0.18 : 1 }}>
            {d}
          </div>
        );
      })}
      <div style={{ gridColumn: "1 / -1", fontFamily: "Archivo", fontSize: 48, fontWeight: 650, color: C.ink, paddingTop: 16, opacity: interpolate(frame, [40, 48], [0, 1], clamp) }}>Nu e folosită doar pentru firmă.</div>
    </div>
  );
};

const End = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink, translate: interpolate(frame, [0, 10], ["0px 1920px", "0px 0px"], ease) }}>
      <div style={{ position: "absolute", left: 80, top: 860, display: "grid", gap: 60 }}>
        <div style={{ background: "#fff", padding: "48px 56px", width: 860, scale: interpolate(frame, [8, 22], [0.8, 1], pop) }}>
          <div style={{ fontFamily: "Archivo", fontSize: 46, color: C.soft }}>Deduci acum</div>
          <div style={{ ...big, fontSize: 190, color: C.red }}>{Math.round(interpolate(frame, [14, 44], [0, 42], clamp))},00 lei</div>
        </div>
        <Logo color="#ff5a6e" text="#fff" size={130} />
        <div style={{ fontFamily: "Archivo", fontSize: 50, color: "#fff", fontWeight: 600, lineHeight: 1.3 }}>orixas.app/calculator-tva<br /><span style={{ color: "#d4d6ea", fontWeight: 400, fontSize: 40 }}>Art. 298, Codul fiscal. Calcul orientativ.</span></div>
      </div>
    </AbsoluteFill>
  );
};

export const Motorina = () => {
  const { fps } = useVideoConfig();
  const at = (i: number) => Math.round(cues[i].from * fps);
  return (
    <AbsoluteFill style={{ background: C.red }}>
      <Sequence name="Factura" durationInFrames={at(3)}><Receipt /></Sequence>
      <Sequence name="Weekend" from={at(3)} durationInFrames={at(4) - at(3)}><AbsoluteFill style={{ background: C.copy }} /><Weekend /></Sequence>
      <Sequence name="Corectura" from={at(4)} durationInFrames={at(7) + 12 - at(4)}><Sequence from={-at(4)}><Receipt /></Sequence></Sequence>
      <Sequence name="Final" from={at(7)}><End /></Sequence>
      <Captions cues={cues} color={(i) => (i === 3 ? C.ink : "#fff")} />
      <Audio name="Voce" src={staticFile("motorina.wav")} />
      <Sequence name="Pix" from={at(4) + 34} durationInFrames={20}><Audio src={staticFile("pix.wav")} volume={0.5} /></Sequence>
      <Sequence name="Bum" from={at(5) + 8} durationInFrames={20}><Audio src={staticFile("bum.wav")} volume={0.7} /></Sequence>
    </AbsoluteFill>
  );
};
