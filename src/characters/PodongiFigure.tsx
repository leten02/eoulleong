import { useId, type ReactElement } from "react";
import type { AvatarTone } from "./characters";
import type { PodongiLook } from "./look";

// Podongi drawn in layers on the approved artwork: a faceless body (same silhouette for all three
// colors), then clothes clipped to that silhouette, shoes, face, glasses and hat on top.
// Coordinates are in the original 1254px artwork space.

const faceInk: Record<AvatarTone, string> = {
  grape: "#532e4d",
  apricot: "#5f4d33",
  sage: "#2f4739",
};
const blush = "#f2899f";
const EYE_L = { x: 478, y: 468 };
const EYE_R = { x: 768, y: 463 };

function Face({ face, ink }: { face: PodongiLook["face"]; ink: string }) {
  const line = {
    fill: "none",
    stroke: ink,
    strokeWidth: 22,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const happyEyes = (
    <>
      <path d="M418 488Q478 420 538 484" {...line} />
      <path d="M708 482Q768 416 828 478" {...line} />
    </>
  );
  const dotEye = (x: number, y: number, r = 30) => (
    <>
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.22} fill={ink} />
      <circle cx={x + r * 0.35} cy={y - r * 0.45} r={r * 0.36} fill="#fff" />
    </>
  );
  const cheeks = (
    <g fill={blush} opacity={0.5}>
      <ellipse cx={405} cy={548} rx={50} ry={26} />
      <ellipse cx={842} cy={542} rx={50} ry={26} />
    </g>
  );
  const smile = <path d="M562 528Q622 585 682 526" {...line} />;
  switch (face) {
    case "bright":
      return (
        <g>
          {dotEye(EYE_L.x, EYE_L.y - 2, 32)}
          {dotEye(EYE_R.x, EYE_R.y - 2, 32)}
          <path d="M586 532Q622 566 658 530" {...line} />
        </g>
      );
    case "wink":
      return (
        <g>
          {dotEye(EYE_L.x, EYE_L.y, 30)}
          <path d="M710 470L776 448M710 470L776 492" {...line} />
          {smile}
          <path d="M604 552Q622 586 642 552" fill="#e8798c" />
        </g>
      );
    case "surprise":
      return (
        <g>
          {dotEye(EYE_L.x, EYE_L.y - 8, 26)}
          {dotEye(EYE_R.x, EYE_R.y - 8, 26)}
          <ellipse cx={622} cy={556} rx={26} ry={32} fill={ink} />
        </g>
      );
    case "excited":
      return (
        <g>
          {cheeks}
          <path d="M440 438L512 468L440 498" {...line} />
          <path d="M806 433L734 463L806 493" {...line} />
          <path d="M566 520H678Q676 596 622 598Q568 596 566 520Z" fill={ink} />
          <ellipse cx={622} cy={578} rx={30} ry={16} fill="#e8798c" />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <path d="M424 474Q478 504 532 474" {...line} />
          <path d="M714 469Q768 499 822 469" {...line} />
          <path d="M596 546Q609 534 622 546Q635 558 648 546" {...line} strokeWidth={18} />
          <text
            x={905}
            y={360}
            fill={ink}
            opacity={0.55}
            fontSize={110}
            fontWeight={700}
            fontFamily="system-ui, sans-serif"
          >
            z
          </text>
        </g>
      );
    case "shy":
      return (
        <g>
          <g fill={blush} opacity={0.62}>
            <ellipse cx={410} cy={545} rx={62} ry={32} />
            <ellipse cx={838} cy={540} rx={62} ry={32} />
          </g>
          <path d="M428 486Q478 434 528 482" {...line} />
          <path d="M718 480Q768 428 818 476" {...line} />
          <path d="M590 540Q606 528 622 540Q638 552 654 540" {...line} strokeWidth={18} />
        </g>
      );
    default:
      return (
        <g>
          {happyEyes}
          {smile}
        </g>
      );
  }
}

function heart(cx: number, cy: number, s: number) {
  return `M${cx} ${cy + 0.36 * s}C${cx - 0.62 * s} ${cy - 0.02 * s} ${cx - 0.46 * s} ${cy - 0.58 * s} ${cx} ${cy - 0.26 * s}C${cx + 0.46 * s} ${cy - 0.58 * s} ${cx + 0.62 * s} ${cy - 0.02 * s} ${cx} ${cy + 0.36 * s}Z`;
}

