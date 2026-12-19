import "./globals.css";
import FitScreen from "./fit";

export const metadata = {
  title: "تحدّي هيكلية الكشاف اللبناني",
  description: "لعبة أسئلة على طريقة كاهوت لفقرة هيكلية جمعية الكشاف اللبناني",
};

export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#2B0F5C" };

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <FitScreen />
      </body>
    </html>
  );
}
