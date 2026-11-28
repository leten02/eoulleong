import { useState } from "react";
import type { OfficialProgram } from "../api/community-types";
import { FriendAvatar } from "../characters/FriendAvatar";
import { officialProgramPoster } from "./official-program-posters";

export default function OfficialProgramPoster({
  program,
  preview = false,
}: {
  program: OfficialProgram;
  preview?: boolean;
}) {
  const poster = officialProgramPoster(program);
  const [failed, setFailed] = useState("");
  const available = poster && failed !== poster.src;
  if (preview)
    return (
      <span className={`official-preview-art${available ? " is-poster" : ""}`}>
        {available ? (
          <>
            <img
              src={poster.src}
              width={poster.width}
              height={poster.height}
              alt={poster.alt}
              loading="lazy"
              decoding="async"
              onError={() => setFailed(poster.src)}
            />
            <span>모집 포스터 보기 ↗</span>
          </>
        ) : (
          <FriendAvatar tone="grape" accessory="staff" />
        )}
      </span>
    );
  if (!available) return null;
  return (
    <figure className="official-program-poster">
      <a
        href={poster.src}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${poster.alt} 원본 크게 보기`}
      >
        <img
          src={poster.src}
          width={poster.width}
          height={poster.height}
          alt={poster.alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(poster.src)}
        />
      </a>
      <figcaption>
        <span>모집 포스터 · {poster.credit}</span>
        <a href={poster.sourceUrl} target="_blank" rel="noopener noreferrer">
          인스타 원문 ↗
        </a>
      </figcaption>
    </figure>
  );
}
