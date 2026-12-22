"use client";
import { Mailbox } from "./mailbox";
import { Marketing } from "./marketing";
import { Mail, CalendarDays } from "lucide-react";
import { simulate, withAds } from "../lib/model";
import { useState, useEffect, FormEvent } from "react";
import {
  LayoutDashboard,
  Shirt,
  ShoppingBag,
  ChartNoAxesCombined,
  Sparkles,
  Settings2,
  History,
  LogOut,
  ArrowUpRight,
  RefreshCw,
  Boxes,
  Wallet,
  Package,
  ArrowRight,
  ChevronRight,
  Menu,
  X,
  Store,
  LockKeyhole,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  group,
  summary,
  euros,
  day,
  type Costs,
  type Snapshot,
} from "../lib/model";
type State = {
  social?:Awaited<ReturnType<typeof import("../lib/meta").socialReport>>;
  meta?: {name:string; checked:string; summary:string; daily?:Record<string,number>};
  metaError: boolean;
  canSend:boolean;
  mailReady: boolean;
  mailbox: string;
  snapshot: Snapshot;
  costs: Costs;
  ai: boolean;
  connected: boolean;
  initial: boolean;
  otp: boolean;
  syncError: boolean;
  model: string;
  events: { label: string; at: string }[];
};
const tabs = [
  "Resumen",
  "Productos",
  "Pedidos",
  "Rentabilidad",
  "Asistente",
  "Actividad",
  "Ajustes",
  "Correo",
  "Marketing",
];
const icons = [
  LayoutDashboard,
  Shirt,
  ShoppingBag,
  ChartNoAxesCombined,
  Sparkles,
  History,
  Settings2,
  Mail,
  CalendarDays,
];
const num = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" });
const stamp = (x: string) =>
  new Date(x).toLocaleString("es-ES", {
    timeZone: "Europe/Madrid",
    dateStyle: "short",
    timeStyle: "short",
  });
