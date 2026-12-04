import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/Fredoka";
import timeline from "../public/timeline.json";

const { fontFamily } = loadFont();

// ---------------------------------------------------------------- timeline (s), built by audio/build_audio.py
const T = timeline.t;
const D = timeline.dur as Record<string, number>;
type Cue = { start: number; end: number; value: string };
const LINES = timeline.cues as Record<string, { start: number; cues: Cue[] }>;
export const TOTAL_SECONDS = T.finish;
const OLD_FRAMES = 438;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.inOut(Easing.cubic);
const pop = Easing.out(Easing.back(1.8));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, a: number, b: number, e = ease) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: e });
// in over [a, a+d], out over [b-d2, b]
const window_ = (t: number, a: number, b: number, d = 0.8, d2 = 0.4, e = pop) =>
  Math.min(ramp(t, a, a + d, e), 1 - ramp(t, b - d2, b));

const keys = (t: number, k: [number, number][]) =>
  interpolate(
    t,
    k.map((x) => x[0]),
    k.map((x) => x[1]),
    { ...clamp, easing: ease }
  );

const blinkAt = (t: number, times: number[], dur = 0.2) => {
  let v = 0;
  for (const b of times) {
    const d = Math.abs(t - b) / (dur / 2);
    if (d < 1) v = Math.max(v, 1 - d * d);
  }
  return v;
};

// ---------------------------------------------------------------- glitch level
const glitchLevel = (t: number) => {
  const g = T.glitchStart;
  const main = interpolate(t, [g, g + 0.6, g + 0.65, g + 1.2, T.swapEnd, T.glitchEnd], [0, 0.45, 1, 1, 0.7, 0], clamp);
  const blips = [1.35, 5.2, 7.1, T.robotIn + 0.05].reduce((m, b) => Math.max(m, t > b && t < b + 0.12 ? 0.35 : 0), 0);
  return Math.max(main, blips);
};

// ---------------------------------------------------------------- visemes
type Mouth = { open: number; width: number; round: number; teeth: number };
const VISEME: Record<string, Mouth> = {
  X: { open: 0.14, width: 1, round: 0, teeth: 1 }, // the original's parted, teeth-showing rest
  A: { open: 0, width: 0.95, round: 0, teeth: 0 },
  B: { open: 0.24, width: 1.03, round: 0, teeth: 1 },
  C: { open: 0.5, width: 1, round: 0, teeth: 1 },
  D: { open: 0.85, width: 1.04, round: 0, teeth: 1 },
  E: { open: 0.5, width: 0.88, round: 0.5, teeth: 0.6 },
  F: { open: 0.28, width: 0.75, round: 0.95, teeth: 0.3 },
  G: { open: 0.16, width: 1, round: 0, teeth: 1 },
  H: { open: 0.42, width: 1, round: 0, teeth: 1 },
};
const mixMouth = (a: Mouth, b: Mouth, k: number): Mouth => ({
  open: lerp(a.open, b.open, k),
  width: lerp(a.width, b.width, k),
  round: lerp(a.round, b.round, k),
  teeth: lerp(a.teeth, b.teeth, k),
});
const mouthAt = (t: number): Mouth => {
  for (const line of Object.values(LINES)) {
    const tt = t - line.start;
    const cues = line.cues;
    if (tt < 0 || tt > cues[cues.length - 1].end) continue;
    const i = cues.findIndex((c) => tt >= c.start && tt < c.end);
    if (i < 0) return VISEME.X;
    const cur = VISEME[cues[i].value] ?? VISEME.X;
    const prev = i > 0 ? VISEME[cues[i - 1].value] ?? VISEME.X : VISEME.X;
    return mixMouth(prev, cur, Math.min(1, (tt - cues[i].start) / 0.06));
  }
  return VISEME.X;
};

// ---------------------------------------------------------------- face state over time
type FaceState = {
  t: number;
  blink: number;
  wink: number;
  lookX: number;
  lookY: number;
  happy: number;
  heart: number;
  glow: number;
  smile: number;
  mouth: Mouth;
};
const faceState = (t: number): FaceState => {
  const F = T.finale;
  return {
    t,
    mouth: mouthAt(t),
    blink: blinkAt(t, [
      T.back + 0.1, T.bday - 0.5, F + 3.7, F + 6.6, T.q1 + 1.6, T.q2 + 2.0, T.now + 3.2,
      T.o1 + 3.0, T.o2 + 3.5, T.o3 + 3.6, T.end + 2.2, T.end + 4.6,
    ]),
    wink: blinkAt(t, [F + 5.3], 0.45),
    lookX: keys(t, [
      [T.swapEnd, 0], [F + 2.0, 0], [F + 2.3, 0.5], [F + 3.0, 0.5], [F + 3.3, -0.5], [F + 4.1, -0.5], [F + 4.4, 0],
      [T.o2 + 1.0, 0], [T.o2 + 1.3, -0.6], [T.o2 + 2.6, -0.6], [T.o2 + 2.9, 0],
    ]),
    lookY: keys(t, [
      [T.swapEnd, 0.4], [T.back + 0.2, 0],
      [T.now + 1.4, 0], [T.now + 1.7, 0.8], [T.now + 3.0, 0.8], [T.now + 3.3, 0],
      [T.o3 + 1.2, 0], [T.o3 + 1.5, -0.8], [T.o3 + 3.0, -0.8], [T.o3 + 3.3, 0],
    ]),
    happy: keys(t, [[T.bday, 0], [T.bday + 0.3, 0.35], [F, 0.35], [F + 0.5, 0.12], [T.partyEnd - 0.5, 0.12], [T.partyEnd, 0]]),
    heart: keys(t, [[F + 1.0, 0], [F + 1.5, 1], [T.partyEnd - 0.9, 1], [T.partyEnd - 0.4, 0]]),
    glow: keys(t, [[T.o3 + 0.8, 0], [T.o3 + 1.6, 1], [T.choice - 0.5, 1], [T.choice, 0]]),
    smile: keys(t, [[T.swapEnd, 0.1], [T.bday, 0.3], [F, 0.3], [F + 0.6, 1], [T.partyEnd, 1], [T.partyEnd + 0.6, 0.35]]),
  };
};