function Glasses({ kind }: { kind: PodongiLook["glasses"] }) {
  const frame = "#2f2733";
  if (kind === "round")
    return (
      <g fill="none" stroke={frame} strokeWidth={15} strokeLinecap="round">
        <circle cx={EYE_L.x} cy={EYE_L.y} r={86} fill="rgb(255 255 255 / 18%)" />
        <circle cx={EYE_R.x} cy={EYE_R.y} r={86} fill="rgb(255 255 255 / 18%)" />
        <path d="M566 458Q623 432 680 456M392 452L330 434M854 446L914 426" />
      </g>
    );
  if (kind === "sunglasses")
    return (
      <g>
        <path d="M566 452Q623 430 680 450" fill="none" stroke={frame} strokeWidth={15} />
        <path d="M384 448L326 430M862 442L920 422" stroke={frame} strokeWidth={15} />
        <rect x={378} y={408} width={196} height={122} rx={52} fill="#2a2430" />
        <rect x={672} y={402} width={196} height={122} rx={52} fill="#2a2430" />
        <path
          d="M412 448L446 424M706 442L740 418"
          stroke="#fff"
          strokeOpacity={0.55}
          strokeWidth={14}
          strokeLinecap="round"
        />
      </g>
    );
  if (kind === "heart")
    return (
      <g>
        <path d="M566 456Q623 434 680 454" fill="none" stroke="#c9496c" strokeWidth={14} />
        <path
          d={heart(EYE_L.x, EYE_L.y + 4, 190)}
          fill="#ff7a9a"
          fillOpacity={0.78}
          stroke="#c9496c"
          strokeWidth={12}
        />
        <path
          d={heart(EYE_R.x, EYE_R.y + 4, 190)}
          fill="#ff7a9a"
          fillOpacity={0.78}
          stroke="#c9496c"
          strokeWidth={12}
        />
      </g>
    );
  return null;
}

function Hat({ kind }: { kind: PodongiLook["hat"] }) {
  switch (kind) {
    case "beanie":
      return (
        <g>
          <path d="M352 336C344 128 904 112 906 330Z" fill="#d95d55" />
          <path
            d="M420 300C430 200 520 160 560 170M840 296C836 220 770 172 720 168"
            fill="none"
            stroke="#b8443e"
            strokeWidth={10}
            strokeLinecap="round"
            opacity={0.6}
          />
          <rect x={318} y={292} width={622} height={84} rx={42} fill="#c84a43" />
          <path
            d="M370 304v60M430 300v68M490 298v72M550 298v72M610 298v72M670 298v72M730 298v72M790 300v68M850 302v64M900 306v56"
            stroke="#a9382f"
            strokeWidth={9}
            strokeLinecap="round"
            opacity={0.55}
          />
          <circle cx={628} cy={142} r={54} fill="#fff4ec" />
          <circle cx={612} cy={128} r={16} fill="#fff" />
        </g>
      );
    case "straw":
      return (
        <g>
          <ellipse cx={630} cy={318} rx={338} ry={66} fill="#f0d38f" />
          <ellipse
            cx={630}
            cy={318}
            rx={300}
            ry={48}
            fill="none"
            stroke="#d9b56a"
            strokeWidth={8}
          />
          <path d="M452 316C446 160 810 152 808 316Z" fill="#e8c578" />
          <path
            d="M452 266C540 288 720 288 808 266L808 312C720 334 540 334 452 312Z"
            fill="#c95a52"
          />
          <path
            d="M500 220Q630 200 760 220M520 180Q630 166 740 180"
            fill="none"
            stroke="#d1aa5c"
            strokeWidth={8}
            strokeLinecap="round"
          />
        </g>
      );
    case "cap":
      return (
        <g>
          <path
            d="M226 352Q300 304 470 314L470 348Q330 360 238 380Q206 372 226 352Z"
            fill="#2f5f9e"
          />
          <path d="M378 334C372 136 892 128 888 330Z" fill="#3f7fd0" />
          <path
            d="M630 150V330M500 180Q520 260 520 330M760 178Q742 260 742 330"
            fill="none"
            stroke="#346dba"
            strokeWidth={9}
          />
          <circle cx={630} cy={152} r={20} fill="#2f5f9e" />
          <rect x={560} y={224} width={140} height={70} rx={20} fill="#fff" opacity={0.9} />
          <path d="M600 260a26 26 0 1 0 52 0" fill="none" stroke="#3f7fd0" strokeWidth={12} />
        </g>
      );
    case "crown":
      return (
        <g transform="rotate(-8 630 230)">
          <path
            d="M512 280L530 150L590 214L632 128L674 214L734 150L752 280Z"
            fill="#f4c34d"
            stroke="#c99327"
            strokeWidth={12}
            strokeLinejoin="round"
          />
          <rect x={512} y={262} width={240} height={34} rx={14} fill="#e6ac33" />
          <circle cx={632} cy={232} r={20} fill="#d9536b" />
          <circle cx={566} cy={244} r={13} fill="#5aa3d6" />
          <circle cx={698} cy={244} r={13} fill="#5aa3d6" />
        </g>
      );
    case "ribbon":
      return (
        <g transform="rotate(-18 470 270)">
          <path d="M470 270L370 214Q344 270 370 326Z" fill="#f08bb0" />
          <path d="M470 270L570 214Q596 270 570 326Z" fill="#f08bb0" />
          <path
            d="M470 270L392 238M470 270L548 238"
            stroke="#d66b93"
            strokeWidth={9}
            strokeLinecap="round"
          />
          <circle cx={470} cy={270} r={30} fill="#e6739d" />
        </g>
      );
    case "flower":
      return (
        <g transform="translate(520 262)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cx={0}
              cy={-46}
              rx={32}
              ry={44}
              fill="#fffaf2"
              stroke="#f1d6c4"
              strokeWidth={6}
              transform={`rotate(${a})`}
            />
          ))}
          <circle r={30} fill="#f6c444" />
        </g>
      );
    default:
      return null;
  }
}

