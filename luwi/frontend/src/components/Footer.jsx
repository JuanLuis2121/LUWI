// components/Footer.jsx
// Sin registro público: las cuentas las crea Recursos Humanos y llegan por invitación.
const accountLinks = [{ label: "Inicia sesión", href: "/login" }];


const iconBase = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};


const contactItems = [
  {
    label: "hola@luwi.com",
    href: "mailto:hola@luwi.com",
    icon: (
      <svg {...iconBase} className="h-5 w-5 shrink-0">
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
  },

  {
    label: "Santo Domingo, República Dominicana",
    icon: (
      <svg {...iconBase} className="h-5 w-5 shrink-0">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
  },
];

const navLinks = [
  { label: "Inicio", href: "#inicio" },
  { label: "Cómo funciona", href: "#como-funciona" },
  { label: "Acerca de nosotros", href: "#nosotros" },
];

const linkClass =
  "text-base text-white/75 transition-colors hover:text-amarillo focus-visible:text-amarillo focus-visible:outline-none";

const headingClass =
  "text-sm font-bold uppercase tracking-widest text-amarillo";

// Desplazamiento suave a la sección (Inicio sube al tope de la página)
function irASeccion(e, href) {
  if (!href.startsWith("#") || href === "#") return;
  e.preventDefault();
  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const behavior = reducirMovimiento ? "auto" : "smooth";

  if (href === "#inicio") {
    window.scrollTo({ top: 0, behavior });
    return;
  }
  document.querySelector(href)?.scrollIntoView({ behavior });
}

// Pie de página con la paleta oficial: panel Twilight Navy con esquinas redondeadas
// (como el panel del hero).
export default function Footer() {
  return (
    <footer className="bg-white px-3 pt-16 sm:px-4">
      <div className="relative rounded-t-[48px] bg-marino text-white md:rounded-t-[64px]">
        <div className="mx-auto grid max-w-6xl gap-12 px-8 pb-16 pt-16 md:pt-20 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
          {/* Marca y redes */}
          <div>
            <a
              href="#inicio"
              onClick={(e) => irASeccion(e, "#inicio")}
              className="text-3xl font-extrabold"
            >
              <span className="text-amarillo">LU</span>
              <span className="text-white">WI</span>
            </a>
            <p className="mt-4 max-w-xs text-base leading-relaxed text-white/75">
              Preparamos a los candidatos antes de que lleguen al puesto, con
              rutas de aprendizaje personalizadas para cada empresa.
            </p>

          </div>

          {/* Navegación */}
          <div>
            <h2 className={headingClass}>Navegación</h2>
            <ul className="mt-5 space-y-3">
              {navLinks.map((l) => (
                <li key={l.label}>
                  <a href={l.href} onClick={(e) => irASeccion(e, l.href)} className={linkClass}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Cuenta */}
          <div>
            <h2 className={headingClass}>Tu cuenta</h2>
            <ul className="mt-5 space-y-3">
              {accountLinks.map((l) => (
                <li key={l.label}>
                  <a href={l.href} className={linkClass}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contacto */}
          <div>
            <h2 className={headingClass}>Contacto</h2>
            <ul className="mt-5 space-y-4">
              {contactItems.map((c) => (
                <li key={c.label} className="flex items-start gap-3 text-white/75">
                  <span className="mt-0.5 text-amarillo">{c.icon}</span>
                  {c.href ? (
                    <a href={c.href} className={linkClass}>
                      {c.label}
                    </a>
                  ) : (
                    <span className="text-base">{c.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Barra inferior */}
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-8 py-6 text-sm text-white/55 md:flex-row">
            <p>© {new Date().getFullYear()} LUWI. Todos los derechos reservados.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
