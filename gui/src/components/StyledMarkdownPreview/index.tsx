// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ctxItemToRifWithContents } from "core/commands/util";
import { memo, useMemo, useRef, type JSX, type ReactNode } from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import styled from "styled-components";
import type { PluggableList } from "unified";
import { v4 as uuidv4 } from "uuid";
import {
  defaultBorderRadius,
  vscBackground,
  vscEditorBackground,
  vscForeground,
} from "..";
import useUpdatingRef from "../../hooks/useUpdatingRef";
import { useAppSelector } from "../../redux/hooks";
import { selectUIConfig } from "../../redux/slices/configSlice";
import { getContextItemsFromHistory } from "../../redux/thunks/updateFileSymbols";
import { getFontSize } from "../../util";
import { ToolTip } from "../gui/Tooltip";
import FilenameLink from "./FilenameLink";
import "./katex.css";
import "./markdown.css";
import { annotateCodeNodes, indexCodeBlocks } from "./markdownPlugins";
import MermaidBlock from "./MermaidBlock";
import { rehypeHighlightPlugin } from "./rehypeHighlightPlugin";
import { SecureImageComponent } from "./SecureImageComponent";
import { StepContainerPreToolbar } from "./StepContainerPreToolbar";
import SymbolLink from "./SymbolLink";
import { SyntaxHighlightedPre } from "./SyntaxHighlightedPre";
import { isSymbolNotRif, matchCodeToSymbolOrFile } from "./utils";
import { fixDoubleDollarNewLineLatex } from "./utils/fixDoubleDollarLatex";
import { patchNestedMarkdown } from "./utils/patchNestedMarkdown";
import { remarkTables } from "./utils/remarkTables";

const StyledMarkdown = styled.div<{
  fontSize?: number;
  whiteSpace: string;
  bgColor: string;
}>`
  h1 {
    font-size: 1.25em;
  }

  h2 {
    font-size: 1.15em;
  }

  h3 {
    font-size: 1.05em;
  }

  h4 {
    font-size: 1em;
  }

  h5 {
    font-size: 0.95em;
  }

  h6 {
    font-size: 0.9em;
  }

  pre {
    white-space: ${(props) => props.whiteSpace};
    background-color: ${vscEditorBackground};
    border-radius: ${defaultBorderRadius};

    max-width: calc(100vw - 24px);
    overflow-x: scroll;
    overflow-y: hidden;

    padding: 8px;
  }

  code {
    span.line:empty {
      display: none;
    }
    word-wrap: break-word;
    border-radius: 0.3125rem;
    background-color: ${vscEditorBackground};
    font-size: ${getFontSize() - 2}px;
    font-family: var(--vscode-editor-font-family);
  }

  ul ul,
  ul ol,
  ol ul,
  ol ol {
    padding-left: 1.5em;
    margin-top: 1em;
  }

  li {
    margin-bottom: 0.8em;
  }
  li:last-child {
    margin-bottom: 0;
  }

  ul,
  ol {
    padding-left: 2em;
  }

  code:not(pre > code) {
    font-family: var(--vscode-editor-font-family);
  }

  background-color: ${(props) => props.bgColor};
  font-family:
    var(--vscode-font-family),
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Roboto,
    Oxygen,
    Ubuntu,
    Cantarell,
    "Open Sans",
    "Helvetica Neue",
    sans-serif;
  font-size: ${(props) =>
    props.fontSize !== undefined &&
    props.fontSize !== 0 &&
    !Number.isNaN(props.fontSize)
      ? props.fontSize
      : getFontSize()}px;
  padding-left: 8px;
  padding-right: 8px;
  color: ${vscForeground};

  p,
  li,
  ol,
  ul {
    line-height: 1.5;
  }

  * {
    word-break: break-word;
  }

  > *:first-child {
    margin-top: 0;
  }

  > *:last-child {
    margin-bottom: 0;
  }
`;

interface StyledMarkdownPreviewProps {
  showToolCallStatusIcon?: boolean;
  source?: string;
  className?: string;
  isRenderingInStepContainer?: boolean; // Currently only used to control the rendering of codeblocks
  scrollLocked?: boolean;
  itemIndex?: number;
  useParentBackgroundColor?: boolean;
  disableManualApply?: boolean;
  toolCallId?: string;
  expandCodeblocks?: boolean;
  collapsible?: boolean;
}

const HLJS_LANGUAGE_CLASSNAME_PREFIX = "language-";

// hast の hProperties 経由で渡される data-* は型保証がないため unknown で受けて検証する
interface CodeBlockChildProps {
  className?: unknown;
  range?: unknown;
  "data-relativefilepath"?: unknown;
  "data-codeblockcontent"?: unknown;
  "data-islastcodeblock"?: unknown;
}

