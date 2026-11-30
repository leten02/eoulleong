import MascotMotion from "../characters/MascotMotion";

export default function HomeProposal({ onPropose }: { onPropose: () => void }) {
  return (
    <div className="home-proposal-line">
      <span className="home-proposal-mascot" aria-hidden="true">
        <MascotMotion action="wait" />
      </span>
      <span>하고 싶은 모임이 있나요?</span>
      <button type="button" className="home-propose" onClick={onPropose}>
        포동이와 모임 만들기 ＋
      </button>
    </div>
  );
}