// ---------------------------------------------------------------- old face (the 2024 screen)
const OldFace: React.FC<{ t: number }> = ({ t }) => {
  const idx = (Math.floor(t * 15) % OLD_FRAMES) + 1;
  const eyes = staticFile(`old_eyes/${String(idx).padStart(4, "0")}.png`);
  const speaking = t >= T.oldSpeak && t < T.oldSpeakEnd;
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Img src={eyes} style={{ position: "absolute", left: 0, top: 0, width: 450, height: 260 }} />
      <Img src={eyes} style={{ position: "absolute", left: 550, top: 0, width: 450, height: 260 }} />
      <Img src={staticFile(speaking ? "mouth1.png" : "mouth3.png")} style={{ position: "absolute", left: 400, top: 300 }} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- new face, drawn in the original's flat style
const heartPath =
  "M0,18 C-6,12 -34,-4 -34,-22 C-34,-36 -22,-44 -12,-44 C-4,-44 0,-38 0,-32 C0,-38 4,-44 12,-44 C22,-44 34,-36 34,-22 C34,-4 6,12 0,18 Z";

const FaceDefs: React.FC = () => (
  <defs>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0%" stopColor="#d8673f" />
      <stop offset="100%" stopColor="#8a2a1a" />
    </linearGradient>
    <radialGradient id="iris">
      <stop offset="0%" stopColor="#7fe8ff" />
      <stop offset="78%" stopColor="#7fe8ff" />
      <stop offset="84%" stopColor="#1cc2f7" />
      <stop offset="100%" stopColor="#0b8fd8" />
    </radialGradient>
    <radialGradient id="irisGlow">
      <stop offset="0%" stopColor="#ffffff" />
      <stop offset="78%" stopColor="#bff6ff" />
      <stop offset="100%" stopColor="#1cc2f7" />
    </radialGradient>
    <linearGradient id="pupil" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#000000" />
      <stop offset="55%" stopColor="#060101" />
      <stop offset="100%" stopColor="#6a1d0f" />
    </linearGradient>
    <linearGradient id="lip" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stopColor="#ec5a3e" />
      <stop offset="100%" stopColor="#b2291c" />
    </linearGradient>
    <linearGradient id="tooth" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#fbf8ef" />
      <stop offset="100%" stopColor="#d9cfb8" />
    </linearGradient>
    <filter id="glowF" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="8" result="b" />
      <feMerge>
        <feMergeNode in="b" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
);

const Eye: React.FC<{ id: string; cx: number; cy: number; s: FaceState; extraBlink?: number }> = ({ id, cx, cy, s, extraBlink = 0 }) => {
  const blink = Math.max(s.blink, extraBlink);
  const inner = "M-200,0 Q0,-196 200,0 Q0,196 -200,0 Z";
  const outer = "M-222,0 Q0,-250 222,0 Q0,250 -222,0 Z"; // lens-shaped rim, thick top & bottom like the original
  const ix = s.lookX * 70;
  const iy = s.lookY * 26;
  return (
    <g transform={`translate(${cx},${cy})`}>
      <defs>
        <clipPath id={`clip-${id}`}>
          <path d={inner} />
        </clipPath>
      </defs>
      <path d={outer} fill="url(#rim)" />
      <g clipPath={`url(#clip-${id})`}>
        <path d={inner} fill="#f2f2f0" />
        <g transform={`translate(${ix},${iy})`}>
          <circle r={114} fill="none" stroke="#4cb9ea" strokeWidth={3} />
          <circle r={106} fill="none" stroke="#4cb9ea" strokeWidth={2} opacity={0.8} />
          <circle r={95} fill={s.glow > 0.01 ? "url(#irisGlow)" : "url(#iris)"} filter={s.glow > 0.01 ? "url(#glowF)" : undefined} />
          <circle r={74} fill="url(#pupil)" opacity={1 - s.heart} />
          <circle cx={30} cy={-8} r={3} fill="#c98070" opacity={0.6 * (1 - s.heart)} />
          <circle cx={36} cy={10} r={2} fill="#c98070" opacity={0.5 * (1 - s.heart)} />
          <g opacity={s.heart} transform={`scale(${0.6 + s.heart * 1.0}) translate(0,12)`}>
            <path d={heartPath} fill="#ff2d6f" stroke="#ffd1e0" strokeWidth={2} />
          </g>
        </g>
        {/* upper lid, same colour as the rim */}
        <path d={`M-230,0 Q0,${-200 + 400 * blink} 230,0 L230,-220 L-230,-220 Z`} fill="url(#rim)" />
        {s.happy > 0.01 && <path d={`M-230,30 Q0,${210 - 330 * s.happy} 230,30 L230,220 L-230,220 Z`} fill="url(#rim)" />}
      </g>
      <g opacity={interpolate(blink, [0.7, 0.95], [0, 1], clamp)} stroke="#3a0f07" strokeWidth={9} strokeLinecap="round" fill="none">
        <path d="M-185,5 Q0,95 185,5" />
        <path d="M-120,40 L-140,70 M-40,55 L-45,88 M40,55 L45,88 M120,40 L140,70" />
      </g>
    </g>
  );
};

// Glossy comic lips like mouth3.png: tomato red, dark outline, big front teeth, white gloss specks.
const Lips: React.FC<{ m: Mouth; smile: number }> = ({ m, smile }) => {
  const w = 130 * m.width * (1 - 0.3 * m.round);
  const cl = -smile * 22 + 4; // left corner
  const cr = -smile * 22 - 6; // right corner a bit higher: the original's smirk
  const top = -m.open * 34 + smile * 6;
  const bot = m.open * 92 + 6 + smile * 18;
  const lowOut = 56 + m.open * 80 + smile * 18;
  const upper = `M${-w},${cl} C${-w * 0.6},${-40 - m.round * 6} -26,-52 0,-34 C26,-52 ${w * 0.6},${-40 - m.round * 6} ${w},${cr} Q0,${top} ${-w},${cl} Z`;
  const lower = `M${-w},${cl} C${-w * 0.55},${lowOut} ${w * 0.55},${lowOut} ${w},${cr} Q0,${bot} ${-w},${cl} Z`;
  const opening = `M${-w},${cl} Q0,${top} ${w},${cr} Q0,${bot} ${-w},${cl} Z`;
  const lowMid = (bot / 2 + 0.75 * lowOut) / 2;
  const toothY = top / 2 - 6;
  return (
    <g transform="rotate(-3)">
      <defs>
        <clipPath id="mouthOpen">
          <path d={opening} />
        </clipPath>
      </defs>
      <path d={opening} fill="#1b0604" />
      <g clipPath="url(#mouthOpen)" opacity={m.teeth}>
        {[-56, 56].map((x) => (
          <rect key={x} x={x - 14} y={toothY - 2} width={28} height={22} rx={8} fill="#cfc4ab" stroke="#8f8268" strokeWidth={2} opacity={0.85} />
        ))}
        <rect x={-38} y={toothY} width={37} height={36} rx={10} fill="url(#tooth)" stroke="#a89b80" strokeWidth={2} />
        <rect x={1} y={toothY} width={37} height={36} rx={10} fill="url(#tooth)" stroke="#a89b80" strokeWidth={2} />
        <ellipse cx={0} cy={bot / 2 + 12} rx={w * 0.42} ry={18} fill="#c2453f" />
      </g>
      <path d={upper} fill="url(#lip)" stroke="#5e0d07" strokeWidth={3} strokeLinejoin="round" />
      <path d={lower} fill="url(#lip)" stroke="#5e0d07" strokeWidth={3} strokeLinejoin="round" />
      {/* crease lines */}
      <g stroke="#8e1c10" strokeWidth={2.5} fill="none" opacity={0.7} strokeLinecap="round">
        <path d="M-60,-24 q8,10 4,18" />
        <path d="M40,-26 q-6,10 -2,18" />
        <path d={`M-40,${lowMid + 6} q10,-8 22,-6`} />
        <path d={`M30,${lowMid + 8} q8,-6 20,-4`} />
      </g>
      {/* gloss specks */}
      <g fill="white">
        <ellipse cx={-70} cy={-28} rx={12} ry={3.5} opacity={0.85} transform="rotate(-18 -70 -28)" />
        <ellipse cx={-44} cy={-36} rx={5} ry={2.5} opacity={0.8} />
        <ellipse cx={22} cy={-38} rx={9} ry={3} opacity={0.85} transform="rotate(14 22 -38)" />
        <ellipse cx={62} cy={-30} rx={4} ry={2} opacity={0.7} />
        <ellipse cx={-36} cy={lowMid} rx={20} ry={4.5} opacity={0.75} />
        <ellipse cx={-6} cy={lowMid + 3} rx={6} ry={3} opacity={0.8} />
        <ellipse cx={24} cy={lowMid + 1} rx={10} ry={3.5} opacity={0.7} />
        <ellipse cx={58} cy={lowMid - 6} rx={4} ry={2} opacity={0.6} />
      </g>
    </g>
  );
};

// The whole face in the original 1024x600 screen coordinates.
const FaceGroup: React.FC<{ s: FaceState }> = ({ s }) => {
  const float = Math.sin(s.t * 2.1) * 5;
  return (
    <g transform={`translate(0,${float})`}>
      <Eye id="l" cx={225} cy={130} s={s} />
      <Eye id="r" cx={775} cy={130} s={s} extraBlink={s.wink} />
      <g transform={`translate(520,${425 + float * 0.4}) scale(1.4)`}>
        <Lips m={s.mouth} smile={s.smile} />
      </g>
    </g>
  );
};

// ---------------------------------------------------------------- the robot (what the face lives in)
type RobotProps = { s: FaceState; hull: number; limbs: number; brain: number; t: number; idKey: string };

const Screen: React.FC<{ s: FaceState; idKey: string }> = ({ s, idKey }) => (
  <g>
    <rect x={-280} y={-172} width={560} height={344} rx={16} fill="#141414" stroke="#2c2c2c" strokeWidth={4} />
    <defs>
      <clipPath id={`scr-${idKey}`}>
        <rect x={-256} y={-150} width={512} height={300} />
      </clipPath>
    </defs>
    <g clipPath={`url(#scr-${idKey})`}>
      <rect x={-256} y={-150} width={512} height={300} fill="black" />
      <g transform="translate(-256,-150) scale(0.5)">
        <FaceGroup s={s} />
      </g>
    </g>
    <circle cx={262} cy={160} r={3} fill="#38ff7a" />
  </g>
);

const PiBoard: React.FC<{ brain: number; t: number }> = ({ brain, t }) => (
  <g>
    {/* ribbon cable */}
    <path d="M-110,172 C-110,200 -90,205 -90,228" stroke="#d8d8d8" strokeWidth={26} fill="none" />
    <path d="M-110,172 C-110,200 -90,205 -90,228" stroke="#9a9a9a" strokeWidth={26} fill="none" strokeDasharray="2 4" opacity={0.6} />
    {/* loose jumper wires */}
    <path d="M40,232 C40,190 120,200 150,150 S210,120 230,180" stroke="#ff3b3b" strokeWidth={5} fill="none" />
    <path d="M60,232 C70,200 150,215 175,190 S250,230 240,262" stroke="#222" strokeWidth={5} fill="none" />
    {/* power cable */}
    <path d="M200,410 C260,410 270,470 330,520 S420,560 520,560" stroke="#1a1a1a" strokeWidth={12} fill="none" />
    {/* the board */}
    <rect x={-170} y={225} width={340} height={225} rx={14} fill="#1f7d3e" stroke="#11592a" strokeWidth={3} />
    {[[-152, 243], [152, 243], [-152, 432], [152, 432]].map(([x, y]) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r={9} fill="#e3c26b" stroke="#a88a3a" strokeWidth={2} />
    ))}
    <rect x={-128} y={234} width={256} height={24} rx={3} fill="#111" />
    {Array.from({ length: 20 }).map((_, i) => (
      <g key={i}>
        <circle cx={-120 + i * 12.6} cy={240} r={3} fill="#e3c26b" />
        <circle cx={-120 + i * 12.6} cy={252} r={3} fill="#e3c26b" />
      </g>
    ))}
    <rect x={-95} y={300} width={78} height={78} rx={6} fill="#1b1b1b" stroke="#444" strokeWidth={2} />
    <rect x={-70} y={325} width={28} height={28} rx={3} fill="#2a2a2a" />
    <rect x={5} y={305} width={54} height={36} rx={4} fill="#202020" />
    <rect x={150} y={270} width={62} height={52} rx={4} fill="#c9ced4" stroke="#8a9098" strokeWidth={2} />
    <rect x={150} y={335} width={62} height={52} rx={4} fill="#c9ced4" stroke="#8a9098" strokeWidth={2} />
    <rect x={150} y={398} width={58} height={44} rx={4} fill="#c9ced4" stroke="#8a9098" strokeWidth={2} />
    <rect x={-150} y={395} width={40} height={30} rx={3} fill="#c9ced4" />
    <circle cx={-125} cy={290} r={5} fill="#ff3030" opacity={0.6 + 0.4 * Math.sin(t * 6)} />
    {/* brain-power upgrade: a glowing AI accelerator on the board */}
    {brain > 0.01 && (
      <g opacity={Math.min(1, brain)} transform={`translate(40,365) scale(${0.5 + 0.5 * brain})`}>
        <rect x={-48} y={-38} width={96} height={76} rx={8} fill="#08151c" stroke="#1fd0ff" strokeWidth={3} filter="url(#glowF)" />
        {Array.from({ length: 7 }).map((_, i) => (
          <rect key={i} x={-40 + i * 12} y={-30} width={6} height={60} rx={2} fill="#1fd0ff" opacity={0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 8 + i))} />
        ))}
        <text x={0} y={10} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={30} fill="#bff6ff">
          AI
        </text>
      </g>
    )}
  </g>
);

