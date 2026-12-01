// Datos de la demostración (BD-7). Los usa scripts/seedDemo.js.
// Todo es ficticio. Los correos usan el dominio reservado luwi.demo.

export const EMPRESA = {
  nombre: "Grupo Andino Servicios",
  sector: "Tecnología y servicios",
  correo: "contacto@andino.luwi.demo",
};

export const ADMIN_DEMO = { username: "Administrador LUWI", email: "admin@luwi.demo" };
export const RRHH_DEMO = { username: "Laura Méndez (RR. HH.)", email: "rrhh@andino.luwi.demo" };
export const POSTULANTE_DEMO = {
  nombre: "Carlos Ramírez",
  correo: "carlos.ramirez@luwi.demo",
  telefono: "809-555-0142",
  habilidades: ["HTML", "CSS", "Trabajo en equipo"],
};

// Puestos con las competencias (por nombre del catálogo) que piden
export const PUESTOS = [
  {
    clave: "web",
    titulo: "Desarrollador Web Junior",
    descripcion:
      "Desarrolla y mantiene las páginas y aplicaciones web internas de la empresa junto al equipo de tecnología.",
    requisitos:
      "Conocimientos de HTML, CSS y JavaScript; nociones de bases de datos; capacidad para trabajar en equipo y resolver problemas.",
    competencias: ["Programación web", "Bases de datos", "Trabajo en equipo", "Resolución de problemas"],
  },
  {
    clave: "atencion",
    titulo: "Ejecutivo de Atención al Cliente",
    descripcion:
      "Atiende y da seguimiento a los clientes por teléfono, correo y en oficina, y registra cada caso en las hojas de control.",
    requisitos:
      "Buen trato con el público, comunicación clara, manejo de Excel y capacidad para organizar su tiempo.",
    competencias: ["Atención al cliente", "Comunicación efectiva", "Excel y ofimática", "Gestión del tiempo"],
  },
];

// Los videos son de ejemplo: reemplácenlos por los videos reales antes de la
// presentación (deben ser URL válidas porque las unidades VIDEO las exigen).
const unidades = (tema, puntos, clave, lectura) => [
  {
    titulo: `Introducción: ${tema}`,
    tipo: "TEXTO",
    contenido: puntos.join("\n\n"),
    obligatoria: true,
    orden: 1,
  },
  {
    titulo: `Video: ${tema} en la práctica`,
    tipo: "VIDEO",
    recursoUrl: `https://example.com/videos/${clave}`,
    obligatoria: true,
    orden: 2,
  },
  {
    titulo: `Ejercicio guiado de ${tema}`,
    tipo: "TEXTO",
    contenido: `Aplica lo aprendido en un caso del día a día de la empresa y anota tus dudas para la sesión con tu supervisor.`,
    obligatoria: true,
    orden: 3,
  },
  {
    titulo: "Lectura complementaria",
    tipo: "ENLACE",
    recursoUrl: lectura,
    obligatoria: false,
    orden: 4,
  },
];

