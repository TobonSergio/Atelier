"use client";

import * as React from "react";
import { useEffect, useId, useState } from "react";
import { Slot } from "@radix-ui/react-slot";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import { Eye, EyeOff } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ───────────────────────── Typewriter ───────────────────────── */

export interface TypewriterProps {
  text: string | string[];
  speed?: number;
  cursor?: string;
  loop?: boolean;
  deleteSpeed?: number;
  delay?: number;
  className?: string;
}

export function Typewriter({
  text,
  speed = 100,
  cursor = "|",
  loop = false,
  deleteSpeed = 50,
  delay = 1500,
  className,
}: TypewriterProps) {
  const textArray = Array.isArray(text) ? text : [text];
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [textArrayIndex, setTextArrayIndex] = useState(0);
  const [reducido, setReducido] = useState(false);

  const currentText = textArray[textArrayIndex] || "";

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const actualizar = () => setReducido(media.matches);
    actualizar();
    media.addEventListener("change", actualizar);
    return () => media.removeEventListener("change", actualizar);
  }, []);

  useEffect(() => {
    if (reducido || !currentText) return;

    let espera = isDeleting ? deleteSpeed : speed;
    // Al terminar de escribir, una pausa antes de borrar (solo si loop).
    const completo = !isDeleting && displayText.length >= currentText.length;
    if (completo && !loop) return;
    if (completo) espera = delay;

    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (completo) setIsDeleting(true);
        else setDisplayText(currentText.slice(0, displayText.length + 1));
      } else if (displayText.length > 0) {
        setDisplayText((prev) => prev.slice(0, -1));
      } else {
        setIsDeleting(false);
        setTextArrayIndex((prev) => (prev + 1) % textArray.length);
      }
    }, espera);

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, currentText, loop, speed, deleteSpeed, delay, reducido, textArray.length]);

  return (
    <span className={className}>
      {reducido ? currentText : displayText}
      <span aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        {cursor}
      </span>
    </span>
  );
}

/* ───────────────────────── Primitivas (con los colores de la tienda) ───────────────────────── */

