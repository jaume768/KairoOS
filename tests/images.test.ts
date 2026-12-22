import test from "node:test";
import assert from "node:assert/strict";
process.env.DATABASE_URL ||= "postgres://x:x@127.0.0.1:1/x";
import { imagePrompt, sceneNames, scenes, sizes } from "../lib/scenes";
import { imageCost, imageInput, nextOption } from "../lib/images";
const base = {
  productId: "gid://shopify/Product/1",
  scene: "",
  person: "",
  view: "frontal",
  ratio: "4:5",
  final: false,
  brief: " en la playa ",
};
test("Las medidas cumplen los límites de la API y la proporción", () => {
  for (const [ratio, size] of Object.entries(sizes)) {
    const [w, h] = size.split("x").map(Number),
      [a, b] = ratio.split(":").map(Number);
    assert.equal(w % 16, 0);
    assert.equal(h % 16, 0);
    assert.equal(w * b, h * a);
    assert.ok(w * h >= 655360 && w * h <= 8294400);
  }
  assert.deepEqual(Object.keys(sceneNames), Object.keys(scenes));
});
test("El prompt lleva producto, escena, vista e indicaciones", () => {
  const r = { scene: "tokio", person: "mujer", ratio: "4:5", brief: "con un café" } as const;
  const front = imagePrompt("Camiseta A", { ...r, view: "frontal" });
  assert.match(front, /Camiseta A/);
  assert.match(front, /con un café/);
  assert.ok(front.includes(scenes.tokio));
  assert.match(front, /The FRONT of the garment/);
  assert.match(imagePrompt("A", { ...r, view: "espalda" }), /The BACK of the garment/);
});
test("Valida la petición", () => {
  assert.equal(imageInput.parse(base).brief, "en la playa");
  for (const change of [
    { productId: "1" },
    { scene: "luna" },
    { person: "niño" },
    { ratio: "1:1" },
    { brief: "a".repeat(1501) },
    { model: "otro" },
  ])
    assert.equal(imageInput.safeParse({ ...base, ...change }).success, false);
});
test("Alterna escenas y calcula el coste", () => {
  assert.equal(nextOption(["a", "b", "c"], ["a", "c"]), "b");
  assert.equal(nextOption(["a", "b"], ["b", "a", "b"]), "a");
  assert.equal(
    imageCost({ input_tokens_details: { text_tokens: 497, image_tokens: 2888 }, output_tokens: 1587 }).toFixed(4),
    "0.0732",
  );
  assert.equal(imageCost(undefined), 0);
});
