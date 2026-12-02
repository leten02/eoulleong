import { okcheonPlaces, placesCheckedAt } from "./okcheon-places";
import "./okcheon-guide.css";

// Where people in Okcheon already gather. Facts come from each place's own public page;
// nothing here is a partnership or a booking made through 어울렁.
export default function OkcheonPlaces() {
  return (
    <section className="okcheon-guide" aria-labelledby="okcheon-places-title">
      <header className="okcheon-guide-head">
        <h2 id="okcheon-places-title">옥천에서 청년이 모이는 곳</h2>
        <p>퇴근 후 들러 볼 만한 공간과 동네 모임이에요.</p>
      </header>
      <ul className="okcheon-place-list">
        {okcheonPlaces.map((place) => (
          <li key={place.name} className="okcheon-place">
            <div className="okcheon-place-top">
              <strong>{place.name}</strong>
              <span className="okcheon-chip">{place.kind}</span>
            </div>
            <p className="okcheon-place-do">{place.what}</p>
            {place.address && <p className="okcheon-place-meta">{place.address}</p>}
            <div className="okcheon-place-links">
              {place.contact && (
                <a href={`tel:${place.contact.replace(/[^0-9]/g, "")}`}>{place.contact}</a>
              )}
              <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer">
                {place.sourceLabel} ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="okcheon-guide-note">
        {placesCheckedAt} 공개 정보 기준이에요. 운영 시간과 예약은 각 공간에 먼저 물어봐 주세요.
      </p>
    </section>
  );
}
