"use client";
import { useEffect, useState } from "react";
import { day, euros } from "../lib/model";
import { agenda, type Post } from "../lib/editorial";
import { Gallery, ImageForm, useImages } from "./images";
const empty: Post = {
  id: "",
  channel: "Instagram",
  format: "Publicación",
  date: "",
  text: "",
};
const states: Record<string, string> = {
  ACTIVE: "Activa",
  PAUSED: "En pausa",
  CAMPAIGN_PAUSED: "Campaña en pausa",
  ADSET_PAUSED: "Conjunto en pausa",
  IN_PROCESS: "Procesando",
  PENDING_REVIEW: "En revisión",
  DISAPPROVED: "Rechazado",
  WITH_ISSUES: "Con problemas",
};
const status = (s: string) => states[s] ?? s;
export function Marketing({
  api,
  products,
  meta,
  social,
  ai,
  reload,
  settings,
}: {
  products: { id: string; title: string; image?: string }[];
  meta?: { name: string; checked: string; summary: string };
  social?: Awaited<ReturnType<typeof import("../lib/meta").socialReport>>;
  ai: boolean;
  reload: () => Promise<void>;
  settings: () => void;
  api: (action: string, body?: unknown) => Promise<any>;
}) {
  const [posts, setPosts] = useState<Post[]>([]),
    [draft, setDraft] = useState(empty),
    [filter, setFilter] = useState(""),
    [busy, setBusy] = useState(true),
    [error, setError] = useState("");
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de conexión");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(async () => setPosts((await api("editorial")).posts));
  }, []);
  const [tab, go] = useState("Resumen"),
    [brief, setBrief] = useState(""),
    [report, setReport] =
      useState<Awaited<ReturnType<typeof import("../lib/meta").campaigns>>>();
  const pictures = useImages(api);
  const gallery = (
    <Gallery
      items={pictures.items}
      products={products}
      busy={busy}
      use={(i) => {
        setDraft({
          ...draft,
          imageId: i.id,
          productId: i.product,
        });
        if (tab !== "Generador IA") go("Generador IA");
      }}
      remove={(i) => {
        if (confirm("¿Eliminar esta imagen? No se puede recuperar."))
          void run(async () => {
            await api("deleteImage", { id: i.id });
            if (draft.imageId === i.id) setDraft({ ...draft, imageId: undefined });
            await pictures.load();
            setPosts((await api("editorial")).posts);
          });
      }}
    />
  );
  const network = tab === "Instagram" || tab === "Facebook" ? tab : "";
  const visible = agenda(posts, network || filter);
  const product = products.find((p) => p.id === draft.productId);
  const [month, setMonth] = useState("");
  const [yearNum, monthNum] = month.split("-").map(Number);
  const days = month ? new Date(yearNum, monthNum, 0).getDate() : 0;
  const shown = visible.filter((p) => !month || p.date.startsWith(month));
  const refresh = async (action: string, body?: unknown) => {
    await api(action, body);
    await reload();
  };
  const tabs = [
    "Resumen",
    "Instagram",
    "Facebook",
    "Calendario",
    "Biblioteca multimedia",
    "Generador IA",
    "Campañas publicitarias",
    "Rendimiento",
  ];
  function load(item: Post) {
    if (
      !draft.text ||
      posts.some(
        (p) => p.id === draft.id && JSON.stringify(p) === JSON.stringify(draft),
      ) ||
      confirm("¿Descartar cambios sin guardar?")
    )
      setDraft(item);
  }
  return (
    <>
      <div className="market-tabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            disabled={busy}
            onClick={() => {
              go(t);
              setFilter("");
              setMonth(t === "Calendario" ? day(new Date()).slice(0, 7) : "");
              setError("");
              if (meta && (t === "Campañas publicitarias" || t === "Rendimiento"))
                void run(async () => setReport(await api("campaigns")));
              if (
                (t === "Instagram" || t === "Facebook") &&
                !draft.id &&
                !draft.text
              )
                setDraft({ ...draft, channel: t });
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {busy && <p role="status">Procesando…</p>}
      {tab === "Resumen" && (
        <section className="panel">
          <h2>Plan editorial · Kazairo</h2>
          <p>
            {posts.length} borradores · {products.length} productos ·{" "}
            {ai ? "OpenAI conectado" : "OpenAI pendiente"} ·{" "}
            {meta ? meta.name : "Meta Ads pendiente"}
          </p>
          <p>
            Objetivo inicial ·{" "}
            {posts.filter((p) => p.format === "Publicación").length} de 9
            publicaciones y {posts.filter((p) => p.format === "Reel").length} de
            3 reels en borrador.
          </p>
          <button
            onClick={() => {
              setMonth(day(new Date()).slice(0, 7));
              go("Calendario");
            }}
          >
            Planificar contenido
          </button>{" "}
          <button onClick={settings}>Ajustes de conexiones</button>
        </section>
      )}
      {(tab === "Resumen" || network) && (
        <section className="panel">
          <h2>Facebook e Instagram</h2>
          {social ? (
            <>
              <p>
                {social.page} · {social.followers ?? "—"} seguidores
              </p>
              <p>
                {social.instagram
                  ? "@" +
                    social.instagram.username +
                    " · " +
                    (social.instagram.followers ?? "—") +
                    " seguidores · " +
                    (social.instagram.media ?? "—") +
                    " publicaciones"
                  : "Instagram no aparece vinculado con los permisos actuales."}
              </p>
              {social.instagram && !social.instagram.direct && (
                <p>Instagram conectado desde el portfolio Kazairo. Meta no indica un vínculo directo con la página.</p>
              )}
              <small>
                Última consulta ·{" "}
                {new Date(social.checked).toLocaleString("es-ES")}
              </small>
              <button
                disabled={busy}
                onClick={() => run(() => refresh("socialRefresh"))}
              >
                Actualizar perfiles
              </button>{" "}
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("¿Eliminar la conexión social de KairoOS?"))
                    void run(() => refresh("socialOff"));
                }}
              >
                Desconectar
              </button>
            </>
          ) : (
            <p>Sin conexión verificada con la página Kazairo.</p>
          )}
          <details>
            <summary>
              {social ? "Renovar conexión" : "Conectar perfiles"}
            </summary>
            {meta && (
              <button disabled={busy} onClick={() => run(() => refresh("socialConnect", { useAds: true }))}>
                Usar la conexión de Meta Ads
              </button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const token = new FormData(form).get("token");
                form.reset();
                void run(() => refresh("socialConnect", { token }));
              }}
            >
              <label>
                Token de usuario de Meta · pages_show_list,
                pages_read_engagement e instagram_basic
                <input
                  type="password"
                  autoComplete="off"
                  name="token"
                  required
                  minLength={40}
                  maxLength={4096}
                />
              </label>
              <button disabled={busy}>Verificar y conectar</button>
            </form>
          </details>
        </section>
      )}
      {tab === "Biblioteca multimedia" && (
        <section className="panel">
          <h2>Imágenes de Shopify</h2>
          <p>
            Se vincula la imagen principal del producto. Comprueba los derechos
            antes de publicar.
          </p>
          {!products.some((p) => p.image) && (
            <button onClick={settings}>Revisar catálogo en Ajustes</button>
          )}
          <div className="market-images">
            {products
              .filter((p) => p.image)
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setDraft({ ...draft, productId: p.id });
                    go("Calendario");
                  }}
                >
                  <img src={p.image} loading="lazy" alt="" />
                  {p.title}
                </button>
              ))}
          </div>
        </section>
      )}
      {tab === "Biblioteca multimedia" && gallery}
      {(tab === "Campañas publicitarias" || tab === "Rendimiento") && (
        <section className="panel">
          <h2>{tab} · Últimos 7 días</h2>
          {!meta ? (
            <button onClick={settings}>Conectar Meta Ads en Ajustes</button>
          ) : (
            <>
              <p>
                {meta.name} · {meta.summary}
              </p>
              <small>{new Date(meta.checked).toLocaleString("es-ES")}</small>
              <button
                disabled={busy}
                onClick={() => run(() => refresh("metaRefresh"))}
              >
                Actualizar rendimiento
              </button>{" "}
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => setReport(await api("campaigns")))
                }
              >
                Consultar campañas
              </button>
              {report && !report.items.length && (
                <p>No hay campañas en la cuenta.</p>
              )}
              {report?.items.map((c) => (
                <article key={c.id}>
                  <h3>{c.name}</h3>
                  <p>
                    {status(c.status)} · {euros(c.budget)} al día · Anuncios:{" "}
                    {c.ads.length ? c.ads.map(status).join(", ") : "ninguno"}
                  </p>
                  <p>
                    {euros(c.spend)} gastados · {c.impressions} impresiones ·{" "}
                    {c.clicks} clics en el enlace · {c.purchases} compras ·{" "}
                    {c.cost == null
                      ? "sin coste por compra"
                      : euros(c.cost) + " por compra"}
                  </p>
                </article>
              ))}
              {report?.partial && <p>Se muestran las primeras 100 campañas.</p>}
            </>
          )}
        </section>
      )}
      {(network || tab === "Calendario" || tab === "Generador IA") && (
        <div className="mailbox">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const saved: Post = await api("savePost", {
                  ...draft,
                  id: draft.id || crypto.randomUUID(),
                });
                setPosts((old) => [
                  ...old.filter((p) => p.id !== saved.id),
                  saved,
                ]);
                setDraft({ ...empty, channel: saved.channel });
                go("Calendario");
                setMonth(saved.date.slice(0, 7));
                setFilter("");
              });
            }}
          >
            <h2>{draft.id ? "Editar borrador" : "Nuevo borrador"}</h2>
            <p>La fecha es orientativa. KairoOS no publicará este contenido.</p>
            <fieldset
              disabled={busy}
              style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
            >
              <label>
                Canal
                <select
                  value={draft.channel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      channel: e.target.value as Post["channel"],
                    })
                  }
                >
                  <option>Instagram</option>
                  <option>Facebook</option>
                </select>
              </label>
              <label>
                Formato
                <select
                  value={draft.format}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      format: e.target.value as Post["format"],
                    })
                  }
                >
                  <option>Publicación</option>
                  <option>Reel</option>
                  <option>Historia</option>
                </select>
              </label>
              <label>
                Fecha prevista
                <input
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </label>
              <label>
                Producto de Shopify
                <select
                  value={draft.productId || ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      productId: e.target.value || undefined,
                    })
                  }
                >
                  <option value="">Sin producto</option>
                  {products.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              {product?.image && (
                <img src={product.image} width="100" alt={product.title} />
              )}
              {tab === "Generador IA" &&
                (ai ? (
                  <>
                    <label>
                      Indicaciones para OpenAI
                      <textarea
                        rows={3}
                        value={brief}
                        maxLength={1500}
                        onChange={(e) => setBrief(e.target.value)}
                      />
                    </label>
                    <small>
                      Se enviarán el título del producto, la red, el formato y
                      estas indicaciones.
                    </small>
                    <button
                      type="button"
                      disabled={!brief.trim()}
                      onClick={() => {
                        if (
                          !draft.text ||
                          confirm("¿Sustituir el texto actual?")
                        )
                          void run(async () => {
                            const result = await api("postIdea", {
                              prompt: JSON.stringify({
                                producto: product?.title,
                                red: draft.channel,
                                formato: draft.format,
                                indicaciones: brief,
                              }),
                            });
                            setDraft({ ...draft, text: result.text });
                          });
                      }}
                    >
                      Generar texto
                    </button>
                    <ImageForm
                      api={api}
                      productId={draft.productId}
                      brief={brief}
                      vertical={draft.format !== "Publicación"}
                      load={pictures.load}
                      run={run}
                    />
                  </>
                ) : (
                  <button type="button" onClick={settings}>
                    Conectar OpenAI en Ajustes
                  </button>
                ))}
              {draft.imageId && (
                <p className="chosen">
                  <img
                    src={"/api/image/" + draft.imageId}
                    alt="Imagen elegida para el borrador"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, imageId: undefined })}
                  >
                    Quitar imagen
                  </button>
                </p>
              )}
              <label>
                Texto o guion
                <textarea
                  required
                  rows={6}
                  maxLength={2200}
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                />
              </label>
            </fieldset>
            <button className="primary" disabled={busy || !draft.text.trim()}>
              Guardar borrador
            </button>{" "}
            {draft.id && (
              <button type="button" disabled={busy} onClick={() => load(empty)}>
                Cancelar
              </button>
            )}
          </form>
          {tab === "Generador IA" ? gallery : <section className="panel">
            <div className="row">
              <h2>{network || "Calendario"}</h2>
              {!network && (
                <>
                  <select
                    aria-label="Filtrar por red"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Todas las redes</option>
                    <option>Instagram</option>
                    <option>Facebook</option>
                  </select>
                </>
              )}
            </div>
            <label>
              Mes{" "}
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>
            {days > 0 && (
              <div className="calendar-grid">
                {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d) => (
                  <small key={d}>{d}</small>
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const date = month + "-" + String(i + 1).padStart(2, "0"),
                    n = shown.filter((p) => p.date === date).length;
                  return (
                    <button
                      key={date}
                      style={
                        i === 0
                          ? {
                              gridColumnStart:
                                ((new Date(yearNum, monthNum - 1, 1).getDay() +
                                  6) %
                                  7) +
                                1,
                            }
                          : undefined
                      }
                      disabled={busy}
                      aria-label={date + " · " + n + " borradores"}
                      aria-pressed={draft.date === date}
                      onClick={() => setDraft({ ...draft, date })}
                    >
                      {i + 1}
                      <small>{n ? n + " ●" : " "}</small>
                    </button>
                  );
                })}
              </div>
            )}
            <p>
              {shown.filter((p) => p.format === "Publicación").length}{" "}
              publicaciones · {shown.filter((p) => p.format === "Reel").length}{" "}
              reels · {shown.filter((p) => p.format === "Historia").length}{" "}
              historias
            </p>

            {!busy && !error && !shown.length && (
              <p>No hay borradores para esta selección.</p>
            )}
            {shown.map((p) => (
              <article key={p.id}>
                <hr />
                <h3>
                  {p.date.split("-").reverse().join("/")} · {p.channel} ·{" "}
                  {p.format}
                </h3>
                <small>
                  {products.find((x) => x.id === p.productId)?.title}
                </small>
                {p.imageId && (
                  <p className="chosen">
                    <img
                      src={"/api/image/" + p.imageId}
                      loading="lazy"
                      alt="Imagen del borrador"
                    />
                  </p>
                )}
                <p style={{ whiteSpace: "pre-wrap" }}>{p.text}</p>
                <button disabled={busy} onClick={() => load(p)}>
                  Editar
                </button>{" "}
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm("¿Eliminar este borrador?"))
                      void run(async () => {
                        await api("deletePost", { id: p.id });
                        setPosts((old) => old.filter((x) => x.id !== p.id));
                        if (draft.id === p.id) setDraft(empty);
                      });
                  }}
                >
                  Eliminar
                </button>
              </article>
            ))}
          </section>}
        </div>
      )}
    </>
  );
}
