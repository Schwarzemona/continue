// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigHandler } from "../config/ConfigHandler.js";
import type { IDE, ILLM } from "../index.js";
import OpenAI from "../llm/llms/OpenAI.js";
import { getErrorMessage } from "../util/errors.js";
import { DEFAULT_AUTOCOMPLETE_OPTS } from "../util/parameters.js";

import { shouldCompleteMultiline } from "./classification/shouldCompleteMultiline.js";
import { ContextRetrievalService } from "./context/ContextRetrievalService.js";

import { isSecurityConcern } from "../indexing/ignore.js";
import { BracketMatchingService } from "./filtering/BracketMatchingService.js";
import { CompletionStreamer } from "./generation/CompletionStreamer.js";
import { postprocessCompletion } from "./postprocessing/index.js";
import { shouldPrefilter } from "./prefiltering/index.js";
import { getAllSnippetsWithoutRace } from "./snippets/index.js";
import { renderPromptWithTokenLimit } from "./templating/index.js";
import type { GetLspDefinitionsFunction } from "./types.js";
import { AutocompleteDebouncer } from "./util/AutocompleteDebouncer.js";
import { AutocompleteLoggingService } from "./util/AutocompleteLoggingService.js";
import AutocompleteLruCache from "./util/AutocompleteLruCache.js";
import { HelperVars } from "./util/HelperVars.js";
import type { AutocompleteInput, AutocompleteOutcome } from "./util/types.js";

const autocompleteCachePromise = AutocompleteLruCache.get();

// Errors that can be expected on occasion even during normal functioning should not be shown.
// Not worth disrupting the user to tell them that a single autocomplete request didn't go through
const ERRORS_TO_IGNORE = [
  // Aborted requests
  "operation was aborted",
];

export class CompletionProvider {
  private autocompleteCache?: AutocompleteLruCache;
  public errorsShown = new Set<string>();
  private readonly bracketMatchingService = new BracketMatchingService();
  private readonly debouncer = new AutocompleteDebouncer();
  private readonly completionStreamer: CompletionStreamer;
  private readonly loggingService = new AutocompleteLoggingService();
  private readonly contextRetrievalService: ContextRetrievalService;

  constructor(
    private readonly configHandler: ConfigHandler,
    private readonly ide: IDE,
    private readonly _injectedGetLlm: () => Promise<ILLM | undefined>,
    private readonly _onError: (e: unknown) => void,
    private readonly getDefinitionsFromLsp: GetLspDefinitionsFunction,
  ) {
    this.completionStreamer = new CompletionStreamer(this.onError.bind(this));
    this.contextRetrievalService = new ContextRetrievalService(this.ide);
    void this.initCache();
  }

  private async initCache() {
    try {
      this.autocompleteCache = await autocompleteCachePromise;
    } catch (e) {
      console.error("Failed to initialize autocomplete cache:", e);
    }
  }

  private async getCache(): Promise<AutocompleteLruCache> {
    this.autocompleteCache ??= await autocompleteCachePromise;
    return this.autocompleteCache;
  }

  private async _prepareLlm(): Promise<ILLM | undefined> {
    const llm = await this._injectedGetLlm();

    if (!llm) {
      return undefined;
    }

    // Temporary fix for JetBrains autocomplete bug as described in https://github.com/continuedev/continue/pull/3022
    // 型上は model / completionOptions.model とも必須だが、外部ホストが欠いた
    // オブジェクトを渡す経路があるため unknown 経由で防御を残す。
    const modelValue: unknown = llm.model;
    if (modelValue === undefined) {
      const completionModel: unknown = llm.completionOptions.model;
      if (typeof completionModel === "string") {
        llm.model = completionModel;
      }
    }

    // Set temperature (but don't override)
    llm.completionOptions.temperature ??= 0.01;

    if (llm instanceof OpenAI) {
      llm.useLegacyCompletionsEndpoint = true;
    }

    return llm;
  }

  private onError(e: unknown) {
    const msg = typeof e === "string" ? e : e instanceof Error ? e.message : "";
    if (ERRORS_TO_IGNORE.some((err) => msg.includes(err))) {
      return;
    }

    console.warn("Error generating autocompletion: ", e);
    if (!this.errorsShown.has(msg)) {
      this.errorsShown.add(msg);
      this._onError(e);
    }
  }

  public cancel() {
    this.loggingService.cancel();
  }

  public accept(completionId: string) {
    const outcome = this.loggingService.accept(completionId);
    if (!outcome) {
      return;
    }
    this.bracketMatchingService.handleAcceptedCompletion(
      outcome.completion,
      outcome.filepath,
    );
  }

  public markDisplayed(completionId: string, outcome: AutocompleteOutcome) {
    this.loggingService.markDisplayed(completionId, outcome);
  }

