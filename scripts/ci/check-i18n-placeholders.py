#!/usr/bin/env python3
"""Reject translations react-intl cannot fill in.

The app passes values by the argument names used in en.json. When a
translation renames one ({lab} becomes {laboratory}) or is not a valid ICU
message, react-intl shows the raw text, braces included. Leaving an argument
out is allowed.

With --base, only entries that are fine on that git revision fail the check;
the ones already broken there are listed as warnings.
"""
import argparse
import functools
import json
import pathlib
import re
import subprocess
import sys

NAME = re.compile(r"\s*([^\s{},<>'#]+)\s*")
SELECTOR = re.compile(r"\s*(offset:\s*\d+|=\d+|[^\s{},]+)\s*")
TAG = re.compile(r"<(/?)([a-zA-Z][\w.-]*)\s*(/?)>")


@functools.cache
def message_arguments(text):
    """Names of the arguments and tags in an ICU message; ValueError if malformed."""
    names = set()
    if not any(char in text for char in "{}<"):
        return names

    def message(index, nested):
        tags = []
        while index < len(text):
            char = text[index]
            if char == "'" and text[index + 1 : index + 2] == "'":
                index += 2
            elif char == "'" and text[index + 1 : index + 2] in ("{", "}", "<", ">"):
                end = text.find("'", index + 2)
                index = len(text) if end < 0 else end + 1
            elif char == "{":
                index = argument(index + 1)
            elif char == "}":
                if not nested:
                    raise ValueError("unexpected }")
                break
            elif char == "<" and (tag := TAG.match(text, index)):
                closing, name, single = tag.groups()
                if closing:
                    if not tags or tags.pop() != name:
                        raise ValueError(f"</{name}> without <{name}>")
                elif not single:
                    names.add(f"<{name}>")
                    tags.append(name)
                index = tag.end()
            else:
                index += 1
        if tags:
            raise ValueError(f"<{tags[-1]}> is not closed")
        if nested and index >= len(text):
            raise ValueError("missing }")
        return index

    def argument(index):
        match = NAME.match(text, index)
        if not match or text[match.end() : match.end() + 1] not in (",", "}"):
            raise ValueError("malformed argument")
        names.add(match.group(1))
        index = match.end()
        if text[index] == "}":
            return index + 1
        kind = NAME.match(text, index + 1)
        if not kind:
            raise ValueError("malformed argument")
        index = kind.end()
        if kind.group(1) not in ("plural", "select", "selectordinal"):
            end = text.find("}", index)
            if end < 0:
                raise ValueError("missing }")
            return end + 1
        if text[index : index + 1] != ",":
            raise ValueError(f"{kind.group(1)} without options")
        index += 1
        while text[index:].lstrip()[:1] != "}":
            selector = SELECTOR.match(text, index)
            if not selector:
                raise ValueError("malformed option")
            index = selector.end()
            if selector.group(1).startswith("offset:"):
                continue
            if text[index : index + 1] != "{":
                raise ValueError("malformed option")
            index = message(index + 1, True) + 1
        return text.index("}", index) + 1

    message(0, False)
    return names


def problem(english, translation):
    try:
        allowed = message_arguments(english)
    except ValueError:
        return None
    try:
        unknown = message_arguments(translation) - allowed
    except ValueError as error:
        return f"is not a valid message ({error})"
    if unknown:
        expected = ", ".join(sorted(allowed)) or "none"
        return f"uses {', '.join(sorted(unknown))}, en.json has {expected}"
    return None


def broken(english, messages):
    found = {}
    for key, value in messages.items():
        if isinstance(value, str) and isinstance(english.get(key), str):
            reason = problem(english[key], value)
            if reason:
                found[key] = reason
    return found


def on_revision(revision, path):
    result = subprocess.run(
        ["git", "show", f"{revision}:{path.as_posix()}"], capture_output=True
    )
    return json.loads(result.stdout.decode("utf-8")) if result.returncode == 0 else {}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="git revision whose broken entries only warn")
    parser.add_argument("--directory", default="frontend/src/languages")
    args = parser.parse_args()
    directory = pathlib.Path(args.directory)
    source = directory / "en.json"
    english = json.loads(source.read_text(encoding="utf-8"))
    base_english = on_revision(args.base, source) if args.base else {}
    failures = 0
    for path in sorted(directory.glob("*.json")):
        if path.name == "en.json":
            continue
        found = broken(english, json.loads(path.read_text(encoding="utf-8")))
        known = broken(base_english, on_revision(args.base, path)) if args.base else {}
        for key, reason in found.items():
            level = "warning" if key in known else "error"
            failures += level == "error"
            print(f"::{level}::{path.name}: '{key}' {reason}")
    if failures:
        print(f"{failures} translations would show raw text. Correct them on Transifex.")
        return 1
    print("i18n placeholders OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
