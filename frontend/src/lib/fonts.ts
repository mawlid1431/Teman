import { Lexend } from "next/font/google";

// Brand typeface (docs/specs/BRAND.md): Lexend only, built for easy reading. 300 light numbers,
// 400 body, 500 labels, 600 headings and buttons.
export const lexend = Lexend({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-lexend",
  display: "swap",
});
