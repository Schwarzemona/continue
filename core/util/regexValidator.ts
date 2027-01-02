// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/**
 * Validates and sanitizes regex patterns for use with ripgrep
 */

export interface RegexValidationResult {
  isValid: boolean;
  sanitizedQuery?: string;
  error?: string;
  warning?: string;
}

/**
 * Validates a regex pattern and attempts to sanitize common issues
 * @param query The regex pattern to validate
 * @returns Validation result with sanitized query if possible
 */
export function validateAndSanitizeRegex(query: string): RegexValidationResult {
  // Check for common problematic patterns that often fail with ripgrep
  const problematicPatterns = [
    {
      // Triple-escaped quotes
      pattern: /\\\\\\/g,
      issue: "三重バックスラッシュ列は解析エラーの原因になる可能性があります",
      fix: (s: string) => s.replace(/\\\\\\/g, "\\\\"),
    },
    {
      // Unescaped brackets/parentheses that are NOT part of valid regex constructs
      pattern: /(?<!\\)[()[\]]/g, // Removed {} from here since they're valid quantifiers
      issue: "未エスケープの角括弧または括弧",
      fix: null, // Just warn, don't auto-fix as it might be intentional
    },
    {
      // Unescaped braces that are NOT quantifiers (quantifiers are handled separately)
      pattern: /(?<!\\)\{(?![0-9,}]*\})/g,
      issue: "量指定子ではない未エスケープの波括弧",
      fix: null,
    },
    {
      // Raw tab/newline characters (not escaped)
      pattern: /[\t\n\r]/g,
      issue: "生の空白文字はエスケープすべきです",
      fix: (s: string) =>
        s.replace(/\t/g, "\\t").replace(/\n/g, "\\n").replace(/\r/g, "\\r"),
    },
  ];

  let sanitizedQuery = query;
  const warnings: string[] = [];

  // Apply fixes for known issues
  for (const check of problematicPatterns) {
    if (check.pattern.test(query)) {
      if (check.fix) {
        sanitizedQuery = check.fix(sanitizedQuery);
        warnings.push(`修正: ${check.issue}`);
      } else {
        warnings.push(`警告: ${check.issue}`);
      }
    }
  }

  // Try to compile as a JavaScript regex to catch basic syntax errors
  try {
    new RegExp(sanitizedQuery);
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : "Unknown error";
    // If it fails as a JS regex, it might still be valid for ripgrep
    // (ripgrep supports some patterns JS doesn't), but warn the user
    warnings.push(`パターンに構文問題がある可能性があります: ${errorMessage}`);
  }

  // Check for patterns that are valid regex but might not work as expected with ripgrep
  const ripgrepSpecificIssues = [
    {
      pattern: /\\[0-7]{3}/g,
      warning:
        "8進数エスケープシーケンスはripgrepで期待通りに動作しない場合があります",
    },
    {
      pattern: /\(\?[<!=]/,
      warning:
        "先読み/後読みアサーションは、ripgrepがPCRE2でコンパイルされている必要があります",
    },
  ];

  for (const issue of ripgrepSpecificIssues) {
    if (issue.pattern.test(sanitizedQuery)) {
      warnings.push(issue.warning);
    }
  }

  return {
    isValid: true,
    sanitizedQuery,
    warning: warnings.length > 0 ? warnings.join("; ") : undefined,
  };
}

/**
 * Escapes a literal string to be used as a regex pattern
 * @param literal The literal string to escape
 * @returns Escaped string safe for regex use
 */
export function escapeLiteralForRegex(literal: string): string {
  // Escape all regex metacharacters
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Detects if a query looks like it's meant to be a literal search
 * rather than a regex pattern
 * @param query The search query
 * @returns true if it appears to be a literal search
 */
export function looksLikeLiteralSearch(query: string): boolean {
  // If it contains regex metacharacters but they're not escaped,
  // and it doesn't look like an intentional regex pattern
  const hasUnescapedMetachars = /[.*+?^${}()|[\]]/g.test(query);
  const hasEscapedMetachars = /\\[.*+?^${}()|[\]\\]/g.test(query);

  // Check for regex constructs, but be more specific about what we consider regex
  const hasEscapeSequences = /\\[dws]/g.test(query); // \d, \w, \s
  const hasQuantifiers = /\{[0-9,]+\}/g.test(query); // {2,4}, {3}

  // Check for bracket patterns and distinguish between character classes and array access
  const bracketPattern = /\[[^\]]*\]/g;
  const brackets = query.match(bracketPattern);
  let hasCharacterClasses = false;

  if (brackets) {
    hasCharacterClasses = brackets.some((bracket) => {
      const inside = bracket.slice(1, -1); // Remove [ ]
      // Character class indicators: ranges (a-z), multiple chars, negation (^)
      return (
        inside.includes("-") || inside.length > 1 || inside.startsWith("^")
      );
    });
  }

  const hasRegexConstructs =
    hasEscapeSequences || hasQuantifiers || hasCharacterClasses;

  // Likely a literal search if it has unescaped metachars but no regex constructs
  return hasUnescapedMetachars && !hasEscapedMetachars && !hasRegexConstructs;
}

/**
 * Prepares a query for ripgrep by sanitizing problematic patterns
 * @param query The search query
 * @returns Object with sanitized query and any warnings
 */
export function prepareQueryForRipgrep(query: string): {
  query: string;
  warning?: string;
} {
  const validation = validateAndSanitizeRegex(query);

  return {
    query:
      validation.sanitizedQuery !== undefined &&
      validation.sanitizedQuery !== ""
        ? validation.sanitizedQuery
        : query,
    warning: validation.warning,
  };
}

/**
 * Detects whether a query is a pure literal string (contains no regex
 * metacharacters at all). Such a query matches identically whether ripgrep
 * treats it as a regex or as a fixed string, so callers can safely pass
 * `--fixed-strings` to use ripgrep's faster literal matcher.
 * @param query The search query to inspect
 * @returns true when the query contains no regex metacharacters
 */
export function isLiteralQuery(query: string): boolean {
  return !/[.^$+*?()[\]{}|\\]/.test(query);
}
