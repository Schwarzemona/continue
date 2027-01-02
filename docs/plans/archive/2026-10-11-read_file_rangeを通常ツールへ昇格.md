---
name: read_file_rangeを通常ツールへ昇格
copyright: © 2026 Schwarzemona All rights reserved.
---

# Promote read_file_range to a normal tool

## Description

The `read_file_range` tool is currently categorized under "experimental tools" and is only enabled when `enableExperimentalTools` is true. This theme aims to move it to the base tool definitions so it is always available.

## Tasks

- [x] Move `toolDefinitions.readFileRangeTool` from `getConfigDependentToolDefinitions` to `getBaseToolDefinitions` in `core/tools/index.ts`.

## Status

- [x] Completed
