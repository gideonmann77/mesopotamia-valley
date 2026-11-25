// The originals (docs/engine/README.md §3.22; docs/world/artifacts.md): one artifact per original
// object, text or record the game cites. Content only: the engine's rules never read them.

export const ARTIFACT_KINDS = ["tablet", "letter", "law", "inscription", "object", "site", "sign"] as const;
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

/** The allowed rights classes of world artifacts.md "Rights" under which an image may be copied. */
export const IMAGE_RIGHTS = ["commons", "met", "yale", "bm", "paper"] as const;
export type ImageRightsClass = (typeof IMAGE_RIGHTS)[number];

export type RenderingStatus = "published" | "working" | "summary";

export interface ArtifactImage {
  /** path under web/artifacts/ */
  file: string;
  /** a small copy (at most 160 px) beside it */
  thumb: string;
  w: number;
  h: number;
  alt: string;
  view: string;
  creator: string;
  holder: string;
  licence: string;
  licence_url: string | null;
  credit: string;
  source_url: string;
  rights: ImageRightsClass;
}

export interface ArtifactTexts {
  translit: { lines: string[]; source: string; licence: string } | null;
  rendering: { text: string; status: RenderingStatus; source: string } | null;
  correction: string | null;
}

export interface Artifact {
  id: string;
  kind: ArtifactKind;
  title: string;
  cites: string[];
  phrases: string[];
  about: string;
  date: string | null;
  findspot: string | null;
  holder: string | null;
  museum_no: string | null;
  physical: string | null;
  images: ArtifactImage[];
  texts: ArtifactTexts;
  links: { label: string; url: string }[];
  rights: string;
  unknown: string[];
  corrected: string | null;
  part_of: string | null;
  examples: string[];
  used_by: string[];
  spoiler: boolean;
}
