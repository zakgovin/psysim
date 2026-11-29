"""Print incoming dialogue blocks with their guards, or list source line IDs."""
import argparse
import json
from collections import defaultdict
from pathlib import Path


def read_story(path):
    text = path.read_text(encoding="utf8").strip()
    if text.startswith("export default "):
        text = text.removeprefix("export default ").removesuffix(";")
    return json.loads(text)


def guard(condition):
    return json.dumps(condition, ensure_ascii=False, separators=(",", ":")) if condition else ""


def blocks_and_edges(story):
    blocks = {}
    incoming = defaultdict(list)
    for node in story["nodes"]:
        key = node["id"]
        blocks[key] = node.get("lines", [])
        for choice in node.get("choices", []):
            option = key + "/" + choice["id"]
            blocks[option] = choice.get("dialogue", [])
            incoming[option].append((key, "выбор «" + choice["label"] + "» " + guard(choice.get("when"))))
            if choice.get("to"):
                incoming[choice["to"]].append((option, ""))
        if node.get("to"):
            incoming[node["to"]].append((key, ""))
        for transition in node.get("transitions", []):
            incoming[transition["to"]].append((key, guard(transition.get("when"))))
    return blocks, incoming


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("story", type=Path)
    ap.add_argument("block", nargs="?")
    ap.add_argument("line", type=int, nargs="?")
    ap.add_argument("--list", nargs="?", const="*", metavar="MEETING")
    ap.add_argument("--before", type=int, default=5)
    ap.add_argument("--limit", type=int, default=100)
    args = ap.parse_args()
    blocks, incoming = blocks_and_edges(read_story(args.story))
    if args.list:
        for key, rows in blocks.items():
            if args.list == "*" or key.startswith(args.list + "-"):
                for i, row in enumerate(rows, 1):
                    if row["speaker"] != "Интерфейс":
                        print(key, i, row["speaker"], row["text"], sep="\t")
        return
    if args.block not in blocks or args.line is None or not 1 <= args.line <= len(blocks[args.block]):
        ap.error("Укажите существующий блок NODE или NODE/choice и исходный номер реплики с единицы.")
    if min(args.before, args.limit) < 1:
        ap.error("--before и --limit должны быть положительными.")
    count = 0
    clipped = False

    def visit(key, end, remaining, trail, used, target=False):
        nonlocal count, clipped
        rows = blocks[key]
        start = end
        while start and remaining > 0:
            start -= 1
            if not rows[start].get("when") and rows[start]["speaker"] != "Интерфейс":
                remaining -= 1
        chunk = [f"{key} {i+1}  {r['speaker']}  {r['text']}  {guard(r.get('when'))}".rstrip()
                 for i, r in enumerate(rows[start:end], start) if r["speaker"] != "Интерфейс"]
        if not chunk:
            chunk = [key]
        history = chunk + trail
        # Always expose incoming choices, even if a long common paragraph precedes the target.
        if incoming[key] and (remaining > 0 or target) and key not in used:
            for predecessor, condition in incoming[key]:
                if count >= args.limit:
                    clipped = True
                    break
                edge = [f"→ {key} {condition}".rstrip()]
                visit(predecessor, len(blocks[predecessor]), remaining, edge + history, used | {key})
        else:
            count += 1
            if key in used:
                history.insert(0, "[цикл: проверить число проходов в движке]")
            print(f"\nПуть {count}\n" + "\n".join(history))

    row = blocks[args.block][args.line - 1]
    target = f"▷ {args.block} {args.line}  {row['speaker']}  {row['text']}  {guard(row.get('when'))}"
    visit(args.block, args.line - 1, args.before, [target.rstrip()], set(), True)
    print(f"\nСтруктурных путей в этом окне: {count}." + (" Вывод усечён по --limit." if clipped else ""))
    print("Условия ещё требуют проверки на достижимость.")


if __name__ == "__main__":
    main()
