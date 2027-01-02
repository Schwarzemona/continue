// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Chunk } from "../../../";

import { findUriInDirs } from "../../../util/uri";
import { deduplicateChunks } from "../util";

import type { RetrievalPipelineRunArguments } from "./BaseRetrievalPipeline";
import BaseRetrievalPipeline from "./BaseRetrievalPipeline";

export default class NoRerankerRetrievalPipeline extends BaseRetrievalPipeline {
  async run(_args: RetrievalPipelineRunArguments): Promise<Chunk[]> {
    const { input, nFinal, filterDirectory, config } = this.options;

    // The codebase tool uses embeddings as its primary retrieval source.
    const embeddingsNFinal = nFinal;

    let retrievalResults: Chunk[] = [];

    let embeddingsChunks: Chunk[] = [];
    try {
      embeddingsChunks = config.selectedModelByRole.embed
        ? await this.retrieveEmbeddings(input, embeddingsNFinal)
        : [];
    } catch (error) {
      console.error("Error retrieving embeddings:", error);
    }

    if (this.options.config.experimental?.codebaseToolCallingOnly === true) {
      let toolBasedChunks: Chunk[] = [];
      try {
        toolBasedChunks = await this.retrieveWithTools(input);
      } catch (error) {
        console.error("Error retrieving tool based chunks:", error);
      }
      retrievalResults.push(...toolBasedChunks);
    } else {
      retrievalResults.push(...embeddingsChunks);
    }

    if (filterDirectory !== undefined && filterDirectory !== "") {
      // Backup if the individual retrieval methods don't listen
      retrievalResults = retrievalResults.filter((chunk) => {
        const foundInDir = findUriInDirs(chunk.filepath, [
          filterDirectory,
        ]).foundInDir;
        return foundInDir !== null && foundInDir !== "";
      });
    }

    const deduplicatedRetrievalResults: Chunk[] =
      deduplicateChunks(retrievalResults);

    return deduplicatedRetrievalResults;
  }
}