const shop = "https://admin.shopify.com/store/pmr62y-88/";
const logo = (
  <div className="logo">
    <img src="/icon.svg" width="38" alt="" />
    Kairo <em>OS</em>
  </div>
);
export default function Home() {
  const [state, set] = useState<State | null | undefined>(),
    [qty, setQty] = useState(1),
    [page, go] = useState(0),
    [days, period] = useState(30),
    [error, err] = useState(""),
    [msg, note] = useState(""),
    [busy, wait] = useState(false),
    [code, requireCode] = useState(false),
    [qr, showQR] = useState(""),
    [q, search] = useState(""),
    [selection, pick] = useState(""),
    [costs, edit] = useState<Costs>(),
    [date, setDate] = useState(""),
    [open, menu] = useState(false),
    [chat, add] = useState<string[]>([]),
    [prompt, type] = useState("");
  const [emails, showEmails] = useState<
    { subject: string; from: string; date: string; unread: boolean }[] | null
  >(null);
  async function api(action: string, body: any = {}) {
    const r = await fetch("/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.status === 401 && action !== "login") {
      showEmails(null);
      set(null);
      edit(undefined);
      add([]);
      showQR("");
      if (action === "state") return null;
    }
    const v = await r.json();
    if (!r.ok) throw Error(v.error);
    return v;
  }
  async function reload() {
    const s = await api("state");
    if (s) {
      set(s);
      if (location.hash === "#meta") setTimeout(() => document.getElementById("meta")?.scrollIntoView(),100);
      if (location.hash === "#correo" || location.search.includes("mail="))
        setTimeout(
          () => document.getElementById("correo")?.scrollIntoView(),
          100,
        );
      edit(s.costs);
      setDate(day(new Date(s.snapshot?.time || Date.now())));
    }
  }
  useEffect(() => {
    const result = new URLSearchParams(location.search).get("mail");
    if (result) {
      history.replaceState(null, "", "/#correo");
      go(6);
      if (result === "ok") note("Buzón conectado y lectura verificada");
      else
        err(
          "No se pudo conectar. Verifica los permisos delegados, el secreto y la cuenta de Microsoft. Vuelve a intentarlo.",
        );
    } else if (location.hash === "#bandeja") go(7);
    else if (location.hash === "#marketing") go(8);
    else if (["#correo","#meta"].includes(location.hash)) go(6);
    reload().catch(() => {
      showEmails(null);
      set(null);
      err("No se pudo acceder al servidor");
    });
  }, []);
  function change(i: number) {
    showEmails(null);
    go(i);
    err("");
    note("");
    menu(false);
    search("");
    window.scrollTo(0, 0);
  }
  async function run(action: string, body: any = {}, form?: HTMLFormElement) {
    if (busy) return;
    wait(true);
    err("");
    note("");
    try {
      const r = await api(action, body);
      if (action === "mailStart") {
        form?.reset();
        location.assign(r.url);
        return;
      }
      if (action === "inbox") {
        showEmails(r.items);
        return;
      }
      if (action === "mailOff") showEmails(null);
      if (action === "login" && r.code) {
        requireCode(true);
        return;
      }
      if (action === "logout") {
        location.reload();
        return;
      }
      if (action === "ask") {
        add((c) => [...c, body.question, r.answer]);
        type("");
        return;
      }
      if (r.qr) {
        showQR(r.qr);
        return;
      }
      form?.reset();
      showQR("");
      await reload();
      if (action !== "login")
        note(action === "sync" ? "Datos actualizados" : "Cambios guardados");
    } catch (e) {
      err(e instanceof Error ? e.message : "Error de conexión");
    } finally {
      wait(false);
    }
  }
  const submit = (action: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    run(
      action,
      Object.fromEntries(new FormData(e.currentTarget)),
      e.currentTarget,
    );
  };
  const feedback = error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : msg ? (
    <p className="notice">{msg}</p>
  ) : null;
  if (state === undefined) return <main className="login">{logo}</main>;
  if (!state)
    return (
      <main className="login">
        <form onSubmit={submit("login")}>
          {logo}
          <h1>Acceso privado</h1>
          <p>Administración de Kazairo</p>
          <label>
            Contraseña
            <input
              autoFocus
              type="password"
              autoComplete="current-password"
              name="password"
              required
            />
          </label>
          {code && (
            <label>
              Código de verificación
              <input inputMode="numeric" name="code" required autoFocus />
            </label>
          )}
          {feedback}
          <button className="primary" disabled={busy}>
            Entrar <ArrowRight />
          </button>
        </form>
      </main>
    );
  const data = state.snapshot,
    c = costs || state.costs;
  const products = group(data?.variants || []),
    stock = products.reduce((a, p) => a + p.stock, 0);
  const s = summary(
    data ||
      ({ time: new Date().toISOString(), orders: [] } as unknown as Snapshot),
    withAds(state.costs, state.meta?.daily),
    days,
  );
  const selected = products.find((p) => p.id === selection) || products[0];
  const quote = selected ? simulate(selected.price, qty, selected.id, c) : null;
  const uncosted = products.filter((p) => c.unit[p.id] == null).length;
  const matches = (x: string) => x.toLowerCase().includes(q.toLowerCase());
  const query = (
    <input
      className="search"
      placeholder={page === 1 ? "Buscar producto o talla…" : "Buscar pedido…"}
      value={q}
      onChange={(e) => search(e.target.value)}
    />
  );
  const list = (full: boolean) => (
    <section className="panel">
      <div className="row">
        <h2>{full ? "Catálogo activo" : "Inventario por producto"}</h2>
        {full ? (
          query
        ) : (
          <button className="link" onClick={() => change(1)}>
            Ver todos <ArrowRight />
          </button>
        )}
      </div>
      {products
        .filter(
          (p) =>
            !full || matches(p.title) || p.vs.some((v) => matches(v.title)),
        )
        .slice(0, full ? undefined : 5)
        .map((p) => (
          <div key={p.id}>
            <button
              className="product"
              onClick={() => {
                pick(selection === p.id && full ? "" : p.id);
                if (!full) change(1);
              }}
            >
              <Thumb url={p.image} />
              <span>
                {p.title}
                <small>{p.vs.length} variantes</small>
              </span>
              <b>{euros(p.price)}</b>
              <strong>{num(p.stock)} uds.</strong>
              <ChevronRight size={16} />
            </button>
            {full && selection === p.id && (
              <div className="detail">
                <a
                  href={shop + "products/" + p.id.split("/").pop()}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir en Shopify ↗
                </a>
                <div className="variants">
                  {p.vs.map((v) => (
                    <div key={v.id}>
                      {v.title}
                      <small>
                        {euros(+v.price)} ·{" "}
                        {v.inventoryItem.tracked
                          ? v.inventoryQuantity + " uds."
                          : "Sin control"}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      {!products.some(
        (p) => matches(p.title) || p.vs.some((v) => matches(v.title)),
      ) && <p>No hay productos que coincidan.</p>}
    </section>
  );
  const cards = [
    [
      "Ventas cobradas",
      euros(s.revenue),
      Wallet,
      "Importe actual con impuestos",
    ],
    [
      "Pedidos cobrados",
      String(s.paid),
      ShoppingBag,
      s.paid
        ? "Ticket medio " + euros(s.revenue / s.paid)
        : "Sin ventas en este periodo",
    ],
    [
      "Resultado estimado",
      euros(s.profit),
      ChartNoAxesCombined,
      s.profit === null ? "Faltan costes" : "Según gastos registrados",
    ],
    [
      "Stock registrado",
      num(stock),
      Boxes,
      products.length +
        " productos · " +
        (data?.variants.length || 0) +
        " variantes",
    ],
  ] as const;
  const input = (
    label: string,
    value: number | null | undefined,
    fn: (v: number | null) => void,
    max = 10000000,
  ) => (
    <label>
      {label}
      <input
        type="number"
        step="0.01"
        min="0"
        max={max}
        value={value ?? ""}
        placeholder="Sin definir"
        onChange={(e) => fn(e.target.value === "" ? null : +e.target.value)}
      />
    </label>
  );
  const ask = (x: string) => {
    if (x.trim()) run("ask", { question: x, days });
  };
  const suggestions = [
    "Resumen de ventas",
    "¿Qué stock tengo?",
    "¿Qué costes me faltan?",
  ];
  return (
    <div className="shell">
      <aside className={open ? "open" : ""}>
        {logo}
        <button className="mobile" onClick={() => menu(false)}>
          <X />
        </button>
        <div className="store">
          <img src="/kazairo.png" alt="Kazairo" />
          <span>
            Kazairo<small>kazairo.com</small>
          </span>
        </div>
        <nav>
          {[0, 1, 2, 3, 7, 4, 8, 5, 6].map((i) => {
            const t = tabs[i];
            const Icon = icons[i];
            return (
              <div key={t}>
                {(i === 0 || i === 4 || i === 5) && (
                  <small>
                    {i === 0
                      ? "OPERACIONES"
                      : i === 4
                        ? "INTELIGENCIA"
                        : "SISTEMA"}
                  </small>
                )}
                <button
                  className={page === i ? "active" : ""}
                  onClick={() => change(i)}
                >
                  <Icon />
                  {t}
                </button>
              </div>
            );
          })}
        </nav>
        <button className="out" onClick={() => run("logout")}>
          <LogOut />
          Cerrar sesión
        </button>
      </aside>
      <main>
        <header>
          <button className="mobile" onClick={() => menu(true)}>
            <Menu />
          </button>
          <span>
            Kazairo / <b>{tabs[page]}</b>
          </span>
          <button className="connection" onClick={() => change(6)}>
            <i className={state.connected && !state.syncError ? "ok" : ""} />
            {state.syncError
              ? "Error de sincronización"
              : state.connected
                ? "Shopify conectado"
                : "Carga manual"}
          </button>
          <button className="avatar" onClick={() => change(6)}>
            K
          </button>
        </header>
        <div className="content">
          <div className="row heading">
            <div>
              <h1>{page === 0 ? "Resumen de tienda" : tabs[page]}</h1>
              <p>
                {page === 8 ? "Calendario editorial · Solo borradores" : page === 7
                  ? state.mailbox || "Microsoft 365"
                  : data
                    ? "Datos del " + stamp(data.time) + " · Madrid"
                    : "Conecta Shopify para empezar"}
              </p>
            </div>
            {page !== 7 && page !== 8 && (
              <div className="actions">
                {[0, 2, 3, 4].includes(page) && (
                  <select
                    aria-label="Periodo"
                    value={days}
                    onChange={(e) => period(+e.target.value)}
                  >
                    {[7, 14, 30].map((d) => (
                      <option key={d} value={d}>
                        Últimos {d} días
                      </option>
                    ))}
                  </select>
                )}
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => (state.connected ? run("sync") : change(6))}
                >
                  {state.connected ? <RefreshCw /> : <Store />}
                  {busy
                    ? "Procesando…"
                    : state.connected
                      ? "Sincronizar"
                      : "Conectar Shopify"}
                </button>
              </div>
            )}
          </div>
          {feedback}
          {page === 8 ? <Marketing api={api} products={state.connected?products:[]} meta={state.meta} social={state.social} ai={state.ai} reload={reload} settings={()=>change(6)} /> : page === 7 ? (
            state.mailbox ? (
              <Mailbox
                api={api}
                canSend={state.canSend} settings={()=>change(6)} connected={state.connected} sync={()=>run("sync")} syncing={busy}
                orders={state.connected ? data?.orders || [] : []}
                synced={data ? stamp(data.time) : undefined}
                ai={state.ai}
              />
            ) : (
              <button onClick={() => change(6)}>
                Conectar Microsoft en Ajustes
              </button>
            )
          ) : !data && page !== 6 ? (
            <section className="panel">
              Aún no hay una importación disponible. Abre Ajustes para conectar
              tu tienda.
            </section>
          ) : (
            <>
              {page === 0 && (
                <>
                  <div className="cards">
                    {cards.map(([name, value, Icon, detail], i) => (
                      <button
                        key={name}
                        onClick={() => change([2, 2, 3, 1][i])}
                      >
                        <span>
                          <Icon />
                          {name}
                        </span>
                        <b>{value}</b>
                        <small>{detail}</small>
                      </button>
                    ))}
                  </div>
                  <div className="columns">
                    <div className="panel chart">
                      <div className="row">
                        <h2>Ventas diarias</h2>
                        <small>EUR</small>
                      </div>
                      <div className="plot">
                        {s.bars.map((b) => (
                          <div
                            key={b.date}
                            title={b.date + " · " + euros(b.value)}
                            style={{
                              height:
                                Math.max(
                                  1,
                                  (100 * b.value) /
                                    Math.max(1, ...s.bars.map((x) => x.value)),
                                ) + "%",
                            }}
                          />
                        ))}
                        {!s.paid && (
                          <span>Sin pedidos cobrados en estos {days} días</span>
                        )}
                      </div>
                      <div className="row">
                        {s.bars
                          .filter(
                            (_, i) =>
                              i === 0 ||
                              i === days - 1 ||
                              i === Math.floor(days / 2),
                          )
                          .map((b) => (
                            <small key={b.date}>
                              {b.date.slice(5).split("-").reverse().join("/")}
                            </small>
                          ))}
                      </div>
                    </div>
                    <div className="panel focus">
                      <Sparkles />
                      <h2>Asistente de tienda</h2>
                      <p>
                        {uncosted
                          ? "Falta registrar el coste de " +
                            uncosted +
                            " productos. Añádelo para calcular cuánto ganas por pedido."
                          : "Consulta los resultados de tu tienda o revisa el stock."}
                      </p>
                      <button onClick={() => change(uncosted ? 3 : 4)}>
                        {uncosted ? "Configurar costes" : "Abrir asistente"}
                        <ArrowUpRight />
                      </button>
                    </div>
                  </div>
                  {list(false)}
                </>
              )}
              {page === 1 && list(true)}
              {page === 2 && (
                <section className="panel">
                  <div className="row">
                    <h2>{s.orders.length} pedidos</h2>
                    {query}
                  </div>
                  {s.orders
                    .filter((o) => matches(o.name))
                    .map((o) => (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        className="order"
                        key={o.id}
                        href={shop + "orders/" + o.id.split("/").pop()}
                      >
                        {o.name} · {stamp(o.createdAt)}{" "}
                        <span>
                          {o.cancelledAt
                            ? "Cancelado"
                            : o.displayFinancialStatus}{" "}
                          · {o.displayFulfillmentStatus}
                        </span>
                        <b>{euros(+o.currentTotalPriceSet.shopMoney.amount)}</b>
                      </a>
                    ))}
                  {!s.orders.some((o) => matches(o.name)) && (
                    <div className="empty">
                      <Package />
                      <h2>Sin pedidos</h2>
                      <p>No hay coincidencias en el periodo seleccionado.</p>
                    </div>
                  )}
                </section>
              )}
              {page === 3 && (
                <>
                  <div className="columns">
                    <form
                      className="panel"
                      onSubmit={(e) => {
                        e.preventDefault();
                        run("costs", c);
                      }}
                    >
                      <h2>Costes en euros</h2>
                      <p>
                        Solo para el cálculo interno. No cambia los precios de
                        Shopify.
                      </p>
                      <label>
                        Producto
                        <select
                          value={selected?.id}
                          onChange={(e) => pick(e.target.value)}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      {selected &&
                        input("Coste por unidad", c.unit[selected.id], (v) => {
                          const unit = { ...c.unit };
                          if (v == null) delete unit[selected.id];
                          else unit[selected.id] = v;
                          edit({ ...c, unit });
                        })}
                      {input("Transporte por pedido", c.delivery, (v) =>
                        edit({ ...c, delivery: v }),
                      )}
                      <div className="pair">
                        {input(
                          "Comisión (%)",
                          c.percent,
                          (v) => edit({ ...c, percent: v }),
                          100,
                        )}
                        {input("Fijo por pedido", c.fixed, (v) =>
                          edit({ ...c, fixed: v }),
                        )}
                      </div>
                      <div className="pair">
                        <label>
                          Fecha de gasto
                          <input
                            type="date"
                            value={date}
                            required
                            onChange={(e) => setDate(e.target.value)}
                          />
                        </label>
                        {input("Publicidad del día (manual)", c.ads[date], (v) => {
                          const ads = { ...c.ads };
                          if (v == null) delete ads[date];
                          else ads[date] = v;
                          edit({ ...c, ads });
                        })}
                      </div>
                      <button className="primary" disabled={busy}>
                        Guardar costes
                      </button>
                    </form>
                    <div>
                      {selected && (
                        <section className="panel">
                          <h2>Simular una venta</h2>
                          <p>{selected.title}</p>
                          <label>
                            Unidades
                            <select
                              value={qty}
                              onChange={(e) => setQty(+e.target.value)}
                            >
                              {Array.from({ length: 10 }, (_, i) => (
                                <option key={i}>{i + 1}</option>
                              ))}
                            </select>
                          </label>
                          <p className="row">
                            Envío cobrado<b>{euros(quote!.shipping)}</b>
                          </p>
                          <p className="row">
                            Total del pedido<b>{euros(quote!.total)}</b>
                          </p>
                          <small>Margen estimado</small>
                          <h1>{euros(quote!.margin)}</h1>
                          <p>
                            Precio desde {euros(selected.price)} por unidad.
                            Antes de impuestos y publicidad. Completa los cuatro
                            costes para ver el cálculo.
                          </p>
                        </section>
                      )}
                      <section className="panel">
                        <h2>Resultado guardado</h2>
                        {Object.entries({
                          Ventas: s.revenue,
                          Impuestos: s.tax,
                          Mercancía: s.missing ? null : s.goods,
                          Publicidad: s.ads,
                          "Resultado estimado": s.profit,
                        }).map(([k, v]) => (
                          <p className="row" key={k}>
                            {k}
                            <b>{euros(v)}</b>
                          </p>
                        ))}
                        <small>
                          Descuenta también transporte y comisiones. Los costes
                          actuales se aplican a todo el periodo. El gasto
                          de Meta se importa solo. Un importe anotado a mano
                          sustituye al de Meta ese día.
                        </small>
                      </section>
                    </div>
                  </div>
                </>
              )}
              {page === 4 && (
                <section className="panel">
                  <h2>
                    {state.ai ? "OpenAI · " + state.model : "Consultas locales"}
                  </h2>
                  <p>
                    {state.ai
                      ? "Se envían tu pregunta y métricas de la tienda a OpenAI. Evita información personal."
                      : "Respuestas por reglas sobre tus datos. La IA estará disponible cuando conectes OpenAI."}
                  </p>
                  {chat.map((v, i) => (
                    <div className={i % 2 ? "answer" : "question"} key={i}>
                      {v}
                    </div>
                  ))}
                  <div className="actions">
                    {suggestions.map((v) => (
                      <button disabled={busy} key={v} onClick={() => ask(v)}>
                        {v}
                      </button>
                    ))}
                  </div>
                  <form
                    className="ask"
                    onSubmit={(e) => {
                      e.preventDefault();
                      ask(prompt);
                    }}
                  >
                    <input
                      placeholder="Pregunta sobre tu tienda…"
                      maxLength={1500}
                      value={prompt}
                      onChange={(e) => type(e.target.value)}
                    />
                    <button
                      disabled={busy}
                      aria-label="Enviar"
                      className="primary"
                    >
                      <Send />
                    </button>
                  </form>
                </section>
              )}
              {page === 5 && (
                <section className="panel">
                  {state.events.map((v, i) => (
                    <div className="order" key={i}>
                      <span>{v.label}</span>
                      <small>{stamp(v.at)}</small>
                    </div>
                  ))}
                </section>
              )}
              {page === 6 && (
                <div className="columns">
                  <div>
                    {["shop", "ai"].map((k) => (
                      <form key={k} className="panel" onSubmit={submit(k)}>
                        <h2>{k === "shop" ? "Shopify" : "OpenAI"}</h2>
                        <p>
                          {k === "shop"
                            ? "pmr62y-88.myshopify.com · Solo lectura. Usa una aplicación propia instalada en Kazairo. Actualización cada 15 minutos."
                            : "Asistente opcional · " + state.model}
                        </p>
                        {(k === "shop" ? state.connected : state.ai) ? (
                          <button
                            type="button"
                            onClick={() => run("disconnect", { key: k })}
                          >
                            Desconectar
                          </button>
                        ) : (
                          <>
                            {k === "shop" && (
                              <label>
                                Client ID
                                <input name="id" required autoComplete="off" />
                              </label>
                            )}
                            <label>
                              {k === "shop" ? "Client secret" : "Clave API"}
                              <input
                                type="password"
                                autoComplete="new-password"
                                name={k === "shop" ? "secret" : "key"}
                                required
                              />
                            </label>
                            <button className="primary" disabled={busy}>
                              Verificar y conectar
                            </button>
                          </>
                        )}
                      </form>
                    ))}
                    <form id="meta" className="panel" onSubmit={submit("metaConnect")}>
                      <h2>Meta Ads · Solo lectura</h2>
                      <p>Kazairo ads · 2126968477954144</p>
                      {state.meta && <>
                        <p>{state.meta.name} · Última consulta {stamp(state.meta.checked)}</p>
                        <p>{state.meta.summary}</p>
                        {state.metaError && <p className="error">No se pudo actualizar Meta. Se muestran los últimos datos.</p>}
                        <button type="button" disabled={busy} onClick={() => run("metaRefresh")}>Actualizar métricas</button>
                        <button type="button" disabled={busy} onClick={() => run("metaOff")}>Desconectar</button>
                      </>}
                      <details open={!state.meta}>
                        <summary>{state.meta ? "Sustituir token" : "Conectar cuenta publicitaria"}</summary>
                        <p>Genera un token de usuario del sistema para KairoOS con ads_read. Se guardará cifrado tras verificar el acceso.</p>
                        <label>Token de acceso<input name="token" autoComplete="off" type="password" required minLength={50} maxLength={4096}/></label>
                        <button disabled={busy}>Verificar y conectar</button>
                      </details>
                    </form>
                    <form
                      id="correo"
                      className="panel"
                      onSubmit={submit("mailStart")}
                    >
                      <h2>Correo · Microsoft 365</h2>
                      <p>
                        {state.mailbox || "GoDaddy · Pendiente de autorización"}
                      </p>
                      <p>
                        {state.canSend?"Envío con aprobación humana.":"Solo lectura."} Solo se comparte con OpenAI el texto que
                        confirmes al generar un borrador. Los mensajes no se
                        marcan como leídos.
                      </p>
                      {state.mailbox && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => run("inbox")}
                          >
                            Ver últimos 15 correos
                          </button>
                          {emails && (
                            <div style={{ overflowWrap: "anywhere" }}>
                              {emails.length === 0
                                ? "Bandeja vacía"
                                : emails.map((m, i) => (
                                    <p key={i}>
                                      <strong>
                                        {m.unread ? "● " : ""}
                                        {m.subject}
                                      </strong>
                                      <br />
                                      {m.from} · {stamp(m.date)}
                                    </p>
                                  ))}
                            </div>
                          )}
                        </>
                      )}
                      <details open={!state.mailReady}>
                        <summary>
                          {state.mailReady
                            ? "Cambiar secreto"
                            : "Credencial de la aplicación"}
                        </summary>
                        <label>
                          Valor del secreto de cliente
                          <input
                            name="secret"
                            type="password"
                            autoComplete="new-password"
                            required={!state.mailReady}
                          />
                        </label>
                      </details>
                      <label>Permiso al conectar
                        <select name="send" defaultValue={state.canSend?"yes":"no"}>
                         <option value="no">Solo lectura</option>
                         <option value="yes">Responder con aprobación (Mail.Send)</option>
                        </select>
                      </label>
                      <button disabled={busy} className="primary">
                        {state.mailbox
                          ? "Volver a conectar"
                          : "Conectar con Microsoft"}
                      </button>
                      {state.mailbox && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => run("mailOff")}
                        >
                          Desconectar y borrar credenciales
                        </button>
                      )}
                    </form>
                  </div>
                  <div>
                    <form className="panel" onSubmit={submit("password")}>
                      <LockKeyhole />
                      <h2>Contraseña</h2>
                      <p>
                        {state.initial
                          ? "Cambia la contraseña inicial."
                          : "Acceso de administrador"}
                      </p>
                      <label>
                        Actual
                        <input name="old" required type="password" />
                      </label>
                      <label>
                        Nueva · mínimo 12 caracteres
                        <input
                          type="password"
                          name="password"
                          required
                          minLength={12}
                        />
                      </label>
                      <button disabled={busy}>Cambiar contraseña</button>
                    </form>
                    <form className="panel" onSubmit={submit("otp")}>
                      <ShieldCheck />
                      <h2>Doble factor</h2>
                      {state.otp ? (
                        <p>Activado</p>
                      ) : qr ? (
                        <>
                          <p>
                            Escanea el QR con tu aplicación de autenticación.
                          </p>
                          <img src={qr} alt="Código de configuración" />
                          <label>
                            Código
                            <input required name="code" pattern="[0-9]{6}" />
                          </label>
                          <button>Confirmar</button>
                        </>
                      ) : (
                        <button>Configurar</button>
                      )}
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
function Thumb({ url }: { url?: string }) {
  return url ? (
    <img
      className="thumb"
      src={url + (url.includes("?") ? "&" : "?") + "width=128"}
      alt=""
    />
  ) : (
    <span className="thumb">
      <Package />
    </span>
  );
}
