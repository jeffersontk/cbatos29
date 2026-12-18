import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import InstallAppCard from "@/components/pwa/InstallAppCard";
export const metadata={title:"Instalar aplicativo | CB Atos 29"};
export default function InstallPage(){
 return <div className="min-h-dvh bg-background"><Navigation/><main className="px-4 pb-12 pt-24 sm:px-6 sm:pt-32"><InstallAppCard/></main><Footer compact/></div>;
}
