import re, collections, os, sys

path = os.path.join(os.path.dirname(__file__), "main.tex")
s = open(path, encoding="utf-8").read()

BS = chr(92)


def strip_comments(text):
    out_lines = []
    for line in text.split("\n"):
        cut = None
        for idx, ch in enumerate(line):
            if ch == "%":
                # count preceding backslashes
                n = 0
                j = idx - 1
                while j >= 0 and line[j] == BS:
                    n += 1
                    j -= 1
                if n % 2 == 0:
                    cut = idx
                    break
        out_lines.append(line if cut is None else line[:cut])
    return "\n".join(out_lines)


s2 = strip_comments(s)

BS = chr(92)
begin_pat = BS + BS + "begin" + BS + "{" + "([^}]+)" + BS + "}"
end_pat = BS + BS + "end" + BS + "{" + "([^}]+)" + BS + "}"
begins = re.findall(begin_pat, s2)
ends = re.findall(end_pat, s2)
cb = collections.Counter(begins)
ce = collections.Counter(ends)
print("unbalanced envs:", {k: (cb[k], ce[k]) for k in set(cb) | set(ce) if cb[k] != ce[k]})

depth = 0
i = 0
bad = False
while i < len(s2):
    c = s2[i]
    if c == BS:
        i += 2
        continue
    if c == "{":
        depth += 1
    elif c == "}":
        depth -= 1
        if depth < 0:
            print("extra close brace at char", i)
            bad = True
            break
    i += 1
print("brace depth at end:", depth, "(bad)" if bad else "(ok)")

img_pat = BS + BS + "includegraphics" + BS + "[[^]]*" + BS + "]" + BS + "{([^}]+)" + BS + "}"
imgs = re.findall(img_pat, s2)
missing = [m for m in imgs if not os.path.exists(os.path.join(os.path.dirname(__file__), "figures", m + ".png"))]
print("images used:", len(imgs), "missing:", missing)

nonascii = sorted({c for c in s if ord(c) > 127})
print("non-ascii chars:", nonascii)
