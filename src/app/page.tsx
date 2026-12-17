import Showroom from "@/components/showroom/Showroom";
import Runway from "@/components/runway/Runway";
import Catalogo from "@/components/catalogo/Catalogo";
import Nosotros from "@/components/marca/Nosotros";
import Contacto from "@/components/marca/Contacto";

export default function Home() {
  return (
    <>
      <Showroom />
      <Runway />
      <Catalogo />
      <Nosotros />
      <Contacto />
    </>
  );
}
