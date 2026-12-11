import Splash from './splash';
import './base.css';
import './components.css';
import './agency.css';
import type { Metadata } from 'next';
export const metadata:Metadata={title:'Formworks | Agency operations',description:'Digital marketing agency workspace'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Splash/>{children}</body></html>}