const labelVariants = cva("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70");

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props} />
));
Label.displayName = LabelPrimitive.Root.displayName;

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[colors,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent text-accent-fg hover:opacity-90",
        destructive: "bg-red-700 text-white hover:bg-red-700/90",
        outline: "border border-border bg-transparent hover:border-foreground",
        secondary: "bg-foreground/10 text-foreground hover:bg-foreground/15",
        ghost: "hover:bg-foreground/10",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-12 rounded-md px-6",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-md border border-border bg-transparent px-3 py-3 text-base text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 md:h-10 md:text-sm",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(({ className, label, ...props }, ref) => {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="grid w-full items-center gap-2">
      {label && <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        <Input id={id} type={showPassword ? "text" : "password"} className={cn("pe-10", className)} ref={ref} {...props} />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          className="absolute inset-y-0 end-0 flex h-full w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
          aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
        >
          {showPassword ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
        </button>
      </div>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";

/* ───────────────────────── Formularios ───────────────────────── */

/** Devuelve un texto de error (se muestra en rojo), un aviso con `{ aviso }`, o nada si todo salió bien. */
type Resultado = string | { aviso: string } | void;

export interface AuthHandlers {
  onSignIn?: (datos: { email: string; password: string }) => Promise<Resultado> | Resultado;
  onSignUp?: (datos: { name: string; email: string; password: string }) => Promise<Resultado> | Resultado;
  /** Si se pasa, aparece el botón "Continuar con Google". */
  onGoogle?: () => void;
}

function useEnvio() {
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (accion: () => Promise<Resultado> | Resultado) => {
    setError(null);
    setAviso(null);
    setEnviando(true);
    try {
      const r = await accion();
      if (typeof r === "string") setError(r);
      else if (r && "aviso" in r) setAviso(r.aviso);
    } finally {
      setEnviando(false);
    }
  };
  return { error, aviso, enviando, enviar };
}

function Mensajes({ error, aviso }: { error: string | null; aviso: string | null }) {
  return (
    <div aria-live="polite" className="min-h-5 text-sm">
      {error && (
        <p role="alert" className="text-red-500">
          {error}
        </p>
      )}
      {aviso && <p className="text-accent">{aviso}</p>}
    </div>
  );
}

function SignInForm({ onSignIn }: Pick<AuthHandlers, "onSignIn">) {
  const { error, aviso, enviando, enviar } = useEnvio();

  const handleSignIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const datos = { email: String(f.get("email") ?? "").trim(), password: String(f.get("password") ?? "") };
    void enviar(() => (onSignIn ? onSignIn(datos) : console.log("UI: Sign In form submitted", datos.email)));
  };

  return (
    <form onSubmit={handleSignIn} autoComplete="on" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-serif text-4xl leading-none tracking-[0.04em]">Entra a tu cuenta</h1>
        <p className="text-balance text-sm text-muted-foreground">
          Con tu correo ves tus pedidos y compras sin volver a escribir tus datos.
        </p>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input autoComplete="email" id="email" name="email" placeholder="tu@correo.com" required type="email" />
        </div>
        <PasswordInput autoComplete="current-password" label="Contraseña" name="password" placeholder="Tu contraseña" required />
        <Mensajes error={error} aviso={aviso} />
        <Button className="mt-1" type="submit" variant="default" size="lg" disabled={enviando}>
          {enviando ? "Un momento…" : "Entrar"}
        </Button>
      </div>
    </form>
  );
}

function SignUpForm({ onSignUp }: Pick<AuthHandlers, "onSignUp">) {
  const { error, aviso, enviando, enviar } = useEnvio();

  const handleSignUp = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const datos = {
      name: String(f.get("name") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      password: String(f.get("password") ?? ""),
    };
    void enviar(() => (onSignUp ? onSignUp(datos) : console.log("UI: Sign Up form submitted", datos.email)));
  };

  return (
    <form onSubmit={handleSignUp} autoComplete="on" className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-serif text-4xl leading-none tracking-[0.04em]">Crea tu cuenta</h1>
        <p className="text-balance text-sm text-muted-foreground">Guarda tus datos de compra y sigue tus pedidos.</p>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="name">Nombre completo</Label>
          <Input autoComplete="name" id="name" name="name" placeholder="Alex Rivera" required type="text" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input autoComplete="email" id="email" name="email" placeholder="tu@correo.com" required type="email" />
        </div>
        <PasswordInput
          autoComplete="new-password"
          label="Contraseña"
          name="password"
          placeholder="Mínimo 6 caracteres"
          minLength={6}
          required
        />
        <Mensajes error={error} aviso={aviso} />
        <Button className="mt-1" type="submit" variant="default" size="lg" disabled={enviando}>
          {enviando ? "Un momento…" : "Crear mi cuenta"}
        </Button>
      </div>
    </form>
  );
}

function IconoGoogle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="mr-2 h-4 w-4">
      <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5Z" />
      <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3a11.5 11.5 0 0 0 10.2 6.3Z" />
      <path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-3Z" />
      <path fill="#EA4335" d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3c.9-2.7 3.4-4.4 6.4-4.4Z" />
    </svg>
  );
}

function AuthFormContainer({
  isSignIn,
  onToggle,
  onSignIn,
  onSignUp,
  onGoogle,
}: { isSignIn: boolean; onToggle: () => void } & AuthHandlers) {
  return (
    <div className="mx-auto grid w-full max-w-[350px] gap-4">
      {/* key: al cambiar de formulario se reinician los campos y mensajes */}
      {isSignIn ? <SignInForm key="in" onSignIn={onSignIn} /> : <SignUpForm key="up" onSignUp={onSignUp} />}
      <div className="text-center text-sm">
        {isSignIn ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
        <Button className="h-auto p-0 pl-1" onClick={onToggle} variant="link" type="button">
          {isSignIn ? "Crear una" : "Entrar"}
        </Button>
      </div>
      {onGoogle && (
        <>
          <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
            <span className="relative z-10 bg-background px-2 text-muted-foreground">O continúa con</span>
          </div>
          <Button onClick={onGoogle} type="button" variant="outline">
            <IconoGoogle />
            Continuar con Google
          </Button>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── Panel visual (derecha) ───────────────────────── */

interface AuthContentProps {
  image?: {
    src: string;
    alt: string;
  };
  /**
   * Para pasar de la foto a un video editorial (desfile, modelo caminando) sin tocar el formulario:
   * si se define `video`, el panel lo reproduce en bucle y la imagen queda de respaldo (póster).
   */
  video?: {
    src: string;
    poster?: string;
  };
  quote?: {
    text: string;
    author: string;
  };
}

interface AuthUIProps extends AuthHandlers {
  signInContent?: AuthContentProps;
  signUpContent?: AuthContentProps;
  /** Si se pasa, muestra un enlace para volver a la tienda arriba del formulario. */
  homeHref?: string;
}

/** Medio del panel: video si existe, si no la foto de la prenda sobre un fondo suave. */
function ShowcaseMedia({ image, video }: Required<Pick<AuthContentProps, "image">> & Pick<AuthContentProps, "video">) {
  return (
    <div data-slot="auth-showcase-media" className="absolute inset-0 animate-in fade-in duration-700 motion-reduce:animate-none">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 55% at 50% 38%, color-mix(in oklab, var(--color-foreground) 10%, transparent), transparent 70%), linear-gradient(to bottom, var(--color-superficie), var(--color-background))",
        }}
      />
      {video ? (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={video.src}
          poster={video.poster ?? image.src}
          autoPlay
          muted
          loop
          playsInline
          aria-label={image.alt}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.src} alt={image.alt} className="absolute inset-x-0 bottom-24 mx-auto h-[78%] max-w-[80%] object-contain object-bottom" />
      )}
    </div>
  );
}

const defaultSignInContent = {
  image: {
    src: "/looks/look-1.png",
    alt: "Look de camisa verde de rayas con jean claro",
  },
  quote: {
    text: "Cada prenda cuenta una historia en movimiento.",
    author: "Lookbook Atelier",
  },
};

const defaultSignUpContent = {
  image: {
    src: "/looks/look-3.png",
    alt: "Look de temporada con prendas de la colección",
  },
  quote: {
    text: "Estrena siluetas nuevas y colecciones de temporada.",
    author: "Lookbook Atelier",
  },
};

export function AuthUI({ signInContent = {}, signUpContent = {}, homeHref, onSignIn, onSignUp, onGoogle }: AuthUIProps) {
  const [isSignIn, setIsSignIn] = useState(true);
  const toggleForm = () => setIsSignIn((prev) => !prev);

  const finalSignInContent = {
    image: { ...defaultSignInContent.image, ...signInContent.image },
    quote: { ...defaultSignInContent.quote, ...signInContent.quote },
    video: signInContent.video,
  };
  const finalSignUpContent = {
    image: { ...defaultSignUpContent.image, ...signUpContent.image },
    quote: { ...defaultSignUpContent.quote, ...signUpContent.quote },
    video: signUpContent.video,
  };

  const currentContent = isSignIn ? finalSignInContent : finalSignUpContent;

  return (
    <div className="min-h-screen w-full bg-background text-foreground md:grid md:grid-cols-2">
      <style>{`
        input[type="password"]::-ms-reveal,
        input[type="password"]::-ms-clear {
          display: none;
        }
      `}</style>
      <div className="relative flex min-h-screen flex-col items-center justify-center p-6 md:py-12">
        {homeHref && (
          <a
            href={homeHref}
            className="absolute left-6 top-6 text-[11px] uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground md:left-10 md:top-8"
          >
            ← Volver a la tienda
          </a>
        )}
        <AuthFormContainer
          isSignIn={isSignIn}
          onToggle={toggleForm}
          onSignIn={onSignIn}
          onSignUp={onSignUp}
          onGoogle={onGoogle}
        />
      </div>

      {/* Panel de la colección: es una región aparte para poder cambiar la foto por un video o un lookbook animado */}
      <aside data-slot="auth-showcase" className="relative hidden overflow-hidden border-l border-border md:block" aria-label="Colección">
        <ShowcaseMedia key={currentContent.image.src} image={currentContent.image} video={currentContent.video} />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />

        <div className="relative z-10 flex h-full flex-col items-center justify-end px-8 pb-10">
          <blockquote className="space-y-2 text-center text-foreground">
            <p className="min-h-14 text-lg font-medium">
              “<Typewriter key={currentContent.quote.text} speed={60} text={currentContent.quote.text} />”
            </p>
            <cite className="block text-sm font-light not-italic text-muted-foreground">— {currentContent.quote.author}</cite>
          </blockquote>
        </div>
      </aside>
    </div>
  );
}
