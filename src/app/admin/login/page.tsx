import { redirect } from "next/navigation";

// El acceso del administrador es el mismo que el de los clientes: quien está en la tabla `admins`
// entra y va directo al panel. Se deja esta ruta para que los favoritos antiguos sigan funcionando.
export default function Login() {
  redirect("/entrar");
}
