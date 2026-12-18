/** Photographies réelles (Unsplash, Pexels), licence vérifiée le 18/12/2026. Voir public/images/CREDITS.md. */
export interface Photo {
  slug: string
  alt: string
  author: string
  author_url: string
  photo_url: string
  site: string
  license: string
  license_url: string
  location: string
  width: number
  height: number
  widths: number[]
  focal: string
}

export const PHOTOS: Record<string, Photo> = {
  "port-dakar": {
    "slug": "port-dakar",
    "alt": "Un cargo à coque noire et rouge à quai dans un port sénégalais, à côté d'une grande grue jaune et d'entrepôts, avec l'eau du bassin au premier plan.",
    "author": "Amaury Michaux",
    "author_url": "https://www.pexels.com/@amaurymic/",
    "photo_url": "https://www.pexels.com/photo/harbor-in-town-in-senegal-18189697/",
    "site": "Pexels",
    "license": "Licence Pexels",
    "license_url": "https://www.pexels.com/license/",
    "location": "Sénégal",
    "width": 1920,
    "height": 1280,
    "widths": [
      480,
      960,
      1440,
      1920
    ],
    "focal": "center"
  },
  "atelier": {
    "slug": "atelier",
    "alt": "Dans un atelier de sérigraphie, une main dispose un tee-shirt orange sur le plateau d'une presse, sous la lumière rouge d'une lampe de séchage.",
    "author": "Hello Massamba",
    "author_url": "https://unsplash.com/@hellomass",
    "photo_url": "https://unsplash.com/photos/a-man-standing-next-to-a-machine-making-something-OV1lz3D5QMM",
    "site": "Unsplash",
    "license": "Licence Unsplash",
    "license_url": "https://unsplash.com/license",
    "location": "Dakar, Sénégal",
    "width": 1920,
    "height": 1280,
    "widths": [
      480,
      960,
      1440,
      1920
    ],
    "focal": "center"
  },
  "marche": {
    "slug": "marche",
    "alt": "Des femmes en tenues et foulards colorés font leurs achats dans un marché animé ; au premier plan, des tomates sur un étal.",
    "author": "Jean Papillon",
    "author_url": "https://unsplash.com/@jeanpapillon",
    "photo_url": "https://unsplash.com/photos/people-sitting-on-chair-during-daytime-vLZC-lONFg0",
    "site": "Unsplash",
    "license": "Licence Unsplash",
    "license_url": "https://unsplash.com/license",
    "location": "Ziguinchor, Sénégal",
    "width": 1920,
    "height": 1256,
    "widths": [
      480,
      960,
      1440,
      1920
    ],
    "focal": "top"
  },
  "bureau": {
    "slug": "bureau",
    "alt": "Réunion autour d'un bureau : un homme en chemise à carreaux, stylo à la main, s'adresse à une personne assise face à lui, vue de dos. Des feuilles de papier sont posées sur la table.",
    "author": "Yvcx Sanchez",
    "author_url": "https://www.pexels.com/@tre3yway/",
    "photo_url": "https://www.pexels.com/photo/business-meeting-discussion-at-office-table-33293770/",
    "site": "Pexels",
    "license": "Licence Pexels",
    "license_url": "https://www.pexels.com/license/",
    "location": "Non précisé sur la page (photographe basé au Sénégal)",
    "width": 1920,
    "height": 1280,
    "widths": [
      480,
      960,
      1440,
      1920
    ],
    "focal": "top"
  }
}
