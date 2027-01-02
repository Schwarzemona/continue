// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { JSDOM } from "jsdom";

import { getErrorMessage } from "./errors";

export async function findFaviconPath(url: URL): Promise<string | undefined> {
  const baseUrl = `${url.protocol}//${url.hostname}`;

  try {
    const response = await fetch(baseUrl);
    if (!response.ok) {
      throw new Error(
        `HTTPエラーが発生しました。ステータス: ${response.status}`,
      );
    }

    const html = await response.text();
    const dom = new JSDOM(html);
    const document = dom.window.document;

    // Look for favicon in <link> tags
    const linkTags = document.querySelectorAll('link[rel*="icon"]');

    for (const link of linkTags) {
      const href = link.getAttribute("href");
      if (href !== null && href !== "") {
        return new URL(href, baseUrl).toString();
      }
    }
  } catch (error) {
    console.debug(
      `Failed to fetch favicon for ${baseUrl}: ${getErrorMessage(error)}`,
    );
  }

  console.debug(`Failed to find favicon for ${baseUrl}`);
  return undefined;
}

export async function getFaviconBase64(
  faviconUrl: string,
): Promise<string | undefined> {
  try {
    const response = await fetch(faviconUrl);

    if (!response.ok) {
      throw new Error(
        `HTTPエラーが発生しました。ステータス: ${response.status}`,
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce(
        (data, byte) => data + String.fromCharCode(byte),
        "",
      ),
    );
    const contentType = response.headers.get("content-type");
    const mimeType =
      contentType !== null && contentType !== "" ? contentType : "image/x-icon";

    return `data:${mimeType};base64,${base64}`;
  } catch (error) {
    console.debug(
      `Failed to fetch favicon from ${faviconUrl}: ${getErrorMessage(error)}`,
    );
    return undefined;
  }
}

export async function fetchFavicon(url: URL): Promise<string | undefined> {
  const faviconPath = await findFaviconPath(url);
  if (faviconPath !== undefined && faviconPath !== "") {
    return getFaviconBase64(faviconPath);
  }
  return undefined;
}