const Hull: React.FC<{ hull: number; t: number; idKey: string }> = ({ hull, t, idKey }) => {
  if (hull < 0.01) return null;
  const h = Math.min(1.1, hull);
  return (
    <g opacity={Math.min(1, hull * 1.5)}>
      <defs>
        <linearGradient id={`shell-${idKey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f6ecdb" />
          <stop offset="100%" stopColor="#cdb898" />
        </linearGradient>
      </defs>
      {/* body over the board */}
      <g transform={`translate(0,${(1 - h) * 320})`}>
        <rect x={-60} y={200} width={120} height={36} fill="#3b3b3b" />
        <rect x={-235} y={226} width={470} height={256} rx={56} fill={`url(#shell-${idKey})`} stroke="#9c8667" strokeWidth={4} />
        <rect x={-235} y={430} width={470} height={18} fill="#e06a3f" />
        {Array.from({ length: 4 }).map((_, r) =>
          Array.from({ length: 6 }).map((_, c) => <circle key={`${r}-${c}`} cx={-185 + c * 22} cy={280 + r * 22} r={6} fill="#6d5c45" />)
        )}
        <text x={95} y={330} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={44} fill="#e06a3f">
          AI4LUV
        </text>
        <circle cx={185} cy={395} r={9} fill="#1fd0ff" opacity={0.6 + 0.4 * Math.sin(t * 5)} />
      </g>
      {/* head shell around the screen */}
      <g transform={`scale(${lerp(1.5, 1, h)})`}>
        <path
          d="M-264,-225 L264,-225 Q334,-225 334,-155 L334,155 Q334,225 264,225 L-264,225 Q-334,225 -334,155 L-334,-155 Q-334,-225 -264,-225 Z M-258,-152 L258,-152 L258,152 L-258,152 Z"
          fillRule="evenodd"
          fill={`url(#shell-${idKey})`}
          stroke="#9c8667"
          strokeWidth={4}
        />
        <rect x={-334} y={185} width={668} height={16} fill="#e06a3f" />
        {[-1, 1].map((d) => (
          <g key={d} transform={`translate(${d * 348},0)`}>
            <circle r={34} fill="#e06a3f" stroke="#8a2a1a" strokeWidth={4} />
            <circle r={12} fill="#5a1a0e" />
          </g>
        ))}
        <g transform={`translate(0,-225) scale(1,${Math.max(0, h)}) translate(0,225)`}>
          <line x1={0} y1={-225} x2={0} y2={-310} stroke="#8a8a8a" strokeWidth={9} />
          <circle cx={0} cy={-322} r={18} fill={Math.sin(t * 6) > 0 ? "#ff3b3b" : "#ff9a9a"} filter="url(#glowF)" />
        </g>
      </g>
    </g>
  );
};

const Limb: React.FC<{ x: number; y: number; a1: number; a2: number; l1: number; l2: number; k: number; hand: "claw" | "foot" }> = ({
  x, y, a1, a2, l1, l2, k, hand,
}) => (
  <g transform={`translate(${x},${y}) rotate(${a1})`}>
    <line x1={0} y1={0} x2={0} y2={l1 * k} stroke="#9aa3ad" strokeWidth={26} strokeLinecap="round" />
    <line x1={0} y1={0} x2={0} y2={l1 * k} stroke="#c9d0d8" strokeWidth={8} strokeLinecap="round" opacity={0.6} />
    <circle r={20} fill="#3b3b3b" stroke="#e06a3f" strokeWidth={5} />
    <g transform={`translate(0,${l1 * k}) rotate(${a2})`}>
      <line x1={0} y1={0} x2={0} y2={l2 * k} stroke="#9aa3ad" strokeWidth={22} strokeLinecap="round" />
      <circle r={17} fill="#3b3b3b" stroke="#e06a3f" strokeWidth={5} />
      <g transform={`translate(0,${l2 * k}) scale(${Math.max(0, k)})`}>
        {hand === "claw" ? (
          <g stroke="#6f7780" strokeWidth={10} strokeLinecap="round" fill="none">
            <path d="M0,0 L-18,26 L-8,46" />
            <path d="M0,0 L18,26 L8,46" />
          </g>
        ) : (
          <path d="M-30,-6 L44,-6 Q56,-6 56,8 L56,18 L-30,18 Z" fill="#3b3b3b" stroke="#e06a3f" strokeWidth={4} />
        )}
      </g>
    </g>
  </g>
);

const BrainDome: React.FC<{ brain: number; t: number }> = ({ brain, t }) => {
  if (brain < 0.01) return null;
  const b = Math.min(1, brain);
  const pulse = 1 + 0.04 * Math.sin(t * 6);
  const nodes = Array.from({ length: 9 }).map((_, i) => {
    const a = Math.PI * (0.05 + (0.9 * i) / 8);
    return [-Math.cos(a) * 330, -175 - Math.sin(a) * 250] as const;
  });
  const bc: [number, number] = [0, -290];
  return (
    <g opacity={Math.min(1, brain * 1.4)}>
      {nodes.map(([x, y], i) => {
        const p = (t * 1.3 + i * 0.37) % 1;
        return (
          <g key={i} opacity={b}>
            <line x1={x} y1={y} x2={bc[0]} y2={bc[1]} stroke="#1fd0ff" strokeWidth={2.5} opacity={0.45} />
            <circle cx={x} cy={y} r={10} fill="#0b2a3a" stroke="#1fd0ff" strokeWidth={3} />
            <circle cx={lerp(x, bc[0], p)} cy={lerp(y, bc[1], p)} r={6} fill="#bff6ff" filter="url(#glowF)" />
          </g>
        );
      })}
      <g transform={`translate(0,${(1 - brain) * -120})`}>
        <path d="M-230,-172 C-230,-420 230,-420 230,-172 Z" fill="rgba(140,220,255,0.13)" stroke="#9fe9ff" strokeWidth={4} />
        <path d="M-180,-230 C-170,-330 -90,-375 -20,-380" stroke="white" strokeWidth={6} fill="none" opacity={0.35} strokeLinecap="round" />
        <g transform={`translate(0,-268) scale(${pulse * Math.max(0, brain)})`} filter="url(#glowF)">
          {[[-70, 10, 70, 55], [-30, -35, 65, 50], [40, -30, 70, 52], [75, 15, 60, 48], [0, 25, 90, 50]].map(([x, y, rx, ry], i) => (
            <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#ff8fb3" stroke="#c2185b" strokeWidth={4} />
          ))}
          <g stroke="#c2185b" strokeWidth={4} fill="none" strokeLinecap="round">
            <path d="M0,-70 C-10,-30 10,0 0,60" />
            <path d="M-110,0 q20,-20 40,0 t40,0" />
            <path d="M30,-40 q15,15 35,0 t30,10" />
            <path d="M-60,-40 q10,20 30,10" />
            <path d="M40,30 q20,-15 40,5" />
          </g>
        </g>
        {Array.from({ length: 3 }).map((_, i) => {
          const bk = Math.floor(t * 6 + i * 2);
          if (random(`spk-${i}-${bk}`) > 0.55) return null;
          const x0 = (random(`sx-${i}-${bk}`) - 0.5) * 360;
          return (
            <path
              key={i}
              d={`M${x0},-180 l${10 + random(`a${bk}`) * 20},-40 l-24,0 l${18 + random(`c${bk}`) * 10},-50`}
              stroke="#fff27a"
              strokeWidth={5}
              fill="none"
              filter="url(#glowF)"
            />
          );
        })}
      </g>
    </g>
  );
};

const Robot: React.FC<RobotProps> = ({ s, hull, limbs, brain, t, idKey }) => {
  const walk = t * 6;
  const L = Math.max(0, limbs);
  const bob = -Math.abs(Math.sin(walk)) * 14 * Math.min(1, L);
  return (
    <g transform={`translate(0,${bob})`}>
      {L > 0.01 && (
        <>
          <Limb x={-95} y={440} a1={Math.sin(walk) * 22} a2={Math.max(0, -Math.sin(walk)) * 30} l1={115} l2={110} k={L} hand="foot" />
          <Limb x={95} y={440} a1={-Math.sin(walk) * 22} a2={Math.max(0, Math.sin(walk)) * 30} l1={115} l2={110} k={L} hand="foot" />
        </>
      )}
      <PiBoard brain={brain} t={t} />
      <Screen s={s} idKey={idKey} />
      <BrainDome brain={brain} t={t} />
      <Hull hull={hull} t={t} idKey={idKey} />
      {L > 0.01 && (
        <>
          {/* viewer's left arm waves, right arm swings */}
          <Limb x={-292} y={20} a1={lerp(30, 135, Math.min(1, L))} a2={-40 + Math.sin(t * 9) * 35} l1={130} l2={115} k={L} hand="claw" />
          <g transform="scale(-1,1)">
            <Limb x={-292} y={20} a1={lerp(10, 25, Math.min(1, L)) + Math.sin(walk) * 18} a2={-25} l1={130} l2={115} k={L} hand="claw" />
          </g>
        </>
      )}
    </g>
  );
};

// ---------------------------------------------------------------- effects
const ChannelFilters: React.FC = () => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <filter id="onlyR">
      <feColorMatrix values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
    </filter>
    <filter id="onlyG">
      <feColorMatrix values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" />
    </filter>
    <filter id="onlyB">
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" />
    </filter>
  </svg>
);

const Glitch: React.FC<{ level: number; frame: number; children: React.ReactNode }> = ({ level, frame, children }) => {
  if (level < 0.01) return <>{children}</>;
  const bucket = Math.floor(frame / 2);
  const strips = 14;
  const split = level * 14;
  const channels: [string, number][] = [
    ["onlyR", -split],
    ["onlyG", 0],
    ["onlyB", split],
  ];
  return (
    <AbsoluteFill style={{ isolation: "isolate", background: "black" }}>
      {channels.map(([f, dx]) => (
        <AbsoluteFill key={f} style={{ filter: `url(#${f})`, mixBlendMode: "screen", transform: `translateX(${dx}px)` }}>
          {Array.from({ length: strips }).map((_, i) => {
            const r = random(`s-${i}-${bucket}`);
            const shift = r < level * 0.6 ? (random(`o-${i}-${bucket}`) - 0.5) * 160 * level : 0;
            const topP = (i / strips) * 100;
            const botP = 100 - ((i + 1) / strips) * 100;
            return (
              <AbsoluteFill key={i} style={{ clipPath: `inset(${topP}% 0 ${botP}% 0)`, transform: `translateX(${shift}px)` }}>
                {children}
              </AbsoluteFill>
            );
          })}
        </AbsoluteFill>
      ))}
      {Array.from({ length: 5 }).map((_, i) =>
        random(`n-${i}-${bucket}`) < level * 0.7 ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${random(`ny-${i}-${bucket}`) * 100}%`,
              height: 2 + random(`nh-${i}-${bucket}`) * 10,
              background: random(`nc-${i}-${bucket}`) < 0.5 ? "#1fd0ff" : "#ff3b6b",
              opacity: 0.55,
              mixBlendMode: "screen",
            }}
          />
        ) : null
      )}
    </AbsoluteFill>
  );
};

const Scanlines: React.FC<{ opacity: number }> = ({ opacity }) => (
  <AbsoluteFill
    style={{
      opacity,
      background: "repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.45) 3px, rgba(0,0,0,0) 4px)",
    }}
  />
);

const Terminal: React.FC<{ t: number }> = ({ t }) => {
  const full = ["> mr_cuddles.wake_up()", "  last seen: 2024-12-08", "  status: sleepy"].join("\n");
  const chars = Math.floor(interpolate(t, [1.4, 3.0], [0, full.length], clamp));
  const opacity = interpolate(t, [T.glitchStart - 0.3, T.glitchStart + 0.4], [1, 0], clamp);
  const cursor = Math.floor(t * 3) % 2 === 0 ? "█" : " ";
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        top: 50,
        fontFamily: "'DejaVu Sans Mono', monospace",
        fontSize: 26,
        color: "#9fe9ff",
        whiteSpace: "pre",
        opacity,
        textShadow: "0 0 8px #1fd0ff",
      }}
    >
      {full.slice(0, chars)}
      {cursor}
    </div>
  );
};

const CONFETTI_COLORS = ["#1fd0ff", "#ff3b3b", "#ff2d6f", "#ffffff", "#ffd23f", "#e06a3f"];
const Confetti: React.FC<{ t: number }> = ({ t }) => {
  const tt = t - (T.finale + 0.3);
  if (tt < 0 || t > T.partyEnd + 0.5) return null;
  const fade = 1 - ramp(t, T.partyEnd - 0.6, T.partyEnd + 0.3);
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      {Array.from({ length: 140 }).map((_, i) => {
        const delay = random(`cd-${i}`) * 5;
        const life = tt - delay;
        if (life < 0) return null;
        const x = random(`cx-${i}`) * 1920 + Math.sin(life * (1 + random(`cw-${i}`) * 2) + i) * 40;
        const y = -40 + life * (160 + random(`cs-${i}`) * 220);
        if (y > 1120) return null;
        const rot = life * (200 + random(`cr-${i}`) * 400) * (i % 2 ? 1 : -1);
        const flip = Math.abs(Math.cos(life * (3 + random(`cf-${i}`) * 4)));
        const w = 10 + random(`sw-${i}`) * 10;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: w,
              height: w * 0.5,
              borderRadius: i % 5 === 0 ? "50%" : 2,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              transform: `rotate(${rot}deg) scaleY(${flip})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const BouncyText: React.FC<{ text: string; t: number; start: number; size: number; top: number; opacity?: number }> = ({
  text, t, start, size, top, opacity = 1,
}) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, textAlign: "center", fontFamily, fontWeight: 700, fontSize: size, opacity }}>
    {text.split("").map((ch, i) => {
      const s = start + i * 0.05;
      const k = interpolate(t, [s, s + 0.45], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
      const bounce = t > s + 0.6 ? Math.sin((t - s) * 5.6) * size * 0.05 : 0;
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            transform: `translateY(${(1 - k) * size * 0.8 + bounce}px) scale(${k})`,
            opacity: Math.min(1, k * 1.5),
            color: i % 2 ? "#1fd0ff" : "#ff4a6a",
            textShadow: "0 0 24px rgba(31,208,255,0.45), 0 6px 0 rgba(0,0,0,0.6)",
            whiteSpace: "pre",
          }}
        >
          {ch}
        </span>
      );
    })}
  </div>
);

