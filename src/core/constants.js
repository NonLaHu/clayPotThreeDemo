import * as THREE from "three";

// DEBUG
export const DEBUG = true;
export const RETRY_DELAY = 2000; 

// ROOM
export const ROOM_STATE = {
  SCULPT_ROOM: "sculpt_room",
  PAINT_ROOM: "paint_room",
  DRAW_ROOM: "draw",
};

// PAINT 
export const PAINT = {
  RING_WIDTH: 2,
  RADIUS: 0.18,
};

// SCULPT
export const SCULPT = {
  BRUSH_HEIGHT: 0.10,
  CLAY_RESISTANCE: 0.05,
  MAX_FORCE: 0.005,
};

// CLAYPOT
export const CLAY_POT = {
  MAX_HEIGHT: 4,
  INITIAL_HEIGHT: 2,
  SEGMENTS : 64,
  THICKNESS : 0.05,
  CYLINDER_RADIUS : 0.7,
};
export const PATTERNS = [
  {
    id: "flower",
    name: "Blue Floral",
    src: "/patterns/flower.png",
    height: 0.50,
  },
  {
    id: "meadow_floral",
    name: "Meadow Floral",
    src: "/patterns/Meadow floral, botanical florals, colorful, ivory_repeat_1.png",
    height: 0.30,
  },
  {
    id: "flower_repeat",
    name: "Star Lattice",
    src: "/patterns/jpg(2)_repeat_2.png",
    height: 0.15,
  },
  {
    id: "flower_rotated_original",
    name: "Twin Roses",
    src: "/patterns/jpg_rotated.png",
    height: 0.30,
  },
  {
    id: "vintage_rose",
    name: "Celtic Rose",
    src: "/patterns/Vintage rose drawing with elegant Celtic patterns and swirling leaves illustration_rotated.png",
    height: 0.30,
  },
  {
    id: "flower4_rotated",
    name: "Crackle",
    src: "/patterns/jpg(4)_rotated.png",
    height: 0.40,
  },
  {
    id: "flower3_repeat",
    name: "Woven Grid",
    src: "/patterns/jpg(3)_rotated_repeat_2.png",
    height: 0.30,
  },
  {
    id: "flower1_padded",
    name: "Dragon",
    src: "/patterns/jpg(1)_padded.png",
    height: 0.50,
  },
  {
    id: "flower5_padded",
    name: "Crimson Rose",
    src: "/patterns/jpg(5)_padded.png",
    height: 0.50,
  },
  {
    id: "flower6_padded",
    name: "Warrior",
    src: "/patterns/jpg(6)_padded.png",
    height: 0.50,
  },
  {
    id: "flower8_padded",
    name: "Deity",
    src: "/patterns/jpg(8)_padded.png",
    height: 0.50,
  },
  {
    id: "greek_spiral",
    name: "Greek Spiral",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_1.png",
    height: 0.15,
  },
  {
    id: "greek_key",
    name: "Greek Key",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_2.png",
    height: 0.15,
  },
  {
    id: "bold_meander",
    name: "Bold Meander",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_3.png",
    height: 0.16,
  },
  {
    id: "dotted_fret",
    name: "Dotted Fret",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_4.png",
    height: 0.15,
  },
  {
    id: "castle_fret",
    name: "Castle Fret",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_5.png",
    height: 0.15,
  },
  {
    id: "labyrinth_fret",
    name: "Labyrinth Fret",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_6.png",
    height: 0.17,
  },
  {
    id: "slim_key",
    name: "Slim Key",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_7.png",
    height: 0.12,
  },
  {
    id: "double_meander",
    name: "Double Meander",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_8.png",
    height: 0.15,
  },
  {
    id: "slanted_key",
    name: "Slanted Key",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_9.png",
    height: 0.15,
  },
  {
    id: "wave_scroll",
    name: "Wave Scroll",
    src: "/patterns/02a4d2dcd791b76515e8d413f734f3ec_crop_10.png",
    height: 0.16,
  },
  {
    id: "attic_palmette",
    name: "Attic Palmette",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_1.png",
    height: 0.30,
  },
  {
    id: "palmette_scroll",
    name: "Palmette Scroll",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_2.png",
    height: 0.30,
  },
  {
    id: "attic_rosette",
    name: "Attic Rosette",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_3.png",
    height: 0.30,
  },
  {
    id: "ivy_band",
    name: "Ivy Band",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_4.png",
    height: 0.30,
  },
  {
    id: "lotus_buds",
    name: "Lotus Buds",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_5.png",
    height: 0.30,
  },
  {
    id: "terracotta_key",
    name: "Terracotta Key",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_6.png",
    height: 0.30,
  },
  {
    id: "terracotta_meander",
    name: "Terracotta Meander",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_7.png",
    height: 0.30,
  },
  {
    id: "tongue_band",
    name: "Tongue Band",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_8.png",
    height: 0.30,
  },
  {
    id: "cross_meander",
    name: "Cross Meander",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_9.png",
    height: 0.30,
  },
  {
    id: "sun_rays",
    name: "Sun Rays",
    src: "/patterns/8d351d54072833880bd741d0d7422f6c_crop_10.png",
    height: 0.30,
  },
  {
    id: "ink_key",
    name: "Ink Key",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_1.png",
    height: 0.15,
  },
  {
    id: "ink_zigzag",
    name: "Ink Zigzag",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_2.png",
    height: 0.22,
  },
  {
    id: "chevron_peaks",
    name: "Chevron Peaks",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_3.png",
    height: 0.20,
  },
  {
    id: "outline_fret",
    name: "Outline Fret",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_4.png",
    height: 0.23,
  },
  {
    id: "comb_fret",
    name: "Comb Fret",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_5.png",
    height: 0.15,
  },
  {
    id: "heavy_meander",
    name: "Heavy Meander",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_6.png",
    height: 0.24,
  },
  {
    id: "framed_wave",
    name: "Framed Wave",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_7.png",
    height: 0.27,
  },
  {
    id: "temple_fret",
    name: "Temple Fret",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_8.png",
    height: 0.20,
  },
  {
    id: "tall_meander",
    name: "Tall Meander",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_9.png",
    height: 0.20,
  },
  {
    id: "ink_wave",
    name: "Ink Wave",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_10.png",
    height: 0.20,
  },
  {
    id: "bold_spirals",
    name: "Bold Spirals",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_11.png",
    height: 0.20,
  },
  {
    id: "curl_wave",
    name: "Curl Wave",
    src: "/patterns/screen-shot-2020-08-14-at-8-42-16-am_crop_12.png",
    height: 0.14,
  },
];

