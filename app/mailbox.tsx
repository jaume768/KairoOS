"use client";
import { useEffect, useState } from "react";
import { candidate, category, mask, tracking } from "../lib/support";
import type { Order } from "../lib/model";
type Mail = {
  id: string;
  subject: string;
  from: string;
  date: string;
  unread: boolean;
};
export function Mailbox({
  api,
  orders,
  canSend,
  settings,
  connected,
  sync,
  syncing,
  synced,
  ai,
}: {
  api: (a: string, b?: any) => Promise<any>;
  orders: Order[];
  canSend: boolean;
  settings: () => void;
  connected: boolean;
  sync: () => void;
  syncing: boolean;
  synced?: string;
  ai: boolean;
}) {
  type Detail = {
    thread: null | {
      partial: boolean;
      items: {
        id: string;
        from: string;
        to: string;
        date: string;
        text: string;
      }[];
    };
    recipient: string;
    dispatch: null | { status: string; at: string };
  };
  const [detail, setDetail] = useState<Detail>(),
    [reference, setReference] = useState(""),
    [review, setReview] = useState<{
      ticket: string;
      from: string;
      to: string;
      subject: string;
      text: string;
    }>(),
    [checked, verify] = useState(false);
  const [rows, list] = useState<Mail[]>([]),
    [busy, wait] = useState(false),
    [status, say] = useState(""),
    [selected, select] = useState<Mail>(),
    [text, read] = useState(""),
    [draft, edit] = useState(""),
    [excerpt, prepare] = useState(""),
    [filter, filterBy] = useState(""),
    [saved, remember] = useState("");
  async function perform(task: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await task();
    } catch (e) {
      say(e instanceof Error ? e.message : "Error de conexión");
    } finally {
      wait(false);
    }
  }
  function refresh() {
    return perform(async () => {
      list((await api("inbox")).items);
      filterBy("");
    });
  }
  useEffect(() => {
    void refresh();
  }, []);
  function view(m: Mail) {
    if (saved !== draft && !confirm("¿Descartar los cambios sin guardar?"))
      return;
    perform(async () => {
      const r = await api("readMail", { id: m.id });
      setDetail(r);
      setReference("");
      setReview(undefined);
      verify(false);
      select(m);
      read(r.text);
      edit(r.draft);
      remember(r.draft);
      prepare(
        mask(m.subject + "\n" + r.text.split(/\n(?:From|De):/i)[0]).slice(
          0,
          4000,
        ),
      );
    });
  }
  const order = reference.trim()
    ? orders.find((o) => !o.test && o.id === reference)
    : candidate((selected?.subject || "") + " " + text, orders);
  const parcels = order ? tracking(order) : [];
  return (
    <div className="mailbox">
      <section className="panel">
        <div className="row">
          <h2>Entrada · {rows.length}</h2>
          <button disabled={busy} onClick={refresh}>
            Actualizar
          </button>
        </div>
        <p>Últimos 15 mensajes · Clasificación local por asunto</p>
        <select
          aria-label="Categoría"
          value={filter}
          onChange={(e) => filterBy(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {Array.from(new Set(rows.map((m) => category(m.subject)))).map(
            (c) => (
              <option key={c}>{c}</option>
            ),
          )}
        </select>
        {rows
          .filter((m) => !filter || category(m.subject) === filter)
          .map((m) => (
            <button
              className="mailitem"
              key={m.id}
              disabled={busy}
              aria-pressed={selected?.id === m.id}
              onClick={() => view(m)}
            >
              <small>
                {category(m.subject)} ·{" "}
                {new Date(m.date).toLocaleDateString("es-ES")}
              </small>
              {m.unread ? "● " : ""}
              {m.subject}
              <small>{m.from}</small>
            </button>
          ))}
        {!rows.length && !busy && !status && (
          <p>No hay mensajes en la bandeja de entrada.</p>
        )}
      </section>
      <section className="panel">
        {busy && <p role="status">Procesando…</p>}
        {status && <p role="status">{status}</p>}
        {!selected ? (
          <>
            <h2>Atención al cliente</h2>
            <p>
              Selecciona un mensaje para revisar la consulta y preparar una
              respuesta.{" "}
              {canSend
                ? "El envío requiere aprobación."
                : "Outlook está en modo de solo lectura."}
            </p>
          </>
        ) : (
          <>
            <small>{category(selected.subject + " " + text)}</small>
            <h2>{selected.subject}</h2>
            <p>{selected.from}</p>
            <pre>{text || "Sin contenido de texto"}</pre>
            <details key={"history" + selected.id}>
              <summary>
                Historial de conversación ·{" "}
                {detail?.thread?.items.length ?? "No disponible"}
              </summary>
              <button disabled={busy} onClick={() => view(selected)}>
                Actualizar conversación
              </button>
              {!detail?.thread && (
                <p>No se pudo cargar el hilo. Consulta Outlook.</p>
              )}
              {detail?.thread?.partial && (
                <p>
                  Vista parcial de hasta 50 mensajes. Consulta el resto en
                  Outlook.
                </p>
              )}
              {detail?.thread?.items.map((m) => (
                <article key={m.id}>
                  <hr />
                  <strong>
                    {m.from} → {m.to}
                  </strong>
                  <small>
                    {new Date(m.date).toLocaleString("es-ES")}
                    {m.id === selected.id ? " · Seleccionado" : ""}
                  </small>
                  <pre>{m.text || "Sin texto disponible"}</pre>
                </article>
              ))}
            </details>
            <h3>Shopify · Pedido del cliente</h3>
            {connected ? (
              <>
                <button disabled={busy || syncing} onClick={sync}>
                  {syncing ? "Sincronizando…" : "Actualizar pedidos"}
                </button>
                <label>
                  Pedido de los últimos 32 días
                  <select
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  >
                    <option value="">Detectar por número en el correo</option>
                    {orders
                      .filter((o) => !o.test)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ·{" "}
                          {new Date(o.createdAt).toLocaleDateString("es-ES")}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            ) : (
              <button onClick={settings}>Conectar Shopify en Ajustes</button>
            )}
            {order && (
              <>
                <p>
                  {new Date(order.createdAt).toLocaleDateString("es-ES")} ·{" "}
                  {order.currentTotalPriceSet.shopMoney.amount}{" "}
                  {order.currentTotalPriceSet.shopMoney.currencyCode} · Pago{" "}
                  {order.displayFinancialStatus}
                </p>
                {order.lineItems.nodes.map((item, i) => (
                  <div key={i}>
                    {item.currentQuantity} × {item.title || "Artículo"}{" "}
                    {item.variantTitle}
                  </div>
                ))}
                {order.lineItems.pageInfo.hasNextPage && (
                  <small>Más artículos en Shopify</small>
                )}
              </>
            )}
            {order ? (
              <p>
                Posible pedido{" "}
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://admin.shopify.com/store/pmr62y-88/orders/" +
                    order.id.split("/").pop()
                  }
                >
                  {order.name}
                </a>{" "}
                · Comprueba la identidad del remitente antes de compartir
                información.
              </p>
            ) : (
              <p>Sin coincidencia única por número de pedido en Shopify.</p>
            )}
            {order && (
              <details key={selected.id + order.id} open>
                <summary>
                  Envíos ·{" "}
                  {order.cancelledAt
                    ? "Pedido cancelado"
                    : order.displayFulfillmentStatus}
                </summary>
                {synced && <small>Última sincronización · {synced}</small>}
                {parcels.map((t, i) => (
                  <p key={i}>
                    {t.company || "Transportista"} · {t.number}{" "}
                    {t.url && (
                      <a href={t.url} target="_blank" rel="noreferrer">
                        Seguimiento en {new URL(t.url).hostname}
                      </a>
                    )}
                  </p>
                ))}
                {!parcels.length && (
                  <p>Sin seguimiento activo en los datos sincronizados.</p>
                )}
                <small>
                  Consulta todos los paquetes en Shopify. Esta vista muestra
                  hasta 10 envíos y 10 referencias por envío.
                </small>
              </details>
            )}
            <p>
              <a
                href="https://checkout.shopify.com/109295141209/policies/67187802457.html?locale=es"
                target="_blank"
                rel="noreferrer"
              >
                Devoluciones ↗
              </a>
              {" · "}
              <a
                href="https://checkout.shopify.com/109295141209/policies/67187835225.html?locale=es"
                target="_blank"
                rel="noreferrer"
              >
                Política de envío ↗
              </a>
            </p>
            {!review && ai && (
              <details>
                <summary>Preparar respuesta con IA</summary>
                <p>
                  Solo se enviará a OpenAI el texto de este campo. Revisa y
                  elimina datos personales, firmas y códigos antes de continuar.
                </p>
                <textarea
                  disabled={busy}
                  aria-label="Texto para OpenAI"
                  rows={6}
                  value={excerpt}
                  maxLength={4000}
                  onChange={(e) => prepare(e.target.value)}
                />
                <button
                  disabled={busy || !excerpt.trim()}
                  onClick={() => {
                    if (!draft || confirm("¿Reemplazar el texto del borrador?"))
                      perform(async () =>
                        edit((await api("draftMail", { text: excerpt })).draft),
                      );
                  }}
                >
                  Generar borrador
                </button>
              </details>
            )}
            <h3>Borrador interno</h3>
            {!review && !detail?.dispatch && (
              <details>
                <summary>Respuestas frecuentes</summary>
                <p>
                  Adapta la plantilla y verifica los datos antes de guardar.
                </p>
                {[
                  [
                    "Localizar pedido",
                    "Para localizar tu compra, ¿podrías indicarnos el número de pedido y escribirnos desde la dirección que utilizaste al comprar?",
                  ],
                  [
                    "Incidencia en la entrega",
                    "Sentimos la incidencia. ¿El seguimiento indica que el paquete se ha entregado o sigue en tránsito? Con ese dato podremos revisar el siguiente paso.",
                  ],
                  [
                    "Cambio o devolución",
                    "¿Podrías indicarnos qué artículo y talla recibiste y si prefieres solicitar un cambio o una devolución? Revisaremos tu caso con la política vigente.",
                  ],
                  [
                    "Artículo incorrecto",
                    "Sentimos lo ocurrido. ¿Puedes enviarnos una foto de la etiqueta del artículo recibido, sin incluir datos personales ni la dirección de entrega?",
                  ],
                ].map(([label, body]) => (
                  <button
                    key={label}
                    disabled={busy}
                    onClick={() => {
                      if (!draft || confirm("¿Sustituir el borrador actual?"))
                        edit("Hola,\n\n" + body + "\n\nGracias,\nKazairo");
                    }}
                  >
                    {label}
                  </button>
                ))}
              </details>
            )}
            <textarea
              disabled={busy}
              readOnly={!!review}
              aria-label="Borrador interno"
              value={draft}
              maxLength={8000}
              rows={8}
              onChange={(e) => {
                edit(e.target.value);
                say("");
              }}
            />
            <div className="actions">
              <button
                className="primary"
                disabled={busy || saved === draft}
                onClick={() =>
                  perform(async () => {
                    await api("saveDraft", { id: selected.id, text: draft });
                    remember(draft);
                    say(
                      draft.trim()
                        ? "Guardado en Kairo OS"
                        : "Borrador eliminado",
                    );
                  })
                }
              >
                {draft.trim() ? "Guardar borrador" : "Eliminar borrador"}
              </button>
              <button
                disabled={!draft || busy}
                onClick={() =>
                  perform(async () => {
                    await navigator.clipboard.writeText(draft);
                    say("Texto copiado");
                  })
                }
              >
                Copiar
              </button>
            </div>
            <p>
              {saved !== draft ? "Guarda los cambios antes de revisar." : ""}
              {!canSend && (
                <button onClick={settings}>
                  Autorizar envío en Ajustes → Correo
                </button>
              )}
            </p>
            {detail?.dispatch ? (
              <p role="status">
                {detail.dispatch.status === "accepted"
                  ? "Microsoft aceptó la respuesta"
                  : "Estado incierto. Comprueba Enviados en Outlook antes de responder."}{" "}
                · {new Date(detail.dispatch.at).toLocaleString("es-ES")}
              </p>
            ) : (
              canSend &&
              (!detail?.recipient ? (
                <p>
                  No hay un único destinatario válido. Revisa el mensaje en
                  Outlook.
                </p>
              ) : review ? (
                <section className="panel">
                  <h3>Confirmar respuesta</h3>
                  <p>
                    De {review.from}
                    <br />
                    Para <strong>{review.to}</strong>
                    <br />
                    {review.subject}
                  </p>
                  {review.to.toLowerCase() !== selected.from.toLowerCase() && (
                    <p role="alert">
                      La dirección de respuesta difiere del remitente.
                    </p>
                  )}
                  <pre>{review.text}</pre>
                  <p>La revisión caduca en cinco minutos.</p>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => verify(e.target.checked)}
                    />{" "}
                    He verificado el destinatario, la identidad del cliente y
                    los datos de la respuesta.
                  </label>
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform(async () => {
                        await api("cancelReview", { ticket: review.ticket });
                        setReview(undefined);
                      })
                    }
                  >
                    Volver a editar
                  </button>
                  <button
                    className="primary"
                    disabled={busy || !checked}
                    onClick={() =>
                      perform(async () => {
                        setReview(undefined);
                        verify(false);
                        const result = await api("approveReply", {
                          id: selected.id,
                          ticket: review.ticket,
                          approved: true,
                        });
                        if (result.status === "rejected") {
                          say(
                            "Microsoft rechazó el envío. Revisa los permisos.",
                          );
                          return;
                        }
                        setDetail({ ...detail, dispatch: result });
                        if (result.status === "accepted") {
                          const update = await api("readMail", {
                            id: selected.id,
                          }).catch(() => null);
                          if (update?.thread)
                            setDetail({
                              ...detail,
                              dispatch: result,
                              thread: update.thread,
                            });
                        }
                      })
                    }
                  >
                    Aprobar y enviar
                  </button>
                </section>
              ) : (
                <button
                  className="primary"
                  disabled={busy || !draft.trim() || saved !== draft}
                  onClick={() =>
                    perform(async () => {
                      const r = await api("reviewReply", { id: selected.id });
                      if (r.text !== draft)
                        throw Error(
                          "El borrador guardado ha cambiado. Abre de nuevo el mensaje.",
                        );
                      verify(false);
                      setReview(r);
                    })
                  }
                >
                  Revisar respuesta
                </button>
              ))
            )}
          </>
        )}
      </section>
    </div>
  );
}
