"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { assignFlower, deleteBed, deleteBedBlock, duplicateBedBlock, moveBedBlock, saveBedBlock, saveFarmBoundary, saveMappedBed, unassignFlower, updateBedBlock, updateMappedBed } from "@/lib/actions";
import { displayFlowerBedName } from "@/lib/bed-label";
import { plantCount } from "@/lib/beds";
import { bedIndexLabels, previewBlock, projectDrag, reflowBlock, tooManyBedsMessage, type BlockDraft } from "@/lib/blocks";
import { MIN_BED_DRAW_ZOOM } from "@/lib/veg/bed-layout";
import { BlockPanel, type BlockPatch } from "@/components/block-panel";
import type { Flower } from "@/lib/flower";
import {
  closeRing,
  formatSquareMetres,
  isBedRectangle,
  isFarmBoundary,
  pointInRing,
  rectangleAreaM2,
  OUTLINE_MESSAGE,
  rectangleFromCorners,
  shiftLngLat,
  rectangleRing,
  ringAreaM2,
  ringOutsideOutline,
  satelliteTileUrl,
  withRotation,
  type BedRectangle,
  type FarmBoundary,
  type LngLat,
} from "@/lib/geo";
import type { BedPlantRecord, BedRecord, BlockRecord, CropRecord, FarmRecord } from "@/lib/records";
import { formatLength, lengthDisplayToM, lengthMToDisplay, lengthUnitLabel, widthCmToDisplay, widthDisplayToCm, widthUnitLabel, type Units } from "@/lib/units";

type Mode = "move" | "pan" | "outline" | "bed" | "block";

const ZOOM_IN_TO_DRAW = "Zoom in to draw beds. At this scale a drag covers the whole parish.";

