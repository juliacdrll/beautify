// Catálogo de especialidades. Para adicionar uma nova, inclua um item aqui:
// a interface se adapta automaticamente (onboarding, serviços, fichas).
export type Specialty = { id: string; label: string }

export const SPECIALTIES: Specialty[] = [
  { id: 'extensao-cilios', label: 'Extensão de cílios' },
  { id: 'sobrancelhas', label: 'Design de sobrancelhas' },
  { id: 'manicure', label: 'Manicure' },
  { id: 'alongamento-unhas', label: 'Alongamento de unhas' },
  { id: 'cabeleireiro', label: 'Cabeleireiro' },
  { id: 'barbearia', label: 'Barbearia' },
  { id: 'estetica-facial', label: 'Estética facial' },
  { id: 'estetica-corporal', label: 'Estética corporal' },
  { id: 'maquiagem', label: 'Maquiagem' },
]

export const specialtyLabel = (id: string) => SPECIALTIES.find((s) => s.id === id)?.label ?? id