  private async _getAutocompleteOptions(llm: ILLM) {
    const { config } = await this.configHandler.loadConfig();
    const options = {
      ...DEFAULT_AUTOCOMPLETE_OPTS,
      ...config?.tabAutocompleteOptions,
      ...llm.autocompleteOptions,
    };

    // Enable static contextualization if defined.
    if (config?.experimental?.enableStaticContextualization === true) {
      options.experimental_enableStaticContextualization = true;
    }

    return options;
  }

  public async provideInlineCompletionItems(
    input: AutocompleteInput,
    token: AbortSignal | undefined,
    force?: boolean,
  ): Promise<AutocompleteOutcome | undefined> {
    try {
      // Create abort signal if not given
      if (!token) {
        const controller = this.loggingService.createAbortController(
          input.completionId,
        );
        token = controller.signal;
      }
      const startTime = Date.now();

      const llm = await this._prepareLlm();
      if (!llm) {
        return undefined;
      }

      if (isSecurityConcern(input.filepath)) {
        return undefined;
      }

      const options = await this._getAutocompleteOptions(llm);

      // Debounce
      if (force !== true) {
        if (
          await this.debouncer.delayAndShouldDebounce(options.debounceDelay)
        ) {
          return undefined;
        }
      }

      const autocompleteTemplate = llm.promptTemplates?.autocomplete;
      if (autocompleteTemplate !== undefined) {
        options.template = autocompleteTemplate as string;
      }

      const helper = await HelperVars.create(
        input,
        options,
        llm.model,
        this.ide,
      );

      if (await shouldPrefilter(helper, this.ide)) {
        return undefined;
      }

      const [snippetPayload, workspaceDirs] = await Promise.all([
        getAllSnippetsWithoutRace({
          helper,
          ide: this.ide,
          getDefinitionsFromLsp: this.getDefinitionsFromLsp,
          contextRetrievalService: this.contextRetrievalService,
        }),
        this.ide.getWorkspaceDirs(),
      ]);

      const { prompt, prefix, suffix, completionOptions } =
        renderPromptWithTokenLimit({
          snippetPayload,
          workspaceDirs,
          helper,
          llm,
        });

      // Completion
      let completion: string | undefined = "";
      const cache = await this.getCache();
      const cachedCompletion = helper.options.useCache
        ? await cache.get(helper.prunedPrefix)
        : undefined;
      let cacheHit = false;
      if (cachedCompletion !== undefined && cachedCompletion !== "") {
        cacheHit = true;
        completion = cachedCompletion;
      } else {
        const multiline =
          helper.options.transform !== true || shouldCompleteMultiline(helper);

        const completionStream =
          this.completionStreamer.streamCompletionWithFilters(
            token,
            llm,
            prefix,
            suffix,
            prompt,
            multiline,
            completionOptions,
            helper,
          );

        for await (const update of completionStream) {
          completion += update;
        }

        // Don't postprocess if aborted
        if (token.aborted) {
          return undefined;
        }

        const processedCompletion =
          helper.options.transform === true
            ? postprocessCompletion({
                completion,
                prefix: helper.prunedPrefix,
                suffix: helper.prunedSuffix,
                llm,
              })
            : completion;

        completion = processedCompletion;
      }

      if (completion === undefined || completion === "") {
        return undefined;
      }

      const outcome: AutocompleteOutcome = {
        time: Date.now() - startTime,
        completion,
        prefix,
        suffix,
        prompt,
        modelProvider: llm.underlyingProviderName,
        modelName: llm.model,
        completionOptions,
        cacheHit,
        filepath: helper.filepath,
        numLines: completion.split("\n").length,
        completionId: helper.input.completionId,
        gitRepo: await this.ide.getRepoName(helper.filepath),
        uniqueId: await this.ide.getUniqueId(),
        timestamp: new Date().toISOString(),
        ...helper.options,
      };

      if (options.experimental_enableStaticContextualization) {
        outcome.enabledStaticContextualization = true;
      }

      if (!outcome.cacheHit && helper.options.useCache) {
        void cache
          .put(outcome.prefix, outcome.completion)
          .catch((e: unknown) => {
            console.warn(`Failed to save to cache: ${getErrorMessage(e)}`);
          });
      }

      const ideType = (await this.ide.getIdeInfo()).ideType;
      if (ideType === "jetbrains") {
        this.markDisplayed(input.completionId, outcome);
      }

      return outcome;
    } catch (e) {
      this.onError(e);
    } finally {
      this.loggingService.deleteAbortController(input.completionId);
    }
  }

  public async dispose() {
    if (this.autocompleteCache) {
      await this.autocompleteCache.close();
    }
  }
}
