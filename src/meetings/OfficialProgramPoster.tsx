import { useState } from "react";
import type { OfficialProgram } from "../api/community-types";
import { officialProgramPoster } from "./official-program-posters";

export default function OfficialProgramPoster({ program }: { program: OfficialProgram }) {
  const poster = officialProgramPoster(program);
  const [failed, setFailed] = useState("");
  const available = poster && failed !== poster.src;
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
        <span>공식 포스터 · {poster.credit}</span>
        <a href={poster.sourceUrl} target="_blank" rel="noopener noreferrer">
          {poster.sourceUrl.includes("instagram.com") ? "인스타 원문" : "공식 안내"} ↗
        </a>
      </figcaption>
    </figure>
  );
}
