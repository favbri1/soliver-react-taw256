// Datos del negocio en UN solo lugar: los usan las páginas (Sobre nosotros, Preguntas frecuentes, pie de página)
// y el asistente virtual, para que nunca se contradigan.

// TODO: reemplazar con los datos reales del taller/local
export const CONTACT = {
  city: 'La Paz, Bolivia',
  address: 'Calle Comercio #123, La Paz, Bolivia',
  mapsUrl: 'https://maps.google.com/?q=Calle+Comercio+123+La+Paz+Bolivia',
  hours: 'Lunes a Sábado de 09:00 a 19:00',
  phone: '+591 700 00000',
  email: 'hola@soliver.bo',
  whatsapp: 'https://wa.me/59170000000',
  instagram: 'https://instagram.com/soliver.bo',
  tiktok: 'https://tiktok.com/@soliver.bo',
}

/** Multas de devolución: Bs. 5 por cada bloque de 6 horas de retraso y Bs. 80 por pieza faltante. */
export const LATE_FEE_PER_6H_BLOCK = 5
export const MISSING_PIECE_FEE = 80

export interface FaqItem {
  q: string
  a: string
}

export const FAQS: FaqItem[] = [
  {
    q: '¿Con cuántos días de anticipación debo reservar?',
    a: 'Recomendamos reservar con al menos 7 días de anticipación, sobre todo en fechas de entradas y convites.',
  },
  {
    q: '¿Qué pasa si el traje no me queda?',
    a: 'Puedes coordinar un cambio de talla sin costo siempre que quede stock disponible antes del evento.',
  },
  {
    q: '¿Cómo se libera el depósito de garantía?',
    a: 'El depósito se libera al devolver el conjunto completo y en buen estado, dentro del plazo acordado.',
  },
  {
    q: '¿Puedo comprar un traje en lugar de alquilarlo?',
    a: 'Sí, en los trajes marcados como "También en venta". Elige "Comprar" en el detalle del traje: no necesitas fechas ni depósito y el precio de venta es distinto al de alquiler.',
  },
]