// Clothes are big shapes cut to the body outline, so they fit the round body and the arms.
const neckline = "M0 655Q627 748 1254 640L1254 1052L0 1052Z";
function Top({ kind, clip }: { kind: PodongiLook["top"]; clip: string }) {
  if (!kind) return null;
  const hem = "M0 1008L1254 1008L1254 1052L0 1052Z";
  const neckRib = (color: string) => (
    <path d="M0 668Q627 762 1254 652" fill="none" stroke={color} strokeWidth={30} />
  );
  return (
    <g mask={`url(#${clip})`}>
      {kind === "stripe" && (
        <g>
          <path d={neckline} fill="#fbf6ec" />
          {[730, 810, 890, 970].map((y) => (
            <rect key={y} x={0} y={y} width={1254} height={38} fill="#3d5a86" />
          ))}
          {neckRib("#3d5a86")}
        </g>
      )}
      {kind === "knit" && (
        <g>
          <path d={neckline} fill="#e9a944" />
          <path
            d="M380 760q20 40 0 80q-20 40 0 80M627 790q20 40 0 80q-20 40 0 80M870 760q20 40 0 80q-20 40 0 80"
            fill="none"
            stroke="#cf8f2f"
            strokeWidth={14}
            strokeLinecap="round"
          />
          <path d={hem} fill="#d39233" />
          {neckRib("#d39233")}
        </g>
      )}
      {kind === "hoodie" && (
        <g>
          <path d={neckline} fill="#86b2df" />
          <path d="M470 880H790Q800 990 760 996H500Q460 990 470 880Z" fill="#6f9fd1" />
          <path d={hem} fill="#6f9fd1" />
          {neckRib("#6f9fd1")}
          <path d="M590 716V820M664 714V818" stroke="#fff" strokeWidth={12} strokeLinecap="round" />
        </g>
      )}
      {kind === "overalls" && (
        <g>
          <path d="M0 900Q627 930 1254 890L1254 1052L0 1052Z" fill="#4f74a8" />
          <rect x={486} y={748} width={290} height={190} rx={26} fill="#5a80b5" />
          <path d="M486 770L300 640M776 770L960 630" stroke="#4f74a8" strokeWidth={46} />
          <circle cx={520} cy={790} r={18} fill="#f4c34d" />
          <circle cx={742} cy={790} r={18} fill="#f4c34d" />
          <rect x={570} y={820} width={122} height={74} rx={16} fill="#4a6c9d" />
        </g>
      )}
    </g>
  );
}

