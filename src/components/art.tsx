import { useId } from "react";

/**
 * Placeholder product drawings, used until a real photo is uploaded in the admin.
 * Neutral studio look: white bodies, cool shading, one blue detail.
 */
export const ART_KINDS = ["wand", "desktop-scanner", "mill", "mill-large", "printer", "cure-unit", "furnace", "furnace-press", "disc", "disc-white", "block", "ingot", "bottle", "bur", "jar", "box"] as const;
export type ArtKind = (typeof ART_KINDS)[number];

type Paint = { body: string; side: string; dark: string; metal: string; soft: string };
const EDGE = "#b9c4cc";

const Shadow = ({ p, cx = 200, rx = 120, y = 340 }: { p: Paint; cx?: number; rx?: number; y?: number }) => <ellipse cx={cx} cy={y} rx={rx} ry={rx * 0.1} fill={p.soft} />;

const Cabinet = ({ p, x, y, w, h, r = 18 }: { p: Paint; x: number; y: number; w: number; h: number; r?: number }) => (
  <>
    <Shadow p={p} rx={w * 0.62} y={y + h + 2} />
    <rect x={x + 14} y={y + h - 8} width="34" height="12" rx="4" fill="#37434b" />
    <rect x={x + w - 48} y={y + h - 8} width="34" height="12" rx="4" fill="#37434b" />
    <rect x={x} y={y} width={w} height={h} rx={r} fill={p.body} stroke={EDGE} />
    <path d={`M${x + w - 30} ${y + 0.5}h${30 - r}a${r} ${r} 0 01${r} ${r}v${h - 2 * r}a${r} ${r} 0 01-${r} ${r}h-${30 - r}z`} fill={p.side} opacity="0.75" />
    <path d={`M${x + r} ${y + 1.500}h${w - 2 * r}`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </>
);
const Screen = ({ p, x, y, w, h }: { p: Paint; x: number; y: number; w: number; h: number }) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="6" fill={p.dark} />
    <path d={`M${x + 10} ${y + h * 0.62}q${w * 0.15} ${-h * 0.42} ${w * 0.3} 0t${w * 0.3} 0`} stroke="#7fb4e6" strokeWidth="2.500" fill="none" strokeLinecap="round" />
    <circle cx={x + w - 14} cy={y + h / 2} r="4" fill="#4d9be0" />
  </>
);
const Window = ({ p, x, y, w, h, children }: { p: Paint; x: number; y: number; w: number; h: number; children?: React.ReactNode }) => (
  <>
    <rect x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx="14" fill="#dfe5e9" />
    <rect x={x} y={y} width={w} height={h} rx="10" fill={p.dark} />
    {children}
    <path d={`M${x + w * 0.12} ${y + h}L${x + w * 0.52} ${y}h${w * 0.2}L${x + w * 0.32} ${y + h}z`} fill="#fff" opacity="0.07" />
  </>
);

function DiscSide({ p, white }: { p: Paint; white?: boolean }) {
  const face = white ? "#fbfcfc" : "#f3ecdd", rim = white ? "#dde3e7" : "#ded2ba";
  return (
    <>
      <Shadow p={p} rx={138} y={318} />
      <path d="M62 190v52c0 42 62 76 138 76s138-34 138-76v-52z" fill={rim} />
      <path d="M62 214c0 42 62 76 138 76s138-34 138-76" fill="none" stroke="#0e1519" opacity="0.1" strokeWidth="2" />
      {!white && <path d="M62 196v22c0 42 62 76 138 76s138-34 138-76v-22z" fill="#e9dfca" />}
      <ellipse cx="200" cy="190" rx="138" ry="76" fill={face} stroke="#fff" strokeWidth="2" />
      <ellipse cx="200" cy="190" rx="122" ry="66" fill="none" stroke="#0e1519" opacity="0.09" />
      <ellipse cx="200" cy="190" rx="120" ry="65" fill={p.metal} opacity="0.12" />
      <path d="M150 186h100M172 202h56" stroke="#0e1519" opacity="0.22" strokeWidth="5" strokeLinecap="round" />
    </>
  );
}
const Block = ({ x, y, p }: { x: number; y: number; p: Paint }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="26" y="66" width="18" height="40" rx="4" fill={p.metal} />
    <path d="M0 18l35-16 35 16v42L35 78 0 60z" fill="#efe0c4" />
    <path d="M35 36l35-18v42L35 78z" fill="#d9c5a0" />
    <path d="M0 18l35-16 35 16-35 18z" fill="#faf1de" />
  </g>
);