type PreProps = JSX.IntrinsicElements["pre"] &
  ExtraProps & { "data-codeblockindex"?: unknown };

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function hasCodeBlockChildProps(
  value: unknown,
): value is { props: CodeBlockChildProps } {
  return (
    typeof value === "object" &&
    value !== null &&
    "props" in value &&
    typeof value.props === "object" &&
    value.props !== null
  );
}

function getLanguageFromClassName(className: unknown): string | null {
  if (typeof className !== "string" || className === "") {
    return null;
  }

  const language = className
    .split(" ")
    .find((word) => word.startsWith(HLJS_LANGUAGE_CLASSNAME_PREFIX))
    ?.split("-")[1];

  return language ?? null;
}

function getCodeChildrenContent(children: ReactNode) {
  if (typeof children === "string") {
    return children;
  } else if (
    Array.isArray(children) &&
    children.length > 0 &&
    typeof children[0] === "string"
  ) {
    return children[0];
  }
  return undefined;
}

/*
  markdown処理はreact-markdown(unified 11 / hast-util-to-jsx-runtime)を使う。
  旧react-remarkが内部で使うrehype-react@6/hast-to-hyperscript@9は、React要素の
  内部フィールド(_owner/_store)の有無で「Reactか」を判定してstyle文字列をオブジェクトへ
  変換するが、React 19ではproductionビルドでこれらのフィールドが消えるためstyleが
  文字列のまま渡り "The `style` prop expects a mapping..." でクラッシュした。
*/
const REMARK_PLUGINS: PluggableList = [
  remarkTables,
  [remarkMath, { singleDollarTextMath: true }],
  annotateCodeNodes,
];

const REHYPE_PLUGINS: PluggableList = [
  rehypeKatex,
  rehypeHighlightPlugin(),
  // Note: rehype-highlight は lowlight の `common` 言語セットを使う。
  // 未対応言語を追加する足場として plugins 配列の拡張点は以下に。
  // https://github.com/highlightjs/highlight.js/blob/main/SUPPORTED_LANGUAGES.md
  indexCodeBlocks,
];

/*
  react-markdown は非Memoのため、親が再描画されるたびにsource全体に対して
  unifiedパイプライン(remark→rehype→構文ハイライト)を再実行する。
  ストリーミング中はhistory購読でこの COMPONENT がトークン毎に再描画されるため、
  sourceとcomponentsが同じMarkdownサブツリーだけをMemoで遮断する。
*/
const MarkdownBody = memo(
  ({
    source,
    components,
  }: {
    source: string;
    components: Components;
    /**
     * シンボルプール（state.session.symbols）の同一性そのものを渡す再描画シグナル。
     * 本体では読まないが、memo の浅い比較で「source/components 変化なしでも
     * シンボル到達時に再評価」させる。これが無いと非同期取得したシンボルが
     * 既存メッセージに反映されない（code コンポーネントは ref 読みでも、
     * MarkdownBody 自体が遮断されるため再描画が起きない）。
     */
    symbolsEpoch?: unknown;
  }) => {
    return (
      <Markdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={components}
        // 旧実装(remark-rehype@8)は allowDangerousHtml なしで生のHTMLを
        // 除去していたため、同じ挙動を維持する。
        skipHtml
      >
        {source}
      </Markdown>
    );
  },
);