function Neck({ kind, clip }: { kind: PodongiLook["neck"]; clip: string }) {
  if (kind === "scarf")
    return (
      <g>
        <g mask={`url(#${clip})`}>
          <path d="M0 612Q627 728 1254 598L1254 700Q627 830 0 712Z" fill="#cf4d4d" />
          <path
            d="M0 640Q627 756 1254 626M0 684Q627 800 1254 670"
            fill="none"
            stroke="#f3e3c8"
            strokeWidth={10}
            opacity={0.8}
          />
        </g>
        <g transform="rotate(8 800 720)">
          <rect x={752} y={700} width={104} height={210} rx={22} fill="#c24545" />
          <path d="M752 760H856M752 820H856" stroke="#f3e3c8" strokeWidth={10} opacity={0.8} />
          <path
            d="M766 910v34M792 910v38M818 910v38M842 910v34"
            stroke="#c24545"
            strokeWidth={10}
            strokeLinecap="round"
          />
        </g>
      </g>
    );
  if (kind === "bowtie")
    return (
      <g transform="translate(624 692) scale(1.45)">
        <path d="M0 0L-92 -54Q-110 0 -92 54Z" fill="#d84a5a" />
        <path d="M0 0L92 -54Q110 0 92 54Z" fill="#d84a5a" />
        <rect x={-26} y={-30} width={52} height={60} rx={18} fill="#b83a49" />
      </g>
    );
  if (kind === "lei") {
    const colors = ["#f6a5c0", "#fff3d6", "#f7c75a", "#b9e0c4"];
    const dots = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const x = (1 - t) * (1 - t) * 200 + 2 * (1 - t) * t * 627 + t * t * 1050;
      const y = (1 - t) * (1 - t) * 640 + 2 * (1 - t) * t * 780 + t * t * 624;
      return { x, y, c: colors[i % colors.length] };
    });
    return (
      <g mask={`url(#${clip})`}>
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={34} fill={d.c} stroke="#fff" strokeWidth={6} />
        ))}
      </g>
    );
  }
  return null;
}

function Shoes({ kind }: { kind: PodongiLook["shoes"] }) {
  const pair = (draw: (x: number) => ReactElement) => (
    <g>
      {draw(344)}
      {draw(640)}
    </g>
  );
  if (kind === "sneakers")
    return pair((x) => (
      <g key={x}>
        <rect
          x={x}
          y={1112}
          width={184}
          height={88}
          rx={40}
          fill="#fffdf8"
          stroke="#d8cfc2"
          strokeWidth={6}
        />
        <rect x={x - 4} y={1178} width={192} height={24} rx={12} fill="#e2574c" />
        <path
          d={`M${x + 60} 1132l22 14M${x + 82} 1124l22 14M${x + 104} 1118l22 14`}
          stroke="#e2574c"
          strokeWidth={8}
          strokeLinecap="round"
        />
      </g>
    ));
  if (kind === "boots")
    return pair((x) => (
      <g key={x}>
        <rect x={x} y={1058} width={186} height={144} rx={44} fill="#f3c845" />
        <rect x={x - 4} y={1052} width={194} height={34} rx={17} fill="#e3b22f" />
        <rect x={x - 2} y={1182} width={190} height={22} rx={11} fill="#cc9a1f" />
      </g>
    ));
  if (kind === "loafers")
    return pair((x) => (
      <g key={x}>
        <rect x={x} y={1130} width={184} height={70} rx={34} fill="#8a5a3c" />
        <rect x={x + 50} y={1132} width={84} height={18} rx={9} fill="#6d4630" />
        <rect x={x - 2} y={1186} width={188} height={16} rx={8} fill="#5a3a28" />
      </g>
    ));
  return null;
}

export default function PodongiFigure({
  tone = "grape",
  look,
  className = "",
}: {
  tone?: AvatarTone;
  look: PodongiLook;
  className?: string;
}) {
  const clip = "pd" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg className={`podongi-figure ${className}`} viewBox="0 0 1254 1254" aria-hidden="true">
      <defs>
        <mask id={clip} maskUnits="userSpaceOnUse" x={0} y={0} width={1254} height={1254}>
          <image href="/characters/look/silhouette.webp" width={1254} height={1254} />
        </mask>
      </defs>
      <image href={`/characters/look/${tone}-base.webp`} width={1254} height={1254} />
      <Top kind={look.top} clip={clip} />
      <Shoes kind={look.shoes} />
      <Neck kind={look.neck} clip={clip} />
      <Face face={look.face} ink={faceInk[tone]} />
      <Glasses kind={look.glasses} />
      <Hat kind={look.hat} />
    </svg>
  );
}
