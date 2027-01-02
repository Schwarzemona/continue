// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "fs";
import { URL } from "node:url";

import type { Browser, Handler, HTTPResponse, Page } from "puppeteer";

// @ts-expect-error: puppeteer-chromium-resolver has no type declarations
// @prettier-ignore
import PCR from "puppeteer-chromium-resolver";

import type { ContinueConfig, IDE } from "../../..";
import {
  editConfigFile,
  getChromiumPath,
  getContinueUtilsPath,
} from "../../../util/paths";
import type { PageData } from "./DocsCrawler";

// puppeteer-chromium-resolver は型宣言がない。使う形だけをここで定義し、
// 境界で unknown として受けて検証してから使う。
interface PcrResult {
  puppeteer: {
    launch: (options: {
      args: string[];
      executablePath: string;
    }) => Promise<Browser>;
  };
  executablePath: string;
}

function isPcrResult(value: unknown): value is PcrResult {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { puppeteer, executablePath } = value as Record<string, unknown>;
  return (
    typeof executablePath === "string" &&
    typeof puppeteer === "object" &&
    puppeteer !== null &&
    typeof (puppeteer as Record<string, unknown>).launch === "function"
  );
}

async function runPcr(config: { downloadPath: string }): Promise<PcrResult> {
  const pcr = PCR as unknown as (config: {
    downloadPath: string;
  }) => Promise<unknown>;
  const result: unknown = await pcr(config);
  if (!isPcrResult(result)) {
    throw new Error(
      "puppeteer-chromium-resolver の戻り値が想定した形ではありません",
    );
  }
  return result;
}

export class ChromiumCrawler {
  private readonly LINK_GROUP_SIZE = 2;
  private curCrawlCount = 0;

  constructor(
    private readonly startUrl: URL,
    private readonly maxRequestsPerCrawl: number,
    private readonly maxDepth: number,
  ) {}

  static setUseChromiumForDocsCrawling(useChromiumForDocsCrawling: boolean) {
    editConfigFile(
      (config) => ({
        ...config,
        experimental: {
          ...config.experimental,
          useChromiumForDocsCrawling,
        },
      }),
      (config) => config, // Not used in config.yaml
    );
  }

  async *crawl(): AsyncGenerator<PageData> {
    console.debug(
      `[${(this.constructor as { name: string }).name}] Crawling site: ${this.startUrl.toString()}`,
    );

    const stats = await runPcr(ChromiumInstaller.PCR_CONFIG);
    const browser = await stats.puppeteer.launch({
      args: [
        "--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0.4324.150 Safari/537.36",
      ],
      executablePath: stats.executablePath,
    });
    const page = await browser.newPage();

    try {
      yield* this.crawlSitePages(page, this.startUrl, 0);
    } catch (e) {
      console.debug("Error getting links: ", e);
      console.debug(
        "Setting 'useChromiumForDocsCrawling' to 'false' in config.json",
      );

      ChromiumCrawler.setUseChromiumForDocsCrawling(false);
    } finally {
      await browser.close();
    }
  }

  /**
   * We need to handle redirects manually, otherwise there are race conditions.
   *
   * https://github.com/puppeteer/puppeteer/issues/3323#issuecomment-2332333573
   */
  private async gotoPageAndHandleRedirects(page: Page, url: string) {
    const MAX_PAGE_WAIT_MS = 5000;

    await page.goto(url, {
      timeout: 0,
      waitUntil: "networkidle2",
    });

    let responseEventOccurred = false;
    const responseHandler: Handler<HTTPResponse> = (_event) =>
      (responseEventOccurred = true);

    const responseWatcher = new Promise<void>((resolve, _reject) => {
      setTimeout(() => {
        if (responseEventOccurred) {
          setTimeout(() => {
            resolve();
          }, MAX_PAGE_WAIT_MS);
        } else {
          resolve();
        }
      }, 500);
    });

    page.on("response", responseHandler);

    await Promise.race([responseWatcher, page.waitForNavigation()]);
  }

