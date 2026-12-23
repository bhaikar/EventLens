import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./globals.css";
import "./accounts.css";
import "./management.css";

export const metadata = {
  title: "Your events · EventLens",
  description: "A local event organiser workspace.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
