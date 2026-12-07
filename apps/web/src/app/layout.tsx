import './globals.css';import type {Metadata} from 'next';
export const metadata:Metadata={title:'MediCore | Hospital Care Management',description:'Hospital operations and patient care management'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