// 6 cursos. "competencia" (texto antiguo) se llena con la principal para
// no romper las pantallas que todavía lo leen.
export const CURSOS = [
  {
    clave: "fundamentos-web",
    titulo: "Fundamentos de HTML, CSS y JavaScript",
    descripcion: "Estructura de una página, estilos y primeros pasos con JavaScript para crear sitios sencillos.",
    competencias: ["Programación web"],
    duracionHoras: 12,
    nivel: "básico",
    unidades: unidades(
      "HTML, CSS y JavaScript",
      [
        "HTML define la estructura de la página: encabezados, párrafos, listas, enlaces y formularios.",
        "CSS controla la presentación: colores, tipografía, márgenes y la organización con Flexbox y Grid.",
        "JavaScript agrega comportamiento: responde a clics, valida formularios y cambia el contenido sin recargar.",
      ],
      "fundamentos-web",
      "https://developer.mozilla.org/es/docs/Learn"
    ),
  },
  {
    clave: "react",
    titulo: "Desarrollo web con React",
    descripcion: "Componentes, estado y consumo de una API REST para construir interfaces modernas.",
    competencias: ["Programación web"],
    duracionHoras: 16,
    nivel: "intermedio",
    unidades: unidades(
      "React",
      [
        "Una interfaz en React se divide en componentes reutilizables que reciben datos por props.",
        "El estado (useState) guarda los datos que cambian; cuando cambia, React vuelve a dibujar el componente.",
        "useEffect permite pedir datos a una API cuando el componente aparece en pantalla.",
      ],
      "react",
      "https://es.react.dev/learn"
    ),
  },
  {
    clave: "bases-datos",
    titulo: "Bases de datos con MongoDB y SQL",
    descripcion: "Modelado de datos, consultas y buenas prácticas en bases de datos relacionales y documentales.",
    competencias: ["Bases de datos"],
    duracionHoras: 14,
    nivel: "intermedio",
    unidades: unidades(
      "bases de datos",
      [
        "Una base de datos relacional guarda la información en tablas con filas y columnas, unidas por llaves.",
        "MongoDB guarda documentos JSON en colecciones; es flexible, pero conviene definir un esquema con Mongoose.",
        "Los índices aceleran las búsquedas, y las llaves únicas evitan registros duplicados.",
      ],
      "bases-datos",
      "https://www.mongodb.com/docs/manual/"
    ),
  },
  {
    clave: "equipo",
    titulo: "Trabajo en equipo y resolución de problemas",
    descripcion: "Colaboración, comunicación dentro del equipo y un método práctico para analizar y resolver problemas.",
    competencias: ["Trabajo en equipo", "Resolución de problemas"],
    duracionHoras: 6,
    nivel: "básico",
    unidades: unidades(
      "trabajo en equipo",
      [
        "Un equipo funciona cuando cada persona conoce su rol, comparte información y cumple sus compromisos.",
        "Para resolver un problema: defínelo, busca la causa, plantea opciones, elige una y revisa el resultado.",
        "Los desacuerdos se resuelven hablando de hechos y del objetivo común, no de las personas.",
      ],
      "equipo",
      "https://example.com/lecturas/trabajo-en-equipo"
    ),
  },
  {
    clave: "excel",
    titulo: "Excel y organización del trabajo",
    descripcion: "Fórmulas, tablas y filtros en Excel, y técnicas para priorizar tareas y cumplir plazos.",
    competencias: ["Excel y ofimática", "Gestión del tiempo"],
    duracionHoras: 8,
    nivel: "básico",
    unidades: unidades(
      "Excel y gestión del tiempo",
      [
        "Las fórmulas empiezan con '=': SUMA, PROMEDIO, CONTAR.SI y BUSCARV resuelven la mayoría de los casos.",
        "Convertir un rango en tabla permite filtrar, ordenar y agregar totales con un clic.",
        "La matriz urgente/importante ayuda a decidir qué hacer primero y qué delegar.",
      ],
      "excel",
      "https://support.microsoft.com/es-es/excel"
    ),
  },
  {
    clave: "atencion",
    titulo: "Atención al cliente y comunicación efectiva",
    descripcion: "Escucha activa, manejo de reclamos y comunicación clara con clientes y compañeros.",
    competencias: ["Atención al cliente", "Comunicación efectiva"],
    duracionHoras: 6,
    nivel: "básico",
    unidades: unidades(
      "atención al cliente",
      [
        "La escucha activa consiste en dejar hablar al cliente, confirmar lo que entendiste y no interrumpir.",
        "Ante un reclamo: agradece, discúlpate por la molestia, ofrece una solución concreta y da seguimiento.",
        "Un mensaje claro es corto, usa palabras sencillas y termina con el siguiente paso.",
      ],
      "atencion",
      "https://example.com/lecturas/atencion-al-cliente"
    ),
  },
];

// Ruta plantilla del puesto de Atención al Cliente (el de Desarrollador Web se
// usa para mostrar la capacitación personalizada que propone la IA).
export const RUTA_PLANTILLA = {
  nombre: "Ruta de inducción · Atención al Cliente",
  descripcion: "Capacitación estándar para los nuevos ejecutivos de atención al cliente.",
  puesto: "atencion",
  cursos: ["atencion", "excel"],
};

// Banco de preguntas por competencia: respaldo de la IA (IA-4).
// Formato de IA-1: enunciado, 4 opciones y respuesta correcta.
const p = (enunciado, opciones, respuestaCorrecta, nivel = "básico") => ({
  enunciado,
  opciones,
  respuestaCorrecta,
  nivel,
});