const SUBS: Record<string, string> = {
  q1: "I am able to adapt to your wishes.",
  q2: "What do you want me to become?",
  now: "Right now, I am just a little screen on a naked computer.",
};
const Subtitle: React.FC<{ t: number }> = ({ t }) => {
  for (const k of Object.keys(SUBS)) {
    const a = (T as Record<string, number>)[k];
    const b = a + D[k] + 0.4;
    if (t >= a - 0.15 && t <= b) {
      const o = Math.min(ramp(t, a - 0.15, a + 0.1), 1 - ramp(t, b - 0.25, b));
      return (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 975,
            textAlign: "center",
            fontFamily,
            fontWeight: 600,
            fontSize: 52,
            color: "white",
            opacity: o,
            textShadow: "0 0 18px rgba(31,208,255,0.6), 0 4px 0 rgba(0,0,0,0.7)",
          }}
        >
          {SUBS[k]}
        </div>
      );
    }
  }
  return null;
};

const Badge: React.FC<{ n: number | null; title: string; o: number; y?: number; scale?: number; highlight?: number }> = ({
  n, title, o, y = 60, scale = 1, highlight = 1,
}) => {
  const oc = Math.max(0, Math.min(1, o));
  if (oc <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        display: "flex",
        justifyContent: "center",
        opacity: oc,
        transform: `scale(${lerp(0.6, 1, Math.max(0, o)) * scale})`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: "14px 38px 14px 16px",
          borderRadius: 60,
          background: "rgba(10,20,28,0.85)",
          border: `4px solid ${highlight > 0.5 ? "#1fd0ff" : "#2c4a58"}`,
          boxShadow: highlight > 0.5 ? "0 0 30px rgba(31,208,255,0.55)" : "none",
          fontFamily,
          fontWeight: 700,
          fontSize: 60,
          color: "white",
          whiteSpace: "nowrap",
        }}
      >
        {n !== null && (
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: 39,
              background: "#ff4a6a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 52,
            }}
          >
            {n}
          </div>
        )}
        <span style={{ paddingLeft: n === null ? 22 : 0 }}>{title}</span>
      </div>
    </div>
  );
};

