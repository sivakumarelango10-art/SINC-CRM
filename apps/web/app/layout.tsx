import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:{default:"SINC CRM",template:"%s | SINC CRM"},description:"A clear workspace for customer relationships, sales and team activity.",robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
