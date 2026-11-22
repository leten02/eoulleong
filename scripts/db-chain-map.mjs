// Writes docs/db-request-chain.md: the order of the layered eoulleong.request() functions (outermost
// first) and which ops each layer handles itself. Run against a migrated local DB:
//   DATABASE_URL=postgres://orders_test@127.0.0.1:55439/eoulleong_orders_test_e2e node scripts/db-chain-map.mjs
// It is a map for reading and for a future flatten; it never changes the database.
import { writeFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url || !/eoulleong_orders_test_/.test(url))
  throw Error("Point DATABASE_URL at a local eoulleong_orders_test_* database.");
const pool = new pg.Pool({ connectionString: url, ssl: false });
const { rows } = await pool.query(
  `SELECT p.proname, p.prosrc FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='eoulleong' AND p.proname LIKE 'request%'`,
);
await pool.end();
const byName = new Map(rows.map((r) => [r.proname, r.prosrc]));
const chain = [];
for (let name = "request"; name && !chain.includes(name);) {
  const src = byName.get(name);
  if (!src) break;
  chain.push(name);
  name = /eoulleong\.(request_before_\w+)\(/.exec(src)?.[1];
}
const opsOf = (src) => {
  const ops = new Set();
  for (const m of src.matchAll(/p_op\s*=\s*'([\w.]+)'/g)) ops.add(m[1]);
  for (const m of src.matchAll(/p_op\s+IN\s*\(([^)]*)\)/g))
    for (const o of m[1].matchAll(/'([\w.]+)'/g)) ops.add(o[1]);
  for (const m of src.matchAll(/p_op\s+LIKE\s+'([\w.%]+)'/g)) ops.add(m[1]);
  return [...ops].sort();
};
const lines = [
  "# DB 요청 처리 레이어 지도",
  "",
  "`eoulleong.request()`는 마이그레이션마다 이전 함수를 `request_before_*`로 이름을 바꾸고 감싸는 방식으로 쌓였어요.",
  "위에서 아래로 바깥 → 안쪽 순서이고, 각 레이어가 직접 다루는 op를 적었어요. 요청은 바깥부터 들어가 안쪽으로 내려가요.",
  "",
  "주의: `request_before_X`라는 이름은 'X 기능을 붙이기 직전의 함수'라는 뜻이라, 그 안의 로직은 X가 아니라 바로 앞 마이그레이션의 것이에요.",
  "",
  "자동 생성 파일이에요. 마이그레이션을 추가한 뒤 `node scripts/db-chain-map.mjs`로 다시 만들어 주세요.",
  "",
  `레이어 ${chain.length}개 · 전체 ${[...byName.values()].reduce((n, s) => n + s.split("\n").length, 0)}줄`,
  "",
  "| # | 함수 | 줄 | 직접 다루는 op |",
  "| - | - | - | - |",
  ...chain.map((name, i) => {
    const src = byName.get(name);
    return `| ${i + 1} | \`${name}\` | ${src.split("\n").length} | ${
      opsOf(src)
        .map((o) => "`" + o + "`")
        .join(" ") || "-"
    } |`;
  }),
  "",
];
const orphans = [...byName.keys()].filter((n) => !chain.includes(n));
if (orphans.length)
  lines.push("체인에 연결되지 않은 함수: " + orphans.map((o) => `\`${o}\``).join(", "), "");
writeFileSync("docs/db-request-chain.md", lines.join("\n"));
console.log(`layers=${chain.length} orphans=${orphans.length}`);
