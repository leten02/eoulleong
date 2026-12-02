import { useState } from "react";
import { okcheonSupport, supportCheckedAt } from "./okcheon-support";
import "./okcheon-guide.css";

// A short, fixed list of Okcheon/Chungbuk youth support with the official page for each.
// Amounts are copied from the source page; people apply on that page, not here.
export default function OkcheonSupport() {
  const [open, setOpen] = useState(false);
  const shown = open ? okcheonSupport : okcheonSupport.slice(0, 4);
  return (
    <section className="okcheon-guide is-support" aria-labelledby="okcheon-support-title">
      <header className="okcheon-guide-head">
        <h2 id="okcheon-support-title">옥천에서 받을 수 있는 청년 지원</h2>
        <p>옥천에 살거나 일하는 청년이 신청할 수 있는 군·도 지원이에요.</p>
      </header>
      <ul className="okcheon-support-list">
        {shown.map((item) => (
          <li key={item.name} className="okcheon-support">
            <div className="okcheon-place-top">
              <strong>{item.name}</strong>
              {item.amount && <span className="okcheon-chip is-amount">{item.amount}</span>}
            </div>
            <p>
              <b>대상</b> {item.who}
            </p>
            <p>
              <b>지원</b> {item.what}
            </p>
            {item.how && (
              <p>
                <b>신청</b> {item.how}
              </p>
            )}
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
              {item.sourceLabel} ↗
            </a>
          </li>
        ))}
      </ul>
      {okcheonSupport.length > 4 && (
        <button
          type="button"
          className="okcheon-more"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "접기" : `지원 ${okcheonSupport.length - 4}개 더 보기`}
        </button>
      )}
      <p className="okcheon-guide-note">
        {supportCheckedAt} 공식 안내 기준이에요. 조건과 예산은 바뀔 수 있으니 신청 전에 원문을
        확인해 주세요.
      </p>
    </section>
  );
}
