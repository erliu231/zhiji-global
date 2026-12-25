import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./brief.css";
import "./ranks.css";

export const metadata: Metadata = {
  title: "智迹全球版 3.0 · 智能体追踪与全球榜单",
  description:
    "追踪国内外智能体与模型的版本发布、能力变化与 API 更新，按产品关注、回顾与收藏官方动态。",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/app-180.png" },
  appleWebApp: {
    capable: true,
    title: "智迹全球版",
    statusBarStyle: "default",
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