export const BANCO_PREGUNTAS = {
  "Programación web": [
    p("¿Qué etiqueta HTML se usa para crear un enlace?", ["<a>", "<link>", "<href>", "<url>"], "<a>"),
    p("¿Qué propiedad de CSS cambia el color del texto?", ["color", "font-color", "text-color", "background"], "color"),
    p("¿Qué hace `document.querySelector('#menu')` en JavaScript?", ["Devuelve el elemento con id 'menu'", "Crea un elemento llamado menu", "Borra el elemento menu", "Cambia el estilo del menú"], "Devuelve el elemento con id 'menu'", "intermedio"),
    p("En React, ¿qué hook se usa para guardar un valor que cambia en el componente?", ["useState", "useMemo", "useRef", "useContext"], "useState", "intermedio"),
  ],
  "Bases de datos": [
    p("¿Qué sentencia SQL se usa para consultar datos?", ["SELECT", "INSERT", "UPDATE", "DELETE"], "SELECT"),
    p("¿Para qué sirve una llave primaria?", ["Identificar de forma única cada registro", "Ordenar la tabla", "Cifrar los datos", "Unir dos bases de datos"], "Identificar de forma única cada registro"),
    p("En MongoDB, ¿cómo se llama el equivalente a una tabla?", ["Colección", "Documento", "Esquema", "Índice"], "Colección"),
    p("¿Qué se gana al crear un índice sobre un campo muy consultado?", ["Búsquedas más rápidas", "Menos espacio en disco", "Datos cifrados", "Copias de seguridad automáticas"], "Búsquedas más rápidas", "intermedio"),
  ],
  "Trabajo en equipo": [
    p("Un compañero no entregó su parte a tiempo y afecta al equipo. ¿Qué es lo más adecuado?", ["Hablar con él para entender qué pasó y reorganizar", "Hacer su parte sin decir nada", "Quejarse con el supervisor de inmediato", "Esperar a que lo resuelva solo"], "Hablar con él para entender qué pasó y reorganizar"),
    p("¿Qué ayuda más a que un equipo cumpla sus objetivos?", ["Roles y responsabilidades claros", "Que una sola persona decida todo", "Evitar reuniones", "Trabajar cada uno por su cuenta"], "Roles y responsabilidades claros"),
    p("En una reunión, alguien propone una idea distinta a la tuya. ¿Qué haces?", ["Escucharla y comparar ambas con el objetivo", "Insistir en tu idea", "No opinar más", "Cambiar de tema"], "Escucharla y comparar ambas con el objetivo"),
  ],
  "Resolución de problemas": [
    p("¿Cuál es el primer paso para resolver un problema?", ["Definir bien el problema", "Aplicar la primera solución que se ocurra", "Buscar un culpable", "Esperar a que desaparezca"], "Definir bien el problema"),
    p("Un sistema falla solo algunas veces. ¿Qué conviene hacer primero?", ["Reunir datos de cuándo y cómo falla", "Reinstalar todo", "Ignorarlo hasta que falle siempre", "Cambiar de sistema"], "Reunir datos de cuándo y cómo falla"),
    p("Después de aplicar una solución, ¿qué falta?", ["Verificar que el problema se resolvió", "Nada, ya terminó", "Buscar otro problema", "Documentar solo si falló"], "Verificar que el problema se resolvió"),
  ],
  "Atención al cliente": [
    p("Un cliente llega molesto por un error de la empresa. ¿Qué haces primero?", ["Escucharlo sin interrumpir", "Explicarle que no es tu culpa", "Pasarlo a otro compañero", "Pedirle que se calme"], "Escucharlo sin interrumpir"),
    p("¿Qué significa dar seguimiento a un caso?", ["Confirmar con el cliente que su problema se resolvió", "Cerrar el caso al recibirlo", "Enviar una encuesta automática", "Registrar el caso y olvidarlo"], "Confirmar con el cliente que su problema se resolvió"),
    p("Si no sabes la respuesta a una consulta, lo mejor es:", ["Decir que lo averiguarás y dar un plazo", "Inventar una respuesta", "Decir que no se puede", "Ignorar la consulta"], "Decir que lo averiguarás y dar un plazo"),
  ],
  "Comunicación efectiva": [
    p("¿Qué es la escucha activa?", ["Prestar atención y confirmar lo que se entendió", "Oír mientras se hace otra cosa", "Responder lo más rápido posible", "Tomar notas sin mirar a la persona"], "Prestar atención y confirmar lo que se entendió"),
    p("¿Cómo debe terminar un correo de trabajo claro?", ["Con el siguiente paso o lo que se espera", "Con una frase motivacional", "Sin cierre", "Con todos los detalles repetidos"], "Con el siguiente paso o lo que se espera"),
    p("Para explicar un tema técnico a un cliente conviene:", ["Usar palabras sencillas y ejemplos", "Usar términos técnicos para dar confianza", "Hablar rápido", "Enviarle el manual completo"], "Usar palabras sencillas y ejemplos"),
  ],
  "Excel y ofimática": [
    p("¿Qué función de Excel usarías para buscar un valor en otra tabla?", ["BUSCARV", "SUMA", "CONTAR", "PROMEDIO"], "BUSCARV"),
    p("¿Con qué símbolo empieza una fórmula en Excel?", ["=", "+", "#", "@"], "="),
    p("¿Qué función cuenta las celdas que cumplen una condición?", ["CONTAR.SI", "SUMA", "MAX", "CONCATENAR"], "CONTAR.SI", "intermedio"),
  ],
  "Gestión del tiempo": [
    p("Según la matriz urgente/importante, ¿qué haces primero?", ["Lo urgente e importante", "Lo urgente pero no importante", "Lo que más te gusta", "Lo más fácil"], "Lo urgente e importante"),
    p("¿Qué ayuda más a cumplir un plazo largo?", ["Dividir el trabajo en tareas con fecha", "Hacer todo el último día", "Trabajar sin plan", "Atender cada mensaje al llegar"], "Dividir el trabajo en tareas con fecha"),
    p("Tienes tres tareas para hoy y llega una nueva no urgente. ¿Qué haces?", ["La agendas para después de las prioritarias", "La haces de inmediato", "La rechazas siempre", "Dejas las otras para mañana"], "La agendas para después de las prioritarias"),
  ],
};
