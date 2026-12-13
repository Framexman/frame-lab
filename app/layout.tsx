import "./style.css";
import { GeistSans } from "geist/font/sans";
export const metadata = {
  title: "FRAME LAB · Performance dashboard",
  description: "A private journal for mouse-control benchmarks and scores.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={GeistSans.className}>{children}</body>
    </html>
  );
}
