import "./style.css";
export const metadata = {
  title: "Kairo OS · Kazairo",
  description: "Administración privada de Kazairo",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
