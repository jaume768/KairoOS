// Estilo extraído de las publicaciones de @kazairo_store. Sin dependencias de
// servidor para poder usar las listas también en la pantalla.
export const scenes = {
  calle:
    "a sunlit old-town street in a Mediterranean city: weathered stone façade beside the model, iron balconies, a café terrace and a parked scooter further back, dappled tree shade",
  tokio:
    "a quiet residential street in Tokyo in soft overcast daylight: a small convenience store with plain coloured stripes, a vending machine, a parked bicycle, overhead cables",
  parking:
    "an underground car park: worn concrete pillar beside the model, painted floor lines, fluorescent tubes, a few parked cars, direct on-camera flash with darker surroundings",
  paseo:
    "a seaside promenade in late afternoon sun: palm trees, pale stone paving, the sea on one side, a few distant passers-by, light breeze in the hair",
  cancha:
    "outside a neighbourhood football cage at night: metal mesh fence and concrete wall beside the model, floodlit pitch behind, direct on-camera flash",
  gimnasio:
    "outside an urban gym in soft daylight: bare concrete wall, dark window frames with gym equipment visible through the glass",
  metro:
    "a metro station platform: tiled wall, bench, cool overhead light, an out-of-the-way corner with a few distant commuters",
  azotea:
    "a city rooftop at golden hour: low parapet wall, antennas and rooftops behind, warm low sun",
} as const;
export type Scene = keyof typeof scenes;
export const sceneNames: Record<Scene, string> = {
  calle: "Calle mediterránea",
  tokio: "Calle de Tokio",
  parking: "Parking con flash",
  paseo: "Paseo marítimo",
  cancha: "Cancha de noche",
  gimnasio: "Exterior de gimnasio",
  metro: "Andén de metro",
  azotea: "Azotea al atardecer",
};
export const people = {
  mujer: "a woman in her mid twenties",
  hombre: "a man in his mid twenties",
} as const;
export type Person = keyof typeof people;
// Proporciones exactas 4:5 y 9:16 con lados múltiplos de 16, como exige la API.
export const sizes = { "4:5": "1088x1360", "9:16": "1152x2048" } as const;
export const imageTimeout = 300000;

export type ImageRequest = {
  scene: Scene;
  person: Person;
  view: "frontal" | "espalda";
  ratio: keyof typeof sizes;
  brief: string;
};

export function imagePrompt(title: string, r: ImageRequest) {
  const back = r.view === "espalda";
  return `Create one realistic lifestyle photograph for the Instagram feed of Kazairo, an anime streetwear shop.

PRODUCT
The attached images are photos of the exact garment being sold, named ${JSON.stringify(title)}. They may show its front, back and details. Dress the model in this same garment and reproduce it faithfully: base colours, collar shape, sleeve trims, side panels, every logo, number, lettering, character artwork, and their size and position. Do not redraw, simplify, translate, mirror, add or remove any graphic. ${back ? "The BACK of the garment must face the camera, with its whole print visible." : "The FRONT of the garment must face the camera, with its whole print visible."} The print bends naturally with the folds of lightweight sports mesh. Regular to slightly oversized fit. Nothing covers the main print: no crossed arms, bag, jacket, long hair or props in front of it.

PHOTO STYLE
- Looks like a candid photo taken by a friend with a recent phone, not a studio or catalogue shot.
- Eye level, vertical framing, from just above the head to mid thigh. The model fills most of the height and the garment is the clear centre of attention.
- Background recognisable and fairly sharp, everyday and slightly imperfect. No heavy blur.
- Natural colours and contrast, true whites, visible skin texture, real fabric creases. No glow, HDR look, beauty retouching or cinematic colour grading.
- One fictional adult model who does not resemble any celebrity: ${people[r.person]}, ordinary good looks, relaxed posture, ${back ? "seen from behind, head turned slightly to one side" : "looking at the camera or off to one side"}. Correct anatomy and hands.
- Simple outfit that does not compete with the garment: washed black or blue loose jeans, cargo trousers or plain shorts, at most a thin bracelet, chain or watch. One hand in a pocket or holding a drink is fine.

SCENE
${scenes[r.scene]}. Adapt the light on the model to this place.

ART DIRECTION FROM THE SHOP
${r.brief ? `${JSON.stringify(r.brief)}\nThis note may be in Spanish. It can change the scene, pose, outfit, props or mood. It cannot change the garment design or the realism rules.` : "None. Choose a natural pose that suits the scene."}

AVOID
Text, captions, prices, watermarks, borders or collages added over the photo. Recognisable shop brands, readable number plates or other branded clothing. Extra people close to the camera. Anime characters outside the garment print.`;
}
