import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";

export const plagKey = new PluginKey<DecorationSet>("plagiarism");

/** Finds where each sentence sits in the document (text may span bold/italic marks within one block). */
export function findRanges(doc: PMNode, sentences: string[]) {
  const ranges: { from: number; to: number; sentence: string }[] = [];
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    const map: number[] = [];
    // build whitespace-collapsed text with a map back to document positions
    node.forEach((child, offset) => {
      if (child.isText) {
        for (let i = 0; i < child.text!.length; i++) {
          const ch = /\s/.test(child.text![i]) ? " " : child.text![i];
          if (ch === " " && text.endsWith(" ")) continue;
          text += ch; map.push(pos + 1 + offset + i);
        }
      }
    });
    for (const s of sentences) {
      const target = norm(s);
      const idx = text.indexOf(target);
      if (idx >= 0 && target.length) ranges.push({ from: map[idx], to: map[idx + target.length - 1] + 1, sentence: s });
    }
    return false;
  });
  return ranges;
}

export const PlagiarismHighlight = Extension.create({
  name: "plagiarismHighlight",
  addStorage() { return { sentences: [] as string[] }; },
  addProseMirrorPlugins() {
    const storage = this.storage as { sentences: string[] };
    return [
      new Plugin({
        key: plagKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const meta = tr.getMeta(plagKey) as string[] | undefined;
            if (meta) storage.sentences = meta;
            if (!meta && !tr.docChanged) return old;
            const decos = findRanges(tr.doc, storage.sentences).map((r) =>
              Decoration.inline(r.from, r.to, { class: "plag-flag", "data-plag": "1", nodeName: "mark" }));
            return DecorationSet.create(tr.doc, decos);
          },
        },
        props: { decorations(state) { return plagKey.getState(state); } },
      }),
    ];
  },
});