// COLORS
export const COLOR_PALETTE = [
  { id: "vermilion", name: "Vermilion", hex: "#FF4500" },
  { id: "crimson", name: "Crimson", hex: "#DC143C" },
  { id: "gold", name: "Gold", hex: "#FFD700" },
  { id: "olive", name: "Olive", hex: "#808000" },
  { id: "sky_blue", name: "Sky Blue", hex: "#87CEEB" },
  { id: "teal", name: "Teal", hex: "#008080" },
  { id: "indigo", name: "Indigo", hex: "#4B0082" },
  { id: "plum", name: "Plum", hex: "#800080" },
  { id: "lavender", name: "Lavender", hex: "#E6E6FA" },
  { id: "umber", name: "Umber", hex: "#4A3728" },
  { id: "charcoal", name: "Charcoal", hex: "#36454F" },
  { id: "ivory", name: "Ivory", hex: "#FFF8DC" },
];

export const COLOR = COLOR_PALETTE.map((c) => c.hex);

export const COLOR_COUNT = COLOR.length;

// GLAZE FINISHES
export const GLAZE_FINISHES = [
  {
    id: "matte",
    name: "Raw Clay",
    shortLabel: "Matte",
    roughness: 0.92,
    metalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.0,
  },
  {
    id: "satin",
    name: "Satin Glaze",
    shortLabel: "Satin",
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.75,
  },
  {
    id: "glossy",
    name: "Glossy Ceramic",
    shortLabel: "Glossy",
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  },
  {
    id: "metallic",
    name: "Kiln Metallic",
    shortLabel: "Metallic",
    roughness: 0.22,
    metalness: 0.72,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.55,
  },
];

// HAND CONNECTIONS
export const HAND_CONNECTIONS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],

  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],

  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],

  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],

  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],

  [0, 17],
];

export const raycaster = new THREE.Raycaster();
export const mouse = new THREE.Vector2();