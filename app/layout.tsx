import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./brief.css";
import "./ranks.css";
import "./community.css";

export const metadata: Metadata = {
  title: "智迹全球版 4.1 · 邀请内测",
  robots: { index:false,follow:false },
  referrer: "no-referrer",
  description:
    "用中文了解国内外 AI 助手和模型更新了什么，哪些变化对你有用。关注常用产品，查看早报和官方原文。",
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
