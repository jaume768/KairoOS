"use client";
import { useEffect, useState } from "react";
import { candidate, category, mask } from "../lib/support";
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
  ai,
}: {
  api: (a: string, b?: any) => Promise<any>;
  orders: Order[];
  ai: boolean;
}) {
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
  const order = candidate((selected?.subject || "") + " " + text, orders);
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
              respuesta. Outlook permanece en modo de solo lectura.
            </p>
          </>
        ) : (
          <>
            <small>{category(selected.subject + " " + text)}</small>
            <h2>{selected.subject}</h2>
            <p>{selected.from}</p>
            <pre>{text || "Sin contenido de texto"}</pre>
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
            {ai && (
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
            <textarea
              disabled={busy}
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
              {saved !== draft ? "Cambios sin guardar · " : ""}No se enviará
              ningún correo.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
