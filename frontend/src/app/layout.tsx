import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GATEPulse — GATE 2027 Preparation, PYQ Bank & CBT Mock Engine',
  description:
    'Complete GATE 2027 CS & DA preparation platform with year-wise revised syllabi, PYQ database, SymPy-verified AI question generator, 70:30 mock tests, and authentic TCS iON-style CBT exam interface.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
