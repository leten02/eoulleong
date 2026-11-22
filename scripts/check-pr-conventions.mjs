import { readFileSync } from "node:fs";
const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
if (!pr) throw new Error("Pull request event required");
const types = "feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert";
const errors = [];
if (
  !/^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^\n)]+\))?: \S.+$/.test(
    pr.title,
  )
)
  errors.push("PR 제목: feat: 짧은 한글 요약");
const branch = pr.head.ref;
const release = /^release\/v\d+\.\d+\.\d+$/.test(branch);
const issueBranch = new RegExp(`^[1-9]\\d*-(${types}|hotfix)/[^\\s]+$`).test(branch);
if (!(release || issueBranch || branch === "develop"))
  errors.push("브랜치: 이슈번호-feat/작업명 또는 release/v0.1.0");
if (!/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#[1-9]\d*\b/i.test(pr.body || ""))
  errors.push("PR 본문에 Closes #이슈번호가 필요합니다");
if (
  pr.base.ref === "main" &&
  !(release || branch === "develop" || /^[1-9]\d*-hotfix\//.test(branch))
)
  errors.push("main에는 develop·release·hotfix만 병합합니다");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Pull request conventions passed");