function shapes(kind: string, p: Paint): React.ReactNode {
  switch (kind) {
    case "wand": return (
      <>
        <Shadow p={p} cx={205} rx={130} y={330} />
        <g transform="rotate(-34 200 200)">
          <path d="M70 178c-16 0-30 8-36 18-3 5-3 11 0 15 6 8 18 11 34 11h52v-44z" fill={p.side} stroke={EDGE} />
          <path d="M42 200h26v16H54c-8 0-14-6-12-16z" fill={p.dark} />
          <path d="M120 174c60-4 120-12 190-12 34 0 56 16 56 38s-22 38-56 38c-70 0-130-8-190-12z" fill={p.body} stroke={EDGE} />
          <path d="M120 206c70 6 130 14 196 12 26-1 44-8 49-14-3 20-25 34-55 34-70 0-130-8-190-12z" fill={p.side} opacity="0.8" />
          <rect x="114" y="172" width="12" height="56" rx="5" fill="#cfd8de" />
          <path d="M322 163c8 22 8 52 0 74h8c8-22 8-52 0-74z" fill="#0b5cad" />
          <rect x="222" y="184" width="46" height="15" rx="7.500" fill="#dfe6ea" stroke={EDGE} />
          <path d="M140 180c60-5 110-11 168-11" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      </>
    );
    case "desktop-scanner": return (
      <>
        <Shadow p={p} rx={130} y={336} />
        <path d="M104 92c0-18 12-28 30-28h132c18 0 30 10 30 28v30c0 12-10 20-22 20H126c-12 0-22-8-22-20z" fill={p.body} stroke={EDGE} />
        <path d="M112 130h24v170h-24zM264 130h24v170h-24z" fill={p.side} stroke={EDGE} />
        <path d="M136 142h128v140H136z" fill={p.dark} />
        <path d="M170 142l-16 110h92l-16-110z" fill="#7fb4e6" opacity="0.16" />
        <circle cx="180" cy="122" r="8" fill={p.dark} /><circle cx="220" cy="122" r="8" fill={p.dark} /><rect x="194" y="118" width="12" height="8" rx="2" fill="#0b5cad" />
        <path d="M168 248c0-26 14-34 32-34s32 8 32 34c-6 6-12 4-16-6-6-10-26-10-32 0-4 10-10 12-16 6z" fill="#f3ecdd" />
        <ellipse cx="200" cy="258" rx="46" ry="9" fill={p.metal} />
        <path d="M84 290c0-8 6-12 14-12h204c8 0 14 4 14 12v34c0 8-6 12-14 12H98c-8 0-14-4-14-12z" fill={p.body} stroke={EDGE} />
        <circle cx="292" cy="307" r="7" fill="#0b5cad" />
      </>
    );
    case "mill": return (
      <>
        <Cabinet p={p} x={98} y={62} w={204} h={276} />
        <Screen p={p} x={120} y={84} w={138} h={58} />
        <Window p={p} x={124} y={174} w={130} h={108}>
          <rect x="140" y="218" width="36" height="13" rx="3" fill={p.metal} /><rect x="202" y="218" width="36" height="13" rx="3" fill={p.metal} />
          <path d="M176 222l12 2.500-12 2.500zM202 222l-12 2.500 12 2.500z" fill="#e8eef2" /><rect x="180" y="213" width="18" height="23" rx="3" fill="#efe0c4" />
        </Window>
        <path d="M124 312h130" stroke={EDGE} strokeWidth="3" strokeLinecap="round" />
      </>
    );
    case "mill-large": return (
      <>
        <Cabinet p={p} x={52} y={58} w={296} h={282} />
        <Window p={p} x={76} y={88} w={138} h={150}>
          <ellipse cx="145" cy="188" rx="50" ry="20" fill="#d9c5a0" /><ellipse cx="145" cy="182" rx="50" ry="20" fill="#f3ecdd" />
          <rect x="134" y="92" width="22" height="52" rx="4" fill={p.metal} /><path d="M142 144h6v30l-3 5-3-5z" fill="#e8eef2" />
        </Window>
        <Window p={p} x={240} y={88} w={70} h={150}>
          {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="250" y={100 + i * 22} width="50" height="9" rx="4.500" fill={i % 3 === 1 ? "#f9fafb" : "#f0e6d0"} />)}
        </Window>
        <Screen p={p} x={76} y={262} w={108} h={48} />
        <path d="M240 286h70" stroke={EDGE} strokeWidth="3" strokeLinecap="round" />
      </>
    );
    case "printer": return (
      <>
        <Shadow p={p} rx={122} y={342} />
        <path d="M112 78c0-14 8-22 22-22h132c14 0 22 8 22 22v164H112z" fill="#24506f" opacity="0.2" stroke="#8da6b6" />
        <path d="M130 62h20L130 236h-14z" fill="#fff" opacity="0.4" />
        <rect x="192" y="62" width="16" height="130" fill={p.metal} opacity="0.75" />
        <rect x="146" y="138" width="108" height="14" rx="4" fill="#5d6b75" />
        {[160, 192, 224].map((x) => <path key={x} d={`M${x - 10} 152h20v8c3 8 4 20 0 26-3 3-5 0-7-5-2-4-4-4-6 0-2 5-4 8-7 5-4-6-3-18 0-26z`} fill="#efe0c4" />)}
        <path d="M134 214h132l-8 28H142z" fill="#e3a94e" opacity="0.5" /><path d="M130 208h140v10H130z" fill="#5d6b75" />
        <path d="M94 242h212v76c0 14-8 22-22 22H116c-14 0-22-8-22-22z" fill={p.body} stroke={EDGE} />
        <path d="M276 242h30v76c0 14-8 22-22 22h-8z" fill={p.side} opacity="0.75" />
        <Screen p={p} x={116} y={266} w={104} h={46} /><circle cx="252" cy="289" r="13" fill="#e6ecef" stroke={EDGE} /><circle cx="252" cy="289" r="4" fill="#0b5cad" />
      </>
    );
    case "cure-unit": return (
      <>
        <Cabinet p={p} x={92} y={112} w={216} h={226} r={26} />
        <Window p={p} x={122} y={142} w={142} h={108}>
          <rect x="122" y="142" width="142" height="108" rx="10" fill="#3a7fd0" opacity="0.32" />
          <ellipse cx="193" cy="230" rx="46" ry="9" fill={p.metal} /><path d="M172 226c-4-22 2-36 21-36s25 14 21 36c-6 5-10-2-12-8-3-7-15-7-18 0-2 6-6 13-12 8z" fill="#f3ecdd" />
        </Window>
        <circle cx="146" cy="294" r="15" fill="#e6ecef" stroke={EDGE} /><path d="M146 294v-11" stroke="#0b5cad" strokeWidth="3" strokeLinecap="round" /><path d="M182 294h78" stroke={EDGE} strokeWidth="3" strokeLinecap="round" />
      </>
    );
    case "furnace": return (
      <>
        <Shadow p={p} rx={118} y={342} />
        <path d="M116 88c0-18 12-28 30-28h108c18 0 30 10 30 28v104H116z" fill={p.body} stroke={EDGE} /><path d="M256 60c18 0 28 10 28 28v104h-28z" fill={p.side} opacity="0.75" />
        <path d="M136 92h100M136 106h100M136 120h100" stroke={EDGE} strokeWidth="3" strokeLinecap="round" />
        <path d="M134 192h132v12H134z" fill="#5d6b75" />
        <path d="M140 204h120l-10 54H150z" fill="#f0a45c" opacity="0.28" /><path d="M128 204h10v62h-10zM262 204h10v62h-10z" fill={p.metal} />
        <path d="M158 240h84v12a10 10 0 01-10 10h-64a10 10 0 01-10-10z" fill="#f5efe4" stroke="#d9cdb6" />
        {[174, 194, 214].map((x) => <path key={x} d={`M${x} 240c-2-10 2-15 6-15s8 5 6 15z`} fill="#fff" stroke="#d9cdb6" />)}
        <path d="M104 266h192v54c0 14-8 22-22 22H126c-14 0-22-8-22-22z" fill={p.body} stroke={EDGE} /><Screen p={p} x={124} y={284} w={112} h={40} />
      </>
    );
    case "furnace-press": return (
      <>
        <Shadow p={p} rx={122} y={340} />
        <path d="M132 120c0-40 28-62 68-62s68 22 68 62v52H132z" fill={p.body} stroke={EDGE} /><path d="M236 70c20 10 32 28 32 50v52h-32z" fill={p.side} opacity="0.75" />
        <rect x="190" y="38" width="20" height="24" rx="4" fill={p.metal} /><path d="M132 160h136v12H132z" fill="#5d6b75" />
        <path d="M256 172h22v86h-22z" fill={p.side} stroke={EDGE} /><ellipse cx="194" cy="250" rx="42" ry="10" fill={p.metal} />
        <path d="M170 212h48v36c0 4-11 7-24 7s-24-3-24-7z" fill="#f0e6d8" /><ellipse cx="194" cy="212" rx="24" ry="7" fill="#fbf6ee" /><ellipse cx="194" cy="212" rx="8" ry="2.500" fill="#b7a98f" />
        <path d="M98 262h204l12 58c2 12-5 20-16 20H102c-11 0-18-8-16-20z" fill={p.body} stroke={EDGE} /><Screen p={p} x={118} y={280} w={128} h={42} />
      </>
    );
    case "disc": return <DiscSide p={p} />;
    case "disc-white": return <DiscSide p={p} white />;
    case "block": return (
      <><Shadow p={p} rx={140} y={306} /><Block x={72} y={186} p={p} /><Block x={258} y={186} p={p} /><Block x={165} y={206} p={p} /><Block x={118} y={110} p={p} /><Block x={212} y={110} p={p} /></>
    );
    case "ingot": return (
      <><Shadow p={p} rx={130} y={300} />
        {[[100, 190], [240, 190], [170, 214]].map(([x, y]) => <g key={x}><path d={`M${x} ${y}v62c0 9 14 16 32 16s32-7 32-16v-62z`} fill="#e6d4b3" /><path d={`M${x + 42} ${y + 14}v62c13-2 22-7 22-14v-62z`} fill="#cdb88f" opacity="0.6" /><ellipse cx={x + 32} cy={y} rx="32" ry="13" fill="#faf1de" /></g>)}
      </>
    );
    case "bottle": return (
      <><Shadow p={p} rx={80} y={344} /><rect x="170" y="54" width="60" height="42" rx="6" fill="#26323a" /><path d="M180 58v34M190 58v34M200 58v34M210 58v34M220 58v34" stroke="#47545d" strokeWidth="2" />
        <path d="M172 96h56v14c22 8 36 22 36 46v164c0 14-8 22-22 22h-84c-14 0-22-8-22-22V156c0-24 14-38 36-46z" fill="#2c3942" /><path d="M236 116c18 9 28 21 28 40v164c0 14-8 22-22 22h-8z" fill="#17212a" />
        <rect x="136" y="186" width="128" height="104" fill="#f7f9fa" /><path d="M136 186h128v12H136z" fill="#0b5cad" /><path d="M154 224h64M154 242h84M154 260h46" stroke="#9fabb4" strokeWidth="5" strokeLinecap="round" /><path d="M148 160c2-16 8-24 18-30" stroke="#fff" opacity="0.35" strokeWidth="5" strokeLinecap="round" fill="none" />
      </>
    );
    case "bur": return (
      <><Shadow p={p} rx={130} y={318} />
        {[-70, 0, 70].map((dx, i) => <g key={dx} transform={`translate(${200 + dx} 0) rotate(${dx / 9} 0 300)`}><rect x="-11" y="186" width="22" height="126" rx="4" fill={p.metal} /><rect x="-16" y="222" width="32" height="12" rx="3" fill={i === 1 ? "#0b5cad" : "#5d6b75"} /><path d={`M-11 186l${5 + i} -24h${12 - 2 * i}l${5 + i} 24z`} fill="#aab6be" /><path d={`M${-6 + i} 162V${96 + i * 8}a${6 - i} ${6 - i} 0 01${12 - 2 * i} 0v${66 - i * 8}z`} fill="#8d8467" /><path d={`M${-4 + i} 150l${8 - 2 * i} -8M${-4 + i} 134l${8 - 2 * i} -8M${-4 + i} 118l${8 - 2 * i} -8`} stroke="#d8cfae" strokeWidth="2" /></g>)}
      </>
    );
    case "jar": return (
      <><Shadow p={p} rx={108} y={314} /><path d="M98 206h204v66c0 22-42 42-102 42S98 294 98 272z" fill="#e8eef2" /><path d="M254 206h48v66c0 14-18 28-48 36z" fill="#c6d1d8" opacity="0.7" />
        <path d="M90 168v40c0 22 48 40 110 40s110-18 110-40v-40z" fill="#26323a" /><ellipse cx="200" cy="168" rx="110" ry="42" fill="#33424c" /><ellipse cx="200" cy="168" rx="92" ry="34" fill="#f7f9fa" /><path d="M160 162h80M176 176h48" stroke="#0b5cad" strokeWidth="6" strokeLinecap="round" />
      </>
    );
    default: return <><Shadow p={p} rx={120} y={318} /><path d="M80 150l120-50 120 50v114l-120 56-120-56z" fill={p.body} stroke={EDGE} /><path d="M200 204l120-54v114l-120 56z" fill={p.side} /><path d="M80 150l120 54 120-54" fill="none" stroke={EDGE} /></>;
  }
}