export function FarmMap({
  farm,
  beds,
  blocks,
  plants,
  crops,
  flowers,
  units,
}: {
  farm: FarmRecord;
  beds: BedRecord[];
  blocks: BlockRecord[];
  plants: BedPlantRecord[];
  crops: CropRecord[];
  flowers: Flower[];
  units: Units;
}) {
  const node = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const drawn = useRef<import("leaflet").LayerGroup | null>(null);
  const [mode, setMode] = useState<Mode>("move");
  const [outline, setOutline] = useState<LngLat[]>([]);
  const [draft, setDraft] = useState<BedRectangle | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockLength, setBlockLength] = useState(10);
  const [blockWidth, setBlockWidth] = useState(75);
  const [blockPath, setBlockPath] = useState(40);
  const [blockRotation, setBlockRotation] = useState(0);
  const [blockDraft, setBlockDraft] = useState<BlockDraft | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [bedName, setBedName] = useState("");
  const [bedKind, setBedKind] = useState<"annual" | "perennial" | "bulb">("annual");
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [query, setQuery] = useState(farm.place_name ?? "");
  const [message, setMessage] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [zoom, setZoom] = useState(farm.latitude != null ? 18 : 6);
  const messageRef = useRef("");
  const modeRef = useRef(mode);
  const selectedRef = useRef(selected);
  const blockSpecRef = useRef({ length: blockLength, width: blockWidth, path: blockPath, rotation: blockRotation });
  const boundaryRef = useRef(farm.boundary);
  const blocksRef = useRef(blocks);
  const bedsRef = useRef(beds);
  const polys = useRef(new Map<string, { setLatLngs: (latlngs: [number, number][]) => void }>());
  const locals = useRef(new Map<string, { blockId: string; along: number; across: number; lengthM: number; widthM: number }>());
  const spinFrame = useRef(0);
  const skipClick = useRef(false);
  const [sceneBeds, setSceneBeds] = useState(beds);
  const [sceneBlocks, setSceneBlocks] = useState(blocks);
  const [scenePlants, setScenePlants] = useState(plants);
  const [sceneBoundary, setSceneBoundary] = useState(farm.boundary);
  const [seenBeds, setSeenBeds] = useState(beds);
  const [seenBlocks, setSeenBlocks] = useState(blocks);
  const [seenPlants, setSeenPlants] = useState(plants);
  const [seenBoundary, setSeenBoundary] = useState(farm.boundary);
  if (beds !== seenBeds) {
    setSeenBeds(beds);
    setSceneBeds(beds);
  }
  if (blocks !== seenBlocks) {
    setSeenBlocks(blocks);
    setSceneBlocks(blocks);
  }
  if (plants !== seenPlants) {
    setSeenPlants(plants);
    setScenePlants(plants);
  }
  if (farm.boundary !== seenBoundary) {
    setSeenBoundary(farm.boundary);
    setSceneBoundary(farm.boundary);
  }
  const blockSave = useRef(new Map<string, BlockPatch>());
  const blockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blockSnapshot = useRef(new Map<string, { blocks: BlockRecord[]; beds: BedRecord[] }>());
  useEffect(() => {
    messageRef.current = message;
    modeRef.current = mode;
    selectedRef.current = selected;
    blockSpecRef.current = { length: blockLength, width: blockWidth, path: blockPath, rotation: blockRotation };
    boundaryRef.current = sceneBoundary;
    blocksRef.current = sceneBlocks;
    bedsRef.current = sceneBeds;
  });

  const bySlug = useMemo(() => new Map(flowers.map((flower) => [flower.slug, flower])), [flowers]);
  const planned = crops
    .map((crop) => bySlug.get(crop.flower_slug))
    .filter((flower): flower is Flower => Boolean(flower));
  const boundary = isFarmBoundary(sceneBoundary) ? sceneBoundary : null;

  useEffect(() => {
    const element = node.current;
    if (!element || mapRef.current) return;
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || mapRef.current || !element) return;
      const center: [number, number] =
        farm.latitude != null && farm.longitude != null ? [farm.latitude, farm.longitude] : [54.5, -2.5];
      leafletRef.current = L;
      const map = L.map(element, { zoomControl: true }).setView(center, farm.latitude != null ? 18 : 6);
      mapRef.current = map;
      L.tileLayer(satelliteTileUrl(), {
        attribution:
          'Imagery © <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community',
        maxZoom: 20,
      }).addTo(map);
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, opacity: 0.85 },
      ).addTo(map);
      drawn.current = L.layerGroup().addTo(map);
      const rememberZoom = () => {
        const next = map.getZoom();
        setZoom(next);
        if (next >= MIN_BED_DRAW_ZOOM && messageRef.current === ZOOM_IN_TO_DRAW) setMessage("");
      };
      map.on("zoomend", rememberZoom);
      rememberZoom();
      map.on("click", (event) => {
        if (modeRef.current !== "outline") return;
        const next: LngLat = [event.latlng.lng, event.latlng.lat];
        setOutline((current) => [...current, next]);
      });
      setMapReady(true);
      const resize = () => map.invalidateSize();
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      window.addEventListener("resize", resize);
      setTimeout(resize, 250);
      map.once("unload", () => {
        observer.disconnect();
        window.removeEventListener("resize", resize);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [farm.latitude, farm.longitude]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled) return;
      const map = mapRef.current;
      const group = drawn.current;
      if (!map || !group) return;
      group.clearLayers();
      polys.current.clear();
      locals.current.clear();
      if (boundary) {
        const ring = boundary.coordinates[0].map(([lng, lat]) => [lat, lng] as [number, number]);
        L.polygon(ring, {
          color: "#f4efe4",
          weight: 2,
          dashArray: "6 6",
          fillColor: "#f7d5dc",
          fillOpacity: 0.12,
        }).addTo(group);
      }
      if (outline.length > 0) {
        L.polyline(
          outline.map(([lng, lat]) => [lat, lng] as [number, number]),
          { color: "#f7d5dc", weight: 3 },
        ).addTo(group);
        for (const [lng, lat] of outline) {
          L.circleMarker([lat, lng], { radius: 5, color: "#fffaf4", fillColor: "#d9899a", fillOpacity: 1, weight: 2 }).addTo(
            group,
          );
        }
      }
      const labelled = new Map<string, Set<number>>();
      for (const block of sceneBlocks) labelled.set(block.id, new Set(bedIndexLabels(block.bed_count)));
      for (const bed of sceneBeds) {
        if (!isBedRectangle(bed.geometry)) continue;
        const ring = rectangleRing(bed.geometry).map(([lng, lat]) => [lat, lng] as [number, number]);
        const planted = scenePlants.filter((plant) => plant.bed_id === bed.id);
        const colour = planted.length ? bySlug.get(planted[0].flower_slug)?.colour ?? "#f7d5dc" : "#fffaf4";
        const polygon = L.polygon(ring, {
          color: bed.block_id && bed.block_id === selectedBlock ? "#c45b86" : "#3f5c49",
          weight: bed.block_id && bed.block_id === selectedBlock ? 3 : 2,
          fillColor: colour,
          fillOpacity: planted.length ? 0.78 : 0.35,
        }).addTo(group);
        polys.current.set(bed.id, polygon);
        if (bed.block_id && isBedRectangle(bed.geometry)) {
          const block = sceneBlocks.find((item) => item.id === bed.block_id);
          if (block) {
            const local = projectDrag(block.origin, bed.geometry.center, block.rotation_deg);
            locals.current.set(bed.id, {
              blockId: block.id,
              along: local.alongM,
              across: local.acrossM,
              lengthM: bed.geometry.lengthM,
              widthM: bed.geometry.widthM,
            });
          }
        }
        const inBlock = bed.block_id != null;
        const showIndex = inBlock && labelled.get(bed.block_id!)?.has(bed.block_index ?? 0);
        if (!inBlock) {
          polygon.bindTooltip(bedLabel(bed, planted, bySlug, units), {
            permanent: true,
            direction: "center",
            className: "bed-label",
          });
        } else if (showIndex && bed.geometry) {
          L.marker([bed.geometry.center[1], bed.geometry.center[0]], {
            interactive: false,
            icon: L.divIcon({
              className: "bed-index",
              html: `<span>${bed.block_id ? displayFlowerBedName({ name: bed.name, blockName: sceneBlocks.find((item) => item.id === bed.block_id)?.name, blockIndex: bed.block_index }) : bed.block_index}</span>`,
              iconSize: [42, 18],
              iconAnchor: [21, 9],
            }),
          }).addTo(group);
        }
        polygon.on("click", () => {
          if (skipClick.current) {
            skipClick.current = false;
            return;
          }
          if (bed.block_id) setSelectedBlock(bed.block_id);
          const slug = selectedRef.current;
          if (!slug) return;
          const already = scenePlants.some((plant) => plant.bed_id === bed.id && plant.flower_slug === slug);
          setScenePlants((current) =>
            already
              ? current.filter((plant) => !(plant.bed_id === bed.id && plant.flower_slug === slug))
              : [...current, { id: `pending-${bed.id}-${slug}`, bed_id: bed.id, flower_slug: slug }],
          );
          void (already ? unassignFlower(farm.id, bed.id, slug) : assignFlower(farm.id, bed.id, slug));
        });
      }
      if (blockDraft) {
        const marks = new Set(bedIndexLabels(blockDraft.count));
        blockDraft.beds.forEach((rectangle, index) => {
          const ring = rectangleRing(rectangle).map(([lng, lat]) => [lat, lng] as [number, number]);
          L.polygon(ring, { color: "#3f5c49", weight: 1.5, fillColor: "#e7f0e4", fillOpacity: 0.72 }).addTo(group);
          if (!marks.has(index + 1)) return;
          L.marker([rectangle.center[1], rectangle.center[0]], {
            interactive: false,
            icon: L.divIcon({
              className: "bed-index",
              html: `<span>${index + 1}</span>`,
              iconSize: [28, 18],
              iconAnchor: [14, 9],
            }),
          }).addTo(group);
        });
      }
      if (draft) {
        const ring = rectangleRing(draft).map(([lng, lat]) => [lat, lng] as [number, number]);
        L.polygon(ring, { color: "#d9899a", weight: 2, fillColor: "#f7d5dc", fillOpacity: 0.45, dashArray: "4 4" }).addTo(
          group,
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sceneBeds, scenePlants, sceneBlocks, boundary, outline, draft, blockDraft, selectedBlock, bySlug, farm.id, units, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (mode === "pan") map.dragging.enable();
    else map.dragging.disable();
    map.getContainer().style.cursor = mode === "pan" ? "grab" : mode === "outline" || mode === "bed" || mode === "block" ? "crosshair" : "";
  }, [mode, mapReady]);

  useEffect(() => {
    const pending = blockSave.current;
    return () => {
      if (blockTimer.current) clearTimeout(blockTimer.current);
      for (const [blockId, patch] of pending) void updateBedBlock(farm.id, blockId, patch);
      pending.clear();
    };
  }, [farm.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const container = map.getContainer();
    let frame = 0;
    let gesture: {
      kind: "pan" | "bed" | "block";
      x: number;
      y: number;
      start: LngLat;
      moved: boolean;
      blockId: string | null;
      starts: Map<string, LngLat>;
      east: number;
      north: number;
    } | null = null;
    const toLngLat = (event: PointerEvent): LngLat => {
      const rect = container.getBoundingClientRect();
      const latlng = map.containerPointToLatLng([event.clientX - rect.left, event.clientY - rect.top]);
      return [latlng.lng, latlng.lat];
    };
    const down = (event: PointerEvent) => {
      if (modeRef.current !== "move" || event.button !== 0) return;
      const point = toLngLat(event);
      const bed = [...bedsRef.current].reverse().find((item) => isBedRectangle(item.geometry) && pointInRing(point, rectangleRing(item.geometry)));
      if (!bed) {
        gesture = { kind: "pan", x: event.clientX, y: event.clientY, start: point, moved: false, blockId: null, starts: new Map(), east: 0, north: 0 };
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      document.body.classList.add("is-map-drag");
      window.getSelection()?.removeAllRanges();
      const members = bed.block_id ? bedsRef.current.filter((item) => item.block_id === bed.block_id) : [bed];
      const starts = new Map<string, LngLat>();
      for (const item of members) {
        if (isBedRectangle(item.geometry)) starts.set(item.id, item.geometry.center);
      }
      gesture = { kind: bed.block_id ? "block" : "bed", x: event.clientX, y: event.clientY, start: point, moved: false, blockId: bed.block_id, starts, east: 0, north: 0 };
      if (bed.block_id) setSelectedBlock(bed.block_id);
    };
    const move = (event: PointerEvent) => {
      if (!gesture) return;
      window.getSelection()?.removeAllRanges();
      if (gesture.kind === "pan") {
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        if (!gesture.moved && Math.hypot(dx, dy) < 3) return;
        gesture.moved = true;
        map.panBy([-(event.clientX - gesture.x), -(event.clientY - gesture.y)], { animate: false });
        gesture.x = event.clientX;
        gesture.y = event.clientY;
        return;
      }
      const here = toLngLat(event);
      const lat = (gesture.start[1] * Math.PI) / 180;
      const east = (here[0] - gesture.start[0]) * 111_320 * Math.cos(lat);
      const north = (here[1] - gesture.start[1]) * 111_320;
      if (!gesture.moved && Math.hypot(east, north) < 0.4) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!gesture || gesture.kind === "pan") return;
        const outline = boundaryRef.current?.coordinates?.[0] ?? [];
        for (const [id, center] of gesture.starts) {
          const item = bedsRef.current.find((bed) => bed.id === id);
          if (!item || !isBedRectangle(item.geometry)) continue;
          const geometry = { ...item.geometry, center: shiftLngLat(center, east, north) };
          if (ringOutsideOutline(rectangleRing(geometry), outline)) {
            setMessage(OUTLINE_MESSAGE);
            return;
          }
        }
        for (const [id, center] of gesture.starts) {
          const item = bedsRef.current.find((bed) => bed.id === id);
          const poly = polys.current.get(id);
          if (!item || !isBedRectangle(item.geometry) || !poly) continue;
          const geometry = { ...item.geometry, center: shiftLngLat(center, east, north) };
          poly.setLatLngs(rectangleRing(geometry).map(([lng, lat]) => [lat, lng]));
        }
        gesture.east = east;
        gesture.north = north;
        gesture.moved = true;
      });
    };
    const up = () => {
      document.body.classList.remove("is-map-drag");
      const current = gesture;
      gesture = null;
      cancelAnimationFrame(frame);
      if (!current?.moved || current.kind === "pan") return;
      skipClick.current = true;
      if (current.kind === "block" && current.blockId) {
        const blockId = current.blockId;
        const previousBeds = bedsRef.current;
        const previousBlocks = blocksRef.current;
        setSceneBeds((rows) =>
          rows.map((bed) =>
            bed.block_id === blockId && isBedRectangle(bed.geometry)
              ? { ...bed, geometry: { ...bed.geometry, center: shiftLngLat(bed.geometry.center, current.east, current.north) } }
              : bed,
          ),
        );
        setSceneBlocks((rows) =>
          rows.map((block) => (block.id === blockId ? { ...block, origin: shiftLngLat(block.origin, current.east, current.north) } : block)),
        );
        void moveBedBlock(farm.id, blockId, current.east, current.north).then((result) => {
          if (result && "error" in result && result.error) {
            setMessage(result.error);
            setSceneBeds(previousBeds);
            setSceneBlocks(previousBlocks);
          }
        });
        return;
      }
      const id = [...current.starts.keys()][0];
      const bed = id ? bedsRef.current.find((item) => item.id === id) : null;
      const center = id ? current.starts.get(id) : null;
      if (!bed || !center || !isBedRectangle(bed.geometry)) return;
      const previousBeds = bedsRef.current;
      const geometry = { ...bed.geometry, center: shiftLngLat(center, current.east, current.north) };
      setSceneBeds((rows) => rows.map((item) => (item.id === bed.id ? { ...item, geometry } : item)));
      void updateMappedBed(farm.id, bed.id, geometry).then((result) => {
        if (result && "error" in result && result.error) {
          setMessage(result.error);
          setSceneBeds(previousBeds);
        }
      });
    };
    container.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      container.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      cancelAnimationFrame(frame);
    };
  }, [mapReady, farm.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const container = map.getContainer();
    let start: LngLat | null = null;
    let pending: BlockDraft | null = null;
    let saved = false;
    const toLngLat = (event: MouseEvent): LngLat => {
      const rect = container.getBoundingClientRect();
      const latlng = map.containerPointToLatLng([event.clientX - rect.left, event.clientY - rect.top]);
      return [latlng.lng, latlng.lat];
    };
    const down = (event: MouseEvent) => {
      const current = modeRef.current;
      if (current !== "bed" && current !== "block") return;
      if (event.button !== 0) return;
      if (current === "block" && map.getZoom() < MIN_BED_DRAW_ZOOM) {
        setMessage(ZOOM_IN_TO_DRAW);
        return;
      }
      saved = false;
      start = toLngLat(event);
      pending = null;
      map.dragging.disable();
      event.preventDefault();
      document.body.classList.add("is-map-drag");
      window.getSelection()?.removeAllRanges();
    };
    const move = (event: MouseEvent) => {
      if (!start) return;
      window.getSelection()?.removeAllRanges();
      const current = toLngLat(event);
      const outline = boundaryRef.current?.coordinates?.[0] ?? [];
      const outside = (ring: LngLat[]) => ringOutsideOutline(ring, outline);
      if (modeRef.current === "bed") {
        const next = rectangleFromCorners(start, current);
        if (next && outside(rectangleRing(next))) {
          setMessage(OUTLINE_MESSAGE);
          return;
        }
        if (next) setDraft(next);
        return;
      }
      if (modeRef.current !== "block") return;
      const spec = blockSpecRef.current;
      const nextBlock = previewBlock(start, current, {
        rotationDeg: spec.rotation,
        bedLengthM: spec.length,
        bedWidthM: spec.width / 100,
        pathWidthM: spec.path / 100,
      });
      if (nextBlock?.oversized) {
        pending = null;
        setBlockDraft(null);
        setMessage(tooManyBedsMessage(nextBlock.count));
        return;
      }
      if (nextBlock && nextBlock.beds.some((bed) => outside(rectangleRing(bed)))) {
        setMessage(OUTLINE_MESSAGE);
        return;
      }
      pending = nextBlock;
      setBlockDraft(pending);
    };
    const up = () => {
      document.body.classList.remove("is-map-drag");
      const drawn = pending;
      const origin = start;
      start = null;
      pending = null;
      if (saved || modeRef.current !== "block" || !drawn || !origin) return;
      saved = true;
      const name = `Block ${blocksRef.current.length + 1}`;
      void saveBedBlock(farm.id, {
        name,
        areaName: "Farm area",
        bedLengthM: drawn.bedLengthM,
        bedWidthCm: Math.round(drawn.bedWidthM * 100),
        pathWidthCm: Math.round(drawn.pathWidthM * 100),
        rotationDeg: drawn.rotationDeg,
        origin: drawn.origin,
        alongSign: drawn.alongSign,
        acrossSign: drawn.acrossSign,
        count: drawn.count,
        seasonYear: farm.season_year,
      }).then((result) => {
        setBlockDraft(null);
        setMode("move");
        if (result && "id" in result && result.id) {
          setSelectedBlock(result.id);
          const saved = "beds" in result && Array.isArray(result.beds) ? result.beds : [];
          if (saved.length) {
            setSceneBlocks((rows) => [
              ...rows,
              {
                id: result.id,
                farm_id: farm.id,
                area_name: "Farm area",
                name,
                bed_length_m: drawn.bedLengthM,
                bed_width_cm: Math.round(drawn.bedWidthM * 100),
                path_width_cm: Math.round(drawn.pathWidthM * 100),
                bed_count: drawn.count,
                rotation_deg: drawn.rotationDeg,
                origin: drawn.origin,
                along_sign: drawn.alongSign,
                across_sign: drawn.acrossSign,
                season_year: farm.season_year,
              },
            ]);
            setSceneBeds((rows) => [...rows, ...(saved as BedRecord[])]);
          }
        }
        if (result && "error" in result && result.error) setMessage(result.error);
        else setMessage(`${name} saved as ${drawn.count} beds.`);
      });
    };
    container.addEventListener("pointerdown", down, true);
    container.addEventListener("mousedown", down, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("mousemove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("mouseup", up);
    return () => {
      container.removeEventListener("pointerdown", down, true);
      container.removeEventListener("mousedown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("mouseup", up);
    };
  }, [mapReady, farm.id, farm.season_year]);

  async function searchPlace(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/places?q=${encodeURIComponent(query)}`);
    const body = await response.json();
    const hit = body.hits?.[0];
    if (!hit || !mapRef.current) {
      setMessage("No place matched that. Try a postcode, like EH1.");
      return;
    }
    mapRef.current.flyTo([hit.latitude, hit.longitude], 17);
    setMessage(`Centred on ${hit.label}. Draw the outline from here.`);
  }

  async function closeOutline() {
    if (outline.length < 3) {
      setMessage("An outline needs at least three corners.");
      return;
    }
    const polygon: FarmBoundary = { type: "Polygon", coordinates: [closeRing(outline)] };
    const previous = sceneBoundary;
    setSceneBoundary(polygon);
    setOutline([]);
    setMode("move");
    setMessage("Outline saved. Beds you draw inside it use the real ground.");
    const result = await saveFarmBoundary(farm.id, polygon);
    if (result && "error" in result && result.error) {
      setSceneBoundary(previous);
      setMessage(result.error);
    }
  }

  async function clearOutline() {
    const previous = sceneBoundary;
    setSceneBoundary(null);
    setOutline([]);
    const result = await saveFarmBoundary(farm.id, null);
    if (result && "error" in result && result.error) {
      setSceneBoundary(previous);
      setMessage(result.error);
    }
  }

  async function keepBed() {
    if (!draft) return;
    const geometry = draft;
    const name = bedName || `Bed ${sceneBeds.length + 1}`;
    const tempId = `new-bed-${Date.now()}`;
    const optimistic: BedRecord = {
      id: tempId,
      name,
      length_cm: Math.round(geometry.lengthM * 100),
      width_cm: Math.round(geometry.widthM * 100),
      bed_kind: bedKind,
      position_x: 0,
      position_y: sceneBeds.length,
      geometry,
      block_id: null,
      block_index: null,
    };
    setSceneBeds((rows) => [...rows, optimistic]);
    setDraft(null);
    setBedName("");
    setMode("move");
    setMessage("Bed saved. It lines up on the year plan as well.");
    const result = await saveMappedBed(farm.id, { name, bedKind, geometry });
    if ("error" in result && result.error) {
      setSceneBeds((rows) => rows.filter((bed) => bed.id !== tempId));
      setMessage(result.error);
      return;
    }
    if ("id" in result && result.id) {
      setSceneBeds((rows) => rows.map((bed) => (bed.id === tempId ? { ...bed, id: result.id } : bed)));
    }
  }

  async function rotateSaved(bed: BedRecord, delta: number) {
    if (!isBedRectangle(bed.geometry)) return;
    const geometry = withRotation(bed.geometry, bed.geometry.rotationDeg + delta);
    const ring = sceneBoundary?.coordinates?.[0] ?? [];
    if (ringOutsideOutline(rectangleRing(geometry), ring)) {
      setMessage(OUTLINE_MESSAGE);
      return;
    }
    setSceneBeds((rows) => rows.map((item) => (item.id === bed.id ? { ...item, geometry } : item)));
    const result = await updateMappedBed(farm.id, bed.id, geometry);
    if (result && "error" in result && result.error) {
      setMessage(result.error);
      setSceneBeds((rows) => rows.map((item) => (item.id === bed.id ? bed : item)));
    }
  }

  function patchBlock(blockId: string, patch: BlockPatch) {
    const current = blocksRef.current.find((item) => item.id === blockId);
    if (!current) return;
    const nameOnly = patch.name !== undefined && patch.bedWidthCm === undefined && patch.pathWidthCm === undefined && patch.count === undefined && patch.rotationDeg === undefined;
    const alreadyNamed = blockSave.current.get(blockId)?.name;
    if (!nameOnly) {
    const next: BlockRecord = {
      ...current,
      name: patch.name ?? alreadyNamed ?? current.name,
      bed_width_cm: patch.bedWidthCm ?? current.bed_width_cm,
      path_width_cm: patch.pathWidthCm ?? current.path_width_cm,
      bed_count: patch.count ?? current.bed_count,
      rotation_deg: patch.rotationDeg ?? current.rotation_deg,
    };
    const flowed = reflowBlock({
      origin: next.origin,
      rotationDeg: next.rotation_deg,
      bedLengthM: next.bed_length_m,
      bedWidthM: next.bed_width_cm / 100,
      pathWidthM: next.path_width_cm / 100,
      count: next.bed_count,
      alongSign: next.along_sign,
      acrossSign: next.across_sign,
    });
    const ring = boundaryRef.current?.coordinates?.[0] ?? [];
    if (flowed.beds.some((bed) => ringOutsideOutline(rectangleRing(bed), ring))) {
      setMessage(OUTLINE_MESSAGE);
      return;
    }
    const existing = bedsRef.current
      .filter((bed) => bed.block_id === blockId)
      .sort((a, b) => (a.block_index ?? 0) - (b.block_index ?? 0));
    const nextBeds: BedRecord[] = flowed.beds.map((geometry, index) => {
      const prior = existing[index];
      return {
        id: prior?.id ?? `new-${blockId}-${index + 1}`,
        name: displayFlowerBedName({ name: prior?.name ?? "", blockName: next.name, blockIndex: index + 1 }),
        length_cm: Math.round(geometry.lengthM * 100),
        width_cm: Math.round(geometry.widthM * 100),
        bed_kind: prior?.bed_kind ?? "annual",
        position_x: prior?.position_x ?? 0,
        position_y: prior?.position_y ?? index,
        geometry,
        block_id: blockId,
        block_index: index + 1,
      };
    });
    setSceneBlocks((rows) => rows.map((item) => (item.id === blockId ? next : item)));
    setSceneBeds((rows) => [...rows.filter((bed) => bed.block_id !== blockId), ...nextBeds]);
    }
    if (!blockSave.current.has(blockId)) {
      blockSnapshot.current.set(blockId, { blocks: blocksRef.current, beds: bedsRef.current });
    }
    const queued = blockSave.current.get(blockId) ?? {};
    blockSave.current.set(blockId, { ...queued, ...patch });
    if (blockTimer.current) clearTimeout(blockTimer.current);
    blockTimer.current = setTimeout(() => {
      const pending = blockSave.current.get(blockId);
      blockSave.current.delete(blockId);
      if (!pending) return;
      void updateBedBlock(farm.id, blockId, pending).then((result) => {
        if (result && "error" in result && result.error) {
          const snap = blockSnapshot.current.get(blockId);
          if (snap) {
            setSceneBlocks(snap.blocks);
            setSceneBeds(snap.beds);
          }
          setMessage(result.error);
        } else if (pending.name) {
          const savedName = pending.name;
          setSceneBlocks((rows) => rows.map((item) => (item.id === blockId ? { ...item, name: savedName } : item)));
        }
        blockSnapshot.current.delete(blockId);
      });
    }, 280);
  }

  function removeBlock(blockId: string) {
    setSceneBlocks((rows) => rows.filter((block) => block.id !== blockId));
    setSceneBeds((rows) => rows.filter((bed) => bed.block_id !== blockId));
    setSelectedBlock((current) => (current === blockId ? null : current));
    void deleteBedBlock(farm.id, blockId);
  }

  function copyBlock(blockId: string) {
    void duplicateBedBlock(farm.id, blockId).then((result) => {
      if (result && "error" in result && result.error) {
        setMessage(result.error);
        return;
      }
      if (result && "id" in result && result.id && "beds" in result && Array.isArray(result.beds)) {
        const source = blocksRef.current.find((block) => block.id === blockId);
        if (!source) return;
        setSelectedBlock(result.id);
        setSceneBlocks((rows) => [
          ...rows,
          { ...source, id: result.id, name: `${source.name} copy` },
        ]);
        setSceneBeds((rows) => [...rows, ...(result.beds as BedRecord[])]);
        setMessage("Copy saved.");
      }
    });
  }

  function onPointerUp(event: React.PointerEvent) {
    if (!dragging || !mapRef.current) return;
    const slug = dragging;
    setDragging(null);
    const map = mapRef.current;
    const rect = map.getContainer().getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      return;
    }
    const latlng = map.containerPointToLatLng([event.clientX - rect.left, event.clientY - rect.top]);
    const point: LngLat = [latlng.lng, latlng.lat];
    const hit = beds.find((bed) => isBedRectangle(bed.geometry) && pointInRing(point, rectangleRing(bed.geometry)));
    if (!hit) {
      setMessage("Drop onto a bed. The ground outside them doesn't get a plant count.");
      return;
    }
    setScenePlants((current) =>
      current.some((plant) => plant.bed_id === hit.id && plant.flower_slug === slug)
        ? current
        : [...current, { id: `pending-${hit.id}-${slug}`, bed_id: hit.id, flower_slug: slug }],
    );
    void assignFlower(farm.id, hit.id, slug);
  }

  const draftArea = draft ? rectangleAreaM2(draft) : 0;
  const boundaryArea = boundary ? ringAreaM2(boundary.coordinates[0]) : outline.length >= 3 ? ringAreaM2(outline) : 0;
  const activeBlock = sceneBlocks.find((block) => block.id === selectedBlock) ?? null;
  const areas = new Map<string, BlockRecord[]>();
  for (const block of sceneBlocks) {
    const list = areas.get(block.area_name) ?? [];
    list.push(block);
    areas.set(block.area_name, list);
  }
  if (areas.size === 0) areas.set("Farm area", []);
  const looseBeds = sceneBeds.filter((bed) => !bed.block_id && isBedRectangle(bed.geometry));

  const zoomedOut = mode === "block" && zoom < MIN_BED_DRAW_ZOOM;

  return (
    <div className="farm-map space-y-3" onPointerUp={onPointerUp}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-heading text-4xl">Farm map</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Satellite pictures, then your outline, then a single bed or a whole block of them. Sizes are measured on the ground.
          </p>
        </div>
        <form onSubmit={searchPlace} className="flex gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Postcode or town"
            className="h-11 w-48 rounded-full border border-input bg-card px-4 text-sm"
          />
          <button type="submit" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground">
            Centre
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["move", "Select"],
            ["pan", "Pan"],
            ["outline", "Draw outline"],
            ["bed", "Draw single bed"],
            ["block", "Bed block"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            title={value === "bed" ? "Draw one bed, not a whole block." : undefined}
            data-testid={`tool-${value}`}
            onClick={() => {
              setMode(value);
              if (value === "block") setBlockOpen(true);
            }}
            className={
              mode === value
                ? "h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground"
                : "h-11 rounded-full border border-border bg-card px-4 text-sm"
            }
          >
            {label}
          </button>
        ))}
        {mode === "outline" ? (
          <>
            <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={() => setOutline((current) => current.slice(0, -1))}>
              Undo point
            </button>
            <button type="button" className="h-11 rounded-full bg-accent px-4 text-sm" onClick={() => void closeOutline()}>
              Close outline
            </button>
          </>
        ) : null}
        {boundary ? (
          <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={() => void clearOutline()}>
            Clear outline
          </button>
        ) : null}
      </div>

      {blockOpen ? (
        <form
          className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            setBlockOpen(false);
            setMode("block");
            setMessage("Drag across the ground. Sideways sets how many beds; along the rows sets their length.");
          }}
        >
          <p className="font-heading text-2xl sm:col-span-2">Bed block</p>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            A run of parallel beds with a path between each. The drag fills the rectangle. You can change the widths afterwards.
          </p>
          <label className="text-sm">
            Bed length ({lengthUnitLabel(units)})
            <input
              type="number"
              min={1}
              step={0.5}
              value={lengthMToDisplay(blockLength, units)}
              onChange={(event) => setBlockLength(lengthDisplayToM(Number(event.target.value), units))}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
            />
          </label>
          <label className="text-sm">
            Bed width ({widthUnitLabel(units)})
            <input
              type="number"
              min={units === "imperial" ? 8 : 20}
              step={1}
              value={widthCmToDisplay(blockWidth, units)}
              onChange={(event) => setBlockWidth(widthDisplayToCm(Number(event.target.value), units))}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
            />
          </label>
          <label className="text-sm">
            Path width ({widthUnitLabel(units)})
            <input
              type="number"
              min={0}
              step={1}
              value={widthCmToDisplay(blockPath, units)}
              onChange={(event) => setBlockPath(widthDisplayToCm(Number(event.target.value), units))}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
            />
          </label>
          <label className="text-sm">
            Orientation, clockwise from north: {blockRotation}°
            <input
              type="range"
              min={0}
              max={180}
              value={blockRotation}
              onChange={(event) => setBlockRotation(Number(event.target.value))}
              className="mt-3 w-full accent-[var(--primary)]"
            />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground">
              Draw the block
            </button>
            <button type="button" className="h-11 rounded-full border border-border px-4 text-sm" onClick={() => setBlockOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <p className="text-sm text-muted-foreground" data-testid="map-hint">
        {mode === "outline"
          ? "Tap each corner of the land. Then close the outline."
          : mode === "bed"
            ? "Drag across the ground for one bed. Then set the angle and keep it."
            : zoomedOut
              ? ZOOM_IN_TO_DRAW
              : mode === "block"
                ? blockDraft
                  ? `${blockDraft.count} beds, ${lengthMToDisplay(blockDraft.bedLengthM, units)} ${lengthUnitLabel(units)} long, about ${formatSquareMetres(blockDraft.areaM2)}. Release to keep them.`
                  : "Drag a rectangle. Beds pack across the short way, paths between them, numbered along the edge."
                : "Drag the map. Tap a flower, then a bed — or drag the flower onto it."}
        {boundaryArea > 0 ? ` Outline about ${formatSquareMetres(boundaryArea)}.` : ""}
      </p>

      <div className="grid items-start gap-3 xl:grid-cols-[200px_1fr_260px]">
        <aside className="rounded-2xl border border-border bg-card p-3 text-sm">
          <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">Areas</p>
          {[...areas.entries()].map(([area, list]) => (
            <div key={area} className="mt-2">
              <p className="font-medium">{area}</p>
              {list.length === 0 ? <p className="text-muted-foreground">No blocks yet.</p> : null}
              <ul className="mt-1 space-y-1">
                {list.map((block) => (
                  <li key={block.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBlock(block.id);
                        const map = mapRef.current;
                        if (!map) return;
                        const members = sceneBeds.filter((bed) => bed.block_id === block.id && isBedRectangle(bed.geometry));
                        const points = members.flatMap((bed) =>
                          rectangleRing(bed.geometry as BedRectangle).map(([lng, lat]) => [lat, lng] as [number, number]),
                        );
                        if (points.length > 0) map.fitBounds(points, { padding: [28, 28], maxZoom: 19 });
                        else map.panTo([block.origin[1], block.origin[0]]);
                      }}
                      className={
                        selectedBlock === block.id ? "w-full rounded-lg bg-secondary px-2 py-1 text-left" : "w-full rounded-lg px-2 py-1 text-left hover:bg-secondary"
                      }
                    >
                      {block.name}
                      <span className="block text-xs text-muted-foreground">
                        {block.bed_count} beds · {widthCmToDisplay(block.bed_width_cm, units)} {widthUnitLabel(units)} wide · {formatSquareMetres(block.bed_length_m * (block.bed_count * (block.bed_width_cm / 100) + Math.max(0, block.bed_count - 1) * (block.path_width_cm / 100)))}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {looseBeds.length > 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">{looseBeds.length} single bed{looseBeds.length === 1 ? "" : "s"} outside a block.</p>
          ) : null}
        </aside>
        <div className="overflow-hidden rounded-2xl border border-border shadow-sm">
          <div ref={node} data-testid="flower-farm-map" className="z-0 h-[68dvh] min-h-80 w-full touch-none select-none" />
        </div>
        {activeBlock ? (
          <BlockPanel
            units={units}
            block={activeBlock}
            onPatch={(patch) => patchBlock(activeBlock.id, patch)}
            onDuplicate={() => copyBlock(activeBlock.id)}
            onDelete={() => removeBlock(activeBlock.id)}
            onRotatePreview={(degrees) => {
              cancelAnimationFrame(spinFrame.current);
              spinFrame.current = requestAnimationFrame(() => {
                const block = blocksRef.current.find((item) => item.id === activeBlock.id);
                if (!block) return;
                const radians = (degrees * Math.PI) / 180;
                const sin = Math.sin(radians);
                const cos = Math.cos(radians);
                for (const [id, local] of locals.current) {
                  if (local.blockId !== block.id) continue;
                  const poly = polys.current.get(id);
                  if (!poly) continue;
                  const center = shiftLngLat(block.origin, local.along * sin + local.across * cos, local.along * cos - local.across * sin);
                  const ring = rectangleRing({
                    type: "rectangle",
                    center,
                    lengthM: local.lengthM,
                    widthM: local.widthM,
                    rotationDeg: degrees,
                  });
                  poly.setLatLngs(ring.map(([lng, lat]) => [lat, lng]));
                }
              });
            }}
          />
        ) : (
          <div className="hidden xl:block" />
        )}
      </div>

      {draft ? (
        <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
          <label className="text-sm">
            Name
            <input
              value={bedName}
              onChange={(event) => setBedName(event.target.value)}
              placeholder={`Bed ${sceneBeds.length + 1}`}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
            />
          </label>
          <label className="text-sm">
            Kind
            <select
              value={bedKind}
              onChange={(event) => setBedKind(event.target.value as typeof bedKind)}
              className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3"
            >
              <option value="annual">Annual rotation</option>
              <option value="perennial">Permanent</option>
              <option value="bulb">Bulbs</option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            Angle, clockwise from north: {Math.round(draft.rotationDeg)}°
            <input
              type="range"
              min={0}
              max={180}
              value={draft.rotationDeg}
              onChange={(event) => setDraft(withRotation(draft, Number(event.target.value)))}
              className="mt-2 w-full accent-[var(--primary)]"
            />
          </label>
          <p className="text-sm sm:col-span-2">
            {lengthMToDisplay(draft.lengthM, units)} {lengthUnitLabel(units)} by {widthCmToDisplay(draft.widthM * 100, units)} {widthUnitLabel(units)} · {formatSquareMetres(draftArea)}
          </p>
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" onClick={() => void keepBed()} className="h-11 rounded-full bg-primary px-4 text-sm text-primary-foreground">
              Keep this bed
            </button>
            <button type="button" onClick={() => setDraft(null)} className="h-11 rounded-full border border-border px-4 text-sm">
              Discard
            </button>
          </div>
        </div>
      ) : null}

      <div>
        <p className="text-sm font-medium">Plantings</p>
        {planned.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">Add flowers to the plan first. The map only plants what you have already chosen.</p>
        ) : (
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {planned.map((flower) => (
              <button
                key={flower.slug}
                type="button"
                onPointerDown={() => setDragging(flower.slug)}
                onClick={() => setSelected(flower.slug)}
                className={
                  selected === flower.slug
                    ? "shrink-0 rounded-full bg-primary px-3 py-2 text-sm text-primary-foreground"
                    : "shrink-0 rounded-full border border-border bg-card px-3 py-2 text-sm"
                }
              >
                <span className="mr-2 inline-block size-2 rounded-full" style={{ background: flower.colour }} />
                {flower.commonName}
              </button>
            ))}
          </div>
        )}
      </div>

      {sceneBlocks.length > 0 || looseBeds.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {sceneBlocks.map((block) => (
            <li key={block.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
              <button type="button" className="text-left" onClick={() => setSelectedBlock(block.id)}>
                <strong>{block.name}</strong> · {block.bed_count} beds · {lengthMToDisplay(block.bed_length_m, units)} {lengthUnitLabel(units)} by {widthCmToDisplay(block.bed_width_cm, units)} {widthUnitLabel(units)}
              </button>
            </li>
          ))}
          {looseBeds.map((bed) => {
            const planted = scenePlants.filter((plant) => plant.bed_id === bed.id);
            return (
              <li key={bed.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
                <span>
                  <strong>{bed.name}</strong> · {formatLength(bed.length_cm, units)} by {formatLength(bed.width_cm, units)}
                  {planted.length
                    ? ` · ${planted
                        .map((plant) => {
                          const flower = bySlug.get(plant.flower_slug);
                          if (!flower) return plant.flower_slug;
                          const count = plantCount(bed.length_cm, bed.width_cm, flower.spacingCm, flower.rowSpacingCm);
                          return `${flower.commonName} ${count.total}`;
                        })
                        .join(", ")}`
                    : " · empty"}
                </span>
                <span className="flex gap-2">
                  <button type="button" className="underline" onClick={() => void rotateSaved(bed, -15)}>
                    Turn −15°
                  </button>
                  <button type="button" className="underline" onClick={() => void rotateSaved(bed, 15)}>
                    Turn +15°
                  </button>
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      setSceneBeds((rows) => rows.filter((item) => item.id !== bed.id));
                      void deleteBed(farm.id, bed.id);
                    }}
                  >
                    Remove
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );
}

function bedLabel(
  bed: BedRecord,
  planted: BedPlantRecord[],
  bySlug: Map<string, Flower>,
  units: Units,
): string {
  const lines = [`<strong>${bed.name}</strong>`, `${formatLength(bed.length_cm, units)} × ${formatLength(bed.width_cm, units)}`];
  for (const plant of planted) {
    const flower = bySlug.get(plant.flower_slug);
    if (!flower) continue;
    const count = plantCount(bed.length_cm, bed.width_cm, flower.spacingCm, flower.rowSpacingCm);
    lines.push(`${flower.commonName}: ${count.total}`);
  }
  return lines.join("<br>");
}
