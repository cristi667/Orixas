import { loadFont } from "@remotion/fonts";
import { cancelRender, Composition, continueRender, delayRender, staticFile } from "remotion";
import cues from "./motorina.json";
import { Motorina } from "./Motorina";
import { REELS } from "./Reels";

const wait = delayRender("Fonturi");
const font = (file: string, unicodeRange: string) =>
  loadFont({ family: "Archivo", url: staticFile(file), weight: "100 900", stretch: "62% 125%", unicodeRange });
Promise.all([
  font("archivo-latin-wdth-normal.woff2", "U+0000-00FF, U+2000-206F, U+2212"),
  font("archivo-latin-ext-wdth-normal.woff2", "U+0100-02BA, U+1E00-1E9F"),
])
  .then(() => continueRender(wait))
  .catch(cancelRender);

const FPS = 30;
const end = cues[cues.length - 1].to;

export const Root = () => (
  <>
    <Composition id="Motorina" component={Motorina} width={1080} height={1920} fps={FPS} durationInFrames={Math.ceil((end + 1.4) * FPS)} />
    {REELS.map(({ beats, ...r }) => <Composition key={r.id} {...r} width={1080} height={1920} fps={FPS} />)}
  </>
);
