/**
 * Customer proof ("Trusted by" logos and testimonials) implies real customers endorse the product.
 * Leave this false until the logos and quotes shown are YOUR customers and you have their permission.
 * The reference site's logos are in /public/logos; swap in yours and set this to true.
 */
export const SHOW_CUSTOMER_PROOF = false;

export const customerLogos: { name: string; src: string; w: number; h: number }[] = [
  { name: "Kingsley", src: "/logos/kingsley.png", w: 336, h: 82 }, { name: "Nashville BB", src: "/logos/nashvillebb.png", w: 121, h: 119 },
  { name: "Sunbelt", src: "/logos/sunbelt.png", w: 238, h: 59 }, { name: "Murphy", src: "/logos/murphy.png", w: 211, h: 49 },
  { name: "Accel", src: "/logos/accel.png", w: 115, h: 82 }, { name: "OIB", src: "/logos/OIB.png", w: 143, h: 69 },
  { name: "ABSA", src: "/logos/absa.png", w: 142, h: 91 }, { name: "Capstone", src: "/logos/capstone.png", w: 246, h: 43 },
  { name: "BBIQ", src: "/logos/powersports.png", w: 199, h: 77 },
];