  private async *crawlSitePages(
    page: Page,
    curUrl: URL,
    depth: number,
    visitedLinks = new Set<string>(),
  ): AsyncGenerator<PageData> {
    const urlStr = curUrl.toString();

    if (visitedLinks.has(urlStr)) {
      return;
    }

    await this.gotoPageAndHandleRedirects(page, urlStr);

    const htmlContent = await page.content();
    const linkGroups = await this.getLinkGroupsFromPage(page, curUrl);
    this.curCrawlCount++;

    visitedLinks.add(urlStr);

    yield {
      path: curUrl.pathname,
      url: urlStr,
      content: htmlContent,
    };

    for (const linkGroup of linkGroups) {
      let enqueuedLinkCount = this.curCrawlCount;

      for (const link of linkGroup) {
        enqueuedLinkCount++;
        // console.log({ enqueuedLinkCount, url: this.startUrl.toString() });
        if (
          enqueuedLinkCount <= this.maxRequestsPerCrawl &&
          depth <= this.maxDepth
        ) {
          yield* this.crawlSitePages(
            page,
            new URL(link),
            depth + 1,
            visitedLinks,
          );
        }
      }
    }
  }

  private stripHashFromUrl(urlStr: string) {
    try {
      const url = new URL(urlStr);
      url.hash = "";
      return url;
    } catch (_err) {
      return null;
    }
  }

  private isValidHostAndPath(newUrl: URL, curUrl: URL) {
    return (
      newUrl.pathname.startsWith(curUrl.pathname) && newUrl.host === curUrl.host
    );
  }

  private async getLinksFromPage(page: Page, curUrl: URL) {
    // 外側の `links` を shadow しないため、DOM 側の要素名で呼ぶ。
    const links = await page.$$eval("a", (anchors) =>
      anchors.map((a) => a.href),
    );

    const cleanedLinks = links
      .map((link) => this.stripHashFromUrl(link))
      .filter(
        (newUrl) =>
          newUrl !== null &&
          this.isValidHostAndPath(newUrl, curUrl) &&
          newUrl !== curUrl,
      )
      .map((newUrl) => (newUrl as URL).href);

    const dedupedLinks = Array.from(new Set(cleanedLinks));

    return dedupedLinks;
  }

  private async getLinkGroupsFromPage(page: Page, curUrl: URL) {
    const links = await this.getLinksFromPage(page, curUrl);

    const groups = links.reduce<string[][]>((acc, link, i) => {
      const groupIndex = Math.floor(i / this.LINK_GROUP_SIZE);

      if (groupIndex >= acc.length) {
        acc.push([]);
      }

      acc[groupIndex].push(link);

      return acc;
    }, []);

    return groups;
  }
}

export class ChromiumInstaller {
  static PCR_CONFIG = { downloadPath: getContinueUtilsPath() };

  constructor(
    private readonly ide: IDE,
    private readonly config: ContinueConfig,
  ) {
    if (this.shouldInstallOnStartup()) {
      console.log("Installing Chromium");
      void this.install();
    }
  }

  isInstalled() {
    return fs.existsSync(getChromiumPath());
  }

  shouldInstallOnStartup() {
    return (
      !this.isInstalled() &&
      this.config.experimental?.useChromiumForDocsCrawling === true
    );
  }

  shouldProposeUseChromiumOnCrawlFailure() {
    const { experimental } = this.config;

    return (
      experimental?.useChromiumForDocsCrawling === undefined ||
      experimental.useChromiumForDocsCrawling
    );
  }

  async proposeAndAttemptInstall(site: string) {
    const userAcceptedInstall = await this.proposeInstall(site);

    if (userAcceptedInstall) {
      const didInstall = await this.install();
      return didInstall;
    }
    return false;
  }

  async install() {
    try {
      await runPcr(ChromiumInstaller.PCR_CONFIG);

      ChromiumCrawler.setUseChromiumForDocsCrawling(true);

      return true;
    } catch (error) {
      console.debug("Error installing Chromium : ", error);
      console.debug(
        "Setting 'useChromiumForDocsCrawling' to 'false' in config.json",
      );

      ChromiumCrawler.setUseChromiumForDocsCrawling(false);

      void this.ide.showToast("error", "Failed to install Chromium");

      return false;
    }
  }

  private async proposeInstall(site: string) {
    const msg =
      `Unable to crawl documentation site: "${site}".` +
      "We recommend installing Chromium. " +
      "Download progress can be viewed in the developer console.";

    const actionMsg = "Install Chromium";

    const res: unknown = await this.ide.showToast("warning", msg, actionMsg);

    return res === actionMsg;
  }
}
