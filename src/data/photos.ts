// Fotos reales del Instagram de Tótem (src/assets/raw/instagram → src/assets/img/instagram/*.webp).
// Úsalas con responsive('instagram', nombre).
export interface Photo { name: string; alt: string; caption: string }

const list = [
  ['maquina-fade', 'Barbero marcando un fade con máquina en Tótem Barber Studio, Mérida', 'Fade a máquina'],
  ['low-fade-humo', 'Cliente con low fade y textura arriba, entre humo, en Tótem Barber Studio, Mérida', 'Low fade y textura'],
  ['toalla-vapor', 'Cliente relajado con toalla caliente y vapor en Tótem Barber Studio, Mérida', 'Toalla caliente y vapor'],
  ['barbero-en-silla', 'Barbero trabajando con un cliente en la silla de Tótem Barber Studio, Mérida', 'En la silla'],
  ['textura-fade', 'Corte con textura en la parte de arriba y fade a los lados en Tótem Barber Studio, Mérida', 'Textura con fade'],
  ['fade-rizos', 'Fade con rizos definidos arriba, hecho en Tótem Barber Studio, Mérida', 'Fade con rizos'],
  ['rizos-fade-bajo', 'Rizos naturales con fade bajo, corte de Tótem Barber Studio, Mérida', 'Rizos con fade bajo'],
  ['fade-barba', 'Fade con barba perfilada a navaja en Tótem Barber Studio, Mérida', 'Fade y barba perfilada'],
  ['fade-alto-barba', 'Fade alto con barba completa recortada en Tótem Barber Studio, Mérida', 'Fade alto con barba'],
  ['rizos-naturales', 'Cliente con rizos naturales recién cortados en Tótem Barber Studio, Mérida', 'Rizos naturales'],
  ['mascarilla-negra', 'Cliente con mascarilla negra para puntos negros en Tótem Barber Studio, Mérida', 'Mascarilla negra'],
  ['espejo-corte', 'Cliente revisando su corte en el espejo de Tótem Barber Studio, Mérida', 'Revisión en el espejo'],
  ['cliente-canas', 'Cliente con canas y corte clásico en Tótem Barber Studio, Mérida', 'Corte clásico'],
  ['silla-local', 'Silla de barbero vacía dentro del local de Tótem Barber Studio, Mérida', 'El local'],
  ['poste-barberia', 'Poste de barbería en la entrada de Tótem Barber Studio, Mérida', 'El poste'],
  ['cliente-sillon', 'Cliente esperando con una bebida de cortesía en Tótem Barber Studio, Mérida', 'Espera con bebida'],
  ['equipo-fachada', 'El equipo de barberos frente a la fachada de Tótem Barber Studio, Mérida', 'El equipo en la fachada'],
  ['fachada-totem', 'Fachada de Tótem Barber Studio en Francisco de Montejo, Mérida', 'La fachada'],
] as const;

export type PhotoName = (typeof list)[number][0];

export const PHOTOS = Object.fromEntries(
  list.map(([name, alt, caption]) => [name, { name, alt, caption }]),
) as Record<PhotoName, Photo>;

export const HERO_SLIDES: PhotoName[] = ['maquina-fade', 'low-fade-humo', 'toalla-vapor', 'barbero-en-silla', 'textura-fade'];
