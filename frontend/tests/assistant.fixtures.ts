// Catálogo de prueba del asistente: los 12 trajes REALES de los datos de ejemplo (src/mocks/costumes.ts).
import type { Costume } from '@/types'

export const catalogFixture = [
  {
    "id": "TR-001",
    "code": "TR-001",
    "name": "Caporal Varón Tropa Clásico",
    "category": "Varon-Tropa",
    "description": "Conjunto tradicional de tropa, confeccionado con bordado dorado y acabados en cuero. Pensado para grupos numerosos que buscan uniformidad y elegancia en cada presentación.",
    "rentalPrice": 180,
    "deposit": 300,
    "saleAvailable": true,
    "salePrice": 1800,
    "availableSizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "status": "Disponible",
    "featured": true,
    "rating": 4.8,
    "totalRentals": 132,
    "pieceIds": [
      "PIE-TR-001-01",
      "PIE-TR-001-02",
      "PIE-TR-001-03",
      "PIE-TR-001-04",
      "PIE-TR-001-05",
      "PIE-TR-001-06"
    ],
    "images": [
      {
        "url": "capo1.png",
        "alt": "Caporal Varón Tropa Clásico"
      }
    ]
  },
  {
    "id": "TR-002",
    "code": "TR-002",
    "name": "Caporal Varón Tropa Bordado Real",
    "category": "Varon-Tropa",
    "description": "Versión superior con bordado en hilo metálico y faja tejida a mano. Incluye cascabeles de sonido profundo, ideal para entradas principales.",
    "rentalPrice": 220,
    "deposit": 350,
    "availableSizes": [
      "M",
      "L",
      "XL"
    ],
    "status": "Disponible",
    "rating": 4.9,
    "totalRentals": 84,
    "pieceIds": [
      "PIE-TR-002-01",
      "PIE-TR-002-02",
      "PIE-TR-002-03",
      "PIE-TR-002-04",
      "PIE-TR-002-05",
      "PIE-TR-002-06"
    ],
    "images": [
      {
        "url": "tr002-a.jpg",
        "alt": "Caporal Varón Bordado Real"
      }
    ]
  },
  {
    "id": "TR-003",
    "code": "TR-003",
    "name": "Macho Caporal Imperial",
    "category": "Macho-Caporal",
    "description": "Diseño imponente con hombreras altas y detalles dorados. El traje insignia de la comparsa, reservado para quienes lideran la entrada.",
    "rentalPrice": 350,
    "deposit": 500,
    "saleAvailable": true,
    "salePrice": 3200,
    "availableSizes": [
      "M",
      "L",
      "XL"
    ],
    "status": "Reservado",
    "featured": true,
    "rating": 5,
    "totalRentals": 47,
    "pieceIds": [
      "PIE-TR-003-01",
      "PIE-TR-003-02",
      "PIE-TR-003-03",
      "PIE-TR-003-04",
      "PIE-TR-003-05",
      "PIE-TR-003-06"
    ],
    "images": [
      {
        "url": "capoimp.png",
        "alt": "Macho Caporal Imperial"
      }
    ]
  },
  {
    "id": "TR-004",
    "code": "TR-004",
    "name": "Macho Caporal Real",
    "category": "Macho-Caporal",
    "description": "Versión de gala con capa corta bordada y botas altas. Un traje de exhibición para el bailarín principal del bloque.",
    "rentalPrice": 380,
    "deposit": 550,
    "saleAvailable": true,
    "salePrice": 3500,
    "availableSizes": [
      "L",
      "XL"
    ],
    "status": "Disponible",
    "rating": 4.7,
    "totalRentals": 39,
    "pieceIds": [
      "PIE-TR-004-01",
      "PIE-TR-004-02",
      "PIE-TR-004-03",
      "PIE-TR-004-04",
      "PIE-TR-004-05",
      "PIE-TR-004-06"
    ],
    "images": [
      {
        "url": "capoimpreal.png",
        "alt": "Macho Caporal Real"
      }
    ]
  },
  {
    "id": "TR-005",
    "code": "TR-005",
    "name": "China Supay Elegance",
    "category": "China-Supay",
    "description": "Pollera amplia con bordado floral y blusa de encaje. Un conjunto femenino pensado para el movimiento y el brillo en escena.",
    "rentalPrice": 200,
    "deposit": 320,
    "saleAvailable": true,
    "salePrice": 1900,
    "availableSizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "status": "Disponible",
    "featured": true,
    "rating": 4.9,
    "totalRentals": 156,
    "pieceIds": [
      "PIE-TR-005-01",
      "PIE-TR-005-02",
      "PIE-TR-005-03",
      "PIE-TR-005-04",
      "PIE-TR-005-05",
      "PIE-TR-005-06"
    ],
    "images": [
      {
        "url": "chinaeleg.png",
        "alt": "China Supay Elegance"
      }
    ]
  },
  {
    "id": "TR-006",
    "code": "TR-006",
    "name": "China Supay Tradicional",
    "category": "China-Supay",
    "description": "Interpretación clásica en tonos vino y dorado, con enaguas de tul y pañuelo bordado a mano.",
    "rentalPrice": 190,
    "deposit": 300,
    "availableSizes": [
      "S",
      "M",
      "L"
    ],
    "status": "Alquilado",
    "rating": 4.6,
    "totalRentals": 98,
    "pieceIds": [
      "PIE-TR-006-01",
      "PIE-TR-006-02",
      "PIE-TR-006-03",
      "PIE-TR-006-04",
      "PIE-TR-006-05",
      "PIE-TR-006-06"
    ],
    "images": [
      {
        "url": "chinatradi.png",
        "alt": "China Supay Tradicional"
      }
    ]
  },
  {
    "id": "TR-007",
    "code": "TR-007",
    "name": "Cholita de Gala",
    "category": "Cholita",
    "description": "Pollera de fiesta con manta de seda y sombrero borsalino. Conjunto pensado para quienes representan la elegancia paceña.",
    "rentalPrice": 210,
    "deposit": 340,
    "saleAvailable": true,
    "salePrice": 2000,
    "availableSizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "status": "Disponible",
    "rating": 4.8,
    "totalRentals": 71,
    "pieceIds": [
      "PIE-TR-007-01",
      "PIE-TR-007-02",
      "PIE-TR-007-03",
      "PIE-TR-007-04",
      "PIE-TR-007-05",
      "PIE-TR-007-06"
    ],
    "images": [
      {
        "url": "cholitagala.png",
        "alt": "Cholita de Gala"
      }
    ]
  },
  {
    "id": "TR-008",
    "code": "TR-008",
    "name": "Cholita Paceña",
    "category": "Cholita",
    "description": "Versión diaria de presentación con aguayo tejido y botines de cuero. Cómoda para jornadas largas de entrada.",
    "rentalPrice": 170,
    "deposit": 280,
    "availableSizes": [
      "S",
      "M",
      "L"
    ],
    "status": "Disponible",
    "rating": 4.5,
    "totalRentals": 63,
    "pieceIds": [
      "PIE-TR-008-01",
      "PIE-TR-008-02",
      "PIE-TR-008-03",
      "PIE-TR-008-04",
      "PIE-TR-008-05",
      "PIE-TR-008-06"
    ],
    "images": [
      {
        "url": "cholitapa.png",
        "alt": "Cholita Paceña"
      }
    ]
  },
  {
    "id": "TR-009",
    "code": "TR-009",
    "name": "Achachi Ceremonial",
    "category": "Achachi",
    "description": "Máscara tallada a mano y poncho de lana gruesa. Un personaje central en las comparsas de tradición andina.",
    "rentalPrice": 160,
    "deposit": 260,
    "availableSizes": [
      "M",
      "L",
      "XL"
    ],
    "status": "Reparacion",
    "rating": 4.4,
    "totalRentals": 22,
    "pieceIds": [
      "PIE-TR-009-01",
      "PIE-TR-009-02",
      "PIE-TR-009-03",
      "PIE-TR-009-04",
      "PIE-TR-009-05",
      "PIE-TR-009-06"
    ],
    "images": [
      {
        "url": "tr005-a.jpg",
        "alt": "Achachi Ceremonial"
      }
    ]
  },
  {
    "id": "TR-010",
    "code": "TR-010",
    "name": "Infantil Caporal Mini",
    "category": "Infantil",
    "description": "Réplica a escala del traje de tropa, en telas suaves y ajuste elástico para los más pequeños del grupo.",
    "rentalPrice": 90,
    "deposit": 150,
    "availableSizes": [
      "XS",
      "S"
    ],
    "status": "Disponible",
    "rating": 4.9,
    "totalRentals": 54,
    "pieceIds": [
      "PIE-TR-010-01",
      "PIE-TR-010-02",
      "PIE-TR-010-03",
      "PIE-TR-010-04"
    ],
    "images": [
      {
        "url": "tr006-a.jpg",
        "alt": "Infantil Caporal Mini"
      }
    ]
  },
  {
    "id": "TR-011",
    "code": "TR-011",
    "name": "Infantil China Supay Mini",
    "category": "Infantil",
    "description": "Pollera corta y blusa bordada, pensada para la comodidad de las bailarinas más jóvenes.",
    "rentalPrice": 85,
    "deposit": 140,
    "availableSizes": [
      "XS",
      "S"
    ],
    "status": "Disponible",
    "rating": 4.7,
    "totalRentals": 41,
    "pieceIds": [
      "PIE-TR-011-01",
      "PIE-TR-011-02",
      "PIE-TR-011-03",
      "PIE-TR-011-04"
    ],
    "images": [
      {
        "url": "chinainf.png",
        "alt": "Infantil China Supay Mini"
      }
    ]
  },
  {
    "id": "TR-012",
    "code": "TR-012",
    "name": "Macho Caporal Plata",
    "category": "Macho-Caporal",
    "description": "Bordado en tonos plateados sobre base negra, para quienes buscan un contraste distinto al dorado clásico.",
    "rentalPrice": 360,
    "deposit": 520,
    "saleAvailable": true,
    "salePrice": 3300,
    "availableSizes": [
      "M",
      "L"
    ],
    "status": "Disponible",
    "rating": 4.6,
    "totalRentals": 18,
    "pieceIds": [
      "PIE-TR-012-01",
      "PIE-TR-012-02",
      "PIE-TR-012-03",
      "PIE-TR-012-04",
      "PIE-TR-012-05",
      "PIE-TR-012-06"
    ],
    "images": [
      {
        "url": "capoplata.png",
        "alt": "Macho Caporal Plata"
      }
    ]
  }
] as unknown as Costume[]
