"use client";
import { useEffect, useState } from "react";
import {
  people,
  sceneNames,
  sizes,
  type Person,
  type Scene,
} from "../lib/scenes";
export type Generated = {
  id: string;
  at: string;
  product: string;
  scene: Scene;
  person: Person;
  view: string;
  ratio: string;
  brief: string;
  cost: number | null;
  error: string | null;
  ready: boolean;
};
type Api = (action: string, body?: unknown) => Promise<any>;
const waiting = (i: Generated) => !i.ready && !i.error;
const first = {
  scene: "",
  person: "",
  view: "frontal",
  ratio: "4:5",
  quality: "borrador",
};

export function useImages(api: Api) {
  const [items, setItems] = useState<Generated[]>([]);
  const load = async () => setItems((await api("images"))?.items ?? []);
  const pending = items.some(waiting);
  useEffect(() => {
    load().catch(() => {});
  }, []);
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => load().catch(() => {}), 4000);
    return () => clearInterval(timer);
  }, [pending]);
  return { items, load, pending };
}

export function ImageForm({
  api,
  productId,
  brief,
  vertical,
  load,
  run,
}: {
  api: Api;
  productId?: string;
  brief: string;
  vertical: boolean;
  load: () => Promise<void>;
  run: (task: () => Promise<void>) => Promise<void>;
}) {
  const [o, set] = useState(first);
  useEffect(
    () => set((old) => ({ ...old, ratio: vertical ? "9:16" : "4:5" })),
    [vertical],
  );
  const field = (
    label: string,
    key: keyof typeof first,
    options: [string, string][],
  ) => (
    <label>
      {label}
      <select
        value={o[key]}
        onChange={(e) => set({ ...o, [key]: e.target.value })}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <fieldset className="image-form">
      <legend>Imagen con IA · Estilo Kazairo</legend>
      <div>
        {field("Escena", "scene", [
          ["", "Automática"],
          ...Object.entries(sceneNames),
        ])}
        {field("Modelo", "person", [
          ["", "Automático"],
          ...Object.keys(people).map(
            (p) => [p, p[0].toUpperCase() + p.slice(1)] as [string, string],
          ),
        ])}
        {field("Se ve la parte", "view", [
          ["frontal", "Delantera"],
          ["espalda", "Trasera"],
        ])}
        {field(
          "Tamaño",
          "ratio",
          Object.keys(sizes).map((r) => [
            r,
            r === "4:5" ? "4:5 · Publicación" : "9:16 · Historia o reel",
          ]),
        )}
        {field("Calidad", "quality", [
          ["borrador", "Rápida"],
          ["final", "Máxima"],
        ])}
      </div>
      <small>
        Se envían a OpenAI las fotos del producto y las indicaciones. Tarda
        hasta dos minutos y cuesta unos céntimos. Revisa la estampación antes de
        publicar.
      </small>
      <button
        type="button"
        disabled={!productId}
        onClick={() =>
          run(async () => {
            const { quality, ...rest } = o;
            await api("createImage", {
              ...rest,
              productId,
              brief,
              final: quality === "final",
            });
            await load();
          })
        }
      >
        {productId ? "Generar imagen" : "Elige un producto para la imagen"}
      </button>
    </fieldset>
  );
}

export function Gallery({
  items,
  products,
  busy,
  use,
  remove,
}: {
  items: Generated[];
  products: { id: string; title: string }[];
  busy: boolean;
  use: (i: Generated) => void;
  remove: (i: Generated) => void;
}) {
  return (
    <section className="panel">
      <h2>Imágenes generadas</h2>
      {!items.length && <p>Todavía no hay imágenes.</p>}
      <div className="generated">
        {items.map((i) => {
          const title =
            products.find((p) => p.id === i.product)?.title ?? "Producto";
          return (
            <article key={i.id}>
              {i.ready ? (
                <a href={"/api/image/" + i.id} target="_blank" rel="noreferrer">
                  <img
                    src={"/api/image/" + i.id}
                    loading="lazy"
                    alt={title + ", " + sceneNames[i.scene]}
                  />
                </a>
              ) : (
                <p role="status" className={i.error ? "error" : "making"}>
                  {i.error ?? "Generando…"}
                </p>
              )}
              <strong>{title}</strong>
              <small>
                {sceneNames[i.scene]} · {i.view} · {i.ratio}
                {i.cost != null && " · " + i.cost.toFixed(2) + " $"}
              </small>
              {i.brief && <small>{i.brief}</small>}
              <div>
                {i.ready && (
                  <>
                    <button type="button" disabled={busy} onClick={() => use(i)}>
                      Usar en el borrador
                    </button>
                    <a href={"/api/image/" + i.id + "?descargar"} download>
                      Descargar
                    </a>
                  </>
                )}
                {!waiting(i) && (
                  <button type="button" disabled={busy} onClick={() => remove(i)}>
                    Eliminar
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
