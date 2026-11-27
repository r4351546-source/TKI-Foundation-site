import type { Metadata } from 'next';
import './globals.css';
import { Header,Footer } from '@/components/Site';
export const metadata:Metadata={metadataBase:new URL(process.env.SITE_URL||'https://tkifoundation.dynu.com'),title:{default:'TKI — Toolchain Kit Initiative',template:'%s · TKI'},description:'Незалежна open-source екосистема інструментів, компіляторів та мов програмування для розробників.',openGraph:{title:'TKI — Toolchain Kit Initiative',description:'Build. Create. Use.',url:process.env.SITE_URL||'https://tkifoundation.dynu.com',siteName:'TKI',locale:'uk_UA',type:'website'},twitter:{card:'summary_large_image',title:'TKI — Toolchain Kit Initiative',description:'Build. Create. Use.'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="uk"><body><Header/><main>{children}</main><Footer/></body></html>}