export function Art({ kind, className, title }: { kind: string; className?: string; title?: string }) {
  const id = `a${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const p: Paint = { body: `url(#${id}b)`, side: `url(#${id}s)`, dark: `url(#${id}d)`, metal: `url(#${id}m)`, soft: `url(#${id}f)` };
  return (
    <svg viewBox="0 0 400 400" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffffff" /><stop offset="1" stopColor="#e9eef1" /></linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#dbe3e8" /><stop offset="1" stopColor="#bcc8d0" /></linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2b3a45" /><stop offset="1" stopColor="#131c22" /></linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#8e9ba5" /><stop offset="0.4" stopColor="#e4eaee" /><stop offset="1" stopColor="#84919b" /></linearGradient>
        <radialGradient id={`${id}f`}><stop stopColor="#0e1519" stopOpacity="0.26" /><stop offset="1" stopColor="#0e1519" stopOpacity="0" /></radialGradient>
      </defs>
      {shapes(kind, p)}
    </svg>
  );
}

/** The owner's first photo if there is one, otherwise the drawing. */
export function ProductPicture({ product, className }: { product: { name: string; art: string; images?: { url: string; alt: string }[]; image?: string | null }; className?: string }) {
  const photo = product.images?.[0] ?? (product.image ? { url: product.image, alt: product.name } : null);
  // eslint-disable-next-line @next/next/no-img-element -- photos are uploaded at run time and already sized
  if (photo) return <img src={photo.url} alt={photo.alt} className={`${className ?? ""} object-contain mix-blend-multiply`} />;
  return <Art kind={product.art} title={product.name} className={className} />;
}

/* The home page centerpiece: a zirconia disc seen from above, part way through a milling job. */
const CROWN = "M-21 -6C-22 -20 -12 -25 -4 -20C0 -18 2 -18 6 -20C16 -25 23 -16 21 -4C20 5 22 10 17 18C12 25 5 20 0 20C-6 20 -11 25 -17 18C-22 11 -20 4 -21 -6Z";
const RINGS = [{ r: 0, n: 1, off: 0 }, { r: 118, n: 6, off: 12 }, { r: 222, n: 12, off: 0 }, { r: 322, n: 18, off: 8 }];
const POCKETS = RINGS.flatMap(({ r, n, off }, ring) => Array.from({ length: n }, (_, i) => {
  const a = ((i * 360) / n + off) * (Math.PI / 180);
  const k = ring * 7 + i * 5;
  return { x: +(r * Math.cos(a)).toFixed(1), y: +(r * Math.sin(a)).toFixed(1), turn: (k * 47) % 360, size: +(1.25 + ((k * 13) % 7) / 16).toFixed(2), done: (k * 11) % 10 < 6 };
}));

export function MilledDisc({ className }: { className?: string }) {
  return (
    <svg viewBox="-500 -500 1000 1000" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="disc-face" cx="0.36" cy="0.3" r="0.85"><stop stopColor="#ffffff" /><stop offset="0.6" stopColor="#f1f4f6" /><stop offset="1" stopColor="#d5dde3" /></radialGradient>
        <linearGradient id="disc-pocket" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7f97a8" /><stop offset="1" stopColor="#bccad4" /></linearGradient>
        <linearGradient id="disc-crown" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffffff" /><stop offset="1" stopColor="#ccd7de" /></linearGradient>
      </defs>
      <circle r="488" fill="#c3ced6" /><circle r="484" fill="#e7ecef" /><circle r="440" fill="#b4c1ca" /><circle r="437" fill="url(#disc-face)" />
      {POCKETS.map((k, i) => (
        <g key={i} transform={`translate(${k.x} ${k.y}) rotate(${k.turn}) scale(${k.size})`}>
          <path d={CROWN} transform="scale(1.42)" fill="url(#disc-pocket)" />
          {k.done && <><path d={CROWN} fill="url(#disc-crown)" /><path d="M-9 -4q9 7 18 -1M0 -9v18" stroke="#93a4b0" strokeWidth="1.800" fill="none" strokeLinecap="round" /><path d="M-31 -3h10M21 3h10" stroke="#e9eef1" strokeWidth="5" /></>}
        </g>
      ))}
      <path d="M0 -488v20M0 488v-20" stroke="#8497a4" strokeWidth="5" />
    </svg>
  );
}
