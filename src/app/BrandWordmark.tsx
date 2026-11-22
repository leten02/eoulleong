export default function BrandWordmark() {
  return (
    <span className="brand-wordmark" aria-label="어울렁더울렁">
      <span className="brand-wave" aria-hidden="true">
        {[..."어울렁"].map((letter, i) => (
          <span className={`brand-letter brand-letter-${i}`} key={i}>
            {letter}
          </span>
        ))}
      </span>
      <span className="logo-second" aria-hidden="true">
        {[..."더울렁"].map((letter, i) => (
          <span key={i}>{letter}</span>
        ))}
      </span>
    </span>
  );
}
