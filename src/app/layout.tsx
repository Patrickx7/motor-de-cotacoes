import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import "./globals.css";

// Inter variável: aceita os pesos intermediários (450, 550, 650) usados nos números e títulos.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AEGIS Seguros",
    template: "%s · AEGIS Seguros",
  },
  description: "Cotação de proteção veicular da AEGIS Seguros. Sempre ao seu lado.",
  icons: { icon: "/marca/aegis-escudo.png", apple: "/marca/aegis-escudo.png" },
};

export const viewport: Viewport = {
  themeColor: "#050d1c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
