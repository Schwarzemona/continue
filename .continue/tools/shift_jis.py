# -*- coding: utf-8 -*-
"""JIS非包含文字・中国語簡体字・ハングルの混入検査。
想定される正当な出力(©, ⏎)はホワイトリスト。用法: python shift_jis.py <file> [...]
"""
import sys

WHITELIST = set("©⏎—–⌘⌥⌫⚠️📖⇧")
Simplified = set(
    "复杂这优对应关们让发视语译测试错误显东车鸟龙齐页风飞门问题个么"
)
SIMPLIFIED_WORDS = ["复杂"]


def check(path: str) -> int:
    findings = 0
    with open(path, encoding="utf-8") as f:
        for lineno, line in enumerate(f, 1):
            for col, ch in enumerate(line, 1):
                if ord(ch) < 128 or ch in WHITELIST:
                    continue
                reason = None
                if "가" <= ch <= "힯" or "ᄀ" <= ch <= "ᇿ":
                    reason = "HANGUL"
                elif ch in Simplified:
                    reason = "SIMPLIFIED?"
                else:
                    try:
                        ch.encode("shift_jis")
                    except UnicodeEncodeError:
                        reason = "NON-JIS"
                if reason:
                    findings += 1
                    ctx = line[max(0, col - 15) : col + 15].strip()
                    print(f"{path}:{lineno}:{col} [{reason}] {ch!r} | {ctx}")
            for w in SIMPLIFIED_WORDS:
                idx = line.find(w)
                if idx >= 0:
                    findings += 1
                    print(f"{path}:{lineno}:{idx + 1} [SIMPLIFIED-WORD] {w} | {line.strip()[:60]}")
    return findings


if __name__ == "__main__":
    total = 0
    for p in sys.argv[1:]:
        total += check(p)
    print(f"total findings: {total}")
    sys.exit(0)