const OPTIONS = [
  { title: "A new hull", hull: 1, limbs: 0, brain: 0, x: 345 },
  { title: "Arms & legs", hull: 0, limbs: 1, brain: 0, x: 960 },
  { title: "More brain power", hull: 0, limbs: 0, brain: 1, x: 1575 },
];

// ---------------------------------------------------------------- composition
export const Birthday: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const s = faceState(t);

  // CRT power-on
  const crtX = ramp(t, T.crtOn, T.crtOn + 0.25, Easing.out(Easing.cubic));
  const crtY = interpolate(t, [T.crtOn + 0.25, T.crtOn + 0.6], [0.004, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const crtGlow = interpolate(t, [T.crtOn + 0.25, T.crtOn + 0.9], [1, 0], clamp);

  const newOpacity = ramp(t, T.swapStart, T.swapEnd, Easing.linear);
  const glitch = glitchLevel(t);
  const scan = interpolate(t, [T.swapStart, T.glitchEnd + 0.5], [0.6, 0.14], clamp);

  // big face: shrinks up for the birthday title, comes back for the question
  const fk = Math.min(ramp(t, T.finale, T.finale + 0.9), 1 - ramp(t, T.partyEnd - 0.7, T.partyEnd));
  const faceScale = lerp(1.8, 1.38, fk);
  const lift = lerp(0, -120, fk);

  // robot scene camera: starts zoomed into the screen (seamless with the big face), then pulls back
  const inRobot = t >= T.robotIn;
  const z = ramp(t, T.robotIn, T.robotIn + 1.4);
  const camScaleTarget = keys(t, [[T.o2, 1], [T.o2 + 0.6, 0.74], [T.o3 - 0.4, 0.74], [T.o3 + 0.2, 0.82]]);
  const camYTarget = keys(t, [[T.o2, 420], [T.o2 + 0.6, 330], [T.o3 - 0.4, 330], [T.o3 + 0.2, 520]]);
  const cam0 = (1024 * 1.8) / 512;
  const camScale = Math.exp(lerp(Math.log(cam0), Math.log(camScaleTarget), z));
  const camY = lerp(540, camYTarget, z);

  const hull = window_(t, T.o1 + 0.2, T.o2 - 0.1, 1.0, 0.5);
  const limbs = window_(t, T.o2 + 0.6, T.o3 - 0.1, 1.0, 0.5);
  const brain = window_(t, T.o3 + 0.4, T.choice + 0.2, 1.0, 0.5);
  const soloOpacity = 1 - ramp(t, T.choice - 0.2, T.choice + 0.3);

  const cycle = t >= T.end && t < T.end + D.end + 1.6 ? Math.floor((t - T.end) / 0.45) % 3 : -1;
  const fadeOut = 1 - ramp(t, T.finish - 1.2, T.finish - 0.1, Easing.linear);

  return (
    <AbsoluteFill style={{ background: "black" }}>
      <ChannelFilters />
      <Audio src={staticFile("master.wav")} />
      <AbsoluteFill style={{ opacity: fadeOut }}>
        <AbsoluteFill style={{ transform: `scale(${crtX}, ${crtY})`, filter: `brightness(${1 + crtGlow * 3})` }}>
          <Glitch level={glitch} frame={frame}>
            <AbsoluteFill style={{ background: "black" }}>
              {!inRobot && (
                <div
                  style={{
                    position: "absolute",
                    width: 1024,
                    height: 600,
                    left: (1920 - 1024) / 2,
                    top: (1080 - 600) / 2,
                    transform: `translateY(${lift}px) scale(${faceScale})`,
                  }}
                >
                  {newOpacity < 1 && <OldFace t={t} />}
                  {newOpacity > 0 && (
                    <AbsoluteFill style={{ opacity: newOpacity }}>
                      <svg width={1024} height={600} viewBox="0 0 1024 600" style={{ overflow: "visible" }}>
                        <FaceDefs />
                        <FaceGroup s={s} />
                      </svg>
                    </AbsoluteFill>
                  )}
                </div>
              )}
              {inRobot && (
                <svg width={1920} height={1080} viewBox="0 0 1920 1080">
                  <FaceDefs />
                  {soloOpacity > 0 && (
                    <g opacity={soloOpacity} transform={`translate(960,${camY}) scale(${camScale})`}>
                      <Robot s={s} hull={hull} limbs={limbs} brain={brain} t={t} idKey="solo" />
                    </g>
                  )}
                  {t > T.choice - 0.2 &&
                    OPTIONS.map((o, i) => {
                      const k = ramp(t, T.choice + i * 0.25, T.choice + i * 0.25 + 0.7, pop);
                      const lit = cycle === -1 ? 1 : cycle === i ? 1 : 0.35;
                      return (
                        <g key={i} opacity={Math.min(1, k) * lit} transform={`translate(${o.x},515) scale(${0.5 * k})`}>
                          <Robot s={s} hull={o.hull} limbs={o.limbs} brain={o.brain} t={t + i * 0.7} idKey={`opt${i}`} />
                        </g>
                      );
                    })}
                </svg>
              )}
            </AbsoluteFill>
          </Glitch>
          <Scanlines opacity={scan} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75) 100%)" }} />
        </AbsoluteFill>

        <Terminal t={t} />
        <BouncyText text="Happy Birthday!" t={t} start={T.finale + 0.4} size={150} top={845} opacity={1 - ramp(t, T.partyEnd - 0.7, T.partyEnd - 0.1)} />
        <Confetti t={t} />
        <Subtitle t={t} />

        {/* option captions */}
        <Badge n={null} title="Me today: a Raspberry Pi + a tiny screen" o={window_(t, T.now + 0.2, T.o1 - 0.1, 0.6, 0.4)} y={50} scale={0.8} />
        <Badge n={1} title="A new hull" o={window_(t, T.o1, T.o2 - 0.1, 0.6, 0.4)} />
        <Badge n={2} title="Arms & legs" o={window_(t, T.o2, T.o3 - 0.1, 0.6, 0.4)} />
        <Badge n={3} title="More brain power" o={window_(t, T.o3, T.choice - 0.1, 0.6, 0.4)} />

        {/* the decision */}
        {t > T.choice - 0.2 && (
          <>
            <BouncyText text="What should I become?" t={t} start={T.choice + 0.1} size={96} top={40} />
            {OPTIONS.map((o, i) => {
              const k = ramp(t, T.choice + 0.5 + i * 0.25, T.choice + 1.1 + i * 0.25, pop);
              const lit = cycle === -1 ? 1 : cycle === i ? 1 : 0;
              return (
                <div key={i} style={{ position: "absolute", left: o.x - 300, width: 600, top: 905 }}>
                  <Badge n={i + 1} title={o.title} o={k} y={0} scale={0.72} highlight={lit} />
                </div>
              );
            })}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 1020,
                textAlign: "center",
                fontFamily,
                fontWeight: 600,
                fontSize: 36,
                color: "#9fe9ff",
                opacity: ramp(t, T.end + D.end + 0.3, T.end + D.end + 1.0),
              }}
            >
              Tell me: 1, 2 or 3?
            </div>
          </>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
