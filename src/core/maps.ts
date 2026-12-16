// Which muscles can be shown on the generated 2D maps, and on which view. Pure.
import { descendants, type Dataset } from "./data";

export interface MapViewMeta {
  /** body region this view belongs to */
  region: string;
  /** mesh source: BodyParts3D (CC BY 4.0) or Z-Anatomy (CC BY-SA 4.0) */
  source?: "bp3d" | "za";
  /** 3D model with the same meshes (public/3d/<model>.json/.bin) */
  model?: string;
  /** camera of this view: direction towards the viewer and screen-up, in model space */
  cam?: { toViewer: [number, number, number]; up: [number, number, number] };
  key: string;
  label: string;
  layer: number;
  layerName: string;
  file: string;
  width: number; // mm
  height: number; // mm
  /** close-up view: only picked automatically for entries in these subregions (null = any) */
  focus: string[] | null;
  /** visible area (mm²) of every drawn path id in this view */
  area: Record<string, number>;
}

export interface ZaSource {
  name: string; url: string; license: string; licenseUrl: string; credit: string;
  commit: string | null; sha256: string | null; downloaded: string | null;
}
export interface MapIndex {
  source: { name: string; url: string; license: string; credit: string; sha256?: string; downloaded?: string | null };
  /** per-source details; za is present when any view is drawn from Z-Anatomy */
  sources?: { za?: ZaSource };
  changes: string;
  views: MapViewMeta[];
}

export interface MapView {
  key: string;
  label: string;
  layer: number;
  layerName: string;
  width: number;
  height: number;
  image: string;
  bone: string;
  paths: Record<string, string>;
}

/** Path ids in this view that belong to entry `id` (itself or any of its heads/parts). */
export function pathIdsFor(ds: Dataset, id: string, view: Pick<MapViewMeta, "area">): string[] {
  return [id, ...descendants(ds, id).map((m) => m.id)].filter((p) => p in view.area);
}

/** How prominent the entry is in a view: visible share of the picture, penalised for deeper layers. */
export function viewScore(ds: Dataset, id: string, view: MapViewMeta): number {
  const a = visibleArea(ds, id, view);
  return (a / (view.width * view.height)) * (1 - 0.15 * (view.layer - 1));
}

/** Regions that have at least one map view. */
export function mapRegions(index: MapIndex): Set<string> {
  return new Set(index.views.map((v) => v.region));
}

/** Visible area (mm²) of an entry in a view, counting the parts it is drawn as. */
export function visibleArea(ds: Dataset, id: string, view: MapViewMeta): number {
  return pathIdsFor(ds, id, view).reduce((s, p) => s + view.area[p]!, 0);
}

/**
 * The view where an entry is easiest to see (within `region` if given), or null if it isn't drawn
 * there. Muscles listed under two regions (pectoralis major: thorax and upper limb) open on that
 * region's pictures. Close-ups (views with `focus`) serve their own subregions first, and anything
 * else only when no other view shows it.
 */
export function bestView(ds: Dataset, index: MapIndex, id: string, region: string | null = null): MapViewMeta | null {
  const sub = ds.byId.get(id)?.subregion;
  const pick = (allowClose: boolean) => {
    let best: MapViewMeta | null = null;
    let bestScore = 0;
    for (const v of index.views) {
      if (region && v.region !== region) continue;
      if (v.focus && !allowClose && !(sub && v.focus.includes(sub))) continue;
      // Ignore slivers: at least 0.05% of the picture, or 60 mm² (findable after zooming in).
      const a = visibleArea(ds, id, v);
      if (a / (v.width * v.height) < 0.0005 && a < 60) continue;
      const s = viewScore(ds, id, v);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  };
  return pick(false) ?? pick(true);
}

/** The entry a tapped path counts as, among the given slots (nearest slot at or above it). */
export function slotForPath(ds: Dataset, pathId: string, slots: ReadonlySet<string>): string | null {
  for (let m = ds.byId.get(pathId); m; m = m.parent ? ds.byId.get(m.parent) : undefined) {
    if (slots.has(m.id)) return m.id;
  }
  return null;
}
