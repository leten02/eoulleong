import type { AvatarTone } from "./characters";
import type { CharacterAccessory } from "./persona";
import { characterImage } from "./characters";
import { isPlainLook, type PodongiLook } from "./look";
import PodongiFigure from "./PodongiFigure";

// Accessories sit over the approved original artwork; the character is never redrawn.
export function CharacterProp({ accessory }: { accessory: CharacterAccessory }) {
  if (accessory === "wave") return null;
  if (accessory === "staff")
    return (
      <svg className="character-prop prop-staff" viewBox="0 0 100 100" aria-hidden="true">
        <g fill="none" stroke="#30243a" strokeWidth="3.2" strokeLinecap="round">
          <circle cx="38" cy="37" r="10" />
          <circle cx="61" cy="37" r="10" />
          <path d="M48 36q1.5-2 3 0M28 35l-4-2M71 35l4-2" />
        </g>
        <g transform="rotate(-8 66 76)">
          <rect x="49" y="56" width="33" height="42" rx="4" fill="#a97251" />
          <rect x="52" y="60" width="27" height="34" rx="2" fill="#fff7e7" />
          <rect x="59" y="53" width="13" height="8" rx="3" fill="#536279" />
          <path
            d="M57 67h14m-14 6h13m-13 6h9"
            stroke="#8d735c"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M57 86l3 3 5-6"
            fill="none"
            stroke="#407658"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className="staff-pencil">
          <path d="M86 49 73 70" stroke="#54364a" strokeWidth="8" strokeLinecap="round" />
          <path d="M86 49 73 70" stroke="#f0b56a" strokeWidth="5" strokeLinecap="round" />
          <path d="m70 76 1.5-8 5 3.1Z" fill="#54364a" />
          <path d="m86 49-2 3" stroke="#f9d8c3" strokeWidth="5" strokeLinecap="round" />
        </g>
      </svg>
    );
  return (
    <svg className={`character-prop prop-${accessory}`} viewBox="0 0 100 100" aria-hidden="true">
      {accessory === "meal" ? (
        <>
          <path d="M18 52Q20 83 50 84Q80 83 82 52Z" fill="#f5bf68" />
          <ellipse cx="50" cy="52" rx="32" ry="10" fill="#fff4da" />
          <path d="M25 49Q28 35 37 40Q44 26 51 38Q64 29 70 43Q80 42 77 51" fill="#fffdf5" />
          <path
            d="M24 65Q50 77 76 65"
            fill="none"
            stroke="#d7913f"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M87 50L91 20" stroke="#526958" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="92" cy="16" rx="6" ry="10" fill="#6d8974" />
        </>
      ) : accessory === "book" ? (
        <>
          <path d="M10 29Q30 23 50 36Q70 23 90 29V78Q71 73 50 85Q29 73 10 78Z" fill="#3d7e87" />
          <path d="M15 24Q33 20 50 33Q67 20 85 24V73Q67 69 50 80Q33 69 15 73Z" fill="#fff8e8" />
          <path
            d="M50 34V79M24 38L40 43M24 49L40 54M60 43L76 38M60 54L76 49"
            fill="none"
            stroke="#c6b7a1"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M19 10Q45 25 78 69"
            fill="none"
            stroke="#be7844"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <rect x="40" y="51" width="47" height="37" rx="10" fill="#e7a45f" />
          <path d="M40 61Q64 78 87 61V57Q87 49 78 49H49Q40 49 40 57Z" fill="#f6bd7e" />
          <rect x="60" y="64" width="7" height="9" rx="2" fill="#faf4e4" />
          <path d="M68 43Q76 27 88 31Q87 44 73 47" fill="#718d61" />
        </>
      )}
    </svg>
  );
}
export function FriendAvatar({
  tone = "grape",
  accessory = "wave",
  look,
  className = "",
}: {
  tone?: AvatarTone;
  accessory?: CharacterAccessory;
  look?: PodongiLook | null;
  className?: string;
}) {
  return (
    <span className={`friend-avatar ${look?.tone || tone} look-${accessory} ${className}`}>
      {look && !isPlainLook(look) ? (
        <PodongiFigure tone={look.tone || tone} look={look} />
      ) : (
        <img src={characterImage(look?.tone || tone)} alt="" />
      )}
      <CharacterProp accessory={accessory} />
    </span>
  );
}
