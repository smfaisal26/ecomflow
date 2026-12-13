import "./globals.css";
export const metadata = { title: "EcomFlow — ই-কমার্স অটোমেশন", description: "অর্ডার, কুরিয়ার, ফ্রড চেক ও SMS এক জায়গায়" };
export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
