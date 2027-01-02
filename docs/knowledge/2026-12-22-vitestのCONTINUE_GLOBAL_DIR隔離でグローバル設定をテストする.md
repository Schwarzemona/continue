# vitest の CONTINUE_GLOBAL_DIR 隔離でグローバル設定をテストする

`core` のテストでは、実ホームの `~/.continue/*` が読まれない。`core/test/vitest.setup.ts`（setupFiles）が `CONTINUE_GLOBAL_DIR` をリポジトリ内の隔離ディレクトリへ差し替えているため、`getContinueGlobalPath()` 由来のパスすべて（`getGlobalFolderWithName()` を含む）がそこへ向く。

```typescript
// core/test/vitest.setup.ts（VITEST_POOL_ID でワーカー毎に一意）
const workerId = process.env.VITEST_POOL_ID ?? "0";
const continueGlobalDir = path.resolve(
  process.cwd(),
  "test",
  ".continue-test",
  workerId,
);
process.env.CONTINUE_GLOBAL_DIR = continueGlobalDir;
```

`CONTINUE_GLOBAL_DIR` は `core/util/paths.ts` のモジュール評価時（IIFE）に読み込まれる。そのためテストファイル内で `process.env` を後から書き換えても、`paths.ts` を import した時点の値は変わらない。このため設定は、テストファイルが `paths.ts` を import する前に走る `setupFiles` で行う必要がある（かつては `vitest.global-setup.ts` が担当していたが、テストの並列化に伴いワーカー毎の `vitest.setup.ts` へ移行した）。

## グローバル側の skills / rules をテストする方法

`getGlobalFolderWithName("skills")` が指す先（隔離ディレクトリ配下）ファイルを書けばよい。

```typescript
import { getGlobalFolderWithName } from "../../util/paths";

const globalSkillsDir = getGlobalFolderWithName("skills");
const skillPath = path.join(globalSkillsDir, "global-skill", "SKILL.md");
fs.mkdirSync(path.dirname(skillPath), { recursive: true });
fs.writeFileSync(skillPath, skillFile("global-skill"));
walkDirCache.invalidate();
```

`beforeEach` でディレクトリを作成し、`afterEach` で `fs.rmSync(globalSkillsDir, { recursive: true, force: true })` により削除する。`setUpTestDir()` はワークスペース側（`os.tmpdir()/testWorkspaceDir`）しか初期化しないため、グローバル側は明示的にクリーンアップする必要がある。

実ホームが隔離されていない環境で誤って実ホームへ書き込まないよう、ガードを置く。

```typescript
const hasIsolatedGlobalDir = Boolean(process.env.CONTINUE_GLOBAL_DIR);

it.skipIf(!hasIsolatedGlobalDir)(
  "registers a global skill exactly once",
  async () => {
    // ...
  },
);
```

## 関連する挙動

- `walkDir` の `DEFAULT_IGNORE_DIRS` には `.continue/` が含まれるが `.claude/` は含まれない。`.claude/skills` は `walkDir` で正常に走査できる。
- `getAllDotContinueDefinitionFiles` は `content` を返す。呼び出し側で `.map((file) => file.path)` にすると content が破棄され、後続で `ide.readFile` の再読が発生する。
- `readFile` の呼び出し回数を検証するには `FileSystemIde` を継承してカウントする。

```typescript
class CountingFileSystemIde extends FileSystemIde {
  public skillFileReads = 0;

  readFile(fileUri: string): Promise<string> {
    if (fileUri.endsWith("SKILL.md")) {
      this.skillFileReads += 1;
    }
    return super.readFile(fileUri);
  }
}
```

## 関連ファイル

- `core/test/vitest.setup.ts`
- `core/util/paths.ts`
- `core/test/testDir.ts`
- `core/config/markdown/loadMarkdownSkills.vitest.ts`
