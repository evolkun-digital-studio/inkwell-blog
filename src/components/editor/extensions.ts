import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Youtube from "@tiptap/extension-youtube";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { FigureImage } from "./figure-image";

/** Tiptap extensions shared by the article editor and the page editor. */
export function editorExtensions(o: { placeholder?: string; onReplaceImage?: (pos: number) => void } = {}) {
  return [
    StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true } }),
    FigureImage.configure({ onReplace: o.onReplaceImage ?? null }),
    Highlight.configure({ multicolor: true }),
    TextStyle, Color, FontSize, Subscript, Superscript,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    TableKit.configure({ table: { resizable: false, HTMLAttributes: { class: "article-table" } } }),
    TaskList, TaskItem.configure({ nested: true }),
    // privacy-friendly embeds (youtube-nocookie.com); pasting a YouTube link embeds it
    Youtube.configure({ nocookie: true, modestBranding: true, rel: 0, width: 720, height: 405, HTMLAttributes: { class: "video-embed" } }),
    Placeholder.configure({ placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : o.placeholder ?? "Start writing… type / for blocks") }),
  ];
}
