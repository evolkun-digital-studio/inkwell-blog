import { createElement } from "react";
import {
  BookOpen, Briefcase, Camera, Coffee, Compass, Cpu, Feather, Film, Flower2, Folder, Gamepad2, Globe, GraduationCap, Heart, Home, Landmark,
  Leaf, Lightbulb, Map, Megaphone, Microscope, Moon, Mountain, Music, Newspaper, Palette, PenTool, Plane, Rocket, Scale, Shirt, Sigma,
  Sparkles, Sprout, Star, Sun, Trees, Trophy, Utensils, Wallet, type LucideIcon, type LucideProps,
} from "lucide-react";

/** Icons offered in Admin → Categories (a curated set keeps the bundle small). Stored by name. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  folder: Folder, leaf: Leaf, sprout: Sprout, flower: Flower2, trees: Trees, mountain: Mountain, sun: Sun, moon: Moon, star: Star, sparkles: Sparkles,
  cpu: Cpu, rocket: Rocket, lightbulb: Lightbulb, microscope: Microscope, sigma: Sigma, "graduation-cap": GraduationCap, "book-open": BookOpen,
  feather: Feather, "pen-tool": PenTool, newspaper: Newspaper, megaphone: Megaphone, palette: Palette, camera: Camera, film: Film, music: Music,
  "gamepad-2": Gamepad2, home: Home, coffee: Coffee, utensils: Utensils, shirt: Shirt, heart: Heart, briefcase: Briefcase, wallet: Wallet,
  scale: Scale, landmark: Landmark, globe: Globe, map: Map, compass: Compass, plane: Plane, trophy: Trophy,
};

export const iconFor = (name: string | null | undefined): LucideIcon => CATEGORY_ICONS[name ?? ""] ?? Folder;

/** Renders a category's stored icon (falls back to a folder). */
export function CategoryIcon({ name, ...props }: { name: string | null | undefined } & LucideProps) {
  return createElement(iconFor(name), props);
}
