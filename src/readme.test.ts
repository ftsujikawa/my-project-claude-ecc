import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import packageJson from "../package.json";

const README = readFileSync("README.md", "utf8");

/** The first cell of each row, without the heading and the backticks. */
function firstCells(heading: string): string[] {
  const section = README.split(`\n## ${heading}\n`)[1].split("\n## ")[0];
  return [...section.matchAll(/^\| `([^`]+)` \|/gm)].map(([, cell]) => cell);
}

test("the README lists every command", () => {
  const commands = Object.keys(packageJson.scripts).map(
    (name) => `npm run ${name}`,
  );

  expect(firstCells("コマンド").toSorted()).toEqual(commands.toSorted());
});

test("the README lists every environment variable", () => {
  const example = readFileSync(".env.example", "utf8");
  const variables = [...example.matchAll(/^(\w+)=/gm)].map(([, name]) => name);

  expect(firstCells("環境変数").toSorted()).toEqual(variables.toSorted());
});

test("every file in the README exists", () => {
  const paths = firstCells("ファイル構成");

  expect(paths).not.toHaveLength(0);
  expect(paths.filter((path) => !existsSync(path))).toEqual([]);
});
