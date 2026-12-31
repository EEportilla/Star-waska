import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StarWaska | Sistema B2B Transaccional POS, Inventario & Delivery",
  description: "Plataforma empresarial de Punto de Venta, Control de Inventario Realtime y Despachos para StarWaska",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased selection:bg-zinc-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