const StyledMarkdownPreview = memo((props: StyledMarkdownPreviewProps) => {
  // The refs are a workaround because rehype options are stored on initiation
  // So they won't use the most up-to-date state values
  // So in this case we just put them in refs

  // The logic here is to get file names from
  // 1. Context items found in past messages
  // 2. Toolbar Codeblocks found in past messages
  const history = useAppSelector((state) => state.session.history);
  const allSymbols = useAppSelector((state) => state.session.symbols);
  const pastFileInfo = useMemo(() => {
    const index = props.itemIndex;
    if (index === undefined) {
      return {
        symbols: [],
        rifs: [],
      };
    }
    const pastContextItems = getContextItemsFromHistory(history, index);
    const rifs = pastContextItems.map((item) =>
      ctxItemToRifWithContents(item, true),
    );
    const symbols = Object.entries(allSymbols)
      .filter((e) => pastContextItems.find((item) => item.uri?.value === e[0]))
      .map((f) => f[1])
      .flat();

    return {
      symbols,
      rifs,
    };
  }, [props.itemIndex, history, allSymbols]);
  // 同期描画で参照するプールは useUpdatingRef（effect 更新）だと 1 拍遅れる。
  // symbolsEpoch 由来の再描画で「同一 render」のプールを code コンポーネントが
  // 読むよう、ref への代入は render 中に行う。
  const pastFileInfoRef = useRef(pastFileInfo);
  pastFileInfoRef.current = pastFileInfo;
  const itemIndexRef = useUpdatingRef(props.itemIndex);
  // components の閉環から最新の props を読むための参照。
  // components の同一性を安定させ、ストリーミング中の再マウント
  // (スクロール位置消失・ちらつき・再ハイライト)を防ぐ
  const propsRef = useUpdatingRef(props);

  const codeblockStreamIdsRef = useRef<string[]>([]);

  const markdownSource = useMemo(
    () =>
      // some patches to source markdown are applied here:
      fixDoubleDollarNewLineLatex(patchNestedMarkdown(props.source ?? "")),
    [props.source],
  );

  // 同一性を安定させるため useMemo で包む。無造作に再生成すると
  // react-markdown のカスタム型が変わり、ソース更新ごとに
  // コードブロック全体が再マウントされる
  const components: Components = useMemo(
    () => ({
      a: ({ ...aProps }) => {
        return (
          <ToolTip place="top" className="m-0 p-0" content={aProps.href}>
            <a href={aProps.href} target="_blank" className="hover:underline">
              {aProps.children}
            </a>
          </ToolTip>
        );
      },
      // `data-*` は HTML 要素の既定 props 型に含まれないため unknown で受け、
      // hast から hProperties 経由で渡される値を検証してから使う。
      pre: (preProps: PreProps) => {
        const rawCodeBlockIndex = preProps["data-codeblockindex"];
        const codeBlockIndex =
          typeof rawCodeBlockIndex === "number" ? rawCodeBlockIndex : 0;

        const preChild: unknown = Array.isArray(preProps.children)
          ? preProps.children[0]
          : preProps.children;
        const preChildProps: CodeBlockChildProps = hasCodeBlockChildProps(
          preChild,
        )
          ? preChild.props
          : {};
        const range = stringOrUndefined(preChildProps.range);
        const relativeFilePath = stringOrUndefined(
          preChildProps["data-relativefilepath"],
        );
        const codeBlockContent =
          stringOrUndefined(preChildProps["data-codeblockcontent"]) ?? "";

        if (propsRef.current.isRenderingInStepContainer !== true) {
          return <SyntaxHighlightedPre {...preProps} />;
        }

        const language = getLanguageFromClassName(preChildProps.className);

        const isLastCodeblock = preChildProps["data-islastcodeblock"] === true;

        codeblockStreamIdsRef.current[codeBlockIndex] ??= uuidv4();

        return (
          <StepContainerPreToolbar
            showToolCallStatusIcon={propsRef.current.showToolCallStatusIcon}
            codeBlockContent={codeBlockContent}
            codeBlockIndex={codeBlockIndex}
            codeBlockStreamId={codeblockStreamIdsRef.current[codeBlockIndex]} // ignored if toolCallId stream state is found
            disableManualApply={propsRef.current.disableManualApply}
            expanded={propsRef.current.expandCodeblocks}
            forceToolCallId={propsRef.current.toolCallId}
            isLastCodeblock={isLastCodeblock}
            itemIndex={itemIndexRef.current}
            language={language}
            range={range}
            relativeFilepath={relativeFilePath}
            collapsible={propsRef.current.collapsible}
          >
            <SyntaxHighlightedPre {...preProps} />
          </StepContainerPreToolbar>
        );
      },
      code: ({ ...codeProps }) => {
        const content = getCodeChildrenContent(codeProps.children);

        if (content !== undefined && content !== "") {
          const { symbols, rifs } = pastFileInfoRef.current;

          const matchedSymbolOrFile = matchCodeToSymbolOrFile(
            content,
            symbols,
            rifs,
          );
          if (matchedSymbolOrFile) {
            if (isSymbolNotRif(matchedSymbolOrFile)) {
              return (
                <SymbolLink content={content} symbol={matchedSymbolOrFile} />
              );
            }
            return <FilenameLink rif={matchedSymbolOrFile} />;
          }
        }
        if (codeProps.className?.includes("language-mermaid") === true) {
          // children の既定文字列化はオブジェクト混在時に [object Object] になるため、
          // 上の getCodeChildrenContent で取り出した文字列を使う
          const codeText = content ?? "";
          return <MermaidBlock code={codeText} />;
        }
        return <code {...codeProps}>{codeProps.children}</code>;
      },
      img: ({ ...imgProps }) => {
        return (
          <SecureImageComponent
            src={imgProps.src}
            alt={imgProps.alt}
            title={imgProps.title}
            className={imgProps.className}
          />
        );
      },
    }),
    // 3 つの ref は useUpdatingRef / useRef 由来で参照安定。追加しても memoize は崩れない
    [itemIndexRef, pastFileInfoRef, propsRef],
  );

  const uiConfig = useAppSelector(selectUIConfig);
  const codeWrapState = (uiConfig?.codeWrap ?? true) ? "pre-wrap" : "pre";

  return (
    <StyledMarkdown
      fontSize={getFontSize()}
      whiteSpace={codeWrapState}
      bgColor={props.useParentBackgroundColor === true ? "" : vscBackground}
    >
      <MarkdownBody
        source={markdownSource}
        components={components}
        symbolsEpoch={allSymbols}
      />
    </StyledMarkdown>
  );
});

export default StyledMarkdownPreview;
